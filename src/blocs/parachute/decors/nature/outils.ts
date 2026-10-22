import * as THREE from 'three';
import { B, Grid } from '../../../kit/voxel';
import { hash2, vnoise } from '../../../kit/noise';
import type { V3 } from '../../../kit/camera';
import type { Look } from '../../../kit/Stage';
import { ETE, soleil } from '../../../kit/saisons';

// Outils communs des décors « nature » de la vidéo 3 (vallée, chalet, ciel, sentier) :
// grille à plancher plein, arbres de l'Idaho, rochers, cubes colorés hors grille, teintes, lumières.

export const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
export const sm = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/**
 * Grille dont le dessous de chaque colonne est « plein » (roche virtuelle sous le plancher) : le mailleur
 * n'y dessine pas les faces du dessous du terrain (même idée que castor/monde.ts).
 */
export class GrillePlancher extends Grid {
  readonly plancher: Uint8Array;
  constructor(sx: number, sy: number, sz: number) {
    super(sx, sy, sz);
    this.plancher = new Uint8Array(sx * sz);
  }
  get(x: number, y: number, z: number): number {
    if (y < 0) return B.stone;
    if (x >= 0 && z >= 0 && x < this.sx && z < this.sz && y < this.plancher[x + this.sx * z]) return B.stone;
    return super.get(x, y, z);
  }
}

// ——— Arbres (conifères de montagne de l'Idaho, quelques trembles verts d'été près de l'eau) ———

/** Épinette / sapin : tronc + étages de branches qui rétrécissent (même silhouette que castor/monde.ts). */
export function epinette(g: Grid, x: number, y0: number, z: number, r: number, mince = false) {
  const H = (mince ? 12 : 9) + Math.floor(r * 8);
  const R = mince ? (H > 16 ? 2 : 1) : H > 13 ? 3 : 2;
  g.fill(x, y0, z, x, y0 + H - 2, z, B.log);
  for (let k = mince ? 3 : 2; k <= H; k++) {
    const t = (H - k) / (H - 2);
    const rr = Math.max(0, Math.round(t * (R + 0.6) - (k % 2 ? 0.9 : 0)));
    for (let dz = -rr; dz <= rr; dz++)
      for (let dx = -rr; dx <= rr; dx++) {
        if (Math.abs(dx) + Math.abs(dz) > rr + (rr >= 2 ? 1 : 0)) continue;
        if (g.get(x + dx, y0 + k, z + dz) === B.air) g.set(x + dx, y0 + k, z + dz, B.spruce);
      }
  }
  g.set(x, y0 + H + 1, z, B.spruce);
}

/** Pin de montagne : long tronc nu, houppier ramassé tout en haut. */
export function pin(g: Grid, x: number, y0: number, z: number, r: number) {
  const H = 11 + Math.floor(r * 7);
  g.fill(x, y0, z, x, y0 + H, z, B.log);
  const cy = y0 + H - 1;
  for (let dy = -3; dy <= 3; dy++) {
    const rr = dy >= 2 ? 1 : dy <= -3 ? 1 : 2;
    for (let dz = -rr; dz <= rr; dz++)
      for (let dx = -rr; dx <= rr; dx++) {
        if (Math.abs(dx) + Math.abs(dz) > rr + (dy % 2 === 0 ? 1 : 0)) continue;
        if (hash2(x + dx * 3, z + dz * 5, 211 + dy) > 0.84) continue;
        if (g.get(x + dx, cy + dy, z + dz) === B.air) g.set(x + dx, cy + dy, z + dz, B.spruce);
      }
  }
  g.set(x, cy + 4, z, B.spruce);
}

/** Tremble (vert en été : look.feuillage = 0) : tronc clair, houppier arrondi. */
export function tremble(g: Grid, x: number, y0: number, z: number, r: number) {
  const T = 5 + Math.floor(r * 4);
  const rx = 2.3 + r * 0.8, ry = 2.6;
  g.fill(x, y0, z, x, y0 + T, z, B.birch);
  const cy = y0 + T;
  for (let dy = -3; dy <= 3; dy++)
    for (let dz = -3; dz <= 3; dz++)
      for (let dx = -3; dx <= 3; dx++) {
        const d = (dx / rx) ** 2 + (dy / ry) ** 2 + (dz / rx) ** 2;
        if (d > 1 - (hash2(x + dx, z + dz, 107 + dy) - 0.5) * 0.5) continue;
        if (g.get(x + dx, cy + dy, z + dz) === B.air) g.set(x + dx, cy + dy, z + dz, B.aspen);
      }
}

/** Arbre mort debout (chicot) ou souche. */
export function chicot(g: Grid, x: number, y0: number, z: number, h: number) {
  g.fill(x, y0, z, x, y0 + h - 1, z, B.log);
}

/** Rocher : petit amas de pierre (rayon 1 à 3), posé sur le sol y0 (un peu enterré). */
export function rocher(g: Grid, x: number, y0: number, z: number, rayon: number, graine = 0, clair = false) {
  const R = Math.ceil(rayon);
  for (let dy = -1; dy <= R; dy++)
    for (let dz = -R; dz <= R; dz++)
      for (let dx = -R; dx <= R; dx++) {
        const d = Math.hypot(dx / rayon, (dy + 0.3) / (rayon * 0.75), dz / (rayon * 0.9)) + (hash2(x + dx * 7, z + dz * 3 + dy * 13, 400 + graine) - 0.5) * 0.45;
        if (d > 1) continue;
        g.set(x + dx, y0 + dy, z + dz, hash2(x + dx, z + dz + dy, 402) > (clair ? 0.55 : 0.85) ? B.gravel : B.stone);
      }
}

// ——— Cubes colorés hors grille (fleurs, touffes, nuages, bouche-trous) ———

export type Cube = {
  /** centre */
  c: V3;
  /** taille (un nombre = cube) */
  s: V3 | number;
  /** couleur '#rrggbb' */
  col: string;
  /** couleur du dessus (défaut : col) */
  haut?: string;
};

const tmp = new THREE.Color();
const FACES_CUBE: { n: V3; q: V3[] }[] = [
  { n: [0, 1, 0], q: [[-1, 1, -1], [-1, 1, 1], [1, 1, 1], [1, 1, -1]] },
  { n: [0, -1, 0], q: [[-1, -1, -1], [1, -1, -1], [1, -1, 1], [-1, -1, 1]] },
  { n: [1, 0, 0], q: [[1, -1, 1], [1, -1, -1], [1, 1, -1], [1, 1, 1]] },
  { n: [-1, 0, 0], q: [[-1, -1, -1], [-1, -1, 1], [-1, 1, 1], [-1, 1, -1]] },
  { n: [0, 0, 1], q: [[-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]] },
  { n: [0, 0, -1], q: [[1, -1, -1], [-1, -1, -1], [-1, 1, -1], [1, 1, -1]] },
];

/** Une seule géométrie pour une liste de pavés colorés (couleur par sommet ; le bas des côtés est assombri). */
export function geometrieCubes(cubes: Cube[], sansDessous = true): THREE.BufferGeometry {
  const pos: number[] = [], nor: number[] = [], col: number[] = [], idx: number[] = [];
  let nv = 0;
  for (const k of cubes) {
    const s: V3 = typeof k.s === 'number' ? [k.s, k.s, k.s] : k.s;
    for (let fi = 0; fi < 6; fi++) {
      if (sansDessous && fi === 1) continue;
      const f = FACES_CUBE[fi];
      tmp.set(fi === 0 ? (k.haut ?? k.col) : k.col);
      for (const q of f.q) {
        pos.push(k.c[0] + (q[0] * s[0]) / 2, k.c[1] + (q[1] * s[1]) / 2, k.c[2] + (q[2] * s[2]) / 2);
        nor.push(f.n[0], f.n[1], f.n[2]);
        const m = fi === 0 ? 1 : q[1] < 0 ? 0.72 : 0.94;
        col.push(tmp.r * m, tmp.g * m, tmp.b * m);
      }
      idx.push(nv, nv + 1, nv + 2, nv, nv + 2, nv + 3);
      nv += 4;
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(nv > 65535 ? new THREE.Uint32BufferAttribute(idx, 1) : new THREE.Uint16BufferAttribute(idx, 1));
  g.computeBoundingSphere();
  return g;
}

/** Touffe d'herbe : trois brins fins de hauteurs différentes (pied en (x, y, z), hauteur du plus grand brin). */
export function touffe(cubes: Cube[], x: number, y: number, z: number, h: number, col: string, haut: string, graine = 0) {
  for (let k = 0; k < 3; k++) {
    const a = hash2(graine, k, 191), b = hash2(graine, k, 192);
    const hh = h * (0.55 + 0.45 * hash2(graine, k, 193));
    cubes.push({ c: [x + (a - 0.5) * 0.3, y + hh / 2, z + (b - 0.5) * 0.3], s: [0.09, hh, 0.09], col, haut });
  }
}

let matCubes: THREE.MeshStandardMaterial | null = null;
/** Matière mate à couleur par sommet (fleurs, touffes, bouche-trous). */
export function matiereCubes(): THREE.MeshStandardMaterial {
  matCubes ??= new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0, envMapIntensity: 0.25 });
  return matCubes;
}

// ——— Teintes (références stables à passer à VoxelWorld) ———

/**
 * Teinte « montagne en été » : herbe vive par grandes plages (jamais bloc par bloc), conifères par bouquets
 * clairs et sombres, eau uniforme, roche variée.
 */
export function teinteNature(x: number, y: number, z: number, id: number): number {
  const v = vnoise(x / 7, z / 7, 3);
  if (id === B.water) return 0.62 + 0.12 * v;
  if (id === B.grass || id === B.reeds) return 0.78 + 0.24 * vnoise(x / 13, z / 13, 21) + 0.16 * vnoise(x / 41 + 3.3, z / 41, 22);
  if (id === B.spruce) return 0.74 + 0.3 * vnoise(x / 9, z / 9, 23) + 0.1 * hash2(Math.floor(x / 3), Math.floor(z / 3), 24);
  if (id === B.aspen) return 0.9 + 0.18 * v;
  if (id === B.stone || id === B.roche || id === B.gravel) return 0.8 + 0.2 * vnoise(x / 5 + y * 0.3, z / 5, 25) + 0.08 * vnoise(x / 23, z / 23 + y * 0.2, 26);
  if (id === B.log) return 0.66 + 0.14 * v;
  if (id === B.dam || id === B.branches || id === B.brush || id === B.sticks) return 0.78 + 0.14 * v;
  return 0.9 + 0.16 * v;
}

const BLANC: readonly [number, number, number] = [1, 1, 1];
/**
 * Nuance de couleur : l'herbe tire par plages vers le jaune (prairie sèche d'août) ou vers le vert frais (près de
 * l'eau), la roche vers le chaud. Sans effet sur les autres blocs.
 */
export function nuanceNature(x: number, y: number, z: number, id: number): readonly [number, number, number] {
  if (id === B.grass || id === B.reeds) {
    const k = (vnoise(x / 19 + 7.7, z / 19, 31) - 0.45) * 1.6 + (vnoise(x / 5, z / 5, 32) - 0.5) * 0.5;
    return k > 0 ? [1 + 0.3 * k, 1 + 0.06 * k, 1 - 0.26 * k] : [1 + 0.2 * k, 1, 1 - 0.1 * k];
  }
  if (id === B.stone || id === B.gravel) {
    const k = vnoise(x / 11 + y * 0.2, z / 11, 33);
    return [1.03 + 0.04 * k, 1.0 + 0.01 * k, 0.96 - 0.03 * k];
  }
  return BLANC;
}

// ——— Lumières ———

/**
 * HEURE DORÉE d'un soir d'août (S01, S02) : soleil bas à l'ouest-sud-ouest (azimut −58°, hauteur 17°), ombres
 * longues qui partent vers le nord-est, brume dorée légère, trembles verts.
 */
export const LOOK_DOREE: Look = {
  ...ETE,
  sunDir: soleil(-58, 17),
  sunColor: '#ffc98c',
  sunIntensity: 3.3,
  skyLight: '#a4c0f2',
  groundLight: '#5c5a34',
  hemiIntensity: 0.5,
  horizon: '#ffe6bc',
  zenith: '#6fa6ea',
  fog: '#ead2ac',
  fogNear: 70,
  fogFar: 1500,
  exposure: 0.9,
  bloom: 0.42,
  vignette: 0.42,
  saturation: 0.16,
  contrast: 0.1,
  feuillage: 0,
  eau: { peu: '#4fb3a6', profond: '#0e3350', lisiere: '#22331c' },
};

/**
 * MATIN frais (S10, S11) : soleil bas au sud-est (azimut 55°, hauteur 16°), lumière claire à peine dorée,
 * ombres bleutées vers l'ouest, brume bleu pâle dans les fonds.
 */
export const LOOK_MATIN: Look = {
  ...ETE,
  sunDir: soleil(55, 16),
  sunColor: '#fff0d0',
  sunIntensity: 3.2,
  skyLight: '#a8caf8',
  groundLight: '#55603a',
  hemiIntensity: 0.52,
  horizon: '#d6ebf6',
  zenith: '#3d86e0',
  fog: '#d3e6ee',
  fogNear: 55,
  fogFar: 900,
  exposure: 0.92,
  bloom: 0.36,
  vignette: 0.38,
  saturation: 0.2,
  contrast: 0.1,
  feuillage: 0,
  eau: { peu: '#48b0a8', profond: '#0c2f4c', lisiere: '#22351e' },
};

/** Recale la brume d'un look sur la distance caméra → cible (grands reculs : sans cela tout se noie). */
export function brumeRecul(look: Look, distance: number, voile = 0.07): Look {
  const pres = distance * 0.5, loin = pres + (distance - pres) / voile;
  if (pres <= look.fogNear && loin <= look.fogFar) return look;
  return { ...look, fogNear: Math.max(look.fogNear, pres), fogFar: Math.max(look.fogFar, loin) };
}
