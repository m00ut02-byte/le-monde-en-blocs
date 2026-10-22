import React from 'react';
import * as THREE from 'three';
import { Look } from '../../kit/Stage';
import { VoxelWorld } from '../../kit/World';
import { B, Grid } from '../../kit/voxel';
import { fbm, hash2, vnoise } from '../../kit/noise';
import type { Cam, V3 } from '../../kit/camera';
import { LOOK_MAQUETTE, soleil } from '../../geo/looks';
import { Table } from '../../geo/CarteCanada';
import { Boite, Boites, clamp, construireBoites, cube, lerp, lisse, memo } from './interieurs/outils';

// LA MAQUETTE « AUCUNE ROUTE » (S04) : une maquette en blocs posée sur une table, vue de haut. De gauche à droite :
// le lac et le petit chalet, la route de terre claire qui part vers l'est et S'ARRÊTE NET devant un panneau de bois,
// puis les montagnes qui se dressent (prop `montagnes`), et au bout la vallée verte et son ruisseau.
// Un tracé POINTILLÉ rouge (prop `pointille`, 0 → 1) suit la route puis continue seul par-dessus les montagnes.
//   <Stage cam={REPERES_MAQUETTE.camera(u)} look={LOOK_MAQUETTE_ROUTE} {...REPERES_MAQUETTE.ombres}>
//     <MaquetteRoute f={f} pointille={u} montagnes={REPERES_MAQUETTE.montagnesPour(u)} />
//   </Stage>
// Repère : la table est à y = 0, le dessus du sol de la maquette à y = 3 ; la maquette va de x = 0 (ouest, le lac) à
// x = 132 (est, la vallée) et de z = −30 (fond) à z = +30 (devant) ; la caméra est devant (+Z), en plongée.

/** Look de la maquette : celui de `geo` (LOOK_MAQUETTE), soleil ramené devant à gauche pour que la vallée reste au soleil. */
export const LOOK_MAQUETTE_ROUTE: Look = { ...LOOK_MAQUETTE, sunDir: soleil(-48, 40), sunIntensity: 2.8, hemiIntensity: 0.58, exposure: 0.96, feuillage: 0, neige: 0, glace: 0, etoiles: 0 };

const NX = 132, NZ = 60, Z0 = -30, SOL = 3;
const LAC = { x: 13, z: -2, rx: 9.5, rz: 8 };
const CHALET: V3 = [25, SOL, 4];
const X_FIN_ROUTE = 50;
const MONT = { x0: 52, x1: 100 };
const TRONCONS = 6, LARG = (MONT.x1 - MONT.x0) / TRONCONS;

/** Le tracé (x, z) : du chalet le long de la route, puis tout droit (ou presque) par-dessus les montagnes jusqu'à la vallée. */
const TRACE: [number, number][] = [
  [27.2, 2.6], [31, 1.2], [35.5, -2.2], [40.5, -3.2], [45, -1.4], [X_FIN_ROUTE, -0.8],
  [57, -1.6], [65, 1.4], [74, -2.4], [84, 0.6], [93, -1.8], [101, 0.4], [108, 2.2], [114.5, 0.2],
];
const N_ROUTE = 6; // nombre de points du tracé qui sont sur la route

// longueurs cumulées
const CUMUL: number[] = (() => {
  const c = [0];
  for (let i = 1; i < TRACE.length; i++) c.push(c[i - 1] + Math.hypot(TRACE[i][0] - TRACE[i - 1][0], TRACE[i][1] - TRACE[i - 1][1]));
  return c;
})();
const LONGUEUR = CUMUL[CUMUL.length - 1];
const S_FIN_ROUTE = CUMUL[N_ROUTE - 1];

/** Point du tracé à la distance s (x, z) et sa direction (lacet en radians). */
function pointTrace(s: number): { x: number; z: number; cap: number } {
  const t = clamp(s, 0, LONGUEUR);
  let i = 1;
  while (i < CUMUL.length - 1 && CUMUL[i] < t) i++;
  const k = (t - CUMUL[i - 1]) / (CUMUL[i] - CUMUL[i - 1]);
  // lissage des angles : interpolation de Catmull-Rom entre les points
  const p = (j: number) => TRACE[Math.max(0, Math.min(TRACE.length - 1, j))];
  const cr = (a: number, b: number, c: number, d: number) => 0.5 * (2 * b + (c - a) * k + (2 * a - 5 * b + 4 * c - d) * k * k + (3 * b - a - 3 * c + d) * k * k * k);
  const dr = (a: number, b: number, c: number, d: number) => 0.5 * (c - a + 2 * (2 * a - 5 * b + 4 * c - d) * k + 3 * (3 * b - a - 3 * c + d) * k * k);
  // la route s'arrête NET : pas de lissage à travers le bout de la route
  const [p0, p1, p2, p3] = [p(i - 2), p(i - 1), p(i), p(i + 1)];
  return { x: cr(p0[0], p1[0], p2[0], p3[0]), z: cr(p0[1], p1[1], p2[1], p3[1]), cap: Math.atan2(-dr(p0[1], p1[1], p2[1], p3[1]), dr(p0[0], p1[0], p2[0], p3[0])) };
}

const distRoute = (x: number, z: number) => {
  let d = 1e9;
  for (let i = 1; i < N_ROUTE; i++) {
    const [ax, az] = TRACE[i - 1], [bx, bz] = TRACE[i];
    const t = clamp(((x - ax) * (bx - ax) + (z - az) * (bz - az)) / ((bx - ax) ** 2 + (bz - az) ** 2));
    d = Math.min(d, Math.hypot(x - ax - (bx - ax) * t, z - az - (bz - az) * t));
  }
  return d;
};
const dansLac = (x: number, z: number, marge = 0) => {
  const bord = 1 + 0.16 * Math.sin(Math.atan2(z - LAC.z, x - LAC.x) * 3 + 1) + 0.1 * Math.sin(Math.atan2(z - LAC.z, x - LAC.x) * 7);
  return Math.hypot((x - LAC.x) / (LAC.rx + marge), (z - LAC.z) / (LAC.rz + marge)) < bord;
};
/** Ruisseau de la vallée : z de son lit pour un x donné. */
const zRuisseau = (x: number) => 7 + 5 * Math.sin((x - 100) / 6) - (x - 100) * 0.12;

/** Hauteur (en blocs au-dessus du sol de la maquette) de la montagne en (x, z) : 0 hors du massif. */
function hauteurMont(x: number, z: number): number {
  const bx = lisse(MONT.x0, MONT.x0 + 10, x) * lisse(MONT.x1, MONT.x1 - 12, x);
  if (bx <= 0) return 0;
  // des ARÊTES : lignes de crête sinueuses (là où un bruit passe par 0,5), séparées par des vallons
  const arete = (f: number, s: number) => Math.pow(1 - Math.abs(vnoise(x / f + s, z / f, 300 + s) - 0.5) * 2, 3);
  const grande = arete(13, 1), petite = arete(6.5, 2);
  const masse = fbm(x / 16 + 1.3, z / 16, 301, 2);
  const h = bx * (0.6 + 2.6 * masse + 10.5 * grande * (0.45 + 0.75 * masse) + 3.6 * petite * masse) + (bx > 0.4 ? (hash2(Math.floor(x), Math.floor(z), 303) - 0.5) * 0.9 : 0);
  return Math.max(0, Math.min(15, Math.round(h)));
}

const grilleBase = memo(() => {
  const g = new Grid(NX, 6, NZ);
  for (let iz = 0; iz < NZ; iz++)
    for (let ix = 0; ix < NX; ix++) {
      const x = ix + 0.5, z = iz + Z0 + 0.5;
      g.set(ix, 0, iz, B.stone);
      g.set(ix, 1, iz, B.dirt);
      if (dansLac(x, z)) {
        g.set(ix, 1, iz, dansLac(x, z, -2.5) ? B.gravel : B.sand);
        g.set(ix, 2, iz, B.water);
        continue;
      }
      let id: number = B.grass;
      const dr = distRoute(x, z);
      const vallee = x > MONT.x1 - 2;
      if (dansLac(x, z, 1.1)) id = B.sand;
      else if (dr < 1.25 && x < X_FIN_ROUTE + 0.6) id = B.piste;
      else if (hauteurMont(x, z) > 0) id = B.stone;
      else if (x > X_FIN_ROUTE && x < MONT.x0 + 3 && hash2(ix, iz, 311) > 0.55) id = B.coarse;
      else if (vallee && Math.abs(z - zRuisseau(x)) < 0.9 && x > 101) id = B.water;
      else if (vallee && Math.abs(z - zRuisseau(x)) < 1.7 && x > 101 && hash2(ix, iz, 312) > 0.5) id = B.sand;
      if (id === B.water) {
        g.set(ix, 1, iz, B.gravel);
        g.set(ix, 2, iz, B.water);
        continue;
      }
      g.set(ix, 2, iz, id);
      if (id !== B.grass) continue;
    }
  return g;
});

/** Les petits arbres de la maquette (deux cubes : la base et la pointe), par bosquets : [x, z, taille, tremble]. */
const ARBRES: [number, number, number, boolean][] = (() => {
  const out: [number, number, number, boolean][] = [];
  for (let iz = 0; iz < NZ; iz++)
    for (let ix = 0; ix < NX; ix++) {
      const x = ix + 0.5, z = iz + Z0 + 0.5;
      if (dansLac(x, z, 1.6) || distRoute(x, z) < 2.4 || hauteurMont(x, z) > 0) continue;
      if (Math.hypot(x - CHALET[0], z - CHALET[2]) < 4.5) continue;
      const vallee = x > MONT.x1 - 2;
      if (vallee && (Math.abs(z - zRuisseau(x)) < 2.4 || Math.hypot(x - 114.5, z - 0.2) < 4.5)) continue;
      const bois = fbm(x / 7, z / 7, 314, 2) + lisse(MONT.x0 - 9, MONT.x0, x) * 0.12;
      if (bois < (vallee ? 0.57 : 0.55) || hash2(ix, iz, 315) < 0.5) continue;
      out.push([x + (hash2(ix, iz, 318) - 0.5) * 0.5, z + (hash2(ix, iz, 319) - 0.5) * 0.5, 0.8 + 0.5 * hash2(ix, iz, 317), vallee && hash2(ix, iz, 316) > 0.4]);
    }
  return out;
})();

/** Les montagnes, en 6 tronçons d'ouest en est (chacun pousse à son tour). */
const grillesMont = memo(() =>
  Array.from({ length: TRONCONS }, (_, k) => {
    const g = new Grid(LARG, 16, NZ);
    for (let iz = 0; iz < NZ; iz++)
      for (let ix = 0; ix < LARG; ix++) {
        const x = MONT.x0 + k * LARG + ix + 0.5, z = iz + Z0 + 0.5;
        const h = hauteurMont(x, z);
        for (let y = 0; y < h; y++) {
          const haut = y === h - 1;
          let id: number = B.stone;
          if (h <= 3) id = B.spruce;
          else if (h >= 9 && y >= h - (h >= 12 ? 2 : 1)) id = B.snow;
          else if (haut && vnoise(x / 3, z / 3, 323) > 0.62) id = B.gravel;
          g.set(ix, y, iz, id);
        }
      }
    return g;
  }),
);

const teinte = (x: number, y: number, z: number, id: number): number => {
  if (id === B.grass) return (x > MONT.x1 - 2 ? 1.08 : 0.9) + 0.14 * vnoise(x / 6, z / 6, 331);
  if (id === B.spruce) return 0.8 + 0.3 * hash2(x, z, 332);
  if (id === B.aspen) return 0.95 + 0.2 * hash2(x, z, 333);
  if (id === B.stone) return 0.95 + 0.25 * vnoise(x / 3, y / 2 + z / 4, 334);
  return 0.92 + 0.14 * vnoise(x / 7, z / 7, 3);
};
const teinteMont = (x: number, y: number, z: number, id: number): number => {
  if (id === B.stone) return 0.86 + 0.2 * vnoise(x / 3 + y, z / 4, 334) + y * 0.035;
  if (id === B.gravel) return 1.1 + y * 0.03;
  if (id === B.spruce) return 0.8 + 0.3 * hash2(x, z, 332);
  if (id === B.grass) return 0.8;
  return 1;
};

/** Chalet, ponton, panneau du bout de la route, cadre de la maquette, drapeau de la vallée. */
const lotMaquette = memo(() => {
  const L: Boite[] = [];
  const [cx, cy, cz] = CHALET;
  // chalet de rondins : corps, toit à deux pans rouge sombre, cheminée, porte, fenêtre
  for (let k = 0; k < 4; k++) L.push({ at: [cx, cy + 0.3 + k * 0.6, cz], size: [4.4, 0.58, 3.4], c: k % 2 ? '#9a6a3c' : '#8a5c32', fil: 0, ecart: 0.06 });
  for (const sz of [-1, 1]) L.push({ at: [cx, cy + 3.05, cz + sz * 1.05], size: [5.0, 0.3, 2.6], c: sz < 0 ? '#7c2f22' : '#93392a', grain: 'uni', rot: [sz * 36, 0, 0] });
  for (let k = 0; k < 3; k++) for (const sx of [-1, 1]) L.push({ at: [cx + sx * 2.15, cy + 2.6 + k * 0.42, cz], size: [0.12, 0.44, 2.9 - k * 0.95], c: '#8a5c32', fil: 2 });
  L.push({ at: [cx - 1.2, cy + 3.7, cz - 0.5], size: [0.7, 1.5, 0.7], c: '#8d8780', grain: 'uni' });
  L.push({ at: [cx + 0.8, cy + 0.85, cz + 1.72], size: [0.9, 1.6, 0.08], c: '#4a2f1c', fil: 1 });
  L.push({ at: [cx - 1.0, cy + 1.3, cz + 1.72], size: [0.9, 0.8, 0.08], c: '#ffd98a', grain: 'uni', ecart: 0 });
  L.push({ at: [cx + 2.22, cy + 1.3, cz + 0.2], size: [0.08, 0.8, 0.9], c: '#ffd98a', grain: 'uni', ecart: 0 });
  // ponton sur le lac et barque
  L.push({ at: [20.6, cy + 0.12, 2.4], size: [4.4, 0.16, 1.0], c: '#b08c5c', fil: 0 });
  for (const px of [19, 21.6]) for (const pz of [2.0, 2.8]) L.push({ at: [px, cy - 0.2, pz], size: [0.2, 0.9, 0.2], c: '#6b4e30', fil: 1 });
  L.push({ at: [17.4, cy + 0.02, 4.6], size: [2.0, 0.34, 0.9], c: '#c9b79a', fil: 0, rot: [0, 24, 0] });
  L.push({ at: [17.4, cy + 0.12, 4.6], size: [1.5, 0.2, 0.55], c: '#6b4e30', fil: 0, rot: [0, 24, 0] });

  // LE PANNEAU du bout de la route : barrière rayée rouge et blanc sur deux poteaux, en travers de la route
  const px = X_FIN_ROUTE + 1.1, pz = -0.8;
  for (const dz of [-2.1, 2.1]) L.push({ at: [px, SOL + 1.5, pz + dz], size: [0.45, 3.0, 0.45], c: '#7b5a38', fil: 1, pied: 0.7 });
  L.push({ at: [px - 0.02, SOL + 2.3, pz], size: [0.3, 1.5, 5.4], c: '#f1e7ce', fil: 2, ecart: 0.03 });
  for (let k = -2; k <= 2; k++) L.push({ at: [px - 0.19, SOL + 2.3, pz + k * 1.05], size: [0.06, 1.75, 0.5], c: '#d63a26', grain: 'uni', rot: [28, 0, 0], ecart: 0 });
  for (let k = -2; k <= 2; k++) L.push({ at: [px, SOL + 3.08, pz + k * 1.05], size: [0.34, 0.06, 0.5], c: '#d63a26', grain: 'uni', ecart: 0 });
  L.push({ at: [px, SOL + 3.12, pz], size: [0.4, 0.16, 5.6], c: '#7b5a38', fil: 2 });
  // la route s'arrête : un talus de cailloux juste derrière le panneau
  for (let k = 0; k < 7; k++) L.push({ at: [px + 1.1 + hash2(k, 1, 341) * 1.4, SOL + 0.25, pz - 2.2 + k * 0.72], size: [0.7 + hash2(k, 2, 341) * 0.5, 0.5 + hash2(k, 3, 341) * 0.4, 0.7], c: k % 2 ? '#8d8780' : '#77716a', grain: 'uni', rot: [0, hash2(k, 4, 341) * 60, 0] });

  // cadre de bois de la maquette (socle)
  for (const sz of [-1, 1]) L.push({ at: [NX / 2, 1.6, sz * (NZ / 2 + 0.4)], size: [NX + 1.6, 3.3, 0.8], c: '#3b2a1c', fil: 0, ecart: 0.03, pied: 0.7 });
  for (const sx of [0, 1]) L.push({ at: [sx ? NX + 0.4 : -0.4, 1.6, 0], size: [0.8, 3.3, NZ + 1.6], c: '#3b2a1c', fil: 2, ecart: 0.03, pied: 0.7 });

  // la vallée : le mât du but (fanion jaune) au bout du tracé
  const [vx, vz] = TRACE[TRACE.length - 1];
  L.push({ at: [vx + 1.4, SOL + 1.7, vz], size: [0.22, 3.4, 0.22], c: '#e9dfc6', fil: 1, pied: 0.7 });
  L.push({ at: [vx + 2.2, SOL + 2.9, vz], size: [1.5, 0.9, 0.1], c: '#f4c531', grain: 'uni', ecart: 0 });

  // les arbres : sapins sombres (base + pointe), trembles vert tendre dans la vallée
  const SAPINS = ['#2f5a34', '#27502d', '#386a3a', '#2b5733'], TREMBLES = ['#7fb548', '#8ec152', '#6fa63e'];
  ARBRES.forEach(([x, z, t, tremble], k) => {
    const c = tremble ? TREMBLES[k % TREMBLES.length] : SAPINS[k % SAPINS.length];
    if (tremble) {
      L.push({ at: [x, SOL + 0.3 * t, z], size: [0.2, 0.6 * t, 0.2], c: '#d9d2c2', grain: 'uni', pied: 0.7 });
      L.push({ at: [x, SOL + 1.0 * t, z], size: [0.95 * t, 0.9 * t, 0.95 * t], c, grain: 'uni', ecart: 0.16, pied: 0.72 });
    } else {
      L.push({ at: [x, SOL + 0.5 * t, z], size: [0.86 * t, 1.0 * t, 0.86 * t], c, grain: 'uni', ecart: 0.16, pied: 0.62 });
      L.push({ at: [x, SOL + 1.25 * t, z], size: [0.5 * t, 0.6 * t, 0.5 * t], c, grain: 'uni', ecart: 0.16, pied: 0.8 });
    }
  });
  return construireBoites(L);
});

// ——— le pointillé ———
const PAS = 2.6, TIRET = 1.55;
const N_TIRETS = Math.floor(LONGUEUR / PAS);
const matTiret = memo(() => new THREE.MeshStandardMaterial({ color: '#ff4628', emissive: '#ff3a1c', emissiveIntensity: 0.55, roughness: 0.6, metalness: 0 }));
const matOmbreTiret = memo(() => new THREE.MeshBasicMaterial({ color: '#000000', transparent: true, opacity: 0.22, depthWrite: false }));
const matTete = memo(() => new THREE.MeshStandardMaterial({ color: '#fff2b8', emissive: '#ffd24a', emissiveIntensity: 1.4, roughness: 0.4, metalness: 0 }));

const backOut = (t: number) => {
  const c = 1.9, u = t - 1;
  return 1 + (c + 1) * u * u * u + c * u * u;
};
/** Pousse (0 → 1, avec dépassement) du tronçon k pour la prop `montagnes`. */
const pousse = (montagnes: number, k: number) => {
  const p = clamp((clamp(montagnes) - (0.58 * k) / (TRONCONS - 1)) / 0.42);
  return p <= 0 ? 0 : Math.max(0.02, backOut(p));
};
/** Hauteur du sol sous le tracé (dessus des blocs), montagnes poussées de `montagnes`. */
function ySol(x: number, z: number, montagnes: number): number {
  if (x < MONT.x0 || x >= MONT.x1) return SOL;
  // on prend le plus haut des environs (le tracé ne doit pas traverser un pic voisin)
  let h = 0;
  for (const [dx, dz] of [[0, 0], [1.2, 0], [-1.2, 0], [0, 1.2], [0, -1.2]]) {
    const xx = clamp(x + dx, MONT.x0, MONT.x1 - 0.01);
    const k = Math.min(TRONCONS - 1, Math.floor((xx - MONT.x0) / LARG));
    h = Math.max(h, hauteurMont(Math.floor(xx) + 0.5, Math.floor(z + dz) + 0.5) * pousse(montagnes, k));
  }
  return SOL + h;
}
/** Hauteur du tracé à la distance s : sol lissé + garde. */
function yTrace(s: number, montagnes: number): number {
  // le tracé SURVOLE le relief : enveloppe haute (maximum glissant sur ± 4,5), puis lissage en cloche
  const enveloppe = (c: number) => {
    let m = SOL;
    for (let d = -3; d <= 3; d++) {
      const p = pointTrace(c + d * 1.5);
      m = Math.max(m, ySol(p.x, p.z, montagnes));
    }
    return m;
  };
  let somme = 0, poids = 0;
  for (let d = -3; d <= 3; d++) {
    const w = 4 - Math.abs(d);
    somme += enveloppe(s + d * 2.2) * w;
    poids += w;
  }
  const p0 = pointTrace(s);
  return Math.max(somme / poids, ySol(p0.x, p0.z, montagnes)) + (s > S_FIN_ROUTE ? 0.9 : 0.36);
}

export type PropsMaquette = {
  /** image courante (pulsation de la tête du pointillé) ; défaut 0 */
  f?: number;
  /** avancée du tracé pointillé, 0 (rien) → 1 (arrivé dans la vallée) ; défaut 1 */
  pointille?: number;
  /** pousse des montagnes, 0 (plaine nue) → 1 (dressées) ; elles se lèvent d'ouest en est ; défaut 1 */
  montagnes?: number;
  /** table de bois sous la maquette (défaut true) */
  table?: boolean;
  /** tête lumineuse au bout du pointillé (défaut true) */
  tete?: boolean;
};

export const MaquetteRoute: React.FC<PropsMaquette> = ({ f = 0, pointille = 1, montagnes = 1, table = true, tete = true }) => {
  const u = clamp(pointille);
  const s = u * LONGUEUR;
  const monts = grillesMont();
  const tirets: React.ReactNode[] = [];
  for (let k = 0; k < N_TIRETS; k++) {
    const sk = (k + 0.5) * PAS;
    if (sk > s) break;
    const p = pointTrace(sk);
    const y = yTrace(sk, montagnes);
    const y2 = yTrace(sk + 0.5, montagnes);
    // chaque tiret naît avec un petit bond
    const age = (s - sk) / PAS;
    const n = clamp(age / 1.2);
    const ech = 0.3 + 0.7 * n + 0.35 * Math.sin(Math.min(1, age / 2.4) * Math.PI);
    tirets.push(
      <group key={k} position={[p.x, y + 0.5 * Math.sin(Math.min(1, age / 2) * Math.PI) * (1 - n * 0.4), p.z]} rotation={[0, p.cap, 0]}>
        <mesh geometry={cube()} material={matTiret()} rotation={[0, 0, Math.atan2(y2 - y, 0.5) * 0.6]} scale={[TIRET * ech, 0.4 * ech, 0.62 * ech]} castShadow />
      </group>,
    );
  }
  const pt = pointTrace(s);
  const yt = yTrace(s, montagnes) + 0.5;
  const pulse = 1 + 0.18 * Math.sin(f * 0.5);
  return (
    <group>
      {table ? <Table /> : null}
      <VoxelWorld grid={grilleBase()} position={[0, 0, Z0]} tint={teinte} />
      {monts.map((g, k) => {
        const e = pousse(montagnes, k);
        return e > 0 ? (
          <group key={k} position={[MONT.x0 + k * LARG, SOL, Z0]} scale={[1, e, 1]}>
            <VoxelWorld grid={g} tint={teinteMont} />
          </group>
        ) : null;
      })}
      <Boites lot={lotMaquette()} />
      {tirets}
      {tete && u > 0 && u < 1 ? (
        <group position={[pt.x, yt, pt.z]}>
          <mesh geometry={cube()} material={matTete()} rotation={[0, f * 0.12, 0]} scale={1.0 * pulse} castShadow />
          <mesh geometry={cube()} material={matOmbreTiret()} position={[0, -0.62, 0]} scale={[2.1 * pulse, 0.04, 2.1 * pulse]} />
        </group>
      ) : null}
    </group>
  );
};

/** Position (monde) de la tête du pointillé pour une avancée u. */
function tete(u: number, montagnes = 1): V3 {
  const s = clamp(u) * LONGUEUR;
  const p = pointTrace(s);
  return [p.x, yTrace(s, montagnes) + 0.5, p.z];
}
const CAM_H = 76, CAM_D = 58, CAM_X0 = 19, CAM_X1 = 110;
const camSur = (cx: number, serre = 0): Cam => ({ pos: [cx - 2.5, CAM_H - 14 * serre, CAM_D - 9 * serre], target: [cx, SOL + 3, 1], fov: 30, bokeh: 1.2 });
const CAM_DEBUT: Cam = camSur(CAM_X0);
const CAM_FIN: Cam = camSur(CAM_X1);
/**
 * Caméra qui suit la tête du pointillé : plan d'ensemble sur le lac et le chalet (u = 0), elle descend et suit la
 * tête le long de la route puis par-dessus les montagnes (tête vers y ≈ 850 à l'écran), et s'élargit sur la vallée.
 */
function camera(u: number, montagnes = 1): Cam {
  const t = clamp(u);
  void montagnes;
  const x = pointTrace(t * LONGUEUR).x;
  // au départ le lac et le chalet sont plein cadre ; puis la caméra prend la tête en chasse (elle la devance d'un rien)
  // et se rapproche un peu pendant la traversée des montagnes ; elle s'arrête sur la vallée
  const cx = clamp(lerp(CAM_X0, x + 2.5, lisse(0.02, 0.26, t)), CAM_X0, CAM_X1);
  return camSur(cx, lisse(0.2, 0.4, t) * lisse(0.98, 0.8, t));
}

export const REPERES_MAQUETTE = {
  /** emprise : x de 0 à 132, z de −30 à 30, dessus du sol à y = 3 (table à y = 0) */
  emprise: { x0: 0, x1: NX, z0: Z0, z1: Z0 + NZ, ySol: SOL },
  lac: { centre: [LAC.x, SOL, LAC.z] as V3, rayon: LAC.rx },
  chalet: { centre: CHALET, faite: [CHALET[0], SOL + 3.9, CHALET[2]] as V3 },
  /** le bout de la route et le panneau (barrière rayée) : sommet du panneau, pour une flèche ou une étiquette */
  finRoute: [X_FIN_ROUTE, SOL, -0.8] as V3,
  panneau: [X_FIN_ROUTE + 1.1, SOL + 3.2, -0.8] as V3,
  /** point d'ancrage conseillé de l'étiquette « AUCUNE ROUTE » : au-dessus des premiers sommets, après le panneau */
  etiquette: [61, SOL + 13, -6] as V3,
  /** les montagnes : x de 52 à 100, jusqu'à 15 de haut */
  montagnes: { x0: MONT.x0, x1: MONT.x1, hauteur: 15, sommet: [78, SOL + 15, -6] as V3 },
  /** la vallée verte : le but du tracé (pied du fanion jaune) */
  vallee: { but: [TRACE[TRACE.length - 1][0], SOL, TRACE[TRACE.length - 1][1]] as V3, centre: [114, SOL, 2] as V3 },
  /** le tracé : longueur totale, avancée u où la route s'arrête (le pointillé continue seul au-delà) */
  trace: { longueur: LONGUEUR, uFinRoute: S_FIN_ROUTE / LONGUEUR, uEntreeMonts: 0.3, uSortieMonts: 0.82 },
  /** position de la tête du pointillé pour une avancée u (et une pousse des montagnes) */
  tete,
  /** pousse conseillée des montagnes pour une avancée u : elles se dressent quand la tête arrive au panneau */
  montagnesPour: (u: number) => clamp((u - S_FIN_ROUTE / LONGUEUR + 0.1) / 0.3),
  /** caméra qui suit la tête (voir plus haut) */
  camera,
  cameras: { debut: CAM_DEBUT, fin: CAM_FIN, ensemble: { pos: [66, 150, 112], target: [66, SOL, -4], fov: 34 } as Cam },
  /** ombres du Stage */
  ombres: { shadowSize: 56 },
};
