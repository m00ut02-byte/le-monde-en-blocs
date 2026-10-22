import type { Cam, V3 } from '../../../kit/camera';
import { noise } from '../../../../anim/motion';

// Outils communs du chapitre C4 (S13, S14, S15).

const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
/** caméra qui respire : petite dérive portée, même décalage sur la position et la cible */
export const vivante = (c: Cam, f: number, amp = 0.02): Cam => {
  const d: V3 = [amp * noise('m4x', f / 40), amp * 0.7 * noise('m4y', f / 50), amp * 0.7 * noise('m4z', f / 45)];
  return { ...c, pos: add(c.pos, d), target: add(c.target, d) };
};
export const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
export const lisse = (t: number) => {
  const k = clamp01(t);
  return k * k * (3 - 2 * k);
};
/** 0 → 1 entre les images a et b, adouci */
export const rampe = (f: number, a: number, b: number) => lisse((f - a) / (b - a));
/** 0 → 1 linéaire entre les images a et b */
export const lin = (f: number, a: number, b: number) => clamp01((f - a) / (b - a));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
/** avance la caméra vers sa cible d'une fraction k */
export const vers = (c: Cam, k: number): Cam => ({
  ...c,
  pos: [lerp(c.pos[0], c.target[0], k), lerp(c.pos[1], c.target[1], k), lerp(c.pos[2], c.target[2], k)],
});
/**
 * Valeur 0 → 1 d'une pièce de la brique maison qui se pose : linéaire sur `duree` images, calée pour que l'impact
 * (45 % de la valeur) tombe sur l'image `impact`.
 */
export const pose = (f: number, impact: number, duree = 24) => lin(f, impact - 0.45 * duree, impact + 0.55 * duree);
