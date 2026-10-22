import * as THREE from 'three';
import { fbm, hash2, vnoise } from '../../../kit/noise';

// Géographie STYLISÉE de la Méditerranée pour la maquette (échelle MAQUETTE du contrat) :
// 1 unité = 10 km à l'horizontale, verticale ×20 (1 unité verticale = 500 m), niveau actuel y = 0,
// x = 0 au détroit de Gibraltar (x vers l'est), z vers le SUD (convention du kit : sinon la carte est vue en miroir).
// Côtes tracées à la main (lon, lat) puis tramées en colonnes de 1 × 1 ; profondeurs et reliefs
// calculés une seule fois au chargement du module (distance à la côte + bassins + chaînes de montagnes).

export const KX = 8.8; // unités par degré de longitude (vers 38° N)
export const KZ = 11.1; // unités par degré de latitude
export const LAT0 = 37.8;
export const LON0 = -5.6;
export const versX = (lon: number) => (lon - LON0) * KX;
export const versZ = (lat: number) => (LAT0 - lat) * KZ;

// Domaine tramé : x ∈ [X0, X0 + NX], z ∈ [Z0, Z0 + NZ]
export const X0 = -34;
export const NX = 414;
export const Z0 = -98;
export const NZ = 192;
export const FOND = -16; // dessus du socle (bas des colonnes) : 8 km de « bloc-diagramme » sous le niveau de la mer

type P = [number, number];

// —— Mer Méditerranée (sans la mer Noire : fermée en terre, la mer n'a qu'un goulet) ——
const MED: P[] = [
  [-5.6, 36.03], [-5.35, 36.13], [-5.0, 36.45], [-4.4, 36.7], [-3.5, 36.72], [-2.45, 36.82], [-2.0, 36.72], [-1.6, 37.2], [-1.0, 37.57],
  [-0.7, 37.63], [-0.48, 38.3], [0.23, 38.75], [-0.2, 39.1], [-0.33, 39.45], [0.0, 39.95], [0.5, 40.4], [0.9, 40.7], [1.25, 41.08],
  [2.2, 41.38], [3.2, 41.9], [3.3, 42.3], [3.05, 42.75], [3.15, 43.15], [3.7, 43.4], [4.3, 43.45], [4.75, 43.35], [5.05, 43.4], [5.35, 43.3],
  [5.55, 43.2], [5.93, 43.08], [6.4, 43.12], [6.7, 43.25], [7.0, 43.55], [7.3, 43.7], [7.8, 43.8], [8.4, 44.2], [8.93, 44.42], [9.5, 44.2],
  [9.85, 44.05], [10.25, 43.75], [10.3, 43.5], [10.55, 42.95], [11.1, 42.45], [11.8, 42.1], [12.25, 41.73], [13.0, 41.25], [13.55, 41.22],
  [14.0, 40.9], [14.25, 40.83], [14.4, 40.6], [14.75, 40.65], [15.0, 40.3], [15.6, 40.05], [15.8, 39.6], [16.05, 39.2], [16.1, 38.75],
  [15.85, 38.6], [15.65, 38.25], [15.65, 38.0], [16.05, 37.92], [16.5, 38.4], [16.6, 38.8], [17.15, 39.05], [17.1, 39.4], [16.5, 39.75],
  [16.9, 40.3], [17.2, 40.45], [17.95, 40.1], [18.37, 39.8], [18.5, 40.15], [17.95, 40.64], [17.0, 41.1], [16.2, 41.4], [15.95, 41.6],
  [16.2, 41.9], [15.9, 41.95], [15.2, 41.95], [14.6, 42.2], [14.2, 42.47], [13.6, 43.4], [13.5, 43.6], [12.57, 44.06], [12.3, 44.5],
  [12.5, 44.95], [12.35, 45.35], [12.9, 45.6], [13.75, 45.65], [13.6, 45.1], [13.9, 44.8], [14.45, 45.33], [14.9, 44.9], [15.23, 44.12],
  [15.9, 43.6], [16.44, 43.5], [17.4, 43.0], [18.1, 42.64], [18.6, 42.4], [19.0, 42.1], [19.45, 41.5], [19.45, 41.0], [19.48, 40.45],
  [19.9, 40.0], [20.2, 39.55], [20.75, 39.0], [21.1, 38.6], [21.25, 38.2], [21.4, 37.67], [21.65, 37.0], [21.9, 36.75], [22.15, 37.0],
  [22.4, 36.45], [22.75, 36.7], [23.1, 36.45], [23.0, 37.0], [22.75, 37.55], [23.2, 37.6], [23.65, 37.93], [24.03, 37.65], [24.3, 38.0],
  [24.6, 38.15], [24.2, 38.7], [23.3, 39.05], [23.2, 39.2], [23.0, 39.5], [22.6, 40.0], [22.95, 40.55], [23.5, 40.25], [23.4, 39.95],
  [24.0, 40.05], [23.8, 40.4], [24.4, 40.9], [25.2, 40.95], [25.9, 40.85], [26.2, 40.6], [26.2, 40.05], [26.15, 39.9], [26.7, 39.3],
  [26.85, 39.1], [26.4, 38.35], [26.9, 38.0], [27.25, 37.85], [27.2, 37.4], [27.4, 37.03], [28.0, 36.85], [28.25, 36.75], [28.9, 36.65],
  [29.1, 36.62], [29.6, 36.2], [30.4, 36.3], [30.7, 36.88], [31.4, 36.75], [32.0, 36.53], [32.8, 36.02], [33.6, 36.15], [34.1, 36.3],
  [34.6, 36.8], [35.5, 36.6], [36.15, 36.6], [35.9, 36.2], [35.78, 35.52], [35.9, 35.0], [35.8, 34.45], [35.5, 33.9], [35.2, 33.1],
  [34.98, 32.8], [34.77, 32.08], [34.4, 31.5], [33.8, 31.13], [32.6, 31.08], [32.3, 31.27], [31.8, 31.53], [31.0, 31.6], [30.4, 31.47],
  [29.9, 31.2], [29.2, 30.9], [28.9, 30.85], [28.0, 31.1], [27.25, 31.35], [26.0, 31.55], [25.15, 31.6], [24.6, 31.98], [23.97, 32.08],
  [23.1, 32.6], [22.64, 32.77], [21.5, 32.92], [20.6, 32.6], [20.07, 32.1], [19.9, 31.4], [20.1, 30.8], [19.6, 30.35], [18.9, 30.3],
  [18.2, 30.7], [17.2, 31.0], [16.6, 31.2], [15.6, 31.6], [15.2, 32.35], [14.4, 32.55], [13.2, 32.9], [12.1, 32.93], [11.5, 33.15],
  [11.1, 33.25], [10.9, 33.7], [10.4, 33.65], [10.1, 33.9], [10.4, 34.3], [10.75, 34.73], [11.1, 35.2], [11.07, 35.5], [10.65, 35.83],
  [10.6, 36.4], [11.05, 37.07], [10.6, 36.85], [10.3, 36.85], [10.15, 37.15], [9.85, 37.3], [9.2, 37.2], [8.75, 36.95], [7.77, 36.95],
  [7.2, 37.05], [6.9, 36.9], [6.3, 37.05], [5.75, 36.82], [5.08, 36.75], [4.2, 36.9], [3.05, 36.77], [2.4, 36.6], [1.3, 36.52],
  [0.6, 36.15], [0.1, 35.93], [-0.65, 35.72], [-1.35, 35.3], [-2.2, 35.1], [-2.93, 35.25], [-3.93, 35.25], [-4.6, 35.2], [-5.3, 35.65],
  [-5.3, 35.9], [-5.6, 35.86],
];

// —— Atlantique (golfe de Cadix, Portugal, golfe de Gascogne, Maroc atlantique) ——
const ATL: P[] = [
  [-5.5, 36.03], [-5.62, 36.01], [-5.95, 36.18], [-6.3, 36.53], [-6.4, 36.8], [-6.95, 37.15], [-7.4, 37.18], [-7.93, 36.98], [-8.6, 37.1],
  [-9.0, 37.02], [-8.8, 37.9], [-8.85, 38.45], [-9.45, 38.72], [-9.45, 39.4], [-9.0, 40.2], [-8.75, 41.0], [-8.85, 41.9], [-9.25, 42.5],
  [-9.3, 43.05], [-8.3, 43.55], [-7.7, 43.75], [-6.5, 43.57], [-5.0, 43.48], [-3.8, 43.45], [-2.5, 43.4], [-1.75, 43.35], [-1.5, 43.6],
  [-1.25, 44.6], [-1.15, 45.6], [-1.2, 46.4], [-1.3, 47.5], [-12, 47.5], [-12, 29], [-9.9, 29], [-9.65, 30.4], [-9.85, 31.0], [-9.8, 31.5],
  [-9.25, 32.3], [-8.5, 33.25], [-7.6, 33.6], [-6.85, 34.03], [-6.6, 34.3], [-6.2, 35.1], [-6.0, 35.5], [-5.92, 35.79], [-5.8, 35.8], [-5.5, 35.88],
];

// —— Îles (terre dans la mer) ——
const ILES: P[][] = [
  [[2.35, 39.55], [3.1, 39.95], [3.48, 39.7], [3.25, 39.35], [2.75, 39.45]], // Majorque
  [[3.8, 40.05], [4.3, 39.95], [4.2, 39.8], [3.85, 39.9]], // Minorque
  [[1.2, 38.95], [1.6, 39.12], [1.6, 38.85], [1.35, 38.85]], // Ibiza
  [[8.55, 42.38], [8.6, 41.9], [8.8, 41.6], [9.2, 41.37], [9.4, 41.6], [9.55, 42.1], [9.5, 42.7], [9.45, 43.02], [9.3, 42.75], [8.9, 42.65], [8.65, 42.55]], // Corse
  [[8.4, 40.95], [9.2, 41.25], [9.6, 40.95], [9.75, 40.4], [9.65, 39.6], [9.55, 39.15], [9.0, 39.1], [8.6, 38.87], [8.35, 39.1], [8.4, 39.75], [8.5, 40.2], [8.2, 40.6], [8.2, 40.9]], // Sardaigne
  [[12.4, 38.12], [13.3, 38.22], [14.0, 38.03], [15.1, 38.15], [15.55, 38.28], [15.25, 37.9], [15.1, 37.3], [15.25, 37.0], [15.1, 36.65], [14.5, 36.78], [14.0, 37.1], [12.85, 37.58], [12.42, 37.8]], // Sicile
  [[23.5, 35.6], [24.0, 35.55], [24.3, 35.4], [25.0, 35.45], [25.75, 35.33], [26.32, 35.3], [26.2, 34.98], [25.5, 34.98], [24.75, 34.92], [24.0, 35.2], [23.52, 35.25]], // Crète
  [[32.3, 35.05], [32.9, 35.2], [33.7, 35.38], [34.6, 35.7], [34.1, 35.1], [33.9, 34.95], [33.0, 34.6], [32.4, 34.75]], // Chypre
  [[27.7, 36.15], [28.0, 36.45], [28.25, 36.4], [28.15, 36.0], [27.75, 35.9]], // Rhodes
  [[25.85, 39.2], [26.15, 39.4], [26.6, 39.35], [26.4, 39.0], [26.0, 39.05]], // Lesbos
  [[14.3, 35.98], [14.6, 35.88], [14.5, 35.8], [14.25, 35.9]], // Malte
];
// petites îles d'une case (Cyclades, îles Ioniennes, Elbe…)
const ILOTS: P[] = [
  [25.45, 37.05], [25.15, 37.05], [24.42, 36.7], [25.43, 36.42], [25.35, 37.45], [24.85, 37.85], [20.55, 38.2], [19.85, 39.6], [20.85, 37.75],
  [10.25, 42.78], [27.15, 35.6], [22.98, 36.25], [26.0, 38.4], [26.8, 37.7], [27.1, 36.9], [24.6, 37.4],
];

function dansPoly(lon: number, lat: number, poly: P[]): boolean {
  let dedans = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if (yi > lat !== yj > lat && lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) dedans = !dedans;
  }
  return dedans;
}

const ss = (a: number, b: number, t: number) => {
  const u = Math.max(0, Math.min(1, (t - a) / (b - a)));
  return u * u * (3 - 2 * u);
};

/** Bassins (lon, lat, rayon en cases, profondeur en unités) : la profondeur maximale locale. */
const BASSINS: [number, number, number, number][] = [
  [-3.0, 36.0, 12, 2.6], [5.5, 38.8, 45, 5.3], [2.5, 37.7, 30, 5.3], [7.5, 40.5, 25, 5.2], [6.0, 42.2, 18, 5.0],
  [12.5, 39.8, 22, 7.3], [11.5, 40.8, 15, 6.2], [19.0, 36.5, 35, 7.9], [17.5, 38.5, 15, 6.5], [21.0, 35.5, 25, 7.5],
  [28.5, 33.8, 40, 7.0], [32.5, 33.3, 25, 6.5], [27.0, 33.5, 15, 7.4], [25.0, 38.5, 30, 2.4], [25.0, 35.8, 10, 4.0], [18.0, 41.8, 12, 2.4],
];
/** Plafonds (hauts-fonds) : seuil de Sicile, Adriatique, golfe de Gabès. */
const PLAFONDS: [number, number, number, number][] = [
  [12.0, 36.8, 14, 1.2], [13.5, 44.5, 30, 0.6], [15.5, 43.0, 20, 1.5], [11.0, 34.0, 20, 0.6], [12.6, 35.6, 10, 1.6],
];
/** Plateaux continentaux larges (lon, lat, rayon, largeur en cases). */
const PLATEAUX: [number, number, number, number][] = [[4.0, 43.0, 15, 7], [11.0, 34.0, 25, 9], [31.0, 31.5, 12, 4], [10.8, 35.3, 10, 5], [-0.5, 39.5, 10, 4]];

/** Chaînes de montagnes : polylignes (lon, lat), hauteur (unités), demi-largeur (cases). */
const CHAINES: { pts: P[]; h: number; w: number }[] = [
  { pts: [[6.9, 44.0], [7.0, 45.5], [8.0, 46.2], [10.5, 46.5], [13.0, 46.6]], h: 7, w: 7 }, // Alpes
  { pts: [[-1.5, 43.0], [0.5, 42.7], [3.0, 42.5]], h: 5, w: 4 }, // Pyrénées
  { pts: [[8.8, 44.4], [10.5, 44.2], [12.5, 43.2], [13.7, 42.2], [15.0, 41.0], [16.0, 40.0], [16.2, 39.0]], h: 3.6, w: 3.5 }, // Apennins
  { pts: [[-5.0, 36.8], [-3.2, 37.1], [-1.5, 38.0]], h: 4.6, w: 4 }, // Sierra Nevada
  { pts: [[-4.5, 40.5], [-2.0, 41.0]], h: 2.6, w: 4 }, // Système central
  { pts: [[3.0, 45.0], [3.4, 45.6]], h: 2.6, w: 7 }, // Massif central
  { pts: [[14.5, 45.5], [17.5, 43.5], [19.5, 42.0], [20.5, 40.5]], h: 3.6, w: 6 }, // Dinarides
  { pts: [[20.8, 40.3], [21.5, 38.8]], h: 4, w: 4 }, // Pinde
  { pts: [[22.0, 37.8], [22.4, 36.9]], h: 3.4, w: 3.5 }, // Péloponnèse
  { pts: [[22.35, 40.08], [22.35, 40.1]], h: 5.8, w: 2 }, // Olympe
  { pts: [[23.5, 41.6], [25.5, 41.6]], h: 3.6, w: 6 }, // Rhodopes
  { pts: [[28.5, 37.2], [30.5, 37.0], [33.0, 36.9], [35.5, 37.5]], h: 5, w: 5 }, // Taurus
  { pts: [[35.9, 33.9], [36.4, 34.7]], h: 5.4, w: 2.5 }, // Liban
  { pts: [[-8.5, 31.0], [-5.0, 32.5], [-3.0, 33.5], [0.0, 34.3]], h: 5.6, w: 6 }, // Atlas
  { pts: [[0.0, 34.3], [3.0, 35.6], [6.0, 35.5], [8.5, 35.2]], h: 3.6, w: 5 }, // Atlas tellien et saharien
  { pts: [[-5.3, 35.0], [-3.5, 35.0]], h: 4, w: 3 }, // Rif
  { pts: [[9.0, 41.6], [9.2, 42.6]], h: 5.2, w: 2.2 }, // Corse
  { pts: [[9.2, 39.4], [9.3, 40.5]], h: 2.6, w: 3.5 }, // Sardaigne
  { pts: [[13.4, 37.85], [14.6, 37.9]], h: 2.2, w: 2.5 }, // Sicile
  { pts: [[15.0, 37.75], [15.0, 37.76]], h: 6.6, w: 1.8 }, // Etna
  { pts: [[23.8, 35.3], [25.6, 35.2]], h: 4.8, w: 2 }, // Crète
  { pts: [[32.9, 34.95], [32.95, 34.96]], h: 3.9, w: 2 }, // Troodos
  { pts: [[2.65, 39.75], [3.0, 39.85]], h: 2.8, w: 1.4 }, // Tramuntana
  { pts: [[21.7, 32.6], [22.5, 32.6]], h: 1.6, w: 3 }, // Djebel Akhdar
];

function distSeg(px: number, pz: number, ax: number, az: number, bx: number, bz: number) {
  const dx = bx - ax, dz = bz - az;
  const l2 = dx * dx + dz * dz || 1;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / l2));
  return Math.hypot(px - ax - t * dx, pz - az - t * dz);
}

/** Distance chamfrein (8 voisins) aux cases où `source` est vrai. */
function chamfrein(source: Uint8Array): Float32Array {
  const d = new Float32Array(NX * NZ).fill(1e6);
  for (let i = 0; i < d.length; i++) if (source[i]) d[i] = 0;
  const D = Math.SQRT2;
  for (let k = 0; k < NZ; k++)
    for (let i = 0; i < NX; i++) {
      const n = k * NX + i;
      let v = d[n];
      if (i > 0) v = Math.min(v, d[n - 1] + 1);
      if (k > 0) {
        v = Math.min(v, d[n - NX] + 1);
        if (i > 0) v = Math.min(v, d[n - NX - 1] + D);
        if (i < NX - 1) v = Math.min(v, d[n - NX + 1] + D);
      }
      d[n] = v;
    }
  for (let k = NZ - 1; k >= 0; k--)
    for (let i = NX - 1; i >= 0; i--) {
      const n = k * NX + i;
      let v = d[n];
      if (i < NX - 1) v = Math.min(v, d[n + 1] + 1);
      if (k < NZ - 1) {
        v = Math.min(v, d[n + NX] + 1);
        if (i < NX - 1) v = Math.min(v, d[n + NX + 1] + D);
        if (i > 0) v = Math.min(v, d[n + NX - 1] + D);
      }
      d[n] = v;
    }
  return d;
}

export type Terrain = {
  /** hauteur du dessus de chaque colonne (unités), index k * NX + i */
  h: Float32Array;
  /** 1 = case de mer aujourd'hui */
  mer: Uint8Array;
  /** couleur de base (linéaire) */
  col: Float32Array;
  /** 1 = Atlantique (à l'ouest du goulet) */
  atl: Uint8Array;
  /** carte des hauteurs (texture R flottante, filtre au plus proche) */
  tex: THREE.DataTexture;
  /** case du port de Marseille (sea, -0,25) : coin ouest */
  port: { i: number; k: number };
};

export const caseDe = (x: number, z: number) => [Math.floor(x - X0), Math.floor(z - Z0)] as const;
export const centreCase = (i: number, k: number) => [X0 + i + 0.5, Z0 + k + 0.5] as const;

let terrain: Terrain | null = null;
export function terrainMaquette(): Terrain {
  if (terrain) return terrain;
  const N = NX * NZ;
  const mer = new Uint8Array(N), atl = new Uint8Array(N);
  for (let k = 0; k < NZ; k++)
    for (let i = 0; i < NX; i++) {
      const [x, z] = centreCase(i, k);
      const lon = x / KX + LON0, lat = LAT0 - z / KZ;
      let m = dansPoly(lon, lat, MED) || dansPoly(lon, lat, ATL);
      if (m && ILES.some((p) => dansPoly(lon, lat, p))) m = false;
      mer[k * NX + i] = m ? 1 : 0;
      atl[k * NX + i] = m && x < 0 ? 1 : 0;
    }
  for (const [lon, lat] of ILOTS) {
    const [i, k] = caseDe(versX(lon), versZ(lat));
    mer[k * NX + i] = 0;
    atl[k * NX + i] = 0;
  }
  const poser = (x: number, z: number, estMer: boolean) => {
    const [i, k] = caseDe(x, z);
    mer[k * NX + i] = estMer ? 1 : 0;
    atl[k * NX + i] = estMer && x < 0 ? 1 : 0;
  };
  // goulet de Gibraltar : 2 cases de mer (≈ 20 km), Espagne au nord, Maroc au sud
  for (let x = -4.5; x <= 3.5; x += 1) {
    poser(x, 20.5, true);
    poser(x, 19.5, true);
    if (x <= 2.5) {
      poser(x, 18.5, false);
      poser(x, 21.5, false);
    }
  }
  // Marseille : rade ouverte à l'ouest, Vieux-Port de 2 cases, colline et calanques
  for (let x = 95.5; x <= 100.5; x += 1) for (let z = 59.5; z <= 64.5; z += 1) poser(x, -z, false);
  for (let x = 90.5; x <= 94.5; x += 1) for (let z = 59.5; z <= 62.5; z += 1) poser(x, -z, true);
  poser(95.5, -61.5, true);
  poser(96.5, -61.5, true);
  poser(95.5, -59.5, true);

  const terre = new Uint8Array(N);
  for (let n = 0; n < N; n++) terre[n] = mer[n] ? 0 : 1;
  const dMer = chamfrein(terre); // pour la mer : distance à la terre
  const dTerre = chamfrein(mer); // pour la terre : distance à la mer

  const h = new Float32Array(N), col = new Float32Array(N * 3);
  const c = new THREE.Color(), c2 = new THREE.Color();
  const pal = (hex: string) => new THREE.Color(hex);
  const P_ = {
    garrigue: pal('#8f9a5a'), champs: pal('#a6a26c'), foret: pal('#6f7d45'), roche: pal('#8c8070'), rocheHaute: pal('#9d978f'), neige: pal('#eef1f4'),
    ocre: pal('#c9a46a'), ocreSombre: pal('#b08758'), dune: pal('#dcb878'), oasis: pal('#6f8d45'), calcaire: pal('#d6cfbd'),
    sable: pal('#cdb98f'), vase: pal('#9c9282'),
  };
  for (let k = 0; k < NZ; k++)
    for (let i = 0; i < NX; i++) {
      const n = k * NX + i;
      const [x, z] = centreCase(i, k);
      const lon = x / KX + LON0, lat = LAT0 - z / KZ;
      const bruit = fbm(x / 9, z / 9, 7, 3);
      if (mer[n]) {
        // profondeur maximale locale (bassins, puis hauts-fonds)
        let D = 2.2;
        for (const [blo, bla, r, p] of BASSINS) {
          const d = Math.hypot(x - versX(blo), z - versZ(bla)) / r;
          D = Math.max(D, 2.2 + (p - 2.2) * (1 - ss(0.45, 1, d)));
        }
        for (const [blo, bla, r, p] of PLAFONDS) {
          const d = Math.hypot(x - versX(blo), z - versZ(bla)) / r;
          D = Math.min(D, p + (D - p) * ss(0.5, 1, d));
        }
        if (x < 0) D = Math.max(D, 3 + 3.5 * ss(-6, -24, x)); // Atlantique : plaine abyssale à l'ouest
        let s = 2;
        for (const [plo, pla, r, w] of PLATEAUX) {
          const d = Math.hypot(x - versX(plo), z - versZ(pla)) / r;
          s = Math.max(s, 2 + (w - 2) * (1 - ss(0.4, 1, d)));
        }
        const d = dMer[n];
        let p = d <= s ? 0.25 + 0.3 * (d / s) : 0.55 + (D - 0.55) * ss(0, 8, d - s);
        p += (vnoise(x / 6, z / 6, 3) - 0.5) * 0.3 * ss(4, 12, d);
        p = Math.min(Math.max(p, 0.25), D + 0.2);
        const q = p < 1 ? Math.round(p * 4) / 4 : Math.round(p * 2) / 2;
        h[n] = -Math.max(0.25, q);
        c.copy(P_.sable).lerp(P_.vase, ss(0.5, 4, p));
      } else {
        const d = dTerre[n];
        let base = 0.25 + Math.min(0.75, 0.05 * d);
        // plateaux intérieurs
        base += 1.0 * ss(2, 8, d) * (lon > -7.5 && lon < -1.2 && lat > 38.2 && lat < 42.8 ? 1 : 0); // meseta
        base += 1.6 * ss(3, 10, d) * ss(38.0, 38.8, lat) * ss(28.0, 29.5, lon); // Anatolie
        base += 1.3 * ss(3, 10, d) * ss(33.0, 34.0, lat) * (1 - ss(35.0, 35.6, lat)) * ss(-3, -1, lon) * (1 - ss(5, 7, lon)); // hauts plateaux
        base += 0.9 * ss(2, 8, d) * ss(35.8, 36.5, lon); // Levant intérieur
        const desert = ss(33.6, 31.6, lat) * ss(-3, -1, lon);
        base += desert * (0.25 + 0.22 * fbm(x / 4, z / 14, 11, 2));
        let r = 0;
        for (const ch of CHAINES)
          for (let j = 0; j + 1 < ch.pts.length; j++) {
            const [a0, a1] = ch.pts[j], [b0, b1] = ch.pts[j + 1];
            const dd = distSeg(x, z, versX(a0), versZ(a1), versX(b0), versZ(b1));
            r = Math.max(r, ch.h * Math.exp(-((dd / ch.w) ** 2)) * (0.72 + 0.56 * vnoise(x / 3.5, z / 3.5, 5)));
          }
        // vallées du Nil et du Rhône, plaine du Pô : basses et vertes
        const nil = Math.max(1 - Math.abs(lon - 31.2) / 0.25, 0) * ss(31.6, 30.0, lat) + (lat > 30.0 && lat < 31.6 ? Math.max(0, 1 - Math.abs(lon - 31.0) / (0.15 + (lat - 30.0) * 0.8)) : 0);
        const rhone = Math.max(0, 1 - Math.abs(lon - 4.75) / 0.35) * ss(43.4, 43.8, lat) * (1 - ss(45.6, 46.0, lat));
        const po = ss(44.6, 44.8, lat) * (1 - ss(45.2, 45.5, lat)) * ss(7.8, 8.4, lon) * (1 - ss(12.2, 12.6, lon));
        const vallee = Math.min(1, Math.max(nil, rhone, po));
        let hh = Math.max(base, r + base * 0.4);
        hh = hh * (1 - vallee) + 0.25 * vallee;
        hh = Math.max(0.25, hh < 1 ? Math.round(hh * 4) / 4 : Math.round(hh * 2) / 2);
        h[n] = hh;
        // couleur
        if (hh <= 0.5) c.copy(P_.garrigue).lerp(P_.champs, vnoise(x / 5, z / 5, 9));
        else if (hh <= 2) c.copy(P_.foret).lerp(P_.garrigue, vnoise(x / 4, z / 4, 13) * 0.8);
        else c.copy(P_.roche).lerp(P_.rocheHaute, ss(2.5, 5, hh));
        c2.copy(P_.ocre).lerp(P_.ocreSombre, ss(0.5, 3, hh)).lerp(P_.dune, desert * vnoise(x / 3, z / 8, 17));
        const sec = Math.max(desert, ss(35.6, 34.4, lat) * 0.85, lon > 34 && lat < 33.5 ? 0.6 : 0, ss(36.4, 36.8, lon) * 0.7);
        c.lerp(c2, sec);
        if (hh >= 5.5) c.copy(P_.neige);
        if (vallee > 0.5) c.copy(P_.oasis);
      }
      const v = 0.9 + 0.2 * bruit;
      col[n * 3] = c.r * v;
      col[n * 3 + 1] = c.g * v;
      col[n * 3 + 2] = c.b * v;
    }
  // reliefs ponctuels du goulet et de Marseille
  const fixer = (x: number, z: number, hh: number, hex?: string) => {
    const [i, k] = caseDe(x, z);
    const n = k * NX + i;
    h[n] = hh;
    if (hex) {
      c.set(hex);
      col[n * 3] = c.r; col[n * 3 + 1] = c.g; col[n * 3 + 2] = c.b;
    }
  };
  for (let x = -4.5; x <= 3.5; x += 1) {
    fixer(x, 20.5, x < -1 ? -1.0 : -0.75);
    fixer(x, 19.5, x < -1 ? -1.0 : -0.75);
  }
  fixer(2.5, 18.5, 1.0, '#b9ad94'); // rocher de Gibraltar
  fixer(1.5, 21.5, 1.5, '#9a8e78'); // djebel Musa
  fixer(95.5, -61.5, -0.25, '#a99d84');
  fixer(96.5, -61.5, -0.25, '#a99d84');
  for (const [x, z, hh] of [[95.5, 60.5, 0.5], [96.5, 60.5, 0.75], [97.5, 60.5, 0.5], [97.5, 61.5, 0.25], [95.5, 62.5, 0.25], [96.5, 62.5, 0.25], [97.5, 62.5, 0.5]] as const)
    fixer(x, -z, hh, '#b7aa86');
  for (const [x, z, hh] of [[96.5, 59.5, 0.75], [97.5, 59.5, 1.0], [98.5, 59.5, 1.25], [98.5, 60.5, 1.0], [99.5, 59.5, 1.0], [99.5, 60.5, 0.75]] as const) fixer(x, -z, hh, '#d6cfbd');

  const tex = new THREE.DataTexture(h, NX, NZ, THREE.RedFormat, THREE.FloatType);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.needsUpdate = true;
  const [pi, pk] = caseDe(95.5, -61.5);
  terrain = { h, mer, col, atl, tex, port: { i: pi, k: pk } };
  return terrain;
}

/** Hauteur du dessus de la colonne sous (x, z). */
export function hauteurEn(x: number, z: number): number {
  const t = terrainMaquette();
  const [i, k] = caseDe(x, z);
  if (i < 0 || k < 0 || i >= NX || k >= NZ) return FOND;
  return t.h[k * NX + i];
}

/** Niveau de la Méditerranée selon `vide` (0 = aujourd'hui, 1 = quelques lacs au plus profond). */
export const niveauMer = (vide: number) => -7.1 * Math.max(0, Math.min(1, vide));

/** Ligne de coupe en long (bassin ouest → seuil de Sicile → mer Ionienne → bassin levantin) : z = coupeZ(x). */
export const coupeZ = (x: number) => 0.3 * (x - 90) - 18;

/** Petit hachage déterministe réutilisé par les éléments animés. */
export const h01 = (a: number, b: number, s = 0) => hash2(a, b, s);
