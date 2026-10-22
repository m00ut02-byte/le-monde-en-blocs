import type { Cam, V3 } from '../../../kit/camera';
import { noise } from '../../../../anim/motion';

// Petits outils du chapitre C1 (vidéo 15, les toilettes). Tout est fonction pure de l'image.

export const sat = (t: number) => Math.min(1, Math.max(0, t));
export const doux = (t: number) => {
  const x = sat(t);
  return x * x * (3 - 2 * x);
};
/** 0 → 1 de l'image a à l'image b (adouci) */
export const rampe = (f: number, a: number, b: number) => doux((f - a) / (b - a));
/** 0 → 1 de a à b, linéaire */
export const lin = (f: number, a: number, b: number) => sat((f - a) / (b - a));
export const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const mul = (a: V3, k: number): V3 => [a[0] * k, a[1] * k, a[2] * k];
export const im = (s: number) => Math.round(s * 30);

/** caméra qui vit : léger flottement de caméra portée */
export const vit = (c: Cam, f: number, k = 1, g = 'c1'): Cam => {
  const d: V3 = [0.035 * k * noise(g + 'x', f / 40), 0.03 * k * noise(g + 'y', f / 47), 0.03 * k * noise(g + 'z', f / 43)];
  return { ...c, pos: add(c.pos, d), target: add(c.target, mul(d, 0.4)), roll: (c.roll ?? 0) + 0.35 * k * noise(g + 'r', f / 55) };
};

/** petite secousse amortie de la caméra à l'image a (choc d'une pièce, mur qui se fend) */
export const secousse = (c: Cam, f: number, a: number, amp = 0.06, duree = 12): Cam => {
  const t = f - a;
  if (t < 0 || t > duree) return c;
  const k = amp * Math.exp(-t / (duree * 0.3)) * Math.sin(t * 2.1);
  const d: V3 = [k * 0.4, k, -k * 0.3];
  return { ...c, pos: add(c.pos, d), target: add(c.target, mul(d, 0.7)), roll: (c.roll ?? 0) + k * 6 };
};

/** interpolation linéaire par morceaux sur des paires [image, valeur] (bornée aux extrémités) */
export const morceaux = (f: number, k: [number, number][]) => {
  if (f <= k[0][0]) return k[0][1];
  for (let i = 1; i < k.length; i++) {
    const [a, va] = k[i - 1], [b, vb] = k[i];
    if (f <= b) return va + (vb - va) * lin(f, a, b);
  }
  return k[k.length - 1][1];
};
