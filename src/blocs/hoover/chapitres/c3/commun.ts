import type { Cam, V3 } from '../../../kit/camera';
import { noise } from '../../../../anim/motion';

// Outils communs du chapitre C3 (S09, S10, S11, S12).

export const sat = (v: number) => Math.min(1, Math.max(0, v));
export const add = (...vs: V3[]): V3 => vs.reduce((a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], [0, 0, 0] as V3);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const lerp3 = (a: V3, b: V3, t: number): V3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
/** lissage doux 0 → 1 */
export const lisse = (t: number) => {
  const u = sat(t);
  return u * u * (3 - 2 * u);
};
/** caméra qui vit : léger flottement à la main (amplitude en mètres) */
export const respire = (c: Cam, f: number, graine: string, amp: number): Cam => ({
  ...c,
  pos: add(c.pos, [amp * noise(graine + 'x', f / 37), amp * 0.7 * noise(graine + 'y', f / 43), amp * 0.5 * noise(graine + 'z', f / 51)]),
});
