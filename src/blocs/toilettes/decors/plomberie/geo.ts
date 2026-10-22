import type { V3 } from '../../../kit/camera';
import type { Bloc } from '../../../maison/decors/interieur/cubes';

// Outils de la plomberie « en coupe » : un tuyau est un tracé dans le plan (z, y) à un x donné (le plan de coupe).
// On le dessine coupé en long : deux bords (la paroi tranchée), le fond intérieur sombre, et l'eau entre les deux.
// Tout est fait de petits pavés instanciés, recalculés à chaque image (fonction pure des props).

/** point du plan de coupe : [z, y] */
export type P2 = [number, number];
export type Ech = { z: number; y: number; tz: number; ty: number; s: number };
export type Trace = {
  /** points de passage [z, y] (les coins sont arrondis) */
  pts: P2[];
  /** plan de coupe (face avant du tuyau ouvert, côté caméra +X) */
  x: number;
  /** rayon extérieur */
  R: number;
  /** profondeur dessinée derrière le plan de coupe (défaut : R) */
  prof?: number;
  /** épaisseur de paroi */
  e?: number;
  /** pas d'échantillonnage */
  pas?: number;
  /** rayon des coudes */
  rayon?: number;
};

export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const lerpP = (a: P2[], b: P2[], t: number): P2[] => a.map((p, i) => [lerp(p[0], b[i][0], t), lerp(p[1], b[i][1], t)]);

/** Tracé arrondi (coins en Bézier quadratique) puis rééchantillonné à pas constant. */
export function echantillons(pts: P2[], rayon: number, pas: number): { ech: Ech[]; L: number } {
  const dense: P2[] = [pts[0]];
  for (let i = 1; i < pts.length - 1; i++) {
    const [a, p, b] = [pts[i - 1], pts[i], pts[i + 1]];
    const l1 = Math.hypot(p[0] - a[0], p[1] - a[1]), l2 = Math.hypot(b[0] - p[0], b[1] - p[1]);
    if (l1 < 1e-6 || l2 < 1e-6) continue;
    const tl = Math.min(rayon, l1 / 2, l2 / 2);
    const A: P2 = [p[0] + ((a[0] - p[0]) / l1) * tl, p[1] + ((a[1] - p[1]) / l1) * tl];
    const B: P2 = [p[0] + ((b[0] - p[0]) / l2) * tl, p[1] + ((b[1] - p[1]) / l2) * tl];
    for (let k = 0; k <= 8; k++) {
      const t = k / 8, u = 1 - t;
      dense.push([u * u * A[0] + 2 * u * t * p[0] + t * t * B[0], u * u * A[1] + 2 * u * t * p[1] + t * t * B[1]]);
    }
  }
  dense.push(pts[pts.length - 1]);
  const cum = [0];
  for (let i = 1; i < dense.length; i++) cum.push(cum[i - 1] + Math.hypot(dense[i][0] - dense[i - 1][0], dense[i][1] - dense[i - 1][1]));
  const L = cum[cum.length - 1];
  const ech: Ech[] = [];
  const n = Math.max(1, Math.round(L / pas));
  let j = 1;
  for (let k = 0; k < n; k++) {
    const s = ((k + 0.5) / n) * L;
    while (j < dense.length - 1 && cum[j] < s) j++;
    const a = dense[j - 1], b = dense[j];
    const l = cum[j] - cum[j - 1] || 1e-6;
    const t = (s - cum[j - 1]) / l;
    ech.push({ z: lerp(a[0], b[0], t), y: lerp(a[1], b[1], t), tz: (b[0] - a[0]) / l, ty: (b[1] - a[1]) / l, s });
  }
  return { ech, L };
}

/** angle de rotation autour de X qui aligne l'axe local Y sur la tangente (tz, ty) */
export const angle = (e: { tz: number; ty: number }) => Math.atan2(e.tz, e.ty);

/** Parois tranchées (bords) et fond intérieur d'un tuyau, jusqu'à l'abscisse sMax (pose progressive). */
export function blocsTuyau(tr: Trace, ech: Ech[], sMax = Infinity, bords: Bloc[], fonds: Bloc[]) {
  const prof = tr.prof ?? tr.R, e = tr.e ?? Math.max(0.014, tr.R * 0.26), pas = tr.pas ?? 0.03;
  const len = pas * 1.45;
  for (const q of ech) {
    if (q.s > sMax) break;
    const r: V3 = [angle(q), 0, 0];
    const nz = q.ty, ny = -q.tz; // normale dans le plan de coupe
    const d = tr.R - e / 2;
    bords.push({ p: [tr.x - prof / 2, q.y + ny * d, q.z + nz * d], s: [prof, len, e], r });
    bords.push({ p: [tr.x - prof / 2, q.y - ny * d, q.z - nz * d], s: [prof, len, e], r });
    fonds.push({ p: [tr.x - prof + 0.006, q.y, q.z], s: [0.012, len, 2 * tr.R - e], r, c: 0.85 + 0.15 * Math.sin(q.s * 9) });
  }
}

/** Eau au repos dans un tuyau : tout ce qui est sous le niveau (coupé net à la surface). */
export function blocsEauNiveau(tr: Trace, ech: Ech[], niveau: number, out: Bloc[], c = 1, sMax = Infinity) {
  const prof = tr.prof ?? tr.R, e = tr.e ?? Math.max(0.014, tr.R * 0.26), pas = tr.pas ?? 0.03;
  const larg = 2 * (tr.R - e) - 0.004;
  for (const q of ech) {
    if (q.s > sMax) break;
    if (Math.abs(q.ty) < 0.35) {
      // tronçon couché : on remplit depuis le fond intérieur jusqu'au niveau
      const bas = q.y - (tr.R - e);
      const h = Math.min(2 * (tr.R - e), niveau - bas);
      if (h > 0.002) out.push({ p: [tr.x - prof * 0.45, bas + h / 2, q.z], s: [prof * 0.82, h, pas * 1.04], c });
      continue;
    }
    const y0 = q.y - (q.ty * pas) / 2, y1 = q.y + (q.ty * pas) / 2;
    let t0 = 0, t1 = 1;
    if (y0 >= niveau && y1 >= niveau) continue;
    if (y0 < niveau !== y1 < niveau) {
      const tc = (niveau - y0) / (y1 - y0);
      if (y0 < niveau) t1 = tc;
      else t0 = tc;
    }
    const m = (t0 + t1) / 2 - 0.5;
    const l = (t1 - t0) * pas;
    if (l < 0.002) continue;
    out.push({ p: [tr.x - prof * 0.45, q.y + q.ty * pas * m, q.z + q.tz * pas * m], s: [prof * 0.82, l * 1.04, larg], r: [angle(q), 0, 0], c });
  }
}

/** Un chemin 3D fait de tronçons (chacun dans son plan de coupe) : pour l'eau qui coule et les volutes. */
export type Troncon = { x: number; R: number; ech: Ech[]; L: number };
export type Chemin = { troncons: Troncon[]; L: number };
export function chemin(troncons: Troncon[]): Chemin {
  return { troncons, L: troncons.reduce((a, t) => a + t.L, 0) };
}
/** position, tangente et rayon au point d'abscisse s */
export function surChemin(c: Chemin, s: number): { p: V3; tz: number; ty: number; R: number } {
  let reste = Math.max(0, Math.min(c.L - 1e-6, s));
  for (const t of c.troncons) {
    if (reste <= t.L || t === c.troncons[c.troncons.length - 1]) {
      const n = t.ech.length;
      const k = Math.max(0, Math.min(n - 1, Math.floor((reste / t.L) * n)));
      const q = t.ech[k];
      return { p: [t.x, q.y, q.z], tz: q.tz, ty: q.ty, R: t.R };
    }
    reste -= t.L;
  }
  const t = c.troncons[0];
  return { p: [t.x, t.ech[0].y, t.ech[0].z], tz: 0, ty: 1, R: t.R };
}
/** inverse un tronçon (on le parcourt dans l'autre sens) */
export function inverse(t: Troncon): Troncon {
  return { ...t, ech: t.ech.map((q) => ({ ...q, tz: -q.tz, ty: -q.ty, s: t.L - q.s })).reverse() };
}
export const troncon = (tr: Trace): Troncon => {
  const { ech, L } = echantillons(tr.pts, tr.rayon ?? 0.06, tr.pas ?? 0.03);
  return { x: tr.x - (tr.prof ?? tr.R) * 0.5, R: tr.R, ech, L };
};
