import type { Cam, V3 } from '../../../kit/camera';
import { noise } from '../../../../anim/motion';

// Outils communs du chapitre C4 (S11, S12, S13).

const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
/** caméra qui respire : petite dérive portée, même décalage sur la position et la cible */
export const vivante = (c: Cam, f: number, amp = 0.025): Cam => {
  const d: V3 = [amp * noise('t4x', f / 40), amp * 0.7 * noise('t4y', f / 50), amp * 0.7 * noise('t4z', f / 45)];
  return { ...c, pos: add(c.pos, d), target: add(c.target, d) };
};
export const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
export const lisse = (t: number) => {
  const k = clamp01(t);
  return k * k * (3 - 2 * k);
};
/** 0 → 1 entre les images a et b, adouci */
export const rampe = (f: number, a: number, b: number) => lisse((f - a) / (b - a));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const lerp3 = (a: V3, b: V3, t: number): V3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
