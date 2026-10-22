import React from 'react';
import * as THREE from 'three';
import type { V3 } from '../../../kit/camera';
import { VoxelWorld } from '../../../kit/World';
import { B, tintCalcaire, nuanceCalcaire } from '../../../kit/voxel';
import { Boites, corde, Cube, fusionnerCubes, geoNappe, GrillePeinte, h, hash2, LotCubes, lerp, lisse, matCubes, matMouille, memo, Nappe, tire, vnoise, clamp } from './commun';
import type { Boite } from './commun';

// JETÉE D'UN VIEUX PORT MÉDITERRANÉEN (S04), 1 unité = 1 m. Mur de quai en pierre de taille (face au sud, plan z = 0,
// le bassin vers +z), quai pavé à y = 1,5, maisons colorées au fond du quai ; échelle de fer rouillée (x = JETEE.echelle),
// échelle de marée graduée peinte (x = JETEE.regle) ; barque « pointu » amarrée à une bitte : quand l'eau baisse, la
// corde se tend et la barque finit pendue par le nez. `niveau` (m, 0 → −8) : l'eau descend, la pierre mouillée, les
// algues (qui retombent contre le mur), les moules, les coquillages et les flaques de l'enrochement se découvrent.

export const JETEE = {
  /** dessus du quai (m) */
  quai: 1.5,
  /** pied du mur, fond du port */
  fond: -9.5,
  /** échelle de fer (axe x) et règle graduée (axe x) */
  echelle: 1.4,
  regle: 2.5,
  /** bitte d'amarrage de la barque (sommet de la corde) */
  bitte: [0, 2.0, -0.55] as V3,
  /** barque : centre quand elle flotte (x, z), longueur de la corde */
  barque: { x: -2.6, z: 1.35, corde: 4.4 },
};

// ——— Mur et quai (grille de 0,5 m) ———
const C = 0.5;
const O: V3 = [-30, -10.5, -14];
const NX = 88, NY = 24, NZ = 29;
const yMonde = (j: number) => O[1] + (j + 0.5) * C;
const grilleMur = memo(() => {
  const g = new GrillePeinte(NX, NY, NZ);
  // mur plein sur 2 m d'épaisseur, quai pavé de 1,5 m d'épaisseur, chaperon qui déborde d'une demi-cellule
  g.boite(0, 0, 24, NX - 1, NY - 2, 27, B.calcaire);
  g.boite(0, NY - 4, 0, NX - 1, NY - 2, 23, B.calcaireMoyen);
  g.boite(0, NY - 1, 0, NX - 1, NY - 1, 25, B.calcaireMoyen);
  g.boite(0, NY - 1, 26, NX - 1, NY - 1, 28, B.calcaireClair);
  // quelques pierres creusées ou en saillie sous l'eau (relief du vieux mur)
  for (let i = 0; i < 70; i++) {
    const x = Math.floor(hash2(i, 1, 41) * NX), y = 1 + Math.floor(hash2(i, 2, 41) * 18);
    if (Math.abs(O[0] + x * C - JETEE.echelle) < 0.8 || Math.abs(O[0] + x * C - JETEE.regle) < 0.6) continue;
    if (hash2(i, 3, 41) < 0.5) g.pose(x, y, 27, 0);
    else g.pose(x, y, 28, B.calcaire);
  }
  return g;
});
/** pierre sèche au-dessus de l'eau, bande noire de marée, film d'algues, puis pierre sombre et verdâtre */
const tintMur = (x: number, y: number, z: number, id: number) => {
  const yw = yMonde(y);
  const base = id === B.calcaireMoyen ? 0.92 + 0.08 * vnoise(x / 5, z / 5, 3) : tintCalcaire(x, y, z);
  if (yw > 0.45) return base;
  if (yw > -0.05) return base * 0.5;
  return base * (yw > -3 ? 0.6 : 0.5) * (0.92 + 0.12 * vnoise(x / 3, y / 3, 7));
};
const nuanceMur = (x: number, y: number, z: number, id: number): readonly [number, number, number] => {
  const yw = yMonde(y);
  if (yw > 0.45) return id === B.calcaire ? nuanceCalcaire(x, y, z) : [1, 1, 1];
  if (yw > -0.05) return [0.86, 0.86, 0.8];
  const vert = yw > -3.2 ? 1 : 0.6;
  return [0.78 + 0.05 * (1 - vert), 0.95 + 0.06 * vert, 0.7 + 0.08 * (1 - vert)];
};

// ——— Fond du port et enrochement au pied du mur (grille de 0,5 m) ———
const OF: V3 = [-30, -10.5, 0];
const grilleFond = memo(() => {
  const g = new GrillePeinte(NX, 10, 44);
  for (let k = 0; k < 44; k++)
    for (let i = 0; i < NX; i++) {
      const x = OF[0] + (i + 0.5) * C, z = OF[2] + (k + 0.5) * C;
      // enrochement : blocs entassés contre le mur jusqu'à ≈ −6,5, puis sable et galets
      const tas = 3.3 * Math.exp(-z / 2.4) * (0.75 + 0.35 * vnoise(x / 1.6, z / 1.6, 5));
      const haut = Math.min(9, Math.max(1, Math.round((1 + tas) / C)));
      for (let j = 0; j < haut; j++) {
        const roc = j >= 2;
        g.pose(i, j, k, roc ? (hash2(i >> 1, j, 77 + k) < 0.5 ? B.roche : B.calcaire) : hash2(i, k, 9) < 0.18 ? B.stones : B.sand);
      }
    }
  return g;
});
const tintFond = (x: number, y: number, z: number, id: number) => (id === B.sand ? 0.7 : 0.55) * (0.85 + 0.25 * hash2(x >> 1, z >> 1, y));
const nuanceFond = (_x: number, _y: number, _z: number, id: number): readonly [number, number, number] => (id === B.sand ? [0.92, 0.95, 0.9] : [0.82, 0.95, 0.78]);
/** flaques laissées dans les creux de l'enrochement (centre x, z, demi-tailles, y) */
const FLAQUES: [number, number, number, number, number][] = [
  [-3.6, 2.6, 0.7, 0.5, -7.35],
  [3.4, 2.2, 0.55, 0.45, -6.85],
  [0.6, 3.6, 0.8, 0.5, -7.9],
  [-6.6, 3.1, 0.6, 0.4, -7.6],
];

// ——— Maisons du quai (grille peinte de 0,5 m) ———
const OM: V3 = [-30, 1.5, -16];
const MAISONS = [
  { x0: -30, x1: -23.5, h: 10, mur: '#d9a35a', vol: '#2f6a8f', toit: 1 },
  { x0: -23.5, x1: -18, h: 12.5, mur: '#e9d6b0', vol: '#3d7f5a', toit: 0 },
  { x0: -18, x1: -12.5, h: 9, mur: '#d98b6e', vol: '#2a5f9e', toit: 1 },
  { x0: -12.5, x1: -6, h: 11.5, mur: '#e8c45e', vol: '#356a8a', toit: 0 },
  { x0: -6, x1: 0, h: 8.5, mur: '#e3e0d4', vol: '#2c74b4', toit: 1 },
  { x0: 0, x1: 6.5, h: 12, mur: '#cf7d5a', vol: '#3f7d55', toit: 0 },
  { x0: 6.5, x1: 14, h: 10, mur: '#e6b98a', vol: '#2a5f9e', toit: 1 },
];
const grilleMaisons = memo(() => {
  const g = new GrillePeinte(NX, 30, 16);
  MAISONS.forEach((m, n) => {
    const i0 = Math.round((m.x0 - OM[0]) / C), i1 = Math.round((m.x1 - OM[0]) / C) - 1;
    const hj = Math.round(m.h / C);
    const fond = 2, face = 15 - (n % 2); // façades décalées d'une demi-cellule
    g.boite(i0, 0, fond, i1, hj - 1, face, B.snow, (x, y) => {
      // soubassement plus sombre, chaînes d'angle claires
      if (y < 2) return '#9c8a72';
      if (x === i0 || x === i1) return '#efe4cc';
      const v = 0.94 + 0.08 * hash2(x >> 2, y >> 2, n);
      const c = new THREE.Color(m.mur).multiplyScalar(v);
      return '#' + c.getHexString();
    });
    // fenêtres à volets, une rangée par étage (3 m), porte au rez-de-chaussée
    const larg = i1 - i0 + 1;
    const nf = Math.max(2, Math.floor(larg / 4.5));
    for (let et = 0; et * 6 + 3 < hj - 3; et++) {
      const yb = et * 6 + (et === 0 ? 0 : 2);
      for (let w = 0; w < nf; w++) {
        const xc = i0 + Math.round(((w + 0.5) * larg) / nf) - 1;
        if (et === 0 && w === 0) {
          g.boite(xc, 0, face, xc + 1, 4, face, B.snow, '#5a3b26'); // porte de bois
          continue;
        }
        const hf = et === 0 ? 3 : 4;
        g.boite(xc, yb, face, xc + 1, yb + hf - 1, face, B.snow, '#24262e');
        g.boite(xc - 1, yb, face + 1 > 15 ? face : face, xc - 1, yb + hf - 1, face, B.snow, m.vol);
        g.boite(xc + 2, yb, face, xc + 2, yb + hf - 1, face, B.snow, m.vol);
        if (yb > 0) g.boite(xc - 1, yb - 1, face, xc + 2, yb - 1, face, B.snow, '#f2ece0');
      }
    }
    // toit de tuiles en gradins (pente vers la façade), génoise claire
    g.boite(i0, hj, fond, i1, hj, face, B.snow, '#f0e6d2');
    for (let s = 0; s < 4; s++) g.boite(i0, hj + 1 + s, fond + s * (m.toit ? 3 : 2), i1, hj + 1 + s, face - s * (m.toit ? 3 : 2), B.snow, s % 2 ? '#b5532f' : '#c4623a');
  });
  return g;
});

// ——— Objets fixes : échelle de fer, règle graduée, bittes, moules, coquillages, filets, caisses ———
const lotEchelle = memo(() => {
  const cubes: Cube[] = [];
  const x = JETEE.echelle;
  const rouille = (y: number) => (y < -0.1 ? (y < -3 ? '#3e3a2a' : '#4d3d26') : hash2(Math.round(y * 10), 1, 5) < 0.3 ? '#9a5232' : '#7c3d22');
  for (const s of [-1, 1]) {
    for (let y = JETEE.fond; y < JETEE.quai + 0.9; y += 0.25) cubes.push({ p: [x + s * 0.24, y + 0.125, 0.2], s: [0.06, 0.26, 0.06], c: rouille(y) });
    // crosses au-dessus du quai qui reviennent vers le sol (main courante)
    for (let t = 0; t < 6; t++) cubes.push({ p: [x + s * 0.24, JETEE.quai + 0.95, 0.2 - t * 0.12], s: [0.06, 0.06, 0.13], c: '#7c3d22' });
    for (let y = JETEE.quai; y < JETEE.quai + 0.95; y += 0.2) cubes.push({ p: [x + s * 0.24, y + 0.1, -0.5], s: [0.06, 0.2, 0.06], c: '#7c3d22' });
  }
  for (let y = JETEE.fond + 0.3; y < JETEE.quai; y += 0.3) cubes.push({ p: [x, y, 0.2], s: [0.48, 0.045, 0.045], c: rouille(y) });
  for (let y = JETEE.fond + 1; y < JETEE.quai; y += 1.6) for (const s of [-1, 1]) cubes.push({ p: [x + s * 0.24, y, 0.09], s: [0.05, 0.05, 0.18], c: rouille(y) });
  return fusionnerCubes(cubes);
});
/** règle de marée : plaque blanche, mètres alternés blanc / jaune pâle, traits noirs tous les 20 cm, trait rouge à chaque mètre */
const lotRegle = memo(() => {
  const cubes: Cube[] = [];
  const x = JETEE.regle;
  for (let m = 1; m >= -9; m--) {
    const sous = m <= 0;
    const fondC = m % 2 ? '#f4f1e6' : '#efe2a6';
    cubes.push({ p: [x, m - 0.5, 0.025], s: [0.42, 1, 0.05], c: sous ? (m < -3 ? '#a6aa8a' : '#c4c6a6') : fondC });
    cubes.push({ p: [x, m - 0.01, 0.055], s: [0.44, 0.05, 0.03], c: sous ? '#7a3a2a' : '#c8372d' });
    for (let t = 1; t < 5; t++) cubes.push({ p: [x - 0.1, m - t * 0.2, 0.055], s: [0.2, 0.035, 0.02], c: sous ? '#3a3a2e' : '#1d1d22' });
    // bloc de « chiffre » abstrait (3 pastilles = rien d'écrit) : repère de lecture tous les mètres
    cubes.push({ p: [x + 0.11, m - 0.5, 0.055], s: [0.12, 0.3, 0.02], c: sous ? '#4a4a38' : '#1d1d22' });
  }
  return fusionnerCubes(cubes);
});
const lotQuai = memo(() => {
  const cubes: Cube[] = [];
  // deux bittes d'amarrage en fonte (cylindres à facettes en cubes)
  for (const bx of [JETEE.bitte[0], 8.5]) {
    for (let y = 0; y < 3; y++) cubes.push({ p: [bx, JETEE.quai + 0.1 + y * 0.15, -0.55], s: [0.34 - y * 0.03, 0.15, 0.34 - y * 0.03], c: '#2b2f33' });
    cubes.push({ p: [bx, JETEE.quai + 0.58, -0.55], s: [0.46, 0.08, 0.46], c: '#33383d' });
    cubes.push({ p: [bx, JETEE.quai + 0.66, -0.55], s: [0.3, 0.06, 0.3], c: '#24282c' });
  }
  // filets de pêche entassés, caisses, bouées, lampadaire
  for (let i = 0; i < 40; i++) {
    const a = h(i, 1) * Math.PI * 2, r = h(i, 2) * 0.7;
    cubes.push({ p: [-6 + Math.cos(a) * r * 1.3, JETEE.quai + 0.1 + h(i, 3) * 0.35 * (1 - r), -2.2 + Math.sin(a) * r], s: [0.32, 0.18, 0.3], c: tire([['#c45a3a', 2], ['#3f6f8f', 1], ['#d8b45a', 1]], h(i, 4)) });
  }
  for (const [cx, cz, s] of [[4.5, -1.6, 0.6], [5.2, -1.7, 0.5], [4.8, -1.6, 0.45]] as [number, number, number][])
    cubes.push({ p: [cx, JETEE.quai + s / 2 + (s < 0.5 ? 0.6 : 0), cz], s: [s, s, s], c: '#a87a4a' });
  for (let y = 0; y < 4.4; y += 0.3) cubes.push({ p: [11, JETEE.quai + y + 0.15, -1.2], s: [0.12, 0.3, 0.12], c: '#2a3a34' });
  cubes.push({ p: [11, JETEE.quai + 4.6, -1.0], s: [0.36, 0.4, 0.36], c: '#f3e2b0' });
  return fusionnerCubes(cubes);
});
/** moules, balanes, coquillages, étoiles de mer et oursins (sur le mur sous l'eau et l'enrochement) */
const lotMouille = memo(() => {
  const cubes: Cube[] = [];
  let n = 0;
  for (let i = 0; i < 220; i++) {
    const x = -10 + h(i, 11) * 19, y = -0.5 - Math.pow(h(i, 12), 0.8) * 7.4;
    if (Math.abs(x - JETEE.echelle) < 0.45 || Math.abs(x - JETEE.regle) < 0.35) continue;
    const t = h(i, 13);
    if (t < 0.5) {
      // grappe de moules : petits cubes bleu-noir serrés
      for (let k = 0; k < 7; k++) cubes.push({ p: [x + (h(n, 1) - 0.5) * 0.28, y + (h(n, 2) - 0.5) * 0.22, 0.04 + h(n, 3) * 0.05], s: [0.07, 0.11, 0.06], c: tire([['#1b2230', 3], ['#2b3448', 2], ['#3b3a4a', 1]], h(n++, 4)), rot: [0, (h(n, 5) - 0.5) * 0.6] });
    } else if (t < 0.85) {
      for (let k = 0; k < 5; k++) cubes.push({ p: [x + (h(n, 1) - 0.5) * 0.3, y + (h(n, 2) - 0.5) * 0.3, 0.025], s: [0.045, 0.045, 0.04], c: tire([['#d8d0bc', 3], ['#bfb6a2', 2]], h(n++, 4)) });
    } else {
      // coquillage clair (nacre rose, crème)
      cubes.push({ p: [x, y, 0.03], s: [0.12, 0.09, 0.04], c: tire([['#f0d8c8', 1], ['#efe6cf', 1], ['#e4b6a0', 1]], h(i, 14)) });
      cubes.push({ p: [x, y + 0.055, 0.035], s: [0.06, 0.03, 0.04], c: '#d9b8a2' });
    }
  }
  // étoiles de mer orange et oursins sur le mur bas et l'enrochement
  const etoile = (cx: number, cy: number, cz: number, plat: boolean) => {
    const c = '#e2702e';
    cubes.push({ p: [cx, cy, cz], s: [0.1, plat ? 0.05 : 0.1, plat ? 0.1 : 0.05], c });
    for (let b = 0; b < 5; b++) {
      const a = (b / 5) * Math.PI * 2 + 0.3;
      for (let k = 1; k <= 2; k++) {
        const dx = Math.cos(a) * 0.08 * k, dy = Math.sin(a) * 0.08 * k;
        cubes.push({ p: plat ? [cx + dx, cy, cz + dy] : [cx + dx, cy + dy, cz], s: [0.06, plat ? 0.04 : 0.06, plat ? 0.06 : 0.04], c: k === 2 ? '#f08a42' : c });
      }
    }
  };
  etoile(-1.2, -4.6, 0.04, false);
  etoile(3.6, -6.2, 0.04, false);
  etoile(-4.1, -6.9, 2.0, true);
  for (const [ox, oy, oz] of [[0.3, -7.2, 2.4], [2.2, -6.6, 1.6], [-2.2, -7.0, 2.8]] as V3[])
    for (let k = 0; k < 9; k++) cubes.push({ p: [ox + (h(k, 31) - 0.5) * 0.2, oy + h(k, 32) * 0.12, oz + (h(k, 33) - 0.5) * 0.2], s: [0.05, 0.12, 0.05], c: '#3a1f3e' });
  return fusionnerCubes(cubes);
});

// ——— Barque « pointu » (cubes fusionnés, repère : centre à la ligne de flottaison, proue vers +x) ———
const BARQUE_L = 4.2;
const lotBarque = memo(() => {
  const cubes: Cube[] = [];
  const pas = 0.15;
  for (let x = -BARQUE_L / 2; x <= BARQUE_L / 2 + 1e-6; x += pas) {
    const u = Math.abs(x) / (BARQUE_L / 2);
    const w = 0.74 * Math.max(0.06, 1 - Math.pow(u, 2.4));
    const relev = 0.12 * u * u; // tonture : les pointes remontent
    for (let y = -0.3; y <= 0.45 + relev + 1e-6; y += pas) {
      const k = (y + 0.3) / 0.75;
      const wy = w * (0.5 + 0.5 * Math.min(1, k));
      const c = y < -0.02 ? '#b8402c' : y > 0.36 + relev ? '#c99a4a' : y > 0.27 + relev ? '#2f6fb3' : '#eef0ea';
      cubes.push({ p: [x, y, wy], s: [pas, pas, 0.07], c });
      cubes.push({ p: [x, y, -wy], s: [pas, pas, 0.07], c });
    }
    cubes.push({ p: [x, -0.3, 0], s: [pas, 0.06, 2 * w * 0.5], c: '#9a6a38' });
  }
  // étrave haute (capian) et étambot, bancs, avirons
  for (let y = 0.2; y < 0.95; y += pas) cubes.push({ p: [BARQUE_L / 2 + 0.02, y, 0], s: [0.1, pas, 0.1], c: y > 0.7 ? '#2f6fb3' : '#c99a4a' });
  for (let y = 0.2; y < 0.7; y += pas) cubes.push({ p: [-BARQUE_L / 2 - 0.02, y, 0], s: [0.1, pas, 0.1], c: '#c99a4a' });
  for (const bx of [-0.9, 0.5]) cubes.push({ p: [bx, 0.22, 0], s: [0.22, 0.05, 1.2], c: '#b38550' });
  for (const s of [-1, 1]) cubes.push({ p: [-0.2, 0.3, s * 0.3], s: [2.6, 0.05, 0.07], c: '#d9b67a' });
  cubes.push({ p: [BARQUE_L / 2 - 0.1, 0.62, 0], s: [0.08, 0.12, 0.16], c: '#3a3a3a' }); // anneau d'amarrage
  return fusionnerCubes(cubes);
});
/** anneau de la proue, dans le repère de la barque */
const ANNEAU: V3 = [BARQUE_L / 2 - 0.1, 0.62, 0];

/** pose de la barque : flotte, puis la corde se tend, elle se cabre et finit pendue par le nez */
export function poseBarque(niveau: number, f: number) {
  const P = JETEE.bitte;
  const cx = JETEE.barque.x, cz = JETEE.barque.z;
  const ax = cx + ANNEAU[0], az = cz;
  const dh = Math.hypot(P[0] - ax, P[2] - az);
  const L = JETEE.barque.corde;
  const yMin = P[1] - Math.sqrt(Math.max(0, L * L - dh * dh)); // plus bas que peut descendre l'anneau
  const flotte = niveau + ANNEAU[1] >= yMin;
  const houle = 0.03 * Math.sin(f / 13) + 0.02 * Math.sin(f / 7.3);
  if (flotte) {
    const roulis = 2 * Math.sin(f / 17);
    const tangage = 1.5 * Math.sin(f / 11);
    return { pos: [cx, niveau + houle, cz] as V3, rot: [roulis, 0, tangage] as V3, anneau: [ax, niveau + houle + ANNEAU[1], az] as V3, tendue: 0, pendue: 0 };
  }
  // l'anneau reste à yMin ; la poupe s'appuie sur l'eau tant qu'elle peut
  const d = yMin - niveau - 0.05;
  const Lb = BARQUE_L * 0.95;
  const s = clamp((d - ANNEAU[1]) / Lb, 0, 0.97);
  const pendue = lisse(0.9, 0.97, s);
  const balance = pendue * 4 * Math.sin(f / 19);
  const phi = Math.asin(s) * (180 / Math.PI) + balance;
  const r = (phi * Math.PI) / 180;
  // position du centre : anneau − rotation(anneau local) autour de z
  const lx = ANNEAU[0] * Math.cos(r) - ANNEAU[1] * Math.sin(r), ly = ANNEAU[0] * Math.sin(r) + ANNEAU[1] * Math.cos(r);
  const anneau: V3 = [ax, yMin, az];
  return { pos: [ax - lx, yMin - ly, cz] as V3, rot: [1.5 * Math.sin(f / 23) * (1 - pendue), 0, phi] as V3, anneau, tendue: 1, pendue };
}

// ——— Nappe d'eau du port ———
const nappeJetee = memo(() => geoNappe(-40, 0, 40, 70, 1, (_x, z) => [6, Math.max(0, z)]));

export type JeteePortProps = {
  /** image (globale ou locale) : algues, gouttes, clapot */
  f: number;
  /** niveau de l'eau en m (0 = niveau d'aujourd'hui, −8 = baissé de 8 m) */
  niveau: number;
  /** barque amarrée (défaut true) */
  barque?: boolean;
};

export const JeteePort: React.FC<JeteePortProps> = ({ f, niveau, barque = true }) => {
  const n = Math.min(0.3, Math.max(-9.2, niveau));
  const mur = grilleMur(), fond = grilleFond(), maisons = grilleMaisons();
  // algues : brins attachés au mur ; sous l'eau ils flottent et ondulent, découverts ils retombent contre la pierre
  const algues: Boite[] = [];
  const gouttes: Boite[] = [];
  for (let i = 0; i < 170; i++) {
    const x = -10 + h(i, 21) * 19.5;
    if (Math.abs(x - JETEE.echelle) < 0.4 || Math.abs(x - JETEE.regle) < 0.32) continue;
    const ya = -0.35 - Math.pow(h(i, 22), 1.6) * 7.2;
    const nb = 3 + Math.floor(h(i, 23) * 5);
    const sec = lisse(ya + 0.1, ya - 0.5, n);
    const coul = tire([['#5d6b2a', 3], ['#6f7d32', 2], ['#6b5a2a', 1], ['#5f8f3a', 2]], h(i, 24));
    let p: V3 = [x, ya, 0.03];
    for (let k = 0; k < nb; k++) {
      const ond = Math.sin(f / 14 + i * 0.7 + k * 0.6) * 0.5 + 0.25 * Math.sin(f / 6.5 + i);
      const dEau: V3 = [Math.sin(ond) * 0.45, 0.85, 0.32 + 0.1 * Math.cos(ond)];
      const dSec: V3 = [0.04 * Math.sin(i), -1, 0.06 + 0.04 * k];
      const d: V3 = [lerp(dEau[0], dSec[0], sec), lerp(dEau[1], dSec[1], sec), lerp(dEau[2], dSec[2], sec)];
      const l = 0.09;
      p = [p[0] + d[0] * l, p[1] + d[1] * l, Math.max(0.03, p[2] + d[2] * l * (1 - sec * 0.8))];
      algues.push({ p, s: [0.07 - k * 0.005, 0.1, 0.035], c: coul });
    }
    // gouttes qui tombent des algues fraîchement découvertes (jusqu'à 3 m au-dessus de l'eau)
    if (sec > 0.9 && p[1] - n < 3 && h(i, 25) < 0.45) {
      const P = 18 + Math.floor(h(i, 26) * 22);
      const t = ((f + i * 7) % P) / 30;
      const y = p[1] - 0.04 - 4.9 * t * t;
      if (y > n) gouttes.push({ p: [p[0], y, p[2] + 0.02], s: [0.035, 0.06, 0.035], c: '#d4ecf4' });
    }
  }
  // clapot contre le mur : petits cubes d'écume qui montent et descendent à la ligne d'eau
  const ecume: Boite[] = [];
  for (let i = 0; i < 90; i++) {
    const x = -12 + (i / 90) * 26 + (h(i, 41) - 0.5) * 0.3;
    const b = Math.sin(f / 9 + i * 0.9);
    ecume.push({ p: [x, n + 0.03 + 0.05 * b, 0.08 + 0.18 * h(i, 42)], s: [0.12 + 0.08 * h(i, 43), 0.04, 0.1], c: '#f2f6f2' });
  }
  const pb = poseBarque(n, f);
  const corne: Boite[] = barque ? corde(JETEE.bitte, pb.anneau, pb.tendue ? 0.03 : Math.max(0.05, (JETEE.barque.corde - Math.hypot(pb.anneau[0] - JETEE.bitte[0], pb.anneau[1] - JETEE.bitte[1], pb.anneau[2] - JETEE.bitte[2])) * 0.45), 26) : [];
  // la barque pendue s'égoutte par la poupe
  if (barque && pb.tendue) {
    const r = (pb.rot[2] * Math.PI) / 180;
    const poupe: V3 = [pb.pos[0] - (BARQUE_L / 2) * Math.cos(r), pb.pos[1] - (BARQUE_L / 2) * Math.sin(r), pb.pos[2]];
    for (let k = 0; k < 10; k++) {
      const t = ((f + k * 3.1) % 24) / 30;
      const y = poupe[1] - 4.9 * t * t;
      if (y > n) gouttes.push({ p: [poupe[0] + 0.05 * Math.sin(k), y, poupe[2] + 0.05 * Math.cos(k * 2)], s: [0.05, 0.09, 0.05], c: '#cfe8f2' });
    }
  }
  return (
    <group>
      <group position={O} scale={C}>
        <VoxelWorld grid={mur.grid} tint={tintMur} nuance={nuanceMur} />
      </group>
      <group position={OF} scale={C}>
        <VoxelWorld grid={fond.grid} tint={tintFond} nuance={nuanceFond} />
      </group>
      <group position={OM} scale={C}>
        <VoxelWorld grid={maisons.grid} nuance={maisons.nuance} />
      </group>
      <LotCubes geo={lotEchelle()} mat={matMouille()} />
      <LotCubes geo={lotRegle()} />
      <LotCubes geo={lotQuai()} />
      <LotCubes geo={lotMouille()} mat={matMouille()} ombre={false} />
      {barque ? (
        <group position={pb.pos} rotation={[(pb.rot[0] * Math.PI) / 180, 0, (pb.rot[2] * Math.PI) / 180]}>
          <LotCubes geo={lotBarque()} mat={matCubes()} />
        </group>
      ) : null}
      <Boites boites={algues} max={1200} rugosite={0.35} />
      <Boites boites={[...gouttes, ...corne]} max={400} rugosite={0.2} />
      <Boites boites={ecume} max={128} rugosite={0.5} />
      {FLAQUES.map(([x, z, dx, dz, y], i) => (
        <mesh key={i} position={[x, y, z]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <planeGeometry args={[dx * 2, dz * 2]} />
          <meshStandardMaterial color="#2d6470" roughness={0.2} metalness={0} envMapIntensity={0.6} transparent opacity={0.9} />
        </mesh>
      ))}
      <Nappe geo={nappeJetee()} y={n} />
    </group>
  );
};
