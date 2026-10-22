import React from 'react';
import * as THREE from 'three';
import { Box, Joint } from '../../kit/rig';
import type { V3 } from '../../kit/camera';
import { pixelTexture, rnd } from '../../kit/textures';

// Objets TENUS par l'ouvrier égyptien (vidéo « pyramide ») : levier de bois, ciseau de cuivre, maillet de bois
// en massue, pic à tête de pierre sombre, jarre ovoïde de terre cuite, panier de gros pains coniques.
// Chaque objet est un petit assemblage de pavés ; son origine et son axe sont donnés dans son commentaire.
// Rien de moderne : ni fer, ni anse, ni roue.

export type Quat = [number, number, number, number];
export type TypeObjet = 'levier' | 'ciseau' | 'maillet' | 'pic' | 'jarre' | 'panier';
/** Objet posé dans le repère du personnage (voir Humain) : position de son origine + orientation. */
export type ObjetTenu = { type: TypeObjet; p: V3; q: Quat; /** panier : pains qui ballottent (degrés) */ secoue?: number };

const cache = new Map<string, THREE.Texture>();
const memo = (cle: string, fab: () => THREE.Texture) => {
  let t = cache.get(cle);
  if (!t) cache.set(cle, (t = fab()));
  return t;
};
const pick = (l: string[], t: number) => l[Math.min(l.length - 1, Math.floor(t * l.length))];

// ——— Matières ———
type Bois = { tons: string[]; veine: string; bout: string };
const BOIS_CLAIR: Bois = { tons: ['#9a6b3c', '#8f6236', '#a57443', '#946739'], veine: '#6b4826', bout: '#b99262' };
const BOIS_DUR: Bois = { tons: ['#7c5431', '#724b2b', '#875d38', '#6c4627'], veine: '#4d3018', bout: '#a07c4e' };
/** Bois dont le fil court le long de l'axe choisi ('h' : horizontal dans l'image, 'v' : vertical). */
const boisTex = (nom: string, b: Bois, sens: 'h' | 'v') =>
  memo(`bois:${nom}:${sens}`, () =>
    pixelTexture(8, 8, (x, y) => {
      const fil = sens === 'h' ? y : x, long = sens === 'h' ? x : y;
      if (rnd(nom + 'v', fil, 0) > 0.62 && rnd(nom + 'c', fil, long) > 0.25) return b.veine;
      return pick(b.tons, rnd(nom + 't', fil, Math.floor(long / 3)));
    }),
  );
const boutTex = (nom: string, b: Bois) =>
  memo(`bout:${nom}`, () =>
    pixelTexture(4, 4, (x, y) => (Math.max(Math.abs(x - 1.5), Math.abs(y - 1.5)) < 1 ? b.veine : Math.max(Math.abs(x - 1.5), Math.abs(y - 1.5)) < 2 ? b.bout : b.tons[0])),
  );
/** Habillage d'un pavé de bois allongé selon Z (poutre) ou selon Y (manche). */
const peauBois = (nom: string, b: Bois, axe: 'z' | 'y') => {
  const h = boisTex(nom, b, 'h'), v = boisTex(nom, b, 'v'), bout = boutTex(nom, b);
  return axe === 'z' ? { px: h, nx: h, py: v, ny: v, pz: bout, nz: bout } : { px: v, nx: v, pz: v, nz: v, py: bout, ny: bout };
};

// Pierre dure du pic : gris-brun moucheté (une roche, pas un métal). L'anthracite bleuté d'avant se lisait comme une
// masse de fer, à l'image pendant que la voix dit « sans fer ».
const pierreTex = () =>
  memo('pierreSombre2', () =>
    pixelTexture(6, 6, (x, y) => (rnd('ps', x, y) > 0.8 ? '#a39887' : rnd('ps2', x, y) > 0.8 ? '#4a443c' : pick(['#7a7063', '#6e655a', '#857a6c'], rnd('ps3', x, y)))),
  );
const fibreTex = () => memo('fibre', () => pixelTexture(4, 4, (x, y) => ((x + y) % 2 ? '#c9b07a' : '#a88e58')));
const terreTex = (clair = false) =>
  memo(`terre3:${clair}`, () =>
    pixelTexture(8, 8, (x, y) => {
      // (tour 2) terre cuite ROUGE-BRUN en aplat, grain discret : l'orange vif moucheté de rouge se lisait comme un bloc de
      // lave (ou une fraise) devant le visage. Le col et la panse restent un ton plus clairs, un filet sombre ceint la panse.
      if (rnd('tc', x, y) > 0.96) return '#874526';
      if (clair && y === 3) return '#c47a4e'; // filet plus clair laissé par le tour
      if (clair && y === 6) return '#7c3f24'; // bande sombre à la panse
      return pick(clair ? ['#b86a40', '#bd7045', '#b06338'] : ['#a5552f', '#9c4f2b', '#ad5b33'], rnd('tc2', x, y));
    }),
  );
const vannerieTex = () =>
  memo('vannerie', () => pixelTexture(8, 8, (x, y) => (y % 2 === 0 ? (x % 4 < 2 ? '#c2a064' : '#a5854a') : x % 4 < 2 ? '#a5854a' : '#c9aa70')));
const painTex = (etage: 0 | 1 | 2) =>
  memo(`pain2:${etage}`, () =>
    pixelTexture(4, 4, (x, y) => {
      // (tour 2) croûte CLAIRE de pain (blond farineux) qui tranche sur l'osier : les pains orange vif faisaient des flammèches
      const r = rnd('pain' + etage, x, y);
      if (etage === 2) return r > 0.6 ? '#8a5a2c' : '#a06c38'; // pointe bien cuite
      if (etage === 0) return r > 0.7 ? '#ecd6a0' : pick(['#d9b67c', '#e2c28a'], r); // base farinée
      return r > 0.85 ? '#b08146' : pick(['#c9a26a', '#d2ad78', '#c0925a'], r);
    }),
  );

/** Cuivre : orangé-rosé, poli, il accroche le soleil (simple reflet : aucune étincelle). */
let cuivre: THREE.MeshStandardMaterial | null = null;
const matCuivre = () =>
  // (tour 2 : il sortait ORANGE PUR, #e37a21, saturation 0,85 : une règle en plastique. Cuivre orangé-rosé, moins émissif.)
  (cuivre ??= new THREE.MeshStandardMaterial({ color: '#c47a5a', metalness: 0.75, roughness: 0.38, envMapIntensity: 1.3, emissive: '#5a2a18', emissiveIntensity: 0.2 }));
/** arête claire du cuivre poli (un simple reflet le long de l'outil : toujours aucune étincelle) */
let cuivreClair: THREE.MeshStandardMaterial | null = null;
const matCuivreClair = () => (cuivreClair ??= new THREE.MeshStandardMaterial({ color: '#f2c2a0', metalness: 0.4, roughness: 0.3, emissive: '#c98a4a', emissiveIntensity: 0.25 }));
const Cuivre: React.FC<{ size: V3; at: V3 }> = ({ size, at }) => (
  <mesh position={at} material={matCuivre()} castShadow receiveShadow>
    <boxGeometry args={size} />
  </mesh>
);

// ——— Dimensions exportées (les poses s'en servent) ———
/** Levier : longueur derrière le point d'appui (côté mains), longueur du bec (sous le bloc), section. */
export const LEVIER = { arriere: 1.45, bec: 0.32, section: 0.12 };
/** Ciseau : longueur de la pointe à la tête. */
/** (tour 1 : 0,5 → 0,7 : le ciseau dépasse nettement du poing, on le distingue des doigts) */
/** (tour 2 : 0,7 → 0,56 et fût plus épais : long et plat, il se lisait comme une barre à mine) */
export const CISEAU = { longueur: 0.56 };
/** Maillet : distance de la poigne au centre de la tête, demi-épaisseur de la tête. */
export const MAILLET = { tete: 0.27, rayon: 0.09 };
/** Pic : distance de la main basse à l'axe de la tête, longueur de la tête jusqu'à la pointe, écart des deux mains. */
export const PIC = { manche: 0.8, pointe: 0.31, mains: 0.24 };
/** Jarre : hauteur du col au-dessus du centre de la panse, fond sous le centre, rayon de la panse. */
export const JARRE = { haut: 0.24, bas: 0.215, rayon: 0.135 };
/** Panier : largeur, profondeur, hauteur du bord. */
export const PANIER = { largeur: 0.5, profondeur: 0.38, haut: 0.2 };

// ——— Objets ———
/** Levier : grosse poutre de bois. Origine = le point d'appui (dessous de la poutre) ; +Z = vers le bec, sous le bloc. */
export const LevierBois: React.FC<{ arriere?: number; bec?: number }> = ({ arriere = LEVIER.arriere, bec = LEVIER.bec }) => {
  const s = LEVIER.section;
  const sk = peauBois('levier', BOIS_CLAIR, 'z');
  return (
    <>
      <Box size={[s, s, arriere + bec - 0.1]} at={[0, s / 2, (bec - 0.1 - arriere) / 2]} skin={sk} />
      {/* bec aminci, usé par la pierre */}
      <Box size={[s * 0.92, s * 0.6, 0.12]} at={[0, s * 0.3, bec - 0.05]} skin={sk} />
    </>
  );
};

/** Ciseau de cuivre. Origine = la pointe ; +Y = vers la tête (là où frappe le maillet). */
export const CiseauCuivre: React.FC = () => (
  <>
    <Cuivre size={[0.11, 0.12, 0.034]} at={[0, 0.06, 0]} />
    <Cuivre size={[0.085, CISEAU.longueur - 0.165, 0.085]} at={[0, 0.12 + (CISEAU.longueur - 0.165) / 2, 0]} />
    <Cuivre size={[0.112, 0.055, 0.112]} at={[0, CISEAU.longueur - 0.0275, 0]} />
    <mesh position={[0.0435, 0.12 + (CISEAU.longueur - 0.165) / 2, 0.0435]} material={matCuivreClair()}>
      <boxGeometry args={[0.014, CISEAU.longueur - 0.19, 0.014]} />
    </mesh>
  </>
);

/** Maillet de bois d'une seule pièce, en forme de massue. Origine = la poigne ; +Y = vers la tête. */
export const MailletBois: React.FC = () => {
  const sk = peauBois('maillet', BOIS_DUR, 'y');
  return (
    <>
      <Box size={[0.062, 0.26, 0.062]} at={[0, 0.01, 0]} skin={sk} />
      <Box size={[0.11, 0.05, 0.11]} at={[0, 0.145, 0]} skin={sk} />
      <Box size={[0.18, 0.21, 0.18]} at={[0, MAILLET.tete, 0]} skin={sk} />
      <Box size={[0.13, 0.04, 0.13]} at={[0, MAILLET.tete + 0.125, 0]} skin={sk} />
    </>
  );
};

/** Pic : manche de bois, tête de pierre sombre ligaturée. Origine = la main basse ; +Y = le long du manche ; la pointe regarde −Z. */
export const PicPierre: React.FC = () => {
  const sk = peauBois('pic', BOIS_CLAIR, 'y');
  const y = PIC.manche;
  return (
    <>
      <Box size={[0.058, 1.04, 0.058]} at={[0, 0.4, 0]} skin={sk} />
      {/* tête de pierre sombre : un gros galet taillé en pointe d'un côté, talon court de l'autre, ligaturé au manche */}
      <Box size={[0.15, 0.165, 0.24]} at={[0, y, -0.08]} skin={pierreTex()} />
      <Box size={[0.1, 0.11, 0.13]} at={[0, y - 0.01, -0.245]} skin={pierreTex()} />
      <Box size={[0.06, 0.07, 0.1]} at={[0, y - 0.015, -0.34]} skin={pierreTex()} />
      <Box size={[0.09, 0.04, 0.09]} at={[0, y - 0.105, 0]} skin={fibreTex()} />
      <Box size={[0.09, 0.04, 0.09]} at={[0, y + 0.105, 0]} skin={fibreTex()} />
    </>
  );
};

/** Jarre ovoïde de terre cuite rouge-brun, sans anse. Origine = le centre de la panse ; +Y = vers le col. */
export const JarreTerre: React.FC = () => {
  const t = terreTex(), c = terreTex(true);
  const r = JARRE.rayon * 2;
  return (
    <>
      <Box size={[0.11, 0.06, 0.11]} at={[0, -0.185, 0]} skin={t} />
      <Box size={[0.19, 0.07, 0.19]} at={[0, -0.12, 0]} skin={t} />
      <Box size={[r, 0.17, r]} at={[0, 0, 0]} skin={c} />
      <Box size={[0.215, 0.07, 0.215]} at={[0, 0.12, 0]} skin={t} />
      <Box size={[0.13, 0.055, 0.13]} at={[0, 0.18, 0]} skin={t} />
      <Box size={[0.175, 0.034, 0.175]} at={[0, JARRE.haut - 0.017, 0]} skin={c} />
      <Box size={[0.115, 0.006, 0.115]} at={[0, JARRE.haut + 0.001, 0]} color="#241009" />
    </>
  );
};

const Pain: React.FC<{ at: V3; rot: V3 }> = ({ at, rot }) => (
  <Joint at={at} rot={rot}>
    {/* (tour 2 : × 1,45 en hauteur, × 1,3 en largeur : deux cônes de quelques pixels ne disaient pas « nourris ») */}
    <Box size={[0.19, 0.15, 0.19]} at={[0, 0.075, 0]} skin={painTex(0)} />
    <Box size={[0.145, 0.15, 0.145]} at={[0, 0.225, 0]} skin={painTex(1)} />
    <Box size={[0.1, 0.14, 0.1]} at={[0, 0.37, 0]} skin={painTex(2)} />
  </Joint>
);

/** Panier de vannerie chargé de gros pains coniques (cuits en moules en cloche). Origine = le centre du fond ; +Y = vers le haut. */
export const PanierDePains: React.FC<{ secoue?: number }> = ({ secoue = 0 }) => {
  const v = vannerieTex();
  const { largeur: L, profondeur: P, haut: H } = PANIER;
  return (
    <>
      <Box size={[L - 0.035, H - 0.03, P - 0.035]} at={[0, (H - 0.03) / 2, 0]} skin={v} />
      <Box size={[L, 0.045, P]} at={[0, H - 0.022, 0]} color="#84683a" />
      <Pain at={[-0.15, 0.08, -0.035]} rot={[4 + secoue * 0.6, 0, 13 + secoue]} />
      <Pain at={[0.0, 0.1, 0.06]} rot={[-9 - secoue * 0.8, 20, -2 + secoue * 0.5]} />
      <Pain at={[0.15, 0.08, -0.025]} rot={[3 + secoue * 0.5, 0, -15 + secoue * 0.9]} />
      <Pain at={[0.025, 0.07, -0.1]} rot={[12 + secoue, 45, 4]} />
    </>
  );
};

/** Affiche une liste d'objets tenus (repère du personnage). */
export const ObjetsTenus: React.FC<{ objets: ObjetTenu[] }> = ({ objets }) => (
  <>
    {objets.map((o, i) => (
      <group key={`${o.type}${i}`} position={o.p} quaternion={o.q}>
        {o.type === 'levier' ? <LevierBois /> : null}
        {o.type === 'ciseau' ? <CiseauCuivre /> : null}
        {o.type === 'maillet' ? <MailletBois /> : null}
        {o.type === 'pic' ? <PicPierre /> : null}
        {o.type === 'jarre' ? <JarreTerre /> : null}
        {o.type === 'panier' ? <PanierDePains secoue={o.secoue ?? 0} /> : null}
      </group>
    ))}
  </>
);
