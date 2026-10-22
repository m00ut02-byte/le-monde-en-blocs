import * as THREE from 'three';
import { B, buildMeshes, Grid } from '../../../kit/voxel';
import { fbm, vnoise } from '../../../kit/noise';
import { CREST, CX, DAM_X0, DAM_X1, damZ, getMonde, LAKE_TOP, MARSH, SX, SY, SZ, TINT } from '../../../castor/monde';

// Monde de l'accéléré S09 : le monde du test castor (castor/monde.ts), décomposé pour l'animer
// SANS reconstruire de maillage à chaque image :
//  1) VALLÉE : la grille du monde sans le barrage et sans l'eau du lac (1980 : une prairie humide
//     traversée par un étang ; le fond du futur lac est enherbé) — un seul maillage, mis en cache ;
//  2) BARRAGE : les blocs du barrage d'origine, découpés en TRONÇONS le long de X (un petit maillage
//     par tronçon) qu'on fait apparaître un par un avec un petit « pop » ;
//  3) LAC : l'eau du lac remplie jusqu'à chaque niveau entier (18 → 24), un maillage d'eau par niveau
//     (profondeur et distance à la rive justes) ; entre deux niveaux, on glisse le maillage du niveau
//     supérieur vers le bas (moins d'un bloc).
// Tout est construit à la demande puis mémorisé au niveau du module (une fois par onglet de rendu).

/** Bloc « fantôme » : jamais dessiné, mais pas vide (bouche les faces d'eau, coupe la neige du kit). */
const MARQUE = 250;
/** Niveau d'eau du lac en 1980 (seulement le ruisseau qui traverse la prairie) et une fois le barrage fini. */
export const NIVEAU_1980 = MARSH - 1;
export const NIVEAU_PLEIN = LAKE_TOP;
/** Largeur d'un tronçon de barrage (blocs) et y de la base des tronçons (pivot du pop). */
export const TRONCON_L = 9;
export const BASE_BARRAGE = MARSH - 1;

// ——— Reprise exacte du terrain de castor/monde.ts (colonnes sous l'emprise du barrage) ———
// (fonctions privées de monde.ts recopiées : si monde.ts change, ce bloc doit suivre ; un contrôle
// compte les écarts avec la grille d'origine — voir ACCELERE.ecarts)
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const sm = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const creekX = (z: number) => CX + 16 * Math.sin(z / 41) + 7 * Math.sin(z / 14 + 1.3);
const nearHero = (x: number) => Math.abs(x + 0.5 - (CX + 0.5)) < 6;
/** 1980 : le ruisseau continue en amont, à travers la future cuvette du lac (eau toujours présente). */
const estRuisseau = (x: number, y: number, z: number) => y === MARSH && Math.abs(x + 0.5 - creekX(z + 0.5)) < 1.2 + vnoise(z / 6, 3, 35) * 1.1;
type Col = { h: number; surf: number; water: number; under: number; lake: boolean; marsh: boolean };
function column(x: number, z: number): Col {
  const xc = x + 0.5, zc = z + 0.5;
  const sd = zc - damZ(xc);
  const hi = 29 + fbm(x / 70, z / 70, 11, 4) * 11 + (vnoise(x / 9, z / 9, 12) - 0.5) * 1.6;
  const grassy = vnoise(x / 6, z / 6, 13);
  if (sd > 0) {
    const lx = (xc - CX) / 108;
    const lz = Math.max(0, zc - 196) / 112;
    const nL = (fbm(x / 38, z / 38, 21, 3) - 0.5) * 0.55 * sm(8, 40, sd);
    let r = Math.hypot(lx, lz) + nL;
    const isl = Math.hypot(xc - 168, zc - 258) / 8 + (vnoise(x / 4, z / 4, 22) - 0.5) * 0.4;
    if (r < 1 && sd > 1.2) {
      if (isl < 1) return { h: isl < 0.55 ? 27 : 25, surf: isl < 0.75 ? B.grass : B.sand, water: -1, under: B.dirt, lake: false, marsh: false };
      const depth = 1 + Math.round(6 * sm(0, 0.45, 1 - r) + (vnoise(x / 7, z / 7, 23) - 0.5) * 2);
      const h = LAKE_TOP - Math.max(1, depth);
      const surf = depth <= 2 && vnoise(x / 5, z / 5, 24) > 0.55 ? B.gravel : B.mud;
      return { h, surf, water: LAKE_TOP, under: B.mud, lake: true, marsh: false };
    }
    if (r < 1) r = 1;
    const t = sm(1, 1.38, r);
    const h = Math.max(LAKE_TOP + 1, Math.round(lerp(LAKE_TOP + 1, hi, t)));
    const shore = r < 1.07 && h <= LAKE_TOP + 1;
    const surf = shore ? (grassy > 0.55 ? B.sand : grassy < 0.3 ? B.mud : B.gravel) : grassy > 0.86 ? B.coarse : B.grass;
    return { h, surf, water: -1, under: B.dirt, lake: false, marsh: false };
  }
  const cx = creekX(zc);
  const w = 30 + 80 * sm(0, 160, zc);
  const dv = Math.abs(xc - cx) + (fbm(x / 30, z / 30, 31, 3) - 0.5) * 24;
  const tv = sm(w, w + 26, dv);
  const h0 = Math.round(lerp(MARSH, hi, tv));
  if (tv < 0.08) {
    const creek = sd < -9 && Math.abs(xc - cx) < 1.6 + vnoise(zc / 6, 0, 35) * 1.5;
    const pool = fbm(x / 16, z / 16, 33, 3) > 0.6 || (sd > -17 && sd < -10 && vnoise(x / 5, z / 5, 34) > 0.5);
    if (creek) return { h: MARSH - 2, surf: grassy > 0.5 ? B.gravel : B.mud, water: MARSH, under: B.mud, lake: false, marsh: true };
    if (pool) return { h: MARSH - 1, surf: B.mud, water: MARSH, under: B.mud, lake: false, marsh: true };
    const n = vnoise(x / 4, z / 4, 36);
    const m = vnoise(x / 9, z / 9, 37);
    const surf = n > 0.74 ? B.mud : n < 0.2 ? B.coarse : m > 0.6 ? (n > 0.45 ? B.coarse : B.dirt) : B.grass;
    return { h: MARSH, surf, water: -1, under: B.dirt, lake: false, marsh: true };
  }
  return { h: h0, surf: h0 <= MARSH + 1 ? B.grass : grassy > 0.86 ? B.coarse : B.grass, water: -1, under: B.dirt, lake: false, marsh: tv < 0.3 };
}
function damTop(x: number, sd: number): number {
  if (x < DAM_X0 || x > DAM_X1 || sd < -12 || sd > 6) return -1;
  const bump = nearHero(x) ? 0 : vnoise(x / 3.2, 0, 41) > 0.7 ? 1 : 0;
  const crest = CREST + bump;
  if (Math.abs(sd) <= 1.6) return crest;
  if (sd < -1.6) {
    const rough = nearHero(x) && sd > -4 ? 0 : (vnoise(x / 3.5, sd / 2.5, 42) - 0.5) * 2.4;
    return Math.round(crest - (-1.6 - sd) * 0.9 + rough);
  }
  return Math.round(crest - (sd - 1.6) * 1.5);
}

function prairie(x: number, z: number): number {
  const n = vnoise(x / 4, z / 4, 401);
  return n > 0.74 ? B.mud : n < 0.24 ? B.coarse : B.grass;
}

/** Grille à plancher (comme celle de monde.ts) : sous le plancher d'une colonne, roche virtuelle (pas de faces inutiles). */
class GrilleSol extends Grid {
  readonly floor: Uint8Array;
  constructor(sx: number, sy: number, sz: number, floor: Uint8Array) {
    super(sx, sy, sz);
    this.floor = floor;
  }
  get(x: number, y: number, z: number): number {
    if (y < 0) return B.stone;
    if (x >= 0 && z >= 0 && x < this.sx && z < this.sz && y < this.floor[x + this.sx * z]) return B.stone;
    return super.get(x, y, z);
  }
}

let clesTroncons: number[] | null = null;
/** Clés (index le long de X) des tronçons qui existent, triées : rang = position dans cette liste. */
function cles(): number[] {
  if (clesTroncons) return clesTroncons;
  const k = new Set<number>();
  for (let z = 120; z < 200; z++)
    for (let x = DAM_X0; x <= DAM_X1; x++) {
      const top = damTop(x, z + 0.5 - damZ(x + 0.5));
      if (top >= 0 && top > column(x, z).h) k.add(Math.floor((x - DAM_X0) / TRONCON_L));
    }
  clesTroncons = Array.from(k).sort((a, b) => a - b);
  return clesTroncons;
}
/** Rang d'apparition du tronçon qui couvre x (−1 hors barrage). */
export function rangDeX(x: number): number {
  return cles().indexOf(Math.floor((x - DAM_X0) / TRONCON_L));
}
/**
 * Nombre de tronçons du barrage, calculé sans construire le monde (seulement le profil du terrain) :
 * sert aux repères sonores (le module peut être importé sans payer la construction).
 */
export function nombreTroncons(): number {
  return cles().length;
}

export type Troncon = {
  /** rang d'apparition (0 = premier) et centre x */
  rang: number;
  cx: number;
  /** décalage de la grille du tronçon dans le monde */
  x0: number;
  z0: number;
  geo: THREE.BufferGeometry;
};
export type NiveauLac = { niveau: number; x0: number; z0: number; geo: THREE.BufferGeometry };

type Accelere = {
  /** la vallée de 1980 (sans barrage ni lac) */
  vallee: Grid;
  troncons: Troncon[];
  /** cellules d'eau du lac (x, y, z) dans la grille d'origine */
  lac: Int32Array;
  /** écarts entre la reprise du terrain et la grille d'origine (doit valoir 0) */
  ecarts: number;
};

let cache: Accelere | null = null;
const OPAQUES_BARRAGE = new Set<number>([B.mud, B.branches, B.dam, B.log, B.wetMud, B.stones, B.logEnd, B.sticks, B.brush]);

/** Le monde décomposé (construit une fois par onglet). */
export function getAccelere(): Accelere {
  if (cache) return cache;
  const M = getMonde();
  const o = M.grid as Grid & { floor?: Uint8Array };
  const floor = o.floor ? o.floor.slice() : new Uint8Array(SX * SZ);
  const g = new GrilleSol(SX, SY, SZ, floor);
  g.d.set(o.d);

  // 1) barrage : on relève ses blocs (par tronçon) et on remet le terrain d'avant dessous
  const cellules = new Map<number, number[]>(); // tronçon → [x, y, z, id, ...]
  let ecarts = 0;
  for (let z = 120; z < 200; z++)
    for (let x = DAM_X0; x <= DAM_X1; x++) {
      const sd = z + 0.5 - damZ(x + 0.5);
      const top = damTop(x, sd);
      if (top < 0) continue;
      const c = column(x, z);
      if (top <= c.h) continue;
      if (!OPAQUES_BARRAGE.has(o.get(x, top, z))) ecarts++;
      const yMax = Math.max(top, o.top(x, z));
      const k = Math.floor((x - DAM_X0) / TRONCON_L);
      let liste = cellules.get(k);
      if (!liste) cellules.set(k, (liste = []));
      for (let y = c.h + 1; y <= yMax; y++) {
        const id = o.get(x, y, z);
        // (v5) sans le poteau d'accessoire du héros (CX − 3, 166) : dans le plan des générations, il faisait une colonne
        // sombre du haut du cadre à la crête, sous la pastille
        if (id === B.log && x === CX - 3 && z === 166 && y > CREST) continue;
        if (id && id !== B.water) liste.push(x, y, z, id);
      }
      // terrain d'avant (sous-sol, surface), puis air / étang en aval / volume du futur lac en amont
      g.set(x, c.h - 1, z, c.under);
      g.set(x, c.h, z, c.surf);
      for (let y = c.h + 1; y <= yMax; y++) g.set(x, y, z, y <= c.water && sd <= 0 ? B.water : 0);
      // côté lac : la prairie de 1980, comme le reste de la cuvette
      if (sd > 0 && c.water > c.h) g.set(x, c.h, z, prairie(x, z));
    }

  // 2) le lac (eau en amont du barrage) : relevé puis vidé (la cuvette de 1980 reçoit la neige en hiver)
  const lac: number[] = [];
  for (let y = 0; y < SY; y++)
    for (let z = 120; z < SZ; z++)
      for (let x = 0; x < SX; x++) {
        if (o.get(x, y, z) !== B.water) continue;
        if (z + 0.5 - damZ(x + 0.5) <= 0) continue;
        lac.push(x, y, z);
        g.set(x, y, z, 0);
      }
  // 1980 : le fond du futur lac est une prairie humide (herbe, carex, boue) traversée par le ruisseau
  for (let i = 0; i < lac.length; i += 3) {
    const x = lac[i], y = lac[i + 1], z = lac[i + 2];
    const dessous = g.get(x, y - 1, z);
    if (dessous === 0 || y - 1 < NIVEAU_1980) continue;
    if (estRuisseau(x, y, z)) {
      g.set(x, y - 1, z, B.mud);
      continue;
    }
    if (dessous === B.mud || dessous === B.gravel || dessous === B.sand) g.set(x, y - 1, z, prairie(x, z));
  }

  // 2 bis) (revue v4) « En 1980, il n'existait pas » : sous l'axe du barrage, monde.ts garde une bande de rive d'un ou
  // deux blocs de large à LAKE_TOP + 1 (entre le marais à MARSH et le fond du lac) : vue du ciel, ce muret clair avec
  // son ombre dessinait DÉJÀ le barrage. On l'aplanit à la hauteur de ses voisins (marais en aval, cuvette en amont),
  // en prairie ; la matière retirée est rendue aux tronçons du barrage (pas de trou sous la crête quand il pousse).
  const brut = (x: number, y: number, z: number) => g.d[x + SX * (z + SZ * y)];
  /** abaisse le plancher de la colonne et de ses 4 voisines jusqu'à y = bas (les flancs découverts restent pleins) */
  const ouvrir = (x: number, z: number, bas: number) => {
    for (const [dx, dz] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, nz = z + dz;
      const F = floor[nx + SX * nz];
      if (F <= bas) continue;
      for (let y = bas; y < F; y++) if (!brut(nx, y, nz)) g.set(nx, y, nz, B.dirt);
      floor[nx + SX * nz] = bas;
    }
  };
  let aplanies = 0;
  for (let x = DAM_X0; x <= DAM_X1; x++)
    for (let z = 120; z < 200; z++) {
      const sd = z + 0.5 - damZ(x + 0.5);
      if (sd <= 0 || sd > 3) continue;
      const c = column(x, z);
      if (c.lake || c.h <= MARSH) continue;
      // fond de la cuvette juste en amont (sinon : rive naturelle aux deux bouts du barrage, on n'y touche pas)
      let hL = -1;
      for (let k = 1; k <= 4 && hL < 0; k++) {
        const c2 = column(x, z + k);
        if (c2.lake) hL = c2.h;
      }
      if (hL < 0) continue;
      let zd = z;
      while (zd > 120 && zd + 0.5 - damZ(x + 0.5) > 0) zd--;
      const h = Math.max(MARSH - 1, Math.round((hL + column(x, zd).h) / 2));
      if (h >= c.h) continue;
      ouvrir(x, z, h - 1);
      const liste = cellules.get(Math.floor((x - DAM_X0) / TRONCON_L));
      for (let y = h + 1; y <= c.h; y++) {
        if (liste) liste.push(x, y, z, y >= c.h - 1 && OPAQUES_BARRAGE.has(o.get(x, y, z)) ? o.get(x, y, z) : B.mud);
        g.set(x, y, z, 0);
      }
      g.set(x, h - 1, z, B.dirt);
      g.set(x, h, z, prairie(x, z));
      aplanies++;
    }
  // … et le ruisseau traverse l'emprise (dans le monde d'origine, le barrage le coupe de sd = −9 jusqu'au lac)
  for (let z = 120; z < 200; z++)
    for (let x = DAM_X0; x <= DAM_X1; x++) {
      const sd = z + 0.5 - damZ(x + 0.5);
      if (sd <= -9.5 || sd > 1.3 || !estRuisseau(x, MARSH, z)) continue;
      if (g.top(x, z, true) > MARSH) continue; // jamais dans un relief
      ouvrir(x, z, MARSH - 2);
      g.set(x, MARSH - 1, z, B.mud);
      g.set(x, MARSH, z, B.water);
    }
  if (aplanies === 0) console.warn("[C4] aucune colonne aplanie sous l'axe du barrage (monde.ts a changé ?)");

  // 3) maillages des tronçons (rang = ordre d'apparition : d'un bout à l'autre du barrage)
  const troncons: Troncon[] = [];
  const cles = Array.from(cellules.keys()).sort((a, b) => a - b);
  cles.forEach((k, rang) => {
    const liste = cellules.get(k)!;
    let xa = Infinity, xb = -Infinity, za = Infinity, zb = -Infinity;
    for (let i = 0; i < liste.length; i += 4) {
      xa = Math.min(xa, liste[i]);
      xb = Math.max(xb, liste[i]);
      za = Math.min(za, liste[i + 2]);
      zb = Math.max(zb, liste[i + 2]);
    }
    const x0 = xa - 1, z0 = za - 1;
    const t = new Grid(xb - xa + 3, SY, zb - za + 3);
    for (let i = 0; i < liste.length; i += 4) t.set(liste[i] - x0, liste[i + 1], liste[i + 2] - z0, liste[i + 3]);
    const m = buildMeshes(t, { tint: (x, y, z, id) => TINT(x + x0, y, z + z0, id) });
    troncons.push({ rang, cx: (xa + xb + 1) / 2, x0, z0, geo: m.solid });
  });

  cache = { vallee: g, troncons, lac: Int32Array.from(lac), ecarts };
  if (ecarts > 0) console.warn(`[C4] reprise du terrain de monde.ts : ${ecarts} colonnes d'écart (monde.ts a changé ?)`);
  return cache;
}

const niveaux = new Map<number, NiveauLac>();
/** Maillage d'eau du lac rempli jusqu'au niveau `niveau` (y du dernier bloc d'eau), mémorisé. */
export function niveauLac(niveau: number): NiveauLac {
  const n = Math.max(NIVEAU_1980, Math.min(NIVEAU_PLEIN, Math.round(niveau)));
  const deja = niveaux.get(n);
  if (deja) return deja;
  const A = getAccelere();
  const V = A.vallee;
  const L = A.lac;
  let xa = Infinity, xb = -Infinity, za = Infinity, zb = -Infinity;
  for (let i = 0; i < L.length; i += 3) {
    if (L[i + 1] > Math.max(n, MARSH)) continue;
    xa = Math.min(xa, L[i]);
    xb = Math.max(xb, L[i]);
    za = Math.min(za, L[i + 2]);
    zb = Math.max(zb, L[i + 2]);
  }
  const x0 = xa - 2, z0 = za - 2;
  const t = new Grid(xb - xa + 5, Math.max(n, MARSH) + 3, zb - za + 5);
  const dedans = (i: number) => L[i + 1] <= n || estRuisseau(L[i], L[i + 1], L[i + 2]);
  for (let i = 0; i < L.length; i += 3) if (dedans(i)) t.set(L[i] - x0, L[i + 1], L[i + 2] - z0, B.water);
  // coque : autour de chaque cellule d'eau, le terrain opaque de la vallée (rives justes), sinon une
  // MARQUE (pas de face d'eau vers l'emprise du barrage) ; au-dessus du niveau : l'air (la surface)
  const opaque = (id: number) => id !== 0 && id !== B.water && id !== MARQUE && id !== B.ice;
  const V6 = [[1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1], [0, -1, 0], [0, 1, 0]];
  for (let i = 0; i < L.length; i += 3) {
    const x = L[i], y = L[i + 1], z = L[i + 2];
    if (!dedans(i)) continue;
    const haut = Math.max(n, y);
    for (const [dx, dy, dz] of V6) {
      const nx = x + dx, ny = y + dy, nz = z + dz;
      if (t.get(nx - x0, ny, nz - z0) === B.water) continue;
      if (dy === 1 && ny > haut) continue;
      const id = V.get(nx, ny, nz);
      t.set(nx - x0, ny, nz - z0, opaque(id) ? id : dy === 1 ? 0 : MARQUE);
    }
  }
  const m = buildMeshes(t, {});
  m.solid.dispose();
  m.ice.dispose();
  const r = { niveau: n, x0, z0, geo: m.water };
  niveaux.set(n, r);
  return r;
}
