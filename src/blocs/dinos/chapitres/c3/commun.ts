import type { Cam, V3 } from '../../../kit/camera';
import { E } from '../../../../anim/motion';
import sonsData from '../../sons.json';

// Outils communs du chapitre C3 de la vidéo 16 (S07 plateforme et troupeau, S08 nuit au feu, S09 sol sans herbe).
export const W = 1080;
export const H = 1920;
export const cl = (v: number) => Math.max(0, Math.min(1, v));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const lerp3 = (a: V3, b: V3, t: number): V3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
/** progression linéaire de a à b (images), bornée à 0…1 */
export const lin = (a: number, b: number, f: number) => cl((f - a) / (b - a));
/** progression adoucie de a à b (images) */
export const ss = (a: number, b: number, f: number) => E.inOut(cl((f - a) / (b - a)));
/** ressort amorti 0 → 1 avec léger dépassement (pose qui claque) */
export const ressort = (t: number) => {
  const u = cl(t);
  return 1 - Math.exp(-5 * u) * Math.cos(2.5 * Math.PI * u) * (1 - u);
};
/** interpolation de deux caméras */
export const mixCam = (a: Cam, b: Cam, t: number): Cam => ({
  ...b,
  pos: lerp3(a.pos, b.pos, t),
  target: lerp3(a.target, b.target, t),
  fov: lerp(a.fov, b.fov, t),
});
/** petite dérive de caméra à l'épaule (amplitude en unités monde) */
export const derive = (c: Cam, f: number, a: number): Cam => ({
  ...c,
  pos: [c.pos[0] + a * Math.sin(f * 0.067), c.pos[1] + a * 0.8 * Math.sin(f * 0.051 + 1), c.pos[2] + a * Math.sin(f * 0.059 + 2)],
});
/** secousse amortie à l'impact `t0` */
export const secousse = (c: Cam, f: number, t0: number, amp: number): Cam => {
  const t = f - t0;
  if (t < 0 || t > 14) return c;
  const k = amp * Math.exp(-t / 4) * Math.cos(t * 1.9);
  return { ...c, pos: [c.pos[0], c.pos[1] + k, c.pos[2]], target: [c.target[0], c.target[1] + k * 0.6, c.target[2]] };
};

// ——— repères sonores ———
type CatSon = Record<string, { repere_s?: Record<string, number>; gain_db_conseille?: number }>;
const CAT = sonsData as unknown as CatSon;
/** image où DÉBUTE le fichier pour que son repère tombe sur `image` */
export const cale = (son: string, repere: string, image: number) => image - Math.round((CAT[son]?.repere_s?.[repere] ?? 0) * 30);
/** gain conseillé du catalogue + correction */
export const gain = (son: string, plus = 0) => Math.round(((CAT[son]?.gain_db_conseille ?? 0) + plus) * 10) / 10;
