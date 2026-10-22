import React, { useEffect, useMemo, useState } from 'react';
import * as THREE from 'three';
import { Img, continueRender, delayRender, random } from 'remotion';
import { Box, Joint } from '../../kit/rig';
import { Cam, shake, V3 } from '../../kit/camera';
import { pixelTexture, rnd } from '../../kit/textures';
import { E, bump, kf, wobbleCos } from '../../../anim/motion';
import { CubeCurieux, Expr, sansReflets } from './Mascotte';
import { MARQUE, PEAU_VIOLET } from './palette';
import { Studio } from './Studio';
import { GROS, PETIT, dansTexte, largeurTexte, pixelsTexte } from './lettres';

// IMAGE DE FIN (1 s = 30 images) : le Cube Curieux tombe du haut de l'écran et CLAQUE un gros bouton
// en blocs « ABONNE-TOI » (doré, texte nuit) ; le bouton s'allume un instant et RESTE enfoncé ; le coin
// du cube se remboîte (« clac »), il fait un clin d'œil ; « À DEMAIN ! » est le plus gros mot de l'image.
// La voix dit « À demain ! », l'impact (image 7) tombe sur le « clac ».
// Le tout se pose PAR-DESSUS la dernière image de la vidéo, floutée et assombrie en violet nuit
// (prop `fond`) ; sans image, le fond est le dégradé nuit de la marque.
// Tout est une fonction pure de l'image f (0 → 30).

export const FIN_DUREE = 30;
/** image de l'impact (à caler sur le « clac » du son) */
export const FIN_IMPACT = 7;
/** image où « À DEMAIN ! » apparaît (lisible 27 images) */
export const FIN_TEXTE = 3;

/** dimensions du capuchon du bouton, en pixels de texture (1 px = 1/16 bloc, comme la mascotte) */
const BW = 37, BH = 17, BD = 20;
const PXB = 1 / 16;
export const BOUTON = { l: BW * PXB, h: BH * PXB, p: BD * PXB, socle: 0.34, course: 0.12 };

/** vrai si le pixel (x, y) de la face avant est une lettre de « ABONNE- / TOI » (le tiret reste en fin de ligne) */
function estLettre(x: number, y: number): boolean {
  return (
    dansTexte(PETIT, 'ABONNE-', Math.round((BW - largeurTexte(PETIT, 'ABONNE-')) / 2), 3, x, y) ||
    dansTexte(PETIT, 'TOI', Math.round((BW - largeurTexte(PETIT, 'TOI')) / 2), 10, x, y)
  );
}

// couleurs de texture plus orangées que le jaune de marque : éclairées, elles ressortent jaune soleil (comme le sol du logo)
const OR = ['#F8B000', '#F3A900', '#FFB600'];
const fondOr = (cle: string, w: number, h: number) => (x: number, y: number) => {
  if (y === 0 || x === 0) return x === w - 1 || y === h - 1 ? OR[0] : '#FFC62E';
  if (y === h - 1 || x === w - 1) return '#DC9200';
  return OR[Math.floor(rnd(cle, x >> 1, y >> 1) * OR.length)];
};

type TexBouton = { avant: THREE.Texture; dessus: THREE.Texture; cote: THREE.Texture; socle: THREE.Texture };
let texBouton: TexBouton | null = null;
function texturesBouton(): TexBouton {
  if (!texBouton) {
    const fa = fondOr('bt:a', BW, BH);
    texBouton = {
      // lettres nuit gravées dans l'or (un pixel clair en bas à droite de chaque lettre : le bord de la gravure)
      avant: pixelTexture(BW, BH, (x, y) => (estLettre(x, y) ? MARQUE.nuit : estLettre(x - 1, y - 1) ? '#FFD45A' : fa(x, y))),
      dessus: pixelTexture(BW, BD, fondOr('bt:d', BW, BD)),
      cote: pixelTexture(BD, BH, fondOr('bt:c', BD, BH)),
      socle: pixelTexture(10, 4, (x, y) => (y === 0 ? '#8468FF' : ['#6444CC', '#6848D2', '#6040C6'][Math.floor(rnd('bt:s', x, y) * 3)])),
    };
  }
  return texBouton;
}

/**
 * Le bouton en blocs. Origine : centre du socle, en bas.
 * `etat` 0 → 1 : enfoncé (le capuchon descend de 12 % et y RESTE) ; `choc` : écrasement élastique du
 * capuchon à l'impact ; `eclair` 0 → 1 : tout le capuchon s'allume en crème (2 images).
 */
export const hauteurBouton = (etat: number, choc: number) => BOUTON.socle - BOUTON.course * BOUTON.h * etat + BOUTON.h * (1 - 0.26 * choc);
export const BoutonAbonne: React.FC<{ etat?: number; choc?: number; eclair?: number }> = ({ etat = 0, choc = 0, eclair = 0 }) => {
  const t = texturesBouton();
  const mats = useMemo(() => {
    // l'or a sa lumière propre (il reste doré dans une scène sombre) ; l'éclair la pousse d'un coup : l'or
    // vire au crème et prend un halo, les lettres nuit restent sombres, donc lisibles même pendant le flash
    const std = (map: THREE.Texture) => new THREE.MeshStandardMaterial({ map, emissive: '#ffffff', emissiveMap: map, emissiveIntensity: 0.3, roughness: 0.7, metalness: 0, envMap: sansReflets(), envMapIntensity: 0 });
    // ordre des faces d'un pavé three : +x, −x, +y, −y, +z (avant), −z
    return [std(t.cote), std(t.cote), std(t.dessus), std(t.dessus), std(t.avant), std(t.dessus)];
  }, [t]);
  for (const m of mats) m.emissiveIntensity = 0.3 + 1.5 * eclair;
  const sy = 1 - 0.26 * choc;
  const sxz = 1 / Math.sqrt(sy);
  return (
    <>
      <Box size={[BOUTON.l + 0.3, BOUTON.socle, BOUTON.p + 0.3]} at={[0, BOUTON.socle / 2, 0]} skin={t.socle} />
      <Joint at={[0, BOUTON.socle - BOUTON.course * BOUTON.h * etat, 0]} scale={[sxz, sy, sxz]}>
        <mesh position={[0, BOUTON.h / 2, 0]} material={mats} castShadow receiveShadow>
          <boxGeometry args={[BOUTON.l, BOUTON.h, BOUTON.p]} />
        </mesh>
      </Joint>
    </>
  );
};

// ——— chorégraphie ———
export type PoseFin = {
  /** hauteur des pieds au-dessus du capuchon */
  y: number;
  etire: number;
  expr: Expr;
  exprDe: Expr;
  transition: number;
  etat: number;
  choc: number;
  eclair: number;
  /** tout le groupe (bouton + cube) encaisse le coup */
  recul: number;
  /** 1 = le coin flotte, 0 = remboîté */
  coin: number;
  coinDecal: V3;
  penche: number;
};
export function poseFin(f: number): PoseFin {
  const I = FIN_IMPACT;
  const avant = f < I;
  // chute accélérée, puis un petit rebond de joie
  const y = avant ? kf(f, [[0, 2.4], [I, 0, E.inQuad]]) : 0.16 * bump(f, I + 5, I + 12);
  // étiré pendant la chute, écrasé à l'impact (−40 %), puis rebonds amortis
  const etire = avant ? kf(f, [[0, 1.12], [I - 1, 1.22]]) : 1 + wobbleCos(f, I, -0.4, 2.6, 6.5);
  const choc = avant ? 0 : Math.max(-0.25, wobbleCos(f, I, 1, 2.6, 7.5));
  const etat = avant ? 0 : 1;
  const eclair = avant ? 0 : f < I + 2 ? 1 : Math.max(0, 0.5 * (1 - (f - I - 2) / 4));
  const recul = avant ? 0 : wobbleCos(f, I, 0.16, 2.2, 6);
  // le coin traîne derrière pendant la chute, puis se remboîte (« clac ») 4 images après l'impact
  const coin = avant ? 1 : kf(f, [[I + 1, 1], [I + 5, 0, E.in]]);
  const coinDecal: V3 = avant ? [0.04, 0.2 + 0.05 * (I - f), 0] : [0, 0.35 * coin, 0];
  // surpris pendant la chute → joie à l'impact → clin d'œil (les sourcils glissent en 4 images)
  const etapes: [number, Expr][] = [[-99, 'surpris'], [I - 2, 'joie'], [I + 9, 'clin']];
  let n = 0;
  for (let i = 0; i < etapes.length; i++) if (f >= etapes[i][0]) n = i;
  const expr = etapes[n][1];
  const exprDe = etapes[Math.max(0, n - 1)][1];
  const transition = Math.min(1, (f - etapes[n][0]) / 4);
  const penche = avant ? -6 : wobbleCos(f, I, 5, 2.2, 6);
  return { y, etire, expr, exprDe, transition, etat, choc, eclair, recul, coin, coinDecal, penche };
}

/** le cube est un peu grossi par rapport au bouton (échelle trichée, pour que son visage se lise) */
const TAILLE_FIN = 1.3;
// cadrage 9:16 : groupe centré vers 46 % de la largeur (colonne d'icônes à droite) et 45 % de la hauteur
const CAM_FIN: Cam = { pos: [0.13, 2.91, 13.92], target: [0.13, 1.45, 0], fov: 25.8 };

/** Éclats : mini-cubes dorés et crème qui giclent du bouton à l'impact. */
const Eclats: React.FC<{ f: number }> = ({ f }) => {
  const t = (f - FIN_IMPACT) / 30;
  if (t < 0 || t > 0.6) return null;
  return (
    <>
      {Array.from({ length: 16 }, (_, i) => {
        const a = (i / 16) * Math.PI * 2 + random(`ec:a:${i}`) * 0.5;
        const v = 3.2 + random(`ec:v:${i}`) * 2.6;
        const vy = 3.5 + random(`ec:y:${i}`) * 3.5;
        const x = Math.cos(a) * (BOUTON.l / 2) * 0.9 + Math.cos(a) * v * t;
        const z = Math.sin(a) * (BOUTON.p / 2) * 0.9 + Math.sin(a) * v * t * 0.6;
        const y = BOUTON.socle + BOUTON.h * 0.8 + vy * t - 14 * t * t;
        const s = (0.1 + 0.08 * random(`ec:s:${i}`)) * (1 - t / 0.6);
        return (
          <Joint key={i} at={[x, y, z]} rot={[f * 23 + i * 40, f * 31 + i * 70, 0]}>
            <Box size={[s, s, s]} color={i % 3 === 0 ? MARQUE.creme : i % 3 === 1 ? MARQUE.jaune : MARQUE.violetClair} />
          </Joint>
        );
      })}
    </>
  );
};

// ——— « À DEMAIN ! » : une enseigne en lettres-blocs, DANS la scène (le cube passe devant en tombant) ———
const TEXTE_FIN = 'À DEMAIN !';
/** taille d'un pixel de lettre, en unités monde (l'enseigne fait ≈ 770 px de large sur 1080) */
const U_ENSEIGNE = 0.0436;
let enseigne: { tex: THREE.Texture; w: number; h: number } | null = null;
function textureEnseigne() {
  if (!enseigne) {
    const px = pixelsTexte(GROS, TEXTE_FIN);
    const L = largeurTexte(GROS, TEXTE_FIN);
    // 2 texels par pixel de lettre : contour nuit d'un texel, ombre nuit décalée de 2 texels (≈ 8 px à l'écran)
    const m = 2, haut = 3;
    const w = (L + 2 * m) * 2, h = (8 + haut + 2 * m) * 2;
    const plein = new Set(px.map(([x, y]) => `${x + m},${y + haut + m}`));
    const lettre = (tx: number, ty: number) => plein.has(`${tx >> 1},${ty >> 1}`);
    const tex = pixelTexture(w, h, (x, y) => {
      if (lettre(x, y)) return '#FFB400';
      for (let dy = -1; dy <= 3; dy++) for (let dx = -1; dx <= 3; dx++) if (lettre(x - dx, y - dy)) return '#120A30';
      return null;
    });
    enseigne = { tex, w: w / 2, h: h / 2 };
  }
  return enseigne;
}
const Enseigne: React.FC<{ at: V3; echelle: number }> = ({ at, echelle }) => {
  const e = textureEnseigne();
  // couleur « plus que blanche » : après la courbe de tons, l'or ressort jaune soleil et prend un léger halo
  const mat = useMemo(() => new THREE.MeshBasicMaterial({ map: e.tex, transparent: true, alphaTest: 0.5, fog: false, color: new THREE.Color(1.5, 1.5, 1.5) }), [e]);
  if (echelle <= 0) return null;
  return (
    <mesh position={at} rotation={[0, 0, (3 * Math.PI) / 180]} scale={echelle} material={mat}>
      <planeGeometry args={[e.w * U_ENSEIGNE, e.h * U_ENSEIGNE]} />
    </mesh>
  );
};

// ——— le fond : la dernière image de la vidéo, floutée et assombrie en violet nuit ———
const fonds = new Map<string, THREE.Texture>();
function useFond(src?: string): THREE.Texture | null {
  const [, maj] = useState(0);
  const [handle] = useState<number | null>(() => (src && !fonds.has(src) ? delayRender('Image de fin : chargement du fond') : null));
  useEffect(() => {
    if (!src || handle === null) return;
    const img = new Image();
    img.onload = () => {
      const c = document.createElement('canvas');
      c.width = 540;
      c.height = 960;
      const ctx = c.getContext('2d')!;
      ctx.filter = 'blur(5px)';
      ctx.drawImage(img, -12, -12, c.width + 24, c.height + 24);
      ctx.filter = 'none';
      // il reste environ 35 % de l'image, le reste est le violet nuit de la marque
      ctx.globalAlpha = 0.62;
      ctx.fillStyle = '#1B0F45';
      ctx.fillRect(0, 0, c.width, c.height);
      const t = new THREE.CanvasTexture(c);
      t.colorSpace = THREE.SRGBColorSpace;
      fonds.set(src, t);
      maj((n) => n + 1);
      continueRender(handle);
    };
    img.onerror = () => continueRender(handle);
    img.src = src;
  }, [src, handle]);
  return src ? fonds.get(src) ?? null : null;
}

/** Plan tendu au fond du champ de la caméra (il la suit : l'image reste fixe à l'écran). */
const Decor: React.FC<{ cam: Cam; aspect: number; tex: THREE.Texture }> = ({ cam, aspect, tex }) => {
  const D = 60;
  const mat = useMemo(() => new THREE.MeshBasicMaterial({ map: tex, fog: false }), [tex]);
  const o = new THREE.Vector3(...cam.pos), c = new THREE.Vector3(...cam.target);
  const q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(o, c, new THREE.Vector3(0, 1, 0)));
  const p = c.clone().sub(o).normalize().multiplyScalar(D).add(o);
  const h = 2 * D * Math.tan((cam.fov * Math.PI) / 360) * 1.01;
  return (
    <mesh position={[p.x, p.y, p.z]} quaternion={q} material={mat}>
      <planeGeometry args={[h * aspect, h]} />
    </mesh>
  );
};

/**
 * L'image de fin complète (tout est dans la scène 3D, texte compris). `f` = 0 → FIN_DUREE. Se rend à n'importe quelle taille 9:16
 * (dessinée pour 1080 × 1920). `fond` = adresse de la dernière image de la vidéo (staticFile…).
 * `fondu` : les 3 premières images fondent depuis cette image nette (pour enchaîner sans coupe).
 */
export const ImageDeFin: React.FC<{ f: number; width: number; height: number; fond?: string; fondu?: boolean }> = ({ f, width, height, fond, fondu = false }) => {
  const tex = useFond(fond);
  const p = poseFin(f);
  const cam = shake(CAM_FIN, f, FIN_IMPACT, 0.06, 10, 9);
  const dessus = hauteurBouton(p.etat, p.choc);
  // « À DEMAIN ! » : le mot que dit la voix, le plus gros de l'image ; il jaillit dès l'image 3 et sursaute à l'impact
  const ech = f < FIN_TEXTE ? 0 : kf(f, [[FIN_TEXTE, 0.3], [FIN_TEXTE + 5, 1, E.outBack]]) + wobbleCos(f, FIN_IMPACT, 0.07, 3, 6);
  if (fond && !tex) return <div style={{ width, height, background: MARQUE.nuit }} />;
  return (
    <div style={{ position: 'relative', width, height, overflow: 'hidden' }}>
      <Studio width={width} height={height} cam={cam} ambiance="nuit" sol={false} shadowSize={5} shadowCenter={[0, 1.4, 0]} bloom={0.4} vignette={0.4}>
        {tex ? <Decor cam={cam} aspect={width / height} tex={tex} /> : null}
        <Enseigne at={[0, 4.02, -1.2]} echelle={ech} />
        <Joint at={[0, -p.recul, 0]}>
          <BoutonAbonne etat={p.etat} choc={p.choc} eclair={p.eclair} />
          <CubeCurieux
            f={f}
            vie={false}
            at={[0, dessus + p.y, 0.02]}
            taille={TAILLE_FIN}
            rot={[0, 8, p.penche]}
            expr={p.expr}
            exprDe={p.exprDe}
            transition={p.transition}
            etire={p.etire}
            coin={p.coin}
            coinDecal={p.coinDecal}
            regard={f < FIN_IMPACT ? [0, 1] : [0, 0]}
            peau={PEAU_VIOLET}
          />
          <Eclats f={f} />
        </Joint>
      </Studio>
      {fond && fondu && f < 3 ? <Img src={fond} style={{ position: 'absolute', left: 0, top: 0, width, height, opacity: 1 - f / 3 }} /> : null}
    </div>
  );
};
