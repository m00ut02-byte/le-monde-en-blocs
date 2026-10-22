import React from 'react';
import * as THREE from 'three';
import { random, useCurrentFrame } from 'remotion';
import { Box, Joint } from '../../kit/rig';
import { Cam, shake, V3 } from '../../kit/camera';
import { pixelTexture, rnd } from '../../kit/textures';
import { E, kf, wobble, wobbleCos } from '../../../anim/motion';
import { Lettrage, composer } from './lettres';
import { Mascotte, PX } from './Mascotte';
import { MARQUE } from './palette';
import { FOND_NUIT, LOOK_NUIT, Studio } from './Studio';
import type { Cran, Expression, Paupiere } from './visage';

// Fin de vidéo (1 s = 30 images, 1080 × 1920) : c'est la nuit, l'aube monte déjà derrière Mondo (« à demain »).
// Elle retombe de tout son poids sur un gros bouton en blocs « ABONNE-TOI », qui s'enfonce puis rebondit.
// Minutage pour la voix « À demain ! » : la voix part à l'image 2, le claquement tombe à l'image 8 (sur
// « -main »), le texte « À DEMAIN ! » est complet à l'image 12 et tient jusqu'au bout.
// Tout est une fonction pure de l'image locale f (0 = début de la fin).
//
// Pour l'utiliser comme une composition (à déclarer dans Root.tsx par l'assemblage) :
//   <Composition id="MarqueCFin" component={MarqueCFin} durationInFrames={30} fps={30} width={1080} height={1920} />

export const FIN_DUREE = 30;
export const FIN_IMPACT = 8;
export const FIN_TEXTE = 12;

// ---------------------------------------------------------------------------------------------
// Le bouton en blocs (3D) : socle bleu nuit + touche jaune, « ABONNE-TOI » dans le lettrage de la chaîne
// ---------------------------------------------------------------------------------------------

const TEXTE_BOUTON = 'ABONNE-TOI';
/** Face avant de la touche, en pixels (de la taille des pixels de la mascotte) : lettres de 7 px sur 12 = 58 %. */
const FACE_L = 70, FACE_H = 12, FACE_P = 24;
/** Lignes de la touche cachées dans le socle (pour qu'elle puisse rebondir au-dessus sans se décoller). */
const CACHE = 2;
export const TOUCHE: V3 = [FACE_L * PX, FACE_H * PX, FACE_P * PX];
const SOCLE: V3 = [(FACE_L + 8) * PX, 6 * PX, (FACE_P + 8) * PX];
/** Hauteur du dessus de la touche au repos. */
export const TOUCHE_HAUT = SOCLE[1] + TOUCHE[1];

// pigments du bouton (ils ressortent au jaune de marque une fois éclairés et étalonnés)
const JAUNE = ['#FFC21A', '#FFC828', '#FCBA12'];
const JAUNE_CLAIR = '#FFDC5A';
const JAUNE_SOMBRE = '#D98A0A';

const cacheTex = new Map<string, THREE.CanvasTexture>();
const memo = (cle: string, faire: () => THREE.CanvasTexture) => {
  let t = cacheTex.get(cle);
  if (!t) cacheTex.set(cle, (t = faire()));
  return t;
};

function texToucheAvant() {
  return memo('avant', () => {
    const w = FACE_L, h = FACE_H + CACHE;
    const { cellules, largeur } = composer(TEXTE_BOUTON);
    const x0 = Math.floor((w - largeur) / 2);
    const encre = new Set(cellules.map(([x, y]) => (y + 2) * w + x + x0));
    return pixelTexture(w, h, (px, py) => {
      if (encre.has(py * w + px)) return MARQUE.nuit;
      if (py === 0) return JAUNE_CLAIR;
      if (py >= FACE_H - 1) return JAUNE_SOMBRE;
      return JAUNE[Math.floor(rnd('touche', Math.floor(px / 2), Math.floor(py / 2)) * 3)];
    });
  });
}
function texTouche(cle: string, w: number, h: number) {
  return memo(`${cle}:${w}x${h}`, () =>
    pixelTexture(w, h, (px, py) => {
      const bord = px === 0 || py === 0 || px === w - 1 || py === h - 1;
      if (cle === 'dessus') return bord ? '#FFE98A' : JAUNE_CLAIR;
      if (bord || py >= FACE_H - 1) return JAUNE_SOMBRE;
      return JAUNE[Math.floor(rnd(cle, Math.floor(px / 2), Math.floor(py / 2)) * 3)];
    }),
  );
}
function texSocle(w: number, h: number) {
  return memo(`socle:${w}x${h}`, () =>
    pixelTexture(w, h, (px, py) => {
      const bord = px === 0 || py === 0 || px === w - 1 || py === h - 1;
      if (bord) return '#4A62B8';
      return ['#24367A', '#293D86', '#20306E'][Math.floor(rnd('socle', Math.floor(px / 2), Math.floor(py / 2)) * 3)];
    }),
  );
}

/** Le bouton, posé au sol et centré sur `at`. `enfonce` = fraction de la hauteur de la touche (0,4 = claqué, −0,1 = rebond). */
export const BoutonAbonne: React.FC<{ at?: V3; enfonce?: number }> = ({ at = [0, 0, 0], enfonce = 0 }) => {
  const h = (FACE_H + CACHE) * PX;
  const y = SOCLE[1] + TOUCHE[1] - h / 2 - enfonce * TOUCHE[1];
  const cote = texTouche('cote', FACE_P, FACE_H + CACHE);
  return (
    <Joint at={at}>
      <Box
        size={SOCLE}
        at={[0, SOCLE[1] / 2, 0]}
        skin={{ py: texSocle(FACE_L + 8, FACE_P + 8), pz: texSocle(FACE_L + 8, 6), nz: texSocle(FACE_L + 8, 6), px: texSocle(FACE_P + 8, 6), nx: texSocle(FACE_P + 8, 6) }}
        color={MARQUE.nuitClair}
      />
      <Box size={[TOUCHE[0], h, TOUCHE[2]]} at={[0, y, 0]} skin={{ pz: texToucheAvant(), py: texTouche('dessus', FACE_L, FACE_P), px: cote, nx: cote, nz: texTouche('dos', FACE_L, FACE_H + CACHE) }} color={MARQUE.jaune} />
    </Joint>
  );
};

// ---------------------------------------------------------------------------------------------
// La chorégraphie
// ---------------------------------------------------------------------------------------------

/** Taille de la mascotte dans la fin (diamètre 2,85 blocs : les deux tiers du bouton). */
const TAILLE = 1.9;

type EtatFin = {
  /** hauteur du bas de la mascotte au-dessus du sol */
  y: number;
  ecrase: number;
  enfonce: number;
  expression: Expression;
  regard: [Cran, Cran];
  paupiere: Paupiere;
  joues: boolean;
  roulis: number;
  tangage: number;
};

export function etatFin(f: number): EtatFin {
  const I = FIN_IMPACT;
  // en l'air dès l'image 0 : un petit temps suspendu (anticipation), puis la chute, de plus en plus vite
  const vol = kf(f, [[0, 2.5], [2, 2.75, E.out], [I, 0, E.in]]);
  // le bouton : enfoncé de 40 % pendant 3 images, rebond à 110 %, puis il se cale
  const enfonce = f < I ? 0 : kf(f, [[I, 0.4], [I + 2, 0.4], [I + 4, -0.1, E.out], [I + 7, 0.03, E.inOut], [I + 10, 0, E.inOut]]);
  const y = TOUCHE_HAUT + (f < I ? vol : -enfonce * TOUCHE[1]);
  const ecrase = f < I ? kf(f, [[0, 0.9], [2, 0.98, E.out], [I - 2, 1.22, E.in], [I, 1.12]]) : 1 + wobbleCos(f, I, -0.42, 3.2, 7.5);
  const choc = f >= I && f < I + 3;
  return {
    y,
    ecrase,
    enfonce,
    expression: f < I ? 'joie' : choc ? 'joie' : 'clin',
    regard: f < I ? [0, 1] : [0, 0],
    paupiere: choc ? 2 : 0,
    joues: f >= I,
    roulis: f < I ? kf(f, [[0, -6], [I - 2, 5], [I, 0]]) : wobble(f, I, 8, 2.6, 5) - 3,
    tangage: f < I ? kf(f, [[0, 2], [I - 2, 8], [I, 3]]) : 3,
  };
}

const COULEURS_ECLATS = ['#FFC21A', JAUNE_CLAIR, '#FFF4DC', '#FFFFFF', '#FF9A3C'];

/** Éclats de blocs qui giclent du bouton à l'impact (t = images depuis l'impact). */
const Eclats: React.FC<{ t: number }> = ({ t }) => {
  if (t < 0 || t > 20) return null;
  const s = t / 30;
  return (
    <>
      {Array.from({ length: 20 }, (_, i) => {
        const cote = i % 2 ? 1 : -1;
        const v = 2.6 + random(`ev${i}`) * 3.4;
        const vy = 4 + random(`ey${i}`) * 5;
        const x = cote * (1.0 + random(`er${i}`) * 1.2 + v * s);
        const z = 0.6 + (random(`ez${i}`) - 0.3) * 1.2 + v * s * 0.3;
        const y = Math.max(0.05, TOUCHE_HAUT * 0.8 + vy * s - 16 * s * s);
        const taille = (0.09 + random(`et${i}`) * 0.11) * (1 - (t / 20) * 0.6);
        return (
          <Joint key={i} at={[x, y, z]} rot={[t * (20 + i * 3), t * (14 + i * 5), 0]}>
            <Box size={[taille, taille, taille]} color={COULEURS_ECLATS[i % COULEURS_ECLATS.length]} />
          </Joint>
        );
      })}
    </>
  );
};

// Cadrage : la scène est décalée de 45 px vers la gauche (bouton de x = 110 à x = 880 : hors de la colonne
// d'icônes de droite) et remontée : rien sous 75 % de la hauteur (zone couverte par l'interface des Shorts).
const CIBLE: V3 = [0.256, 2.65, 0];
const DISTANCE = 31;
const ELEVATION = (7 * Math.PI) / 180;
const CAM_FIN: Cam = { pos: [CIBLE[0], CIBLE[1] + DISTANCE * Math.sin(ELEVATION), DISTANCE * Math.cos(ELEVATION)], target: CIBLE, fov: 22 };
/** Plan du cyclo, et point du cyclo situé derrière le centre de la mascotte posée (vu de la caméra). */
const Z_FOND = -9;
const HALO: V3 = (() => {
  const c: V3 = [0, TOUCHE_HAUT + 0.75 * TAILLE, 0];
  const k = (c[2] - Z_FOND) / (CAM_FIN.pos[2] - c[2]);
  return [c[0] - (CAM_FIN.pos[0] - c[0]) * k, c[1] - (CAM_FIN.pos[1] - c[1]) * k, Z_FOND];
})();

export function camFin(f: number): Cam {
  const pousse = kf(f, [[0, 0], [FIN_IMPACT, 0.8, E.in], [FIN_DUREE, 1.3, E.out]]);
  const c: Cam = { ...CAM_FIN, pos: [CAM_FIN.pos[0], CAM_FIN.pos[1], CAM_FIN.pos[2] - pousse] };
  return shake(c, f, FIN_IMPACT, 0.07, 10, 10);
}

/** La scène 3D seule (à poser dans une composition 9:16). */
export const FinScene: React.FC<{ f: number; width: number; height: number }> = ({ f, width, height }) => {
  const e = etatFin(f);
  const t = f - FIN_IMPACT;
  // éclair blanc de 2 images à l'impact : le bouton « s'allume »
  const eclair = t === 0 ? 16 : t === 1 ? 9 : t > 1 ? 5 * Math.exp(-(t - 1) / 2.5) : 0;
  const centre: V3 = [0, e.y + 0.75 * TAILLE, 0];
  return (
    <Studio
      width={width}
      height={height}
      cam={camFin(f)}
      look={LOOK_NUIT}
      fond={FOND_NUIT}
      halo={HALO}
      sol="#1c2348"
      contreJour={5}
      lampe={{ at: [centre[0] - 2.2, centre[1] + 2.0, 3.6], intensite: 34, couleur: '#ffe6c2' }}
      centre={[0, 1.8, 0]}
      ombres={5}
    >
      <BoutonAbonne enfonce={e.enfonce} />
      <Mascotte
        f={f + 40}
        taille={TAILLE}
        hauteur={e.y / TAILLE}
        ecrase={e.ecrase}
        appui="bas"
        vie={false}
        expression={e.expression}
        regard={e.regard}
        paupiere={e.paupiere}
        joues={e.joues}
        rot={[e.tangage, -4, e.roulis]}
        luneDecal={[0, t < 0 ? kf(f, [[0, 0.1], [FIN_IMPACT, 0.9, E.in]]) : wobble(f, FIN_IMPACT, 0.9, 2.2, 4.5) + 0.9 * Math.exp(-t / 4), 0]}
      />
      <Eclats t={t} />
      {/* éclair chaud à l'impact, au ras du bouton */}
      <pointLight position={[0, 1.6, 2.6]} color="#fff2c8" intensity={eclair} decay={2} />
    </Studio>
  );
};

/** Fin de vidéo complète : scène 3D + « À DEMAIN ! » + éclair. Dessinée pour 1080 × 1920, mise à l'échelle. */
export const FinDeVideo: React.FC<{ f: number; width?: number }> = ({ f, width = 1080 }) => {
  const k = width / 1080;
  const height = Math.round(1920 * k);
  const t = f - FIN_IMPACT;
  // le texte jaillit à l'impact et se cale à l'image 12 (dépassement amorti), avec un petit roulis
  const pop = t < 0 ? 0 : kf(f, [[FIN_IMPACT, 0.2], [FIN_IMPACT + 2, 1.14, E.out], [FIN_TEXTE, 1, E.inOut]]) + wobble(f, FIN_TEXTE, 0.03, 3, 7);
  const roulis = t < 0 ? 0 : -3 + wobble(f, FIN_IMPACT, -6, 2.6, 6);
  const blanc = t === 0 ? 0.3 : t === 1 ? 0.12 : 0;
  const px = 14;
  return (
    <div style={{ position: 'relative', width, height, overflow: 'hidden', background: MARQUE.nuit }}>
      <FinScene f={f} width={width} height={height} />
      <div style={{ position: 'absolute', left: 0, top: 0, width: 1080, height: 1920, transform: `scale(${k})`, transformOrigin: '0 0', pointerEvents: 'none' }}>
        {/* centré sur x = 495 (comme le bouton), capitales de 98 px */}
        <div style={{ position: 'absolute', left: 495 - 500, width: 1000, top: 400, display: 'flex', justifyContent: 'center', transform: `scale(${pop}) rotate(${roulis}deg)`, transformOrigin: '50% 70%', opacity: t < 0 ? 0 : 1 }}>
          <Lettrage texte={[['À ', MARQUE.creme], ['DEMAIN', MARQUE.jaune], [' !', MARQUE.creme]]} px={px} contour={6} relief={7} couleurRelief={MARQUE.bleuSombre} reflet />
        </div>
        <div style={{ position: 'absolute', inset: 0, background: '#FFFFFF', opacity: blanc }} />
      </div>
    </div>
  );
};

/** La fin de vidéo comme composition 1080 × 1920 de 30 images. */
export const MarqueCFin: React.FC = () => <FinDeVideo f={useCurrentFrame()} />;
