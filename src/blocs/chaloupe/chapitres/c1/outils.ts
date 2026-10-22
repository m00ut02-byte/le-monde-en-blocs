import type { Cam, V3 } from '../../../kit/camera';
import { noise } from '../../../../anim/motion';

// Petits outils du chapitre C1 (vidéo 11). Tout est fonction pure de l'image.

export const sat = (t: number) => Math.min(1, Math.max(0, t));
export const doux = (t: number) => {
  const x = sat(t);
  return x * x * (3 - 2 * x);
};
export const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const lerp3 = (a: V3, b: V3, t: number): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
export const im = (s: number) => Math.round(s * 30);

/** caméra qui vit : léger flottement + tangage doux avec la houle (bateau, caméra portée) */
export const vit = (c: Cam, f: number, k = 1, g = 'c1'): Cam => {
  const d: V3 = [0.04 * k * noise(g + 'x', f / 38), 0.05 * k * Math.sin(f / 21) + 0.02 * k * noise(g + 'y', f / 45), 0.03 * k * noise(g + 'z', f / 41)];
  return { ...c, pos: add(c.pos, d), target: add(c.target, [d[0] * 0.5, d[1] * 0.4, d[2] * 0.5]), roll: (c.roll ?? 0) + 0.9 * k * Math.sin(f / 33 + 0.6) };
};

/** hachage fixe 0…1 */
export const h01 = (i: number, s = 1) => {
  const x = Math.sin(i * 127.1 + s * 311.7) * 43758.5453;
  return x - Math.floor(x);
};
