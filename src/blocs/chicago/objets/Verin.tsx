import React, { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import type { V3 } from '../../kit/camera';
import { hash2 } from '../../kit/noise';
import { pixelTexture } from '../../kit/textures';
import { memoTex } from '../../parachute/objets/outils';

// VÉRINS À VIS DE 1860, CALES DE BOIS EN CROIX, POUTRES (vidéo 8, Chicago).
// Tout est instancié : un vérin = 4 pièces de fonte + 8 filets de vis + 1 barre ; une image ne réécrit que les
// matrices (aucune géométrie reconstruite). Origine d'un vérin = centre du dessous de l'embase, sur son appui.

/** Cotes du vérin (contrat). */
export const VERIN = {
  /** largeur du fût de fonte */
  largeur: 0.36,
  /** hauteur fermée (sortie 0), tête comprise */
  fermee: 0.55,
  /** course de la vis (sortie 1) */
  course: 0.6,
  /** longueur de la barre de manœuvre */
  barre: 1.4,
  /** hauteur de la tête percée */
  tete: 0.13,
} as const;

/**
 * Prise de la main sur la barre : à `rayon` (0,65) de l'axe, à la hauteur du centre de la tête.
 * `point(tour, sortie)` donne le point de prise en coordonnées du vérin (barre le long de +X à tour = 0, tourne
 * dans le sens trigonométrique vu de dessus : +X vers −Z).
 */
export const PRISE_BARRE = {
  rayon: 0.65,
  /** hauteur du centre de la tête à sortie 0 */
  y0: VERIN.fermee - VERIN.tete / 2,
  course: VERIN.course,
  point(tour: number, sortie: number): V3 {
    return [Math.cos(tour) * 0.65, VERIN.fermee - VERIN.tete / 2 + VERIN.course * clamp01(sortie), -Math.sin(tour) * 0.65];
  },
};

/** Hauteur du dessus de la tête (là où porte la poutre) pour une sortie donnée. */
export const hautVerin = (sortie: number) => VERIN.fermee + VERIN.course * clamp01(sortie);

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const hexRGB = (r: number, g: number, b: number) => '#' + [r, g, b].map((n) => Math.round(Math.max(0, Math.min(255, n))).toString(16).padStart(2, '0')).join('');

// ——— textures ———
const texFonte = () =>
  memoTex('chi:fonte', () => {
    const t = pixelTexture(16, 16, (x, y) => {
      let v = 0.86 + 0.14 * hash2(x >> 1, y >> 1, 3101);
      if (hash2(x, y, 3102) > 0.92) v *= 0.72;
      if (hash2(x, y, 3103) > 0.95) v = Math.min(1, v * 1.25);
      // rouille en traînées
      const r = hash2(x >> 2, y >> 3, 3104) > 0.86 && hash2(x, y, 3105) > 0.55 ? 1 : 0;
      const g = Math.round(v * 255);
      return hexRGB(Math.round(g * (r ? 1.08 : 1)), Math.round(g * (r ? 0.9 : 1)), Math.round(g * (r ? 0.8 : 1)));
    });
    return t;
  });
const texTete = () =>
  memoTex('chi:tete', () =>
    pixelTexture(16, 16, (x, y) => {
      // un trou carré par face (la barre passe dedans), arêtes usées claires
      if (x >= 6 && x <= 9 && y >= 5 && y <= 10) return x === 6 || y === 5 ? '#0c0b0a' : '#1a1816';
      if (y <= 1 || y >= 14) return '#d6d2ca';
      const v = Math.round(170 + 40 * hash2(x, y, 3111));
      return '#' + [v, v - 4, v - 10].map((n) => n.toString(16).padStart(2, '0')).join('');
    }),
  );
const texVis = () =>
  memoTex('chi:vis', () =>
    pixelTexture(16, 16, (x, y) => {
      const v = (y + (x >> 2)) % 4 === 0 ? 120 : (y + (x >> 2)) % 4 === 1 ? 235 : 190 + 20 * hash2(x, y, 3116);
      return hexRGB(v, v - 3, v - 8);
    }),
  );
const texBois = () =>
  memoTex('chi:bois', () => {
    const t = pixelTexture(16, 16, (x, y) => {
      // fil du bois le long de U (x) ; lignes de cerne irrégulières, nœud
      const ligne = (y + Math.floor(2 * Math.sin(x * 0.45 + y))) % 4 === 0;
      let v = 0.8 + 0.16 * hash2(x >> 2, y, 3121);
      if (ligne) v *= 0.8;
      const dn = Math.hypot(x - 11, (y - 9) * 1.6);
      if (dn < 2.2) v *= dn < 1.2 ? 0.55 : 0.75;
      if (y === 0 || y === 15) v *= 0.82;
      const g = Math.round(Math.min(1, v) * 255);
      return '#' + [g, g, g].map((n) => n.toString(16).padStart(2, '0')).join('');
    });
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    return t;
  });

const matsLot = new Map<string, THREE.MeshStandardMaterial>();
function matLot(nom: string, t: THREE.Texture, rugosite: number, metal: number): THREE.MeshStandardMaterial {
  let m = matsLot.get(nom);
  if (!m) matsLot.set(nom, (m = new THREE.MeshStandardMaterial({ map: t, roughness: rugosite, metalness: metal, envMapIntensity: 0.45 })));
  return m;
}
export const matFonte = () => matLot('fonte', texFonte(), 0.62, 0.45);
export const matBois = () => matLot('bois', texBois(), 0.92, 0);
const matTete = () => matLot('tete', texTete(), 0.5, 0.5);
const matVis = () => matLot('vis', texVis(), 0.35, 0.7);
const matBarre = () => matLot('barre', texFonte(), 0.55, 0.55);

const cube = new THREE.BoxGeometry(1, 1, 1);

// ——— lot de vérins instanciés ———
export type ItemVerin = {
  /** centre du dessous de l'embase (monde ou repère parent) */
  at: V3;
  /** lacet du vérin, en radians */
  lacet?: number;
  /** angle de la tête et de la barre, en radians */
  tour: number;
  /** sortie de la vis, 0 → 1 */
  sortie: number;
  barre?: boolean;
  /** caché (pour garder la capacité du lot) */
  cache?: boolean;
};

type Lot = { fonte: THREE.InstancedMesh; tete: THREE.InstancedMesh; vis: THREE.InstancedMesh; barre: THREE.InstancedMesh };
const NF = 8; // filets par vis
const PAS_FILET = VERIN.course / NF;

function nouveau(geo: THREE.BufferGeometry, m: THREE.Material, n: number, ombre: boolean) {
  const im = new THREE.InstancedMesh(geo, m, Math.max(1, n));
  im.castShadow = ombre;
  im.receiveShadow = true;
  im.frustumCulled = false;
  im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  return im;
}
function creerLot(n: number, ombre: boolean): Lot {
  const l = { fonte: nouveau(cube, matFonte(), n * 3, ombre), tete: nouveau(cube, matTete(), n, ombre), vis: nouveau(cube, matVis(), n * NF, ombre), barre: nouveau(cube, matBarre(), n, ombre) };
  // teintes : fonte plus ou moins rouillée, une par vérin
  const c = new THREE.Color();
  for (let i = 0; i < n; i++) {
    const k = hash2(i, 7, 3131);
    c.set(k < 0.33 ? '#47423d' : k < 0.66 ? '#3e3b38' : '#4d4440');
    for (let p = 0; p < 3; p++) l.fonte.setColorAt(i * 3 + p, c);
    c.set(k < 0.5 ? '#6a6660' : '#5e5a55');
    l.tete.setColorAt(i, c);
    c.set('#77746d');
    for (let p = 0; p < NF; p++) l.vis.setColorAt(i * NF + p, c);
    c.set(k < 0.5 ? '#34302c' : '#5a4430');
    l.barre.setColorAt(i, c);
  }
  return l;
}

const M = new THREE.Matrix4(), MB = new THREE.Matrix4(), ML = new THREE.Matrix4();
const P = new THREE.Vector3(), S = new THREE.Vector3(), Q = new THREE.Quaternion(), EY = new THREE.Euler();
const ZERO = new THREE.Matrix4().makeScale(0, 0, 0);

function piece(base: THREE.Matrix4, cx: number, cy: number, cz: number, sx: number, sy: number, sz: number, rot: number, out: THREE.InstancedMesh, idx: number) {
  EY.set(0, rot, 0);
  Q.setFromEuler(EY);
  P.set(cx, cy, cz);
  S.set(sx, sy, sz);
  ML.compose(P, Q, S);
  M.multiplyMatrices(base, ML);
  out.setMatrixAt(idx, M);
}

function ecrire(l: Lot, items: ItemVerin[]) {
  items.forEach((it, i) => {
    if (it.cache) {
      for (let p = 0; p < 3; p++) l.fonte.setMatrixAt(i * 3 + p, ZERO);
      l.tete.setMatrixAt(i, ZERO);
      for (let p = 0; p < NF; p++) l.vis.setMatrixAt(i * NF + p, ZERO);
      l.barre.setMatrixAt(i, ZERO);
      return;
    }
    const s = clamp01(it.sortie);
    EY.set(0, it.lacet ?? 0, 0);
    Q.setFromEuler(EY);
    P.set(it.at[0], it.at[1], it.at[2]);
    S.set(1, 1, 1);
    MB.compose(P, Q, S);
    // embase, fût bas, collet
    piece(MB, 0, 0.03, 0, 0.44, 0.06, 0.44, 0, l.fonte, i * 3);
    piece(MB, 0, 0.17, 0, VERIN.largeur, 0.22, VERIN.largeur, 0, l.fonte, i * 3 + 1);
    piece(MB, 0, 0.35, 0, 0.28, 0.14, 0.28, 0, l.fonte, i * 3 + 2);
    const yTete = 0.42 + VERIN.course * s; // dessous de la tête
    piece(MB, 0, yTete + VERIN.tete / 2, 0, 0.22, VERIN.tete, 0.22, it.tour, l.tete, i);
    // filets : attachés à la tête, cachés dans le fût quand ils descendent dessous
    for (let k = 0; k < NF; k++) {
      const y1 = yTete - k * PAS_FILET, y0 = y1 - PAS_FILET;
      if (y0 < 0.3) l.vis.setMatrixAt(i * NF + k, ZERO);
      else piece(MB, 0, (y0 + y1) / 2, 0, k % 2 ? 0.1 : 0.12, PAS_FILET, k % 2 ? 0.1 : 0.12, it.tour + k * 0.4, l.vis, i * NF + k);
    }
    if (it.barre === false) l.barre.setMatrixAt(i, ZERO);
    else {
      // barre le long de +X (de −0,12 à 1,28), tournée de `tour`
      EY.set(0, it.tour, 0);
      Q.setFromEuler(EY);
      P.set(0, yTete + VERIN.tete / 2, 0);
      S.set(1, 1, 1);
      ML.compose(P, Q, S);
      M.multiplyMatrices(MB, ML);
      ML.compose(P.set(VERIN.barre / 2 - 0.12, 0, 0), Q.identity(), S.set(VERIN.barre, 0.045, 0.045));
      M.multiply(ML);
      l.barre.setMatrixAt(i, M);
    }
  });
  for (const im of [l.fonte, l.tete, l.vis, l.barre]) {
    im.instanceMatrix.needsUpdate = true;
    if (im.instanceColor) im.instanceColor.needsUpdate = true;
  }
}

/** Lot de vérins instanciés (capacité = items.length ; garder la même longueur d'une image à l'autre). */
export const LotVerins: React.FC<{ items: ItemVerin[]; ombre?: boolean }> = ({ items, ombre = true }) => {
  const n = items.length;
  const lot = useMemo(() => creerLot(n, ombre), [n, ombre]);
  useEffect(() => () => [lot.fonte, lot.tete, lot.vis, lot.barre].forEach((m) => m.dispose()), [lot]);
  ecrire(lot, items);
  return (
    <group>
      <primitive object={lot.fonte} />
      <primitive object={lot.tete} />
      <primitive object={lot.vis} />
      <primitive object={lot.barre} />
    </group>
  );
};

/** Un vérin seul. `position` = centre du dessous de l'embase ; `lacet` en degrés. */
export const Verin: React.FC<{ position?: V3; lacet?: number; tour?: number; sortie?: number; barre?: boolean }> = ({ position = [0, 0, 0], lacet = 0, tour = 0, sortie = 0, barre = true }) => (
  <LotVerins items={[{ at: position, lacet: (lacet * Math.PI) / 180, tour, sortie, barre }]} />
);

/**
 * Rangée de `n` vérins espacés de `pas` le long de +X (repère de la rangée), premier vérin à `position`.
 * `tour`, `sortie` : un nombre pour tous, ou une fonction du rang i (petits décalages).
 */
export const RangeeVerins: React.FC<{
  n: number;
  pas: number;
  tour: number | ((i: number) => number);
  sortie: number | ((i: number) => number);
  position?: V3;
  /** lacet de la rangée, en degrés */
  lacet?: number;
  barre?: boolean;
  ombre?: boolean;
}> = ({ n, pas, tour, sortie, position = [0, 0, 0], lacet = 0, barre = true, ombre = true }) => {
  const a = (lacet * Math.PI) / 180;
  const items: ItemVerin[] = Array.from({ length: n }, (_, i) => ({
    at: [position[0] + Math.cos(a) * pas * i, position[1], position[2] - Math.sin(a) * pas * i],
    lacet: a,
    tour: typeof tour === 'function' ? tour(i) : tour,
    sortie: typeof sortie === 'function' ? sortie(i) : sortie,
    barre,
  }));
  return <LotVerins items={items} ombre={ombre} />;
};

// ——— bois : cales et poutres ———
export type ItemBois = { centre: V3; taille: V3; lacet?: number; ton?: number; cache?: boolean };

function creerBois(n: number, ombre: boolean) {
  const im = nouveau(cube, matBois(), n, ombre);
  const c = new THREE.Color();
  for (let i = 0; i < n; i++) {
    const k = hash2(i, 3, 3141), k2 = hash2(i, 5, 3142);
    // chêne grisé, quelques pièces neuves plus blondes
    c.set(k2 > 0.82 ? '#a07c52' : k < 0.33 ? '#6e5640' : k < 0.66 ? '#7c6044' : '#66503c');
    im.setColorAt(i, c);
  }
  return im;
}

/** Lot de pièces de bois instanciées (capacité fixe = items.length). */
export const LotBois: React.FC<{ items: ItemBois[]; ombre?: boolean }> = ({ items, ombre = true }) => {
  const n = items.length;
  const im = useMemo(() => creerBois(n, ombre), [n, ombre]);
  useEffect(() => () => im.dispose(), [im]);
  items.forEach((it, i) => {
    if (it.cache) return im.setMatrixAt(i, ZERO);
    EY.set(0, it.lacet ?? 0, 0);
    Q.setFromEuler(EY);
    P.set(it.centre[0], it.centre[1], it.centre[2]);
    S.set(it.taille[0], it.taille[1], it.taille[2]);
    M.compose(P, Q, S);
    im.setMatrixAt(i, M);
  });
  im.instanceMatrix.needsUpdate = true;
  return <primitive object={im} />;
};

/** Épaisseur d'un lit de cales. */
export const LIT_CALE = 0.15;

/**
 * Pièces d'une pile de cales en croix : lits de `pieces` madriers de 0,15, alternés X / Z, sur un carré de
 * `largeur`. Seuls les lits entiers sous `hauteur` existent ; le dernier arrivé glisse en place (petit effet).
 * Capacité constante = `max` lits.
 */
export function piecesCalage(o: { position: V3; hauteur: number; largeur?: number; pieces?: number; lacet?: number; max?: number; graine?: number }): ItemBois[] {
  const { position: p, hauteur, largeur = 0.9, pieces = 3, lacet = 0, max = 12, graine = 0 } = o;
  const a = (lacet * Math.PI) / 180;
  const out: ItemBois[] = [];
  const lits = Math.floor(hauteur / LIT_CALE + 1e-4);
  for (let k = 0; k < max; k++) {
    const visible = k < lits;
    const g = visible ? clamp01((hauteur - (k + 1) * LIT_CALE) / 0.05 + 0.2) : 0;
    const glisse = k === lits - 1 ? (1 - g) * 0.45 : 0;
    const enX = k % 2 === 0;
    for (let j = 0; j < pieces; j++) {
      const off = pieces === 1 ? 0 : -largeur / 2 + 0.08 + (j * (largeur - 0.16)) / (pieces - 1);
      const jit = (hash2(k, j, 3151 + graine) - 0.5) * 0.08;
      // repère de la pile : lit pair le long de X, lit impair le long de Z
      const lx = enX ? jit + glisse : off;
      const lz = enX ? off : jit + glisse;
      out.push({
        centre: [p[0] + Math.cos(a) * lx + Math.sin(a) * lz, p[1] + LIT_CALE * (k + 0.5), p[2] - Math.sin(a) * lx + Math.cos(a) * lz],
        taille: [largeur + 0.1 * hash2(k, j, 3152 + graine), LIT_CALE * 0.97, LIT_CALE],
        lacet: a + (enX ? 0 : Math.PI / 2) + (hash2(k, j, 3153 + graine) - 0.5) * 0.06,
        cache: !visible,
      });
    }
  }
  return out;
}

/** Pile de cales de bois en croix ; `position` = centre du pied ; `hauteur` réglable (lits de 0,15). */
export const Calage: React.FC<{ position?: V3; hauteur: number; largeur?: number; pieces?: number; lacet?: number; max?: number; graine?: number }> = (props) => (
  <LotBois items={piecesCalage({ position: [0, 0, 0], ...props })} />
);

/** Pièces d'une poutre de section `section`, découpée en tronçons de 2,5 m au plus (joints visibles). */
export function piecesPoutre(o: { position: V3; longueur: number; lacet?: number; section?: number }): ItemBois[] {
  const { position: p, longueur, lacet = 0, section = 0.3 } = o;
  const a = (lacet * Math.PI) / 180;
  const n = Math.max(1, Math.ceil(longueur / 2.5));
  const l = longueur / n;
  return Array.from({ length: n }, (_, i) => {
    const x = -longueur / 2 + l * (i + 0.5);
    return { centre: [p[0] + Math.cos(a) * x, p[1] + section / 2, p[2] - Math.sin(a) * x] as V3, taille: [l - 0.012, section, section] as V3, lacet: a };
  });
}

/** Poutre de bois 0,3 × 0,3 le long de X ; `position` = centre de sa face du DESSOUS ; `lacet` en degrés. */
export const Poutre: React.FC<{ position?: V3; longueur: number; lacet?: number; section?: number }> = ({ position = [0, 0, 0], ...o }) => (
  <LotBois items={piecesPoutre({ position, ...o })} />
);
