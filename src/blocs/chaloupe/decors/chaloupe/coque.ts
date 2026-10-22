import * as THREE from 'three';
import { hash2 } from '../../../kit/noise';
import { pixelTexture } from '../../../kit/textures';

// Coque clinquée « en blocs » : chaque bordage est une file de courts pavés de bois qui suivent la courbe
// de la coque, chaque bordage débordant un peu sur celui du dessous (clin). Un seul générateur sert à la
// chaloupe (9 × 2,6 m) et au canot (4,5 × 1,6 m). Repère : plancher à y = 0, proue vers +X, milieu en x = 0.

export type GabaritCoque = {
  /** longueur hors tout (m) */
  L: number;
  /** largeur au maître-bau, au plat-bord (m) */
  l: number;
  /** hauteur du plat-bord au-dessus du plancher, au milieu (m) */
  H: number;
  /** abscisses des bancs (m) */
  bancs: number[];
  /** hauteur du dessus des bancs (m) */
  hBanc: number;
  /** nombre de bordages */
  bordages: number;
  /** demi-largeur du tableau arrière, en part de la demi-largeur (0,65 = arrière carré) */
  tableau: number;
  graine: number;
};

export const GABARIT_CHALOUPE: GabaritCoque = {
  L: 9, l: 2.6, H: 1.0,
  bancs: [-3.3, -2.2, -1.1, 0, 1.1, 2.2, 3.3],
  hBanc: 0.45, bordages: 5, tableau: 0.62, graine: 11,
};
export const GABARIT_CANOT: GabaritCoque = {
  L: 4.5, l: 1.6, H: 0.72,
  bancs: [-0.9, 0.35, 1.25],
  hBanc: 0.34, bordages: 4, tableau: 0.6, graine: 23,
};

/** Évasement : la coque est plus étroite au fond (0,78) qu'au plat-bord (1). y en part de H. */
export const evasement = (u: number) => 0.78 + 0.22 * Math.pow(Math.max(0, Math.min(1, u)), 0.7);

/** Demi-largeur du plan de la coque au plat-bord, à l'abscisse x (0 au-delà de la proue). */
export function demiLargeurPlan(g: GabaritCoque, x: number): number {
  const h = g.L / 2;
  const w = g.l / 2;
  if (x >= 0) {
    const t = Math.min(1, x / h);
    return w * Math.sqrt(Math.max(0, 1 - Math.pow(t, 4)));
  }
  const t = Math.min(1, -x / h);
  return w * (1 - (1 - g.tableau) * Math.pow(t, 4));
}

/** Demi-largeur EXTÉRIEURE de la coque à (x, y) (y en mètres au-dessus du plancher). */
export const demiLargeur = (g: GabaritCoque, x: number, y: number) => demiLargeurPlan(g, x) * evasement(y / g.H);

/** Tonture : le plat-bord remonte vers la proue et la poupe. */
export const hautPlatBord = (g: GabaritCoque, x: number) => g.H + 0.16 * g.H * Math.pow(x / (g.L / 2), 2);

/** Épaisseur des bordages (m). */
export const EP = 0.06;

export type Pave = { p: [number, number, number]; s: [number, number, number]; ry: number; c: number };

/** Pavés de la coque par matière. Calculé une fois par gabarit (mémorisé). */
export type PavesCoque = { bordages: Pave[]; plancher: Pave[]; membrures: Pave[]; platBord: Pave[]; bancs: Pave[]; quille: Pave[] };

const memo = new Map<GabaritCoque, PavesCoque>();
export function pavesCoque(g: GabaritCoque): PavesCoque {
  const m = memo.get(g);
  if (m) return m;
  const r: PavesCoque = { bordages: [], plancher: [], membrures: [], platBord: [], bancs: [], quille: [] };
  const h = g.L / 2;
  const pas = g.L / 36;
  const hb = g.H / g.bordages;
  const ton = (a: number, b: number, s: number) => 0.82 + 0.3 * hash2(a, b, g.graine + s);
  // ——— bordages : files de pavés le long de la courbe, des deux bords ———
  for (let s = 0; s < g.bordages; s++) {
    for (let i = 0; i < 36; i++) {
      const x0 = -h + i * pas;
      const x1 = x0 + pas;
      const xm = (x0 + x1) / 2;
      const y0 = s * hb;
      const haut = s === g.bordages - 1 ? hautPlatBord(g, xm) - y0 : hb * 1.12;
      const ym = y0 + haut / 2;
      // le bordage du dessus est un peu plus dehors (clin) : marche visible
      const clin = 0.012 * s;
      for (const cote of [-1, 1]) {
        const za = demiLargeur(g, x0, ym) + clin;
        const zb = demiLargeur(g, x1, ym) + clin;
        if (za < 0.02 && zb < 0.02) continue;
        const dz = zb - za;
        const lon = Math.hypot(pas, dz) * 1.12;
        const ang = Math.atan2(dz, pas) * cote;
        r.bordages.push({ p: [xm, ym, cote * ((za + zb) / 2 - EP / 2)], s: [lon, haut, EP], ry: -ang, c: ton(i, s * 2 + (cote > 0 ? 1 : 0), 1) });
      }
    }
  }
  // ——— tableau arrière : planches horizontales ———
  for (let s = 0; s < g.bordages; s++) {
    const y0 = s * hb;
    const haut = s === g.bordages - 1 ? hautPlatBord(g, -h) - y0 : hb * 1.06;
    const w = demiLargeur(g, -h, y0 + haut / 2);
    r.bordages.push({ p: [-h + EP / 2, y0 + haut / 2, 0], s: [EP, haut, 2 * w], ry: 0, c: ton(s, 99, 2) });
  }
  // ——— étrave (proue) et quille ———
  r.quille.push({ p: [h - 0.06, (hautPlatBord(g, h) + 0.12 - 0.16) / 2, 0], s: [0.14, hautPlatBord(g, h) + 0.28, 0.13], ry: 0, c: 0.85 });
  r.quille.push({ p: [0, -0.13, 0], s: [g.L - 0.1, 0.14, 0.13], ry: 0, c: 0.8 });
  // ——— plancher : 4 lattes en travers par pas, à plat sous y = 0 ———
  for (let i = 0; i < 36; i++) {
    const xm = -h + (i + 0.5) * pas;
    const w = demiLargeur(g, xm, 0.12) - EP * 0.4;
    if (w < 0.08) continue;
    // fond de coque plein sous le plancher (rien ne se voit au travers)
    r.quille.push({ p: [xm, -0.085, 0], s: [pas * 1.04, 0.05, 2 * demiLargeur(g, xm, 0)], ry: 0, c: 0.6 });
    const n = 4;
    for (let k = 0; k < n; k++) {
      const z = -w + (2 * w * (k + 0.5)) / n;
      r.plancher.push({ p: [xm, -0.035, z], s: [pas * 1.02, 0.06, (2 * w) / n - 0.012], ry: 0, c: ton(i, k, 3) });
    }
  }
  // ——— membrures : côtes intérieures tous les deux pas ———
  for (let i = 1; i < 36; i += 2) {
    const xm = -h + i * pas;
    for (const cote of [-1, 1]) {
      for (let s = 0; s < g.bordages; s++) {
        const ym = (s + 0.5) * hb;
        const z = demiLargeur(g, xm, ym) - EP - 0.025;
        if (z < 0.1) continue;
        if (s >= g.bordages - 1) continue;
        r.membrures.push({ p: [xm, ym, cote * z], s: [0.05, hb * 1.05, 0.04], ry: 0, c: ton(i, s, 4) });
      }
    }
  }
  // ——— plat-bord : lisse claire posée sur le dernier bordage (accroche la lune) ———
  for (let i = 0; i < 36; i++) {
    const x0 = -h + i * pas;
    const x1 = x0 + pas;
    const xm = (x0 + x1) / 2;
    const y = hautPlatBord(g, xm);
    for (const cote of [-1, 1]) {
      const za = demiLargeur(g, x0, g.H) + 0.012 * g.bordages;
      const zb = demiLargeur(g, x1, g.H) + 0.012 * g.bordages;
      if (za < 0.05 && zb < 0.05) continue;
      const dz = zb - za;
      r.platBord.push({ p: [xm, y + 0.03, cote * ((za + zb) / 2 - 0.05)], s: [Math.hypot(pas, dz) * 1.1, 0.065, 0.13], ry: -Math.atan2(dz, pas) * cote, c: ton(i, cote, 5) });
    }
  }
  // tolets : deux petites chevilles par banc sur le plat-bord
  for (const xb of g.bancs) {
    for (const cote of [-1, 1]) {
      const z = cote * (demiLargeur(g, xb + 0.25, g.H) - 0.04);
      r.platBord.push({ p: [xb + 0.25, hautPlatBord(g, xb) + 0.11, z], s: [0.04, 0.12, 0.04], ry: 0, c: 0.7 });
      r.platBord.push({ p: [xb + 0.4, hautPlatBord(g, xb) + 0.11, z], s: [0.04, 0.12, 0.04], ry: 0, c: 0.7 });
    }
  }
  // ——— bancs (avec leurs courbes d'appui) + assises de poupe et de proue ———
  const banc = (x: number, prof: number, c: number) => {
    const w = demiLargeur(g, x, g.hBanc) - EP - 0.01;
    r.bancs.push({ p: [x, g.hBanc - 0.03, 0], s: [prof, 0.06, 2 * w], ry: 0, c });
    for (const cote of [-1, 1]) r.bancs.push({ p: [x, g.hBanc - 0.12, cote * (w - 0.06)], s: [prof * 0.8, 0.12, 0.1], ry: 0, c: c * 0.85 });
    r.bancs.push({ p: [x, g.hBanc / 2 - 0.03, 0], s: [0.08, g.hBanc - 0.06, 0.08], ry: 0, c: c * 0.8 });
  };
  g.bancs.forEach((x, i) => banc(x, 0.28, ton(i, 7, 6)));
  // assise de poupe (barreurs) et de proue
  banc(-h + 0.62, 0.5, 0.95);
  banc(h - 0.62, 0.36, 0.95);
  memo.set(g, r);
  return r;
}

// ——— textures pixel du bois (16 × 16), au module ———
let texCache: Record<string, THREE.CanvasTexture> | null = null;
export function texturesBois() {
  if (texCache) return texCache;
  const bordage = pixelTexture(16, 16, (x, y) => {
    // bois brun ocre usé, SANS motif vertical : arête haute très claire (accroche la lune), veines en long,
    // ombre du clin en bas
    if (y === 0) return '#f0d7a8';
    if (y === 1) return '#d9b682';
    if (y >= 14) return y === 15 ? '#4a3220' : '#7a5636';
    const n = hash2(x >> 3, y, 7);
    if (y === 5 || y === 10) return n > 0.5 ? '#9c6e42' : '#93683e';
    if (y === 7 && n > 0.6) return '#d0a46e';
    return n > 0.66 ? '#c08e5a' : n > 0.33 ? '#b78653' : '#ae7f4e';
  });
  const plancher = pixelTexture(16, 16, (x, y) => {
    if (y === 0 || y === 15) return '#3e2a1a';
    const n = hash2(x >> 3, y, 9);
    if (y === 5 || y === 11) return '#7c5a3a';
    return n > 0.6 ? '#a57c52' : n > 0.3 ? '#9c754d' : '#946f49';
  });
  const lisse = pixelTexture(16, 16, (x, y) => {
    // plat-bord poli par les mains : clair, usé, veines en long seulement
    if (y >= 14) return '#7a6048';
    const v = hash2(x >> 3, y, 13);
    if (y % 5 === 2) return '#c4a77e';
    return v > 0.5 ? '#e6cca0' : '#dcc194';
  });
  texCache = { bordage, plancher, lisse };
  return texCache;
}
