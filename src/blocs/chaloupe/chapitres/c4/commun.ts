import type { Cam, V3 } from '../../../kit/camera';
import { noise } from '../../../../anim/motion';

// Outils communs du chapitre C4 (S11, S12, S13).

const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
/** petite dérive de caméra portée (elle vit, sans trembler) */
const vit = (f: number, amp: number): V3 => [amp * noise('c4x', f / 40), amp * 0.7 * noise('c4y', f / 50), amp * 0.7 * noise('c4z', f / 45)];
/** caméra qui respire : même dérive sur la position et la cible */
export const vivante = (c: Cam, f: number, amp = 0.025): Cam => {
  const d = vit(f, amp);
  return { ...c, pos: add(c.pos, d), target: add(c.target, d) };
};
export const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
