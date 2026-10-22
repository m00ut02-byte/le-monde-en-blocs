import * as THREE from 'three';
import { fbm, hash2, vnoise } from '../../../kit/noise';
import { tileUV, TileName } from '../../../kit/textures';
import type { V3 } from '../../../kit/camera';

// RELIEF DU DÉTROIT (échelle B du contrat : 1 unité = 10 m, Y en haut, +X = est (Méditerranée), +Z = sud (Maroc)).
// Mer actuelle à y = 0. Le goulet le plus étroit (14 km = 1 400 unités) est à x = 0 : côte espagnole à z = −700,
// côte marocaine à z = +700. Rocher de Gibraltar (42 de haut) au nord-est (x ≈ 1 000), djebel Musa au sud-est.
// Époque 'ancien' : un pont de terre ferme le détroit, sauf un CHENAL de 4 km (|z| < 200) dont le seuil (x 0…60,
// y = −20) porte la digue ; à l'est le chenal dévale de 1,5 km jusqu'au bassin vide (y ≈ −160).
// Tout est construit UNE fois par époque (cache de module) : rien n'est remaillé à l'image.

export type Epoque = 'aujourdhui' | 'ancien';

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lisse = (t: number) => {
  const u = clamp(t);
  return u * u * (3 - 2 * u);
};
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** Demi-largeur de la mer au méridien x (avant les dentelures). */
export function demiLargeur(x: number): number {
  if (x < -150) return 700 + (-150 - x) * 0.42;
  if (x > 150) return 700 + (x - 150) * 0.2;
  return 700;
}
// dentelure des côtes : nulle au droit du mur (|x| < 90) pour que le mur s'y ancre net
const dent = (x: number, s: number) => (vnoise(x / 160, s, 11) - 0.5) * 120 * lisse((Math.abs(x) - 90) / 120);

/** z de la côte espagnole (nord : z négatif) et marocaine (sud) au méridien x. */
export const coteNord = (x: number) => {
  let z = -demiLargeur(x) + dent(x, 1);
  // baie d'Algésiras puis presqu'île du Rocher (qui avance vers le sud)
  z -= 160 * Math.exp(-(((x - 800) / 110) ** 2));
  z += 300 * lisse((x - 905) / 30) * (1 - lisse((x - 1075) / 30));
  return z;
};
export const coteSud = (x: number) => {
  let z = demiLargeur(x) + dent(x, 2);
  // presqu'île de Ceuta, au pied du djebel Musa
  z -= 120 * Math.exp(-(((x - 900) / 70) ** 2));
  return z;
};

/** Le rocher de Gibraltar : crête nord-sud, falaise à l'est, 42 de haut. */
// relief exagéré ×2 (420 m réels) pour qu'il se lise au fond de S01
export const ROCHER = { x: 1000, zNord: -1150, zSud: -780, haut: 84 };
function rocher(x: number, z: number): number {
  const dx = x - ROCHER.x;
  const w = dx > 0 ? 34 : 74;
  const travers = 1 - (dx / w) ** 2;
  if (travers <= 0 || z > ROCHER.zSud + 10 || z < ROCHER.zNord) return 0;
  const long = lisse((z - ROCHER.zNord) / 120) * (z > -880 ? lerp(1, 0.38, lisse((z + 880) / 90)) : 1);
  return ROCHER.haut * Math.pow(travers, dx > 0 ? 0.35 : 0.8) * long * (0.92 + 0.08 * vnoise(z / 30, x / 30, 5));
}
/** Djebel Musa (851 m) au-dessus de Ceuta. */
export const MUSA: V3 = [760, 85, 1010];

/** Hauteur du sol d'AUJOURD'HUI au point (x, z) (hors chenal ancien). */
function hAujourdhui(x: number, z: number): number {
  const zn = coteNord(x), zs = coteSud(x);
  const dN = zn - z, dS = z - zs;
  const d = Math.max(dN, dS);
  if (d > 0) {
    const sud = dS > dN;
    // plage, puis collines, puis sierras (Rif plus haut au sud)
    const plage = 1.5 + Math.min(d, 18) * 0.06;
    const montee = lisse((d - 14) / 260);
    const massif = (sud ? 105 : 78) * (0.35 + 0.65 * fbm(x / 520, z / 520, sud ? 3 : 4, 4));
    const crete = Math.pow(Math.abs(vnoise(x / 260, z / 190, sud ? 6 : 7) - 0.5) * 2, 2) * 22;
    let h = plage + montee * (massif - crete) + 6 * fbm(x / 60, z / 60, 9, 2) * montee;
    if (sud) h += 70 * Math.exp(-(((x - MUSA[0]) / 170) ** 2 + ((z - MUSA[2]) / 150) ** 2));
    return h;
  }
  // fond marin : plateau peu profond le long des côtes, chenal à −30, bassin oriental qui plonge
  const ds = -d;
  const fond = x < 200 ? -30 - 12 * lisse((-x - 300) / 900) : -30 - 120 * lisse((x - 200) / 900);
  return lerp(-5, fond, lisse(ds / 140)) + (fbm(x / 90, z / 90, 13, 2) - 0.5) * 6;
}

/** Profil du lit du chenal ancien le long de x (seuil puis grande pente, fosse au pied). */
export function fondChenal(x: number): number {
  if (x < -60) return -25;
  if (x < 60) return -20;
  if (x < 560) {
    const t = (x - 60) / 500;
    // pente « en S » : douce au départ, raide au milieu (≈ 30°), qui s'amortit au pied
    return -20 - 140 * (t * t * (3 - 2 * t) * 0.8 + t * 0.2);
  }
  return lerp(-165, -152, lisse((x - 640) / 200));
}
export const CHENAL = { demi: 185, mur: 1.7, xSeuil0: -12, xSeuil1: 52, xPied: 560, yPied: -160 };

/** Hauteur du sol à l'époque donnée. */
export function hauteurSol(x: number, z: number, epoque: Epoque): number {
  let h = hAujourdhui(x, z) + rocher(x, z);
  if (epoque === 'aujourdhui') return h;
  if (h < 0) {
    // la mer d'aujourd'hui était de la terre (pont) à l'ouest du seuil, un bassin vide à l'est
    let a: number;
    if (x < -300) a = h;
    else if (x < -120) a = lerp(h, 12, lisse((x + 300) / 180));
    else if (x < 200) a = 12 + 10 * fbm(x / 120, z / 120, 21, 3);
    else a = lerp(12, -150, lisse((x - 200) / 420));
    const ds = Math.max(0, Math.min(z - coteNord(x), coteSud(x) - z));
    if (x > 200) a = lerp(Math.max(a, -4), a, lisse(ds / 260)) + (fbm(x / 80, z / 80, 23, 2) - 0.5) * 10;
    h = a;
  }
  // ravines qui entaillent la pente du bassin (rompt les gradins)
  if (x > 150 && h < 10) {
    const rv = Math.pow(1 - Math.abs(2 * vnoise(z / 55, x / 260, 27) - 1), 5);
    h -= 16 * rv * lisse((x - 150) / 120);
  }
  // le chenal creusé dans le pont et dans la pente
  if (x > -200 && Math.abs(z) < 320) {
    const lit = fondChenal(x) + Math.max(0, Math.abs(z) - CHENAL.demi) * CHENAL.mur + (fbm(x / 40, z / 40, 25, 2) - 0.5) * 3;
    h = Math.min(h, lit);
  }
  return h;
}

// ——— Le mailleur : champ de hauteurs en colonnes (atlas du kit) ———

type Mat = { haut: TileName; cote: TileName; t: [number, number, number] };
const OMBRE = [0.5, 0.7, 0.86, 1.0];

class Tampon {
  pos: number[] = [];
  nor: number[] = [];
  uv: number[] = [];
  col: number[] = [];
  idx: number[] = [];
  nv = 0;
  quad(p: V3, u: V3, v: V3, n: V3, tuile: TileName, t: [number, number, number], lum: number[], vf = 1) {
    const r = tileUV(tuile);
    const coins = [[0, 0], [1, 0], [1, 1], [0, 1]];
    for (let k = 0; k < 4; k++) {
      const [a, b] = coins[k];
      this.pos.push(p[0] + u[0] * a + v[0] * b, p[1] + u[1] * a + v[1] * b, p[2] + u[2] * a + v[2] * b);
      this.nor.push(n[0], n[1], n[2]);
      this.uv.push(r[0] + (r[2] - r[0]) * a, r[3] - (r[3] - r[1]) * b * vf);
      this.col.push(lum[k] * t[0], lum[k] * t[1], lum[k] * t[2]);
    }
    const b = this.nv;
    this.idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
    this.nv += 4;
  }
  geometrie() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.setAttribute('ciel', new THREE.Float32BufferAttribute(new Float32Array(this.nv), 1));
    g.setIndex(new THREE.Uint32BufferAttribute(this.idx, 1));
    g.computeBoundingSphere();
    return g;
  }
}

/** Matière et teinte d'une colonne selon l'époque, la hauteur et la pente. */
function matiere(x: number, z: number, h: number, pente: number, epoque: Epoque): Mat {
  const n = fbm(x / 140, z / 140, 31, 3), g = hash2(Math.floor(x / 12), Math.floor(z / 12), 33);
  const v = 0.92 + 0.12 * g;
  if (epoque === 'ancien') {
    if (h < -135) return n > 0.56 ? { haut: 'calcaireClair', cote: 'rocheStrate', t: [1.0 * v, 0.99 * v, 0.95 * v] } : { haut: g > 0.5 ? 'piste' : 'pisteB', cote: 'rocheStrate', t: [0.96 * v, 0.88 * v, 0.76 * v] };
    if (pente > 9) return { haut: 'rocheB', cote: 'rocheStrate', t: [0.8 * v, 0.66 * v, 0.56 * v] };
    if (h < 0) return { haut: n > 0.5 ? 'roche' : 'piste', cote: 'rocheStrate', t: [0.86 * v, 0.74 * v, 0.62 * v] };
    return { haut: n > 0.6 ? 'rocheB' : 'roche', cote: 'rocheStrate', t: [0.84 * v, 0.68 * v, 0.56 * v] };
  }
  if (h < 0) return { haut: h > -9 ? 'sand' : 'roche', cote: 'roche', t: [0.95 * v, 0.92 * v, 0.82 * v] };
  // le rocher de Gibraltar : calcaire blanc, maquis sur la crête
  if (rocher(x, z) > 6) return pente > 6 || n > 0.5 ? { haut: 'calcaireClair', cote: 'calcaireClair', t: [0.92 * v, 0.91 * v, 0.87 * v] } : { haut: 'grassTop', cote: 'calcaireClair', t: [0.6 * v, 0.66 * v, 0.42 * v] };
  if (h < 3.2) return { haut: 'sand', cote: 'sand', t: [1.02 * v, 0.96 * v, 0.84 * v] };
  if (pente > 10 || h > 95) return { haut: 'roche', cote: 'rocheStrate', t: [0.9 * v, 0.84 * v, 0.74 * v] };
  // maquis méditerranéen olive sombre, herbe sèche dorée, affleurements de roche ocre
  if (n > 0.64) return { haut: 'roche', cote: 'rocheStrate', t: [0.95 * v, 0.82 * v, 0.66 * v] };
  if (n > 0.48) return { haut: g > 0.5 ? 'piste' : 'pisteB', cote: 'rocheStrate', t: [1.0 * v, 0.84 * v, 0.52 * v] };
  return { haut: 'grassTop', cote: 'grassSide', t: [0.6 * v, 0.64 * v, 0.4 * v] };
}

type Zone = { x0: number; z0: number; nx: number; nz: number; c: number; trou?: [number, number, number, number] };

function mailler(t: Tampon, Z: Zone, epoque: Epoque, pas: number) {
  const { x0, z0, nx, nz, c } = Z;
  const W = nx + 2;
  const H = new Float32Array(W * (nz + 2));
  const q = (h: number) => (h < 0 ? Math.floor(h / pas) * pas : Math.round(h / pas) * pas) + (h >= 0 ? 0 : 0);
  const dedans = (i: number, j: number) => {
    if (!Z.trou) return false;
    const x = x0 + (i + 0.5) * c, z = z0 + (j + 0.5) * c;
    return x > Z.trou[0] && x < Z.trou[1] && z > Z.trou[2] && z < Z.trou[3];
  };
  for (let j = -1; j <= nz; j++)
    for (let i = -1; i <= nx; i++) {
      const x = x0 + (i + 0.5) * c, z = z0 + (j + 0.5) * c;
      H[i + 1 + W * (j + 1)] = q(hauteurSol(x, z, epoque));
    }
  const hh = (i: number, j: number) => H[i + 1 + W * (j + 1)];
  const DIRS: { di: number; dj: number; p: (x: number, z: number) => [number, number]; u: V3; n: V3 }[] = [
    { di: 1, dj: 0, p: (x, z) => [x + c, z + c], u: [0, 0, -c], n: [1, 0, 0] },
    { di: -1, dj: 0, p: (x, z) => [x, z], u: [0, 0, c], n: [-1, 0, 0] },
    { di: 0, dj: 1, p: (x, z) => [x, z + c], u: [c, 0, 0], n: [0, 0, 1] },
    { di: 0, dj: -1, p: (x, z) => [x + c, z], u: [-c, 0, 0], n: [0, 0, -1] },
  ];
  for (let j = 0; j < nz; j++)
    for (let i = 0; i < nx; i++) {
      if (dedans(i, j)) continue;
      const hc = hh(i, j);
      const x = x0 + i * c, z = z0 + j * c;
      const pente = Math.max(Math.abs(hh(i + 1, j) - hh(i - 1, j)), Math.abs(hh(i, j + 1) - hh(i, j - 1))) / 2;
      const m = matiere(x + c / 2, z + c / 2, hc, pente, epoque);
      const coin = (si: number, sj: number) => {
        const a = hh(i + si, j) > hc + 0.5 ? 1 : 0, b = hh(i, j + sj) > hc + 0.5 ? 1 : 0, d = hh(i + si, j + sj) > hc + 0.5 ? 1 : 0;
        return OMBRE[a && b ? 0 : 3 - (a + b + d)];
      };
      t.quad([x, hc, z], [0, 0, c], [c, 0, 0], [0, 1, 0], m.haut, m.t, [coin(-1, -1), coin(-1, 1), coin(1, 1), coin(1, -1)]);
      for (const D of DIRS) {
        const hn = hh(i + D.di, j + D.dj);
        if (hn >= hc - 1e-3) continue;
        const [px, pz] = D.p(x, z);
        // mur découpé en tranches d'une colonne de haut (texture à densité constante)
        let ya = hn;
        while (ya < hc - 1e-3) {
          const yb = Math.min(hc, ya + c);
          const la = 0.62 + 0.38 * clamp((ya - hn) / 30), lb = 0.62 + 0.38 * clamp((yb - hn) / 30);
          const tuile = yb >= hc - 1e-3 ? m.cote : m.cote === 'grassSide' ? 'dirt' : m.cote;
          t.quad([px, ya, pz], D.u, [0, yb - ya, 0], D.n, tuile, m.t, [la, la, lb, lb], (yb - ya) / c);
          ya = yb;
        }
      }
    }
}

const cache = new Map<Epoque, THREE.BufferGeometry>();
/** Le maillage du relief de l'époque (construit à la première demande, puis partagé). */
export function geoRelief(epoque: Epoque): THREE.BufferGeometry {
  let g = cache.get(epoque);
  if (g) return g;
  const t = new Tampon();
  // cœur détaillé (colonnes de 120 m), puis couronne grossière (400 m) jusqu'à la brume
  if (epoque === 'ancien') {
    // l'ancien est filmé de près (S09, S10) : colonnes de 80 m et marches de 10 m au centre, rochers épars
    mailler(t, { x0: -400, z0: -560, nx: 170, nz: 140, c: 8 }, epoque, 1);
    mailler(t, { x0: -1560, z0: -1320, nx: 260, nz: 220, c: 12, trou: [-400, 960, -560, 560] }, epoque, 3);
    rochers(t);
  } else mailler(t, { x0: -1560, z0: -1320, nx: 260, nz: 220, c: 12 }, epoque, 3);
  mailler(t, { x0: -3600, z0: -3600, nx: 180, nz: 180, c: 40, trou: [-1560, 1560, -1320, 1320] }, epoque, 6);
  if (epoque === 'aujourdhui') villes(t);
  g = t.geometrie();
  cache.set(epoque, g);
  return g;
}

// ——— Rochers épars sur le pont et la pente anciens (hors du lit du chenal) ———
function rochers(t: Tampon) {
  for (let k = 0; k < 520; k++) {
    const x = -380 + hash2(k, 1, 45) * 1300, z = -540 + hash2(k, 2, 45) * 1080;
    if (Math.abs(z) < 205 && x > -100) continue;
    const sol = hauteurSol(x, z, 'ancien');
    const s = 2.5 + hash2(k, 3, 45) * 6, hh = s * (0.5 + hash2(k, 4, 45) * 0.6);
    const v = 0.8 + 0.2 * hash2(k, 5, 45);
    const c: [number, number, number] = [0.74 * v, 0.6 * v, 0.5 * v];
    const ax = x - s / 2, bx = x + s / 2, az = z - s / 2, bz = z + s / 2, ay = sol - 1, by = sol + hh;
    t.quad([ax, by, az], [0, 0, bz - az], [bx - ax, 0, 0], [0, 1, 0], 'roche', c, [1, 1, 1, 1]);
    t.quad([bx, ay, bz], [0, 0, az - bz], [0, by - ay, 0], [1, 0, 0], 'rocheStrate', c, [0.7, 0.7, 1, 1], 0.6);
    t.quad([ax, ay, az], [0, 0, bz - az], [0, by - ay, 0], [-1, 0, 0], 'rocheStrate', c, [0.7, 0.7, 1, 1], 0.6);
    t.quad([ax, ay, bz], [bx - ax, 0, 0], [0, by - ay, 0], [0, 0, 1], 'rocheStrate', c, [0.7, 0.7, 1, 1], 0.6);
    t.quad([bx, ay, az], [ax - bx, 0, 0], [0, by - ay, 0], [0, 0, -1], 'rocheStrate', c, [0.7, 0.7, 1, 1], 0.6);
  }
}

// ——— Villes d'aujourd'hui (blocs blancs à toits ocre), posées une fois dans le maillage ———
export const VILLES: { nom: string; x: number; z: number; r: number }[] = [
  { nom: 'tarifa', x: -120, z: -735, r: 40 },
  { nom: 'algesiras', x: 790, z: -905, r: 75 },
  { nom: 'gibraltar', x: 925, z: -905, r: 38 },
  { nom: 'ceuta', x: 905, z: 800, r: 50 },
  { nom: 'tanger', x: -900, z: 1095, r: 90 },
];
function villes(t: Tampon) {
  for (const v of VILLES)
    for (let k = 0; k < Math.round(v.r * 3.2); k++) {
      const a = hash2(k, v.x, 41) * Math.PI * 2, r = Math.sqrt(hash2(k, v.z, 42)) * v.r;
      const x = Math.round((v.x + Math.cos(a) * r) / 3) * 3, z = Math.round((v.z + Math.sin(a) * r) / 3) * 3;
      const sol = hauteurSol(x, z, 'aujourdhui');
      if (sol < 1.6) continue;
      const w = 2.4 + hash2(k, 3, 43) * 2.4, l = 2.4 + hash2(k, 4, 43) * 3, h = 1.2 + hash2(k, 5, 43) * (r < v.r * 0.4 ? 4 : 1.8);
      const y0 = Math.ceil(sol / 3) * 3 - 0.5;
      const blanc: [number, number, number] = hash2(k, 6, 43) > 0.3 ? [1.05, 1.03, 0.98] : [1.02, 0.9, 0.74];
      const toit: [number, number, number] = hash2(k, 7, 43) > 0.45 ? [0.95, 0.55, 0.38] : [1.02, 1.0, 0.96];
      const boite = (a0: V3, b0: V3) => {
        const [ax, ay, az] = a0, [bx, by, bz] = b0;
        t.quad([ax, by, az], [0, 0, bz - az], [bx - ax, 0, 0], [0, 1, 0], 'calcaireClair', toit, [1, 1, 1, 1]);
        t.quad([bx, ay, bz], [0, 0, az - bz], [0, by - ay, 0], [1, 0, 0], 'calcaireClair', blanc, [0.8, 0.8, 1, 1], 0.3);
        t.quad([ax, ay, az], [0, 0, bz - az], [0, by - ay, 0], [-1, 0, 0], 'calcaireClair', blanc, [0.8, 0.8, 1, 1], 0.3);
        t.quad([ax, ay, bz], [bx - ax, 0, 0], [0, by - ay, 0], [0, 0, 1], 'calcaireClair', blanc, [0.8, 0.8, 1, 1], 0.3);
        t.quad([bx, ay, az], [ax - bx, 0, 0], [0, by - ay, 0], [0, 0, -1], 'calcaireClair', blanc, [0.8, 0.8, 1, 1], 0.3);
      };
      boite([x - w / 2, y0, z - l / 2], [x + w / 2, y0 + h + 0.5, z + l / 2]);
    }
}

// ——— Nappes d'eau (matière « eau » du kit : attribut eau = profondeur, distance au rivage, en unités) ———

/** Nappe (à poser à y = niveau) sur le rectangle [xa, xb] × [za, zb] ; profondeur lue sur le relief de l'époque. */
export function geoNappe(epoque: Epoque, xa: number, xb: number, za: number, zb: number, pas: number, niveau = 0): THREE.BufferGeometry {
  const nx = Math.max(1, Math.round((xb - xa) / pas)), nz = Math.max(1, Math.round((zb - za) / pas));
  const pos: number[] = [], nor: number[] = [], uv: number[] = [], col: number[] = [], eau: number[] = [], idx: number[] = [];
  const r = tileUV('water');
  for (let j = 0; j <= nz; j++)
    for (let i = 0; i <= nx; i++) {
      const x = xa + ((xb - xa) * i) / nx, z = za + ((zb - za) * j) / nz;
      const p = Math.max(0, niveau - hauteurSol(x, z, epoque));
      pos.push(x, 0, z);
      nor.push(0, 1, 0);
      uv.push((r[0] + r[2]) / 2, (r[1] + r[3]) / 2);
      col.push(1, 1, 1);
      // la matière lit la profondeur en « blocs » : ici 1 unité = 10 m, on comprime (hauts-fonds turquoise lisibles)
      eau.push(Math.min(p, 60) * 0.5, Math.min(40, p * 0.9));
    }
  for (let j = 0; j < nz; j++)
    for (let i = 0; i < nx; i++) {
      const a = i + j * (nx + 1), b = a + 1, c2 = a + nx + 1, d = c2 + 1;
      idx.push(a, c2, b, b, c2, d);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('eau', new THREE.Float32BufferAttribute(eau, 2));
  g.setIndex(new THREE.Uint32BufferAttribute(idx, 1));
  g.computeBoundingSphere();
  return g;
}

const nappes = new Map<string, THREE.BufferGeometry[]>();
/** Les nappes de l'époque : fine au centre, grossière autour (aujourd'hui : partout ; ancien : océan à l'ouest du seuil). */
export function geoNappes(epoque: Epoque): THREE.BufferGeometry[] {
  let n = nappes.get(epoque);
  if (n) return n;
  const xMax = epoque === 'ancien' ? CHENAL.xSeuil0 + 6 : 1560;
  n = [geoNappe(epoque, -1560, xMax, -1320, 1320, 12)];
  // couronne
  n.push(geoNappe(epoque, -3600, -1560, -3600, 3600, 60));
  n.push(geoNappe(epoque, -1560, xMax, -3600, -1320, 60));
  n.push(geoNappe(epoque, -1560, xMax, 1320, 3600, 60));
  if (epoque === 'aujourdhui') n.push(geoNappe(epoque, 1560, 3600, -3600, 3600, 60));
  nappes.set(epoque, n);
  return n;
}
