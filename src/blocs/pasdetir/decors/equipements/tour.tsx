import React from 'react';
import { EtatFusee, FUSEE, pointFusee, V3 } from '../fusee';
import { COTES_EQUIP } from './cotes';
import { Boite, Lot, ajoute, barre, cadre, chute, clamp01, hache, lisse, matiere } from './lot';

// Tour ombilicale : treillis d'acier rouge brique de 14 niveaux qui tombent un par un avec rebond, cage d'ascenseur,
// passerelles, grue de tête, 3 bras qui pivotent depuis la face x = 9 et se calent sur pointFusee(FUSEE.accroches[i]).

const T = COTES_EQUIP.tour;
const ROUGE = matiere('#9a3a28', 0.78, 0.3);
const GRIS = matiere('#55585c', 0.7, 0.35);
const CAPOT = matiere('#7a7d80', 0.6, 0.4);
const TUYAU_N = matiere('#2a2c2e', 0.6, 0.1);
const TUYAU_A = matiere('#a6a398', 0.45, 0.55);
const CABINE = matiere('#d89a2e', 0.6, 0.2);

/** début et durée relative de la chute de chaque niveau */
const D = 0.2;
const qNiveau = (monte: number, k: number) => clamp01((monte - (k * (1 - D)) / (T.niveaux - 1)) / D);
/** décalage vertical du niveau k (chute depuis 14 m puis rebond) ; NaN = pas encore là */
export const yNiveau = (monte: number, k: number) => {
  const q = qNiveau(monte, k);
  return q <= 0 ? NaN : 14 * chute(q);
};
/** hauteur du dernier niveau posé (pour une caméra qui suit la montée) */
export const hautTour = (monte: number) => {
  let h = 0;
  for (let k = 0; k < T.niveaux; k++) if (qNiveau(monte, k) > 0) h = (k + 1) * T.hNiveau;
  return h;
};

function niveau(k: number, dy: number, r: Boite[], g: Boite[], c: Boite[], cab: Boite[]) {
  const y0 = k * T.hNiveau + dy;
  const yb = y0 + 0.02;
  const yt = y0 + T.hNiveau;
  const v = (i: number) => 0.9 + 0.2 * hache(k * 31 + i);
  // 4 poteaux d'angle
  const cols: [number, number][] = [[9.35, -13.65], [16.65, -13.65], [9.35, -6.35], [16.65, -6.35]];
  cols.forEach(([x, z], i) => r.push({ p: [x, (yb + yt) / 2, z], s: [0.7, yt - yb, 0.7], c: 0.82 * v(i) }));
  // ceintures (en haut du niveau, et au pied pour le niveau 0)
  const ceint = (yh: number, e: number) => {
    r.push({ p: [9.3, yh - 0.25 - e, -10], s: [0.5, 0.5, 7.2], c: v(5) });
    r.push({ p: [16.7, yh - 0.25 - e, -10], s: [0.5, 0.5, 7.2], c: v(6) });
    r.push({ p: [13, yh - 0.28 - e, -13.7], s: [7.2, 0.5, 0.5], c: v(7) });
    r.push({ p: [13, yh - 0.28 - e, -6.3], s: [7.2, 0.5, 0.5], c: v(8) });
  };
  ceint(yt - 0.04, 0);
  if (k === 0) ceint(yb + 0.5, 0.02);
  // croix de Saint-André sur les 4 faces (deux épaisseurs pour ne jamais être coplanaires)
  const ya = y0 + 0.55, yh = yt - 0.5;
  for (const x of [9.3, 16.7]) {
    r.push(barre([x, ya, -13.3], [x, yh, -6.7], 0.3, 0.3, v(9)));
    r.push(barre([x, ya, -6.7], [x, yh, -13.3], 0.24, 0.26, v(10)));
  }
  for (const z of [-13.7, -6.3]) {
    r.push(barre([9.7, ya, z], [16.3, yh, z], 0.3, 0.3, v(11)));
    r.push(barre([16.3, ya, z], [9.7, yh, z], 0.24, 0.26, v(12)));
  }
  // passerelles (plancher gris) : grand plateau à l'arrière, coursive avant à gauche de l'ascenseur
  const ep = k === T.niveaux - 1 ? 0.3 : 0.2;
  g.push({ p: [13, yt + 0.1 - ep / 2 + 0.0, -11.05], s: [6.8, ep, 5.1], c: 0.95 });
  g.push({ p: [10.75, yt + 0.08 - ep / 2, -7.45], s: [2.3, ep - 0.02, 2.1], c: 0.9 });
  // garde-corps de la coursive avant (côté ascenseur)
  g.push({ p: [11.85, yt + 0.6, -7.45], s: [0.08, 1.0, 2.0], c: 0.7 });
  // cage d'ascenseur : 4 montants gris
  for (const [x, z] of [[12.3, -8.25], [15.7, -8.25], [12.3, -6.8], [15.7, -6.8]] as [number, number][])
    c.push({ p: [x, (yb + yt) / 2, z], s: [0.22, yt - yb, 0.22], c: 0.9 });
  void cab;
}

function bras(i: number, b: number, dy: number, etat: EtatFusee, r: Boite[], g: Boite[], tn: Boite[], ta: Boite[]) {
  const y = T.bras[i] + dy;
  const P: V3 = [T.xPivot, y, T.zPivot];
  // pivot (tambour) et sa console sur la tour
  g.push({ p: [T.xPivot, y, -10], s: [0.68, 2.4, 1.4], c: 0.9 });
  r.push({ p: [9.06, y, -10], s: [1.12, 1.8, 1.0], c: 0.85 });
  const cible = pointFusee(FUSEE.accroches[i], etat);
  const dx = cible[0] - P[0], dyc = cible[1] - P[1], dz = cible[2] - P[2];
  const LT = Math.hypot(dx, dyc, dz);
  let phiT = Math.atan2(dz, dx);
  if (phiT < Math.PI / 2) phiT += 2 * Math.PI;
  const thT = Math.asin(dyc / LT);
  const L0 = T.xPivot - FUSEE.rayon;
  const e = lisse(b);
  const phi = 1.5 * Math.PI + (phiT - 1.5 * Math.PI) * e;
  const th = thT * e + 0.07 * Math.sin(Math.PI * clamp01(b * 1.25)) * (1 - e);
  const L = L0 + (LT - L0) * e;
  const d: V3 = [Math.cos(th) * Math.cos(phi), Math.sin(th), Math.cos(th) * Math.sin(phi)];
  const { q, r: R, u: U } = cadre(d);
  const pt = (s: number, a: number, h: number): V3 => ajoute(ajoute(ajoute(P, d, s), R, a), U, h);
  const s0 = 0.36, s1 = L - 0.95;
  const lc = s1 - s0;
  // 4 membrures + treillis zigzag sur les 2 flancs
  for (const [a, h] of [[0.6, 0.65], [-0.6, 0.65], [0.6, -0.65], [-0.6, -0.65]] as [number, number][])
    r.push({ p: pt((s0 + s1) / 2, a, h), s: [0.24, 0.24, lc], q, c: 0.88 });
  const n = Math.max(2, Math.round(lc / 1.3));
  for (let j = 0; j < n; j++) {
    const sa = s0 + (lc * j) / n, sb = s0 + (lc * (j + 1)) / n;
    const hA = j % 2 ? 0.65 : -0.65;
    const ep = j % 2 ? 0.16 : 0.13;
    r.push(barre(pt(sa, 0.6, hA), pt(sb, 0.6, -hA), ep, 0.18, 0.95));
    r.push(barre(pt(sa, -0.6, hA), pt(sb, -0.6, -hA), ep, 0.18, 0.95));
    r.push(barre(pt(sb, 0.6, 0.65), pt(sb, -0.6, 0.65), 0.15, 0.15, 0.85));
  }
  // capot de raccord : sa face avant tombe EXACTEMENT sur l'accroche (petit « clac » en largeur seulement)
  const pop = 1 + 0.22 * Math.sin(Math.PI * clamp01((b - 0.86) / 0.14));
  g.push({ p: pt(L - 0.475, 0, 0), s: [1.9 * pop, 2.2 * pop, 0.95], q, c: 1.15 });
  // tuyaux le long du bras (flanc +droite), noir et argent, jusqu'au capot
  tn.push({ p: pt((0.2 + s1) / 2, 0.86, 0.28), s: [0.3, 0.3, s1 - 0.2], q });
  ta.push({ p: pt((0.2 + s1) / 2, 0.88, -0.24), s: [0.36, 0.36, s1 - 0.2], q });
  // tuyaux qui descendent du pivot le long de la tour
  tn.push({ p: [8.6, y - 6, -10.85], s: [0.3, 12, 0.3] });
  ta.push({ p: [8.62, y - 6, -9.15], s: [0.36, 12, 0.36] });
}

export type PropsTourOmbilicale = {
  /** image globale */
  f: number;
  /** 0…1 : les 14 niveaux tombent un par un, de bas en haut, avec un rebond (défaut 1) */
  monte?: number;
  /** 0…1 : les 3 bras pivotent l'un après l'autre et se branchent avec un clac (défaut 0) */
  bras?: number;
  /** 0…1 : repli des bras au décollage (défaut 0) */
  retrait?: number;
  /** état de la fusée : les bras visent pointFusee(FUSEE.accroches[i], etat) */
  etat?: EtatFusee;
};

export const TourOmbilicale: React.FC<PropsTourOmbilicale> = ({ f, monte = 1, bras: br = 0, retrait = 0, etat }) => {
  const et = etat ?? { f };
  const r: Boite[] = [], g: Boite[] = [], c: Boite[] = [], cab: Boite[] = [], tn: Boite[] = [], ta: Boite[] = [];
  const dys: number[] = [];
  for (let k = 0; k < T.niveaux; k++) {
    const dy = yNiveau(monte, k);
    dys.push(dy);
    if (!Number.isNaN(dy)) niveau(k, dy, r, g, c, cab);
  }
  // bras : chacun suit le niveau qui le porte
  for (let i = 0; i < 3; i++) {
    const k = Math.floor(T.bras[i] / T.hNiveau) - 1;
    const dy = dys[k];
    if (Number.isNaN(dy)) continue;
    const b = clamp01((br - i * 0.15) / 0.7);
    const rt = lisse(clamp01((retrait - (2 - i) * 0.08) / 0.84));
    bras(i, b * (1 - rt), dy, et, r, g, tn, ta);
  }
  const fini = !Number.isNaN(dys[T.niveaux - 1]);
  const dyH = fini ? dys[T.niveaux - 1] : 0;
  if (fini) {
    // grue de tête qui pivote doucement
    const yh = T.hauteur + dyH + 0.2;
    g.push({ p: [11, yh + 3, -12], s: [1, 6, 1], c: 0.95 });
    const a = 0.5 + 0.35 * Math.sin(f / 70);
    const dirB: V3 = [Math.cos(a), 0, -Math.sin(a)];
    r.push(barre(ajoute([11, yh + 6.45, -12], dirB, -5), ajoute([11, yh + 6.45, -12], dirB, 13), 0.8, 0.8, 1));
    g.push({ p: ajoute([11, yh + 5.3, -12], dirB, -4.3), s: [1.6, 1.4, 1.6], c: 0.8 });
    // câble et crochet
    const bout = ajoute([11, yh + 6.45, -12], dirB, 12.4);
    tn.push({ p: [bout[0], bout[1] - 4, bout[2]], s: [0.08, 8, 0.08] });
    g.push({ p: [bout[0], bout[1] - 8.3, bout[2]], s: [0.6, 0.6, 0.6], c: 0.7 });
    // cabine d'ascenseur qui monte et descend
    const yc = 1.6 + 64 * (0.5 - 0.5 * Math.cos((2 * Math.PI * f) / 260));
    cab.push({ p: [14, yc + 1.3, -7.55], s: [3, 2.6, 1.2], c: 1 });
  }
  return (
    <group>
      <Lot boites={r} mat={ROUGE} max={1200} />
      <Lot boites={g} mat={GRIS} max={200} />
      <Lot boites={c} mat={CAPOT} max={80} />
      <Lot boites={cab} mat={CABINE} max={2} />
      <Lot boites={tn} mat={TUYAU_N} max={12} />
      <Lot boites={ta} mat={TUYAU_A} max={12} />
    </group>
  );
};
