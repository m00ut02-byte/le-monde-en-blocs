import * as THREE from 'three';
import { fbm, hash2, vnoise } from '../../../kit/noise';
import type { V3 } from '../../../kit/camera';
import { champ, Matiere, pave, Tampon, Teinte } from './mailleur';
import { buisson, caillou, maison, palmier, saguaro } from './vegetal';

// Le terrain du désert de Lake Havasu, construit UNE fois par onglet (getTerrainArizona) :
//  - la zone détaillée en colonnes d'un mètre (canal déjà creusé dedans), le lointain en colonnes de 6 m (mesas, buttes) ;
//  - les BOUCHONS de sable qui remplissent le canal tant qu'il n'est pas creusé (un petit maillage par tronçon :
//    creuser = les faire descendre un par un, aucun maillage n'est reconstruit) et les tas de déblais des berges ;
//  - le semis (saguaros, buissons secs, cailloux), les remblais d'accès, et l'habillage de la carte postale
//    (gazon, promenade, palmiers, maisons à colombages).
// Monde : 1 unité = 1 m, Y en haut, +X = est, +Z = sud. Le pont (construit ailleurs) est le long de X, centré à l'origine.

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

/** zone détaillée (colonnes d'un mètre) */
export const ZONE = { x0: -96, x1: 96, z0: -132, z1: 108 };
/** le canal : 30 de large (x de −15 à +15), il file le long de Z ; fond à −2,5 ; plein, l'eau est à −0,5 */
export const CANAL = { demi: 15, zN: -100, zS: 100, yFond: -2.5, yPlein: -0.5, yVague: -1.8, troncon: 8, nD: 12 };
/** la route goudronnée, droite, le long de Z */
export const ROUTE = { x0: -49, x1: -42, axe: -45.5, largeur: 7 };
/** le chantier : sol damé au sud du pont */
export const CHANTIER = { x0: 2, x1: 31, z0: 5, z1: 27 };
/** la piste de terre qui quitte le chantier vers l'est */
export const PISTE = { x0: 31, x1: 96, z0: 14, z1: 18 };
/** la digue de roche qui ferme le canal au nord (la vanne est dans sa face sud) */
export const DIGUE = { z0: -116, z1: -100, demi: 64 };
/** remblais d'accès au pont (option) */
export const REMBLAI = { x0: 20, x1: 58, demi: 2.5, haut: 6 };

export const dansCanal = (x: number, z: number) => Math.abs(x) < CANAL.demi && z >= CANAL.zN && z < CANAL.zS;

const dansZone = (x: number, z: number) => x >= ZONE.x0 && x < ZONE.x1 && z >= ZONE.z0 && z < ZONE.z1;

/** relief du sol hors canal : 0 presque partout, la digue au nord, des affleurements de roche à l'écart */
export function relief(x: number, z: number): number {
  if (!dansZone(x, z)) return 0;
  if (z >= DIGUE.z0 && z < DIGUE.z1 && Math.abs(x) < DIGUE.demi) {
    const bout = clamp((DIGUE.demi - Math.abs(x)) / 16, 0, 1);
    const nord = clamp((z - DIGUE.z0 + 1) / 7, 0, 1);
    const hd = (3.2 + 4.2 * fbm(x / 11, z / 9, 610, 3)) * Math.min(1, bout * 1.3) * (0.3 + 0.7 * nord);
    return Math.max(0.5, Math.round(hd * 2) / 2);
  }
  const libre = (x > 34 || x < -58) && !(Math.abs(z) < 10 && Math.abs(x) < 62) && !(x > 28 && z > PISTE.z0 - 4 && z < PISTE.z1 + 4) && !(x > 0 && x < CHANTIER.x1 + 6 && z > 0 && z < CHANTIER.z1 + 5);
  if (!libre) return 0;
  const bord = Math.min(x - ZONE.x0, ZONE.x1 - x, z - ZONE.z0, ZONE.z1 - z);
  const m = clamp((bord - 4) / 8, 0, 1) * clamp((x > 0 ? x - 34 : -58 - x) / 8, 0, 1);
  const f = fbm(x / 13 + 5.2, z / 13 - 3.1, 620, 3);
  return Math.min(3, Math.floor(Math.max(0, f - 0.6) * 16 * m * 2) / 2);
}

/** hauteur du dessus du sol au point (x, z), canal creusé */
export function hauteurSol(x: number, z: number): number {
  const xc = Math.floor(x) + 0.5, zc = Math.floor(z) + 0.5;
  return dansCanal(xc, zc) ? CANAL.yFond : relief(xc, zc);
}

// ——— Matières ———
const COTE_TERRE: Matiere['cote'] = ['paroi'];
const M_SABLE: Matiere = { haut: ['sable', 'sable', 'sableRide', 'sable', 'cailloux'], cote: COTE_TERRE };
const M_RIDE: Matiere = { haut: ['sableRide', 'sableRide', 'sable'], cote: COTE_TERRE };
const M_CAILLOUX: Matiere = { haut: ['cailloux', 'cailloux', 'sable'], cote: COTE_TERRE };
const M_DALLE: Matiere = { haut: ['roche', 'roche', 'rocheFissure'], cote: COTE_TERRE };
const M_ROCHE: Matiere = { haut: ['roche', 'roche', 'rocheFissure'], cote: ['strate', 'strate', 'strateClaire'] };
const M_FOND: Matiere = { haut: ['fond', 'fond', 'fond', 'fond', 'fond', 'fondBoue'], cote: COTE_TERRE };
const M_FOND_TRACES: Matiere = { haut: ['fondTraces'], cote: COTE_TERRE, rot: 0 };
const M_ROUTE: Matiere = { haut: ['asphalte'], cote: COTE_TERRE, rot: 0 };
const M_LIGNE: Matiere = { haut: ['asphalteLigne'], cote: COTE_TERRE, rot: 0 };
const M_GRAVIER: Matiere = { haut: ['gravier'], cote: COTE_TERRE };
const M_DAME: Matiere = { haut: ['dame'], cote: COTE_TERRE };
const M_DAME_TRACES: Matiere = { haut: ['dameTraces'], cote: COTE_TERRE, rot: 1 };
const M_PISTE: Matiere = { haut: ['dameTraces', 'dame'], cote: COTE_TERRE, rot: 1 };
const M_ROCHE_UNIE: Matiere = { haut: ['roche', 'roche', 'rocheFissure'], cote: ['strate'] };
const M_TALUS: Matiere = { haut: ['cailloux', 'sable', 'roche'], cote: ['paroi', 'strate'] };
const M_REMBLAI: Matiere = { haut: ['dame'], cote: ['paroi'] };
const M_DEBLAI: Matiere = { haut: ['deblai'], cote: ['deblai'] };

/** matière du dessus du sol naturel ou aménagé au point (x, z), canal NON creusé */
export function matSurface(x: number, z: number, h = 0): Matiere {
  if (h > 0.4) return M_ROCHE;
  if (x >= ROUTE.x0 && x < ROUTE.x1) return Math.floor(x) === -46 && ((Math.floor(z) % 6) + 6) % 6 < 3 ? M_LIGNE : M_ROUTE;
  if ((x >= ROUTE.x0 - 1 && x < ROUTE.x0) || (x >= ROUTE.x1 && x < ROUTE.x1 + 1)) return M_GRAVIER;
  // chantier : bord irrégulier
  const b = (vnoise(x / 3.1, z / 3.1, 601) - 0.5) * 3;
  if (x > CHANTIER.x0 + b && x < CHANTIER.x1 + b && z > CHANTIER.z0 + b * 0.6 && z < CHANTIER.z1 + b) return Math.abs(z - 16 - 2.5 * Math.sin(x / 7)) < 1.2 ? M_DAME_TRACES : M_DAME;
  if (x >= PISTE.x0 - 2 && x < PISTE.x1 && z > PISTE.z0 + b * 0.4 && z < PISTE.z1 + b * 0.4) return M_PISTE;
  if (fbm(x / 17 + 3.3, z / 17 - 8.1, 602, 3) > 0.62 + 0.2 * clamp(1 - Math.hypot(x, z) / 40, 0, 1)) return M_DALLE;
  if (vnoise(x / 5.3, z / 5.3, 603) > 0.74) return M_CAILLOUX;
  if (fbm(x / 34, z / 13, 604, 2) > 0.56) return M_RIDE;
  return M_SABLE;
}

// ——— Teintes ———
/** strates des falaises : chaque lit a sa valeur et sa nuance (rouge, brun-violet, grès crème) */
export function teinteStrate(x: number, y: number, z: number): Teinte {
  const b = Math.floor((y + 2.4 * vnoise(x / 70, z / 70, 640)) / 2.6);
  const l = 0.8 + 0.3 * hash2(b, 0, 641);
  const n = hash2(b, 1, 642);
  if (n > 0.8) return [l * 1.2, l * 1.13, l * 1.02];
  if (n < 0.22) return [l * 0.9, l * 0.8, l * 0.84];
  return [l, l * 0.97, l * 0.95];
}

export function teinteSol(x: number, y: number, z: number, face: 0 | 1): Teinte {
  if (face === 1 && y > 0.2) return teinteStrate(x, y, z);
  const l = 0.9 + 0.12 * vnoise(x / 9, z / 9, 631) + 0.1 * vnoise(x / 37 + 1.7, z / 37 - 0.4, 632);
  const k = (vnoise(x / 53 + 7, z / 53, 633) - 0.5) * 0.14;
  return [l * (1 + k), l, l * (1 - k * 1.4)];
}

// ——— Lointain : mesas et buttes ———
type Mesa = { x: number; z: number; a: number; b: number; h: number; g: number };
export const MESAS: Mesa[] = [
  { x: -205, z: -335, a: 92, b: 56, h: 66, g: 1 },
  { x: 168, z: -300, a: 84, b: 48, h: 54, g: 2 },
  { x: 60, z: -238, a: 16, b: 14, h: 45, g: 3 },
  { x: -78, z: -228, a: 14, b: 13, h: 39, g: 4 },
  { x: -52, z: -470, a: 62, b: 40, h: 75, g: 5 },
  { x: 118, z: -500, a: 80, b: 44, h: 60, g: 15 },
  { x: 14, z: -352, a: 12, b: 11, h: 36, g: 12 },
  { x: 310, z: -150, a: 60, b: 90, h: 60, g: 6 },
  { x: 222, z: -60, a: 16, b: 16, h: 42, g: 13 },
  { x: 170, z: -150, a: 11, b: 10, h: 30, g: 16 },
  { x: -320, z: -120, a: 70, b: 100, h: 63, g: 7 },
  { x: -230, z: 10, a: 18, b: 16, h: 36, g: 14 },
  { x: -180, z: -130, a: 12, b: 11, h: 33, g: 17 },
  { x: -340, z: 150, a: 60, b: 80, h: 45, g: 8 },
  { x: 330, z: 110, a: 60, b: 70, h: 51, g: 9 },
  { x: -110, z: 420, a: 120, b: 50, h: 54, g: 10 },
  { x: 190, z: 400, a: 80, b: 50, h: 45, g: 11 },
];

/** [hauteur, part rocheuse (1 = falaise et sommet, 0 = talus d'éboulis)] au point (x, z) */
function hMesa(m: Mesa, x: number, z: number): [number, number] {
  const dx = (x - m.x) / m.a, dz = (z - m.z) / m.b;
  if (Math.abs(dx) > 1.9 || Math.abs(dz) > 1.9) return [0, 0];
  const ang = Math.atan2(dz, dx);
  const lobes = 1 + 0.15 * Math.sin(ang * 3 + m.g) + 0.09 * Math.sin(ang * 5 + m.g * 2.3) + 0.2 * (vnoise(x / 38, z / 38, 650 + m.g) - 0.5);
  const d = Math.pow(Math.pow(Math.abs(dx), 3) + Math.pow(Math.abs(dz), 3), 1 / 3) / lobes;
  if (d < 0.68) return [m.h * (0.95 + 0.05 * vnoise(x / 22, z / 22, 660)), 1];
  if (d < 0.8) return [m.h * 0.8, 1];
  if (d >= 1.5) return [0, 0];
  const talus = m.h * 0.46 * (1 - (d - 0.8) / 0.7);
  return [talus, d < 0.86 ? 1 : 0];
}

const C_LOIN = 6, N_LOIN = 180, X0_LOIN = -540;

function lointain(x: number, z: number): [number, number] {
  let h = 0, roc = 0;
  for (const m of MESAS) {
    const [hm, r] = hMesa(m, x, z);
    if (hm > h) { h = hm; roc = r; }
  }
  const dist = Math.hypot(x, z);
  if (h < 1 && dist > 190) {
    const f = Math.max(0, fbm(x / 90 + 2.2, z / 90 - 1.4, 670, 3) - 0.56) * 24 * clamp((dist - 190) / 60, 0, 1);
    if (f > 1.5) return [Math.min(4.5, Math.floor(f / 1.5) * 1.5), 1];
  }
  return [Math.round(h / 3) * 3, roc];
}

// ——— Semis ———
/** saguaros posés à la main autour du pont : [x, z, hauteur] */
export const SAGUAROS: [number, number, number][] = [
  [-25.5, -14, 5.4], [27, -21, 6.4], [-33, -35, 5.0], [39, -45, 6.0], [25.5, -62, 5.2], [-27, -78, 5.6],
  [-28, 31, 5.8], [32, 30, 5.4], [-31, 46, 4.8], [30, 55, 6.2], [36, 4, 4.6],
  [-37.5, -9, 5.4], [-56, 9, 6.0], [-37, 49, 5.0], [-58, -41, 6.6], [-36.5, -72, 5.6], [-55, 72, 5.8], [-38, 84, 6.4],
];
/** le saguaro vedette, sous l'arche centrale du pont (il est sur le tracé du canal : il disparaît dès qu'on creuse) */
export const CACTUS_VEDETTE = { x: 2.3, z: 0.9, h: 3.3 };

const MAISONS: [number, number, number, number, number][] = [[-31, -17, 7, 6, 3.4], [-34, -29, 6, 5, 3.0], [-30, -41, 8, 6, 3.6], [31, -33, 7, 6, 3.2]];

function semisLibre(x: number, z: number): boolean {
  if (Math.abs(x) < 16.5) return false;
  if (MAISONS.some(([mx, mz, w, d]) => Math.abs(x - mx) < w / 2 + 1.5 && Math.abs(z - mz) < d / 2 + 1.5)) return false;
  if (x > ROUTE.x0 - 5 && x < ROUTE.x1 + 4) return false;
  if (x > CHANTIER.x0 - 4 && x < CHANTIER.x1 + 4 && z > CHANTIER.z0 - 4 && z < CHANTIER.z1 + 4) return false;
  if (x > PISTE.x0 - 2 && z > PISTE.z0 - 2 && z < PISTE.z1 + 2) return false;
  if (Math.abs(z) < 10 && Math.abs(x) > 19 && Math.abs(x) < 62) return false;
  if (Math.abs(z) < 5 && Math.abs(x) < 22) return false;
  if (z >= DIGUE.z0 - 2 && z < DIGUE.z1 + 2 && Math.abs(x) < DIGUE.demi + 2) return false;
  return x > ZONE.x0 + 3 && x < ZONE.x1 - 3 && z > ZONE.z0 + 3 && z < ZONE.z1 - 3;
}

// ——— Bouchons du canal ———
export type Troncon = {
  /** bornes le long de Z */
  z0: number;
  z1: number;
  /** rang depuis le pont (0 = sous le pont) */
  d: number;
  /** trois bouchons côte à côte le long de X (ouest, milieu, est) */
  bouchons: THREE.BufferGeometry[];
  /** tas de déblais des deux berges (null près du pont) */
  deblais: THREE.BufferGeometry | null;
};

/** enfoncement du bouchon j (0 ouest, 1 milieu, 2 est) du tronçon de rang d : 0 = intact, 1 = disparu */
export function enfoncement(creuse: number, d: number, j: number): number {
  const duree = 0.11;
  const depart = ((d + [0.35, 0, 0.6][j]) / (CANAL.nD + 0.6)) * (1 - duree);
  return clamp((creuse - depart) / duree, 0, 1);
}

export type TerrainArizona = {
  sol: THREE.BufferGeometry;
  lointain: THREE.BufferGeometry;
  semis: THREE.BufferGeometry;
  /** semis des berges (de 16,5 à 26 du milieu du canal) : remplacé par le gazon en carte postale */
  semisBerges: THREE.BufferGeometry;
  cactusVedette: THREE.BufferGeometry;
  troncons: Troncon[];
  remblais: THREE.BufferGeometry;
  carte: THREE.BufferGeometry;
  palmiers: V3[];
};

let terrain: TerrainArizona | null = null;

export function getTerrainArizona(): TerrainArizona {
  if (terrain) return terrain;

  // ——— zone détaillée, canal creusé ———
  const sol = champ(new Tampon(), {
    x0: ZONE.x0, z0: ZONE.z0, nx: ZONE.x1 - ZONE.x0, nz: ZONE.z1 - ZONE.z0, c: 1,
    h: (i, j) => {
      const x = ZONE.x0 + i + 0.5, z = ZONE.z0 + j + 0.5;
      return dansCanal(x, z) ? CANAL.yFond : relief(x, z);
    },
    mat: (i, j, h) => {
      const x = ZONE.x0 + i + 0.5, z = ZONE.z0 + j + 0.5;
      if (!dansCanal(x, z)) return matSurface(x, z, h);
      const ax = Math.abs(x + 3 * Math.sin(z / 19));
      return (ax > 4 && ax < 5) || (ax > 7 && ax < 8) ? M_FOND_TRACES : M_FOND;
    },
    teinte: (x, y, z, face) => (face === 0 && dansCanal(x, z) ? 0.86 + 0.2 * vnoise(x / 7, z / 7, 634) + 0.1 * vnoise(x / 23, z / 23, 636) : teinteSol(x, y, z, face)),
  }).geometrie();

  // ——— lointain : colonnes de 6 m, trou à la place de la zone détaillée, puis un sol uni jusqu'à l'horizon ———
  const loin = new Tampon();
  const cache = new Map<number, [number, number]>();
  const L = (i: number, j: number) => {
    const k = i + 1 + (j + 1) * 1000;
    let v = cache.get(k);
    if (!v) cache.set(k, (v = lointain(X0_LOIN + (i + 0.5) * C_LOIN, X0_LOIN + (j + 0.5) * C_LOIN)));
    return v;
  };
  champ(loin, {
    x0: X0_LOIN, z0: X0_LOIN, nx: N_LOIN, nz: N_LOIN, c: C_LOIN,
    h: (i, j) => {
      const x = X0_LOIN + (i + 0.5) * C_LOIN, z = X0_LOIN + (j + 0.5) * C_LOIN;
      return dansZone(x, z) ? null : L(i, j)[0];
    },
    mat: (i, j, h) => {
      const x = X0_LOIN + (i + 0.5) * C_LOIN;
      if (h < 0.1) return x > -48 && x < -42 ? M_ROUTE : fbm(x / 60, (X0_LOIN + j * C_LOIN) / 60, 605, 2) > 0.58 ? M_DALLE : M_SABLE;
      return L(i, j)[1] > 0.5 ? M_ROCHE_UNIE : M_TALUS;
    },
    teinte: (x, y, z, face) => {
      if (y < 0.1) return teinteSol(x, y, z, 0);
      const s = teinteStrate(x, y, z);
      if (face === 1) return s;
      // dessus des mesas : la roche du lit sommital, un peu éclaircie par le ciel
      const l = 0.95 + 0.12 * vnoise(x / 30, z / 30, 635);
      return typeof s === 'number' ? s * l : [s[0] * l, s[1] * l, s[2] * l];
    },
  });
  const R = 3200, B = -X0_LOIN, px: [number, number, number, number] = [0.5, 0.5, 0.5625, 0.5625];
  const plaque = (xa: number, za: number, xb: number, zb: number) => loin.quad([xa, 0, za], [0, 0, zb - za], [xb - xa, 0, 0], [0, 1, 0], 'sable', 0.98, 1, px);
  plaque(-R, -R, R, -B);
  plaque(-R, B, R, R);
  plaque(-R, -B, -B, B);
  plaque(B, -B, R, B);

  // ——— semis : saguaros, buissons secs, cailloux ———
  const semis = new Tampon(), berges = new Tampon();
  SAGUAROS.forEach(([x, z, h], k) => saguaro(semis, x, relief(x, z), z, h, 100 + k * 7));
  for (let gz = ZONE.z0; gz < ZONE.z1; gz += 8)
    for (let gx = ZONE.x0; gx < ZONE.x1; gx += 8) {
      for (let n = 0; n < 3; n++) {
        const g = gx * 31 + gz * 17 + n * 1009;
        const x = gx + hash2(g, 1, 831) * 8, z = gz + hash2(g, 2, 831) * 8;
        if (!semisLibre(x, z)) continue;
        if (SAGUAROS.some(([sx, sz]) => Math.hypot(sx - x, sz - z) < 3)) continue;
        const y = relief(Math.floor(x) + 0.5, Math.floor(z) + 0.5);
        // pas à cheval sur une marche de roche
        if ([[-1, 0], [1, 0], [0, -1], [0, 1]].some(([a, b]) => relief(Math.floor(x + a) + 0.5, Math.floor(z + b) + 0.5) !== y)) continue;
        const r = hash2(g, 3, 831);
        const t = Math.abs(x) < 26 ? berges : semis;
        if (r < 0.1 && Math.hypot(x, z) > 46 && Math.abs(x) > 26) saguaro(semis, x, y, z, 3.6 + 3.4 * hash2(g, 4, 831), g);
        else if (r < 0.55) buisson(t, x, y, z, g, 0.8 + 0.7 * hash2(g, 5, 831));
        else if (r < 0.88) caillou(t, x, y, z, g, 0.7 + 0.9 * hash2(g, 6, 831));
      }
    }
  const vedette = saguaro(new Tampon(), CACTUS_VEDETTE.x, 0, CACTUS_VEDETTE.z, CACTUS_VEDETTE.h, 5, 2).geometrie();

  // ——— bouchons et déblais, tronçon par tronçon ———
  const troncons: Troncon[] = [];
  const ajoute = (z0: number, d: number) => {
    const bouchons = [0, 1, 2].map((j) => {
      const xb = -CANAL.demi + j * 10;
      const t = champ(new Tampon(), {
        x0: xb, z0, nx: 10, nz: CANAL.troncon, c: 1, base: CANAL.yFond,
        h: () => 0,
        mat: (i, jj) => matSurface(xb + i + 0.5, z0 + jj + 0.5, 0),
        teinte: (x, y, z, face) => (face === 1 ? 0.9 : teinteSol(x, y, z, 0)),
      });
      // le semis du tracé du canal part avec son bouchon (rien sous le pont ni sur le chantier)
      for (let n = 0; n < 4; n++) {
        const g = Math.round(z0) * 53 + j * 211 + n * 1013;
        const x = xb + 0.8 + hash2(g, 1, 833) * 8.4, z = z0 + 0.8 + hash2(g, 2, 833) * (CANAL.troncon - 1.6);
        if (Math.abs(z) < 7.5 || (x > CHANTIER.x0 - 2 && z > CHANTIER.z0 - 2 && z < CHANTIER.z1 + 2)) continue;
        if (hash2(g, 3, 833) < 0.5) buisson(t, x, 0, z, g, 0.8 + 0.6 * hash2(g, 5, 833));
        else caillou(t, x, 0, z, g, 0.7 + 0.8 * hash2(g, 6, 833));
      }
      return t.geometrie();
    });
    let deblais: THREE.BufferGeometry | null = null;
    const zm = z0 + CANAL.troncon / 2;
    if (d > 0 && Math.abs(zm) > 9) {
      const t = new Tampon();
      for (const s of [-1, 1]) {
        const xa = s > 0 ? 17 : -22;
        champ(t, {
          x0: xa, z0: z0 + 1, nx: 5, nz: 6, c: 1, base: 0, graine: d * 7 + s,
          h: (i, j) => {
            const v = 1.7 * (1 - Math.max(Math.abs(i - 2) / 2.6, Math.abs(j - 2.5) / 3.4)) + (hash2(i + d * 5, j + s * 3 + Math.round(z0), 841) - 0.5) * 0.7;
            const q = Math.round(v * 2) / 2;
            return q > 0 ? q : null;
          },
          mat: () => M_DEBLAI,
          teinte: (x, _y, z) => 0.88 + 0.2 * hash2(Math.floor(x), Math.floor(z), 842),
        });
      }
      deblais = t.geometrie();
    }
    troncons.push({ z0, z1: z0 + CANAL.troncon, d, bouchons, deblais });
  };
  ajoute(-4, 0);
  for (let d = 1; d <= CANAL.nD; d++) {
    ajoute(-4 - d * CANAL.troncon, d);
    ajoute(-4 + d * CANAL.troncon, d);
  }

  // ——— remblais d'accès (option) : rampe damée de chaque côté, jusqu'au niveau de la chaussée ———
  const remb = new Tampon();
  for (const s of [-1, 1]) {
    const nx = REMBLAI.x1 - REMBLAI.x0;
    champ(remb, {
      x0: s > 0 ? REMBLAI.x0 : -REMBLAI.x1, z0: -9, nx, nz: 18, c: 1, base: 0,
      h: (i, j) => {
        const ax = (s > 0 ? i : nx - 1 - i) + 0.5;
        const sommet = REMBLAI.haut * clamp((nx - ax) / (nx - 7), 0, 1);
        const v = Math.min(sommet, sommet - (Math.abs(j - 8.5) - REMBLAI.demi));
        const q = Math.floor(v * 2 + 0.5) / 2;
        return q > 0 ? q : null;
      },
      mat: (_i, j) => (Math.abs(j - 8.5) < REMBLAI.demi ? M_REMBLAI : M_TALUS),
      teinte: (x, y, z, face) => (face === 1 ? 0.92 : teinteSol(x, y, z, 0)),
    });
  }

  // ——— carte postale : gazon, promenade dallée, palmiers, lauriers-roses, maisons à colombages ———
  const carte = new Tampon();
  const palmiers: V3[] = [];
  for (const s of [-1, 1]) {
    const x0 = s > 0 ? CANAL.demi : -CANAL.demi - 9, x1 = s > 0 ? CANAL.demi + 9 : -CANAL.demi;
    for (const [za, zb] of [[CANAL.zN + 2, CANAL.zS - 2]]) {
      pave(carte, [x0, 0, za], [x1, 0.1, zb], 'gazon', { teinte: (x, _y, z) => 0.9 + 0.2 * vnoise(x / 4, z / 4, 851) });
      const xp0 = s > 0 ? CANAL.demi : -CANAL.demi - 1.6, xp1 = s > 0 ? CANAL.demi + 1.6 : -CANAL.demi;
      pave(carte, [xp0, 0, za], [xp1, 0.18, zb], 'dalle', { teinte: 0.98 });
      for (let z = za + 3; z < zb - 1; z += 7) pave(carte, [s * (CANAL.demi + 0.25) - 0.16, 0.18, z - 0.16], [s * (CANAL.demi + 0.25) + 0.16, 0.78, z + 0.16], 'dalle', { teinte: 0.8, lumBas: 0.8 });
    }
    [9, 20, 33, 47, 62, 78, 93].forEach((az, k) => {
      for (const sz of [-1, 1]) {
        const g = 900 + k * 11 + (s > 0 ? 3 : 0) + (sz > 0 ? 50 : 0);
        const x = s * (19.4 + hash2(g, 1, 852) * 3), z = sz * (az + hash2(g, 2, 852) * 3);
        const H = 6.4 + 3.2 * hash2(g, 3, 852);
        palmier(carte, x, 0.1, z, H, g);
        palmiers.push([x, 0.1, z]);
        if (hash2(g, 4, 852) > 0.35) buisson(carte, x + s * 1.6, 0.1, z + 2.6 * sz, g, 1.4, 'fleurs');
      }
    });
  }
  MAISONS.forEach(([mx, mz, w, d, hm], k) => maison(carte, mx, mz, w, d, hm, 61 + k));

  terrain = { sol, lointain: loin.geometrie(), semis: semis.geometrie(), semisBerges: berges.geometrie(), cactusVedette: vedette, troncons, remblais: remb.geometrie(), carte: carte.geometrie(), palmiers };
  return terrain;
}
