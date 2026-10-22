import type { Cam, V3 } from '../../../kit/camera';
import { noise } from '../../../../anim/motion';

// Petits outils du chapitre C1 (vidéo 13, Gibraltar). Tout est fonction pure de l'image.

export const sat = (t: number) => Math.min(1, Math.max(0, t));
export const doux = (t: number) => {
  const x = sat(t);
  return x * x * (3 - 2 * x);
};
export const rampe = (f: number, a: number, b: number) => doux((f - a) / (b - a));
export const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const mul = (a: V3, k: number): V3 => [a[0] * k, a[1] * k, a[2] * k];
export const lerp3 = (a: V3, b: V3, t: number): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
export const im = (s: number) => Math.round(s * 30);
export const logLerp = (a: number, b: number, u: number) => a * Math.pow(b / a, u);

/** caméra qui vit : léger flottement (caméra portée / drone) */
export const vit = (c: Cam, f: number, k = 1, g = 'c1'): Cam => {
  const d: V3 = [0.05 * k * noise(g + 'x', f / 40), 0.04 * k * noise(g + 'y', f / 47), 0.04 * k * noise(g + 'z', f / 43)];
  return { ...c, pos: add(c.pos, d), target: add(c.target, mul(d, 0.4)), roll: (c.roll ?? 0) + 0.5 * k * noise(g + 'r', f / 55) };
};
