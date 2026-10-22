import type { Cam, V3 } from '../../../kit/camera';
import { E } from '../../../../anim/motion';
import sonsData from '../../sons.json';

// Outils communs du chapitre C2 de la vidéo 18 (S04 bruit, S05 déluge + vapeur, S06 tour ombilicale). Repris de gratteciel/chapitres/c2.
export const W = 1080;
export const H = 1920;
export const cl = (v: number) => Math.max(0, Math.min(1, v));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const lerp3 = (a: V3, b: V3, t: number): V3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
/** progression linéaire de a à b (images), bornée à 0…1 */
export const lin = (a: number, b: number, f: number) => cl((f - a) / (b - a));
/** progression adoucie de a à b (images) */
export const ss = (a: number, b: number, f: number) => E.inOut(cl((f - a) / (b - a)));

/** interpolation de deux caméras ; `logDist` : la distance à la cible varie en logarithme */
export const mixCam = (a: Cam, b: Cam, t: number, logDist = false): Cam => {
  const target = lerp3(a.target, b.target, t);
  let pos = lerp3(a.pos, b.pos, t);
  if (logDist) {
    const d = (c: Cam) => Math.hypot(c.pos[0] - c.target[0], c.pos[1] - c.target[1], c.pos[2] - c.target[2]);
    const da = d(a), db = d(b);
    const dir = lerp3(
      [(a.pos[0] - a.target[0]) / da, (a.pos[1] - a.target[1]) / da, (a.pos[2] - a.target[2]) / da],
      [(b.pos[0] - b.target[0]) / db, (b.pos[1] - b.target[1]) / db, (b.pos[2] - b.target[2]) / db],
      t,
    );
    const n = Math.hypot(dir[0], dir[1], dir[2]) || 1;
    const dd = Math.exp(lerp(Math.log(da), Math.log(db), t));
    pos = [target[0] + (dir[0] / n) * dd, target[1] + (dir[1] / n) * dd, target[2] + (dir[2] / n) * dd];
  }
  return { ...b, pos, target, fov: lerp(a.fov, b.fov, t) };
};
/** petite dérive de caméra à l'épaule (amplitude en unités monde) */
export const derive = (c: Cam, f: number, a: number): Cam => ({
  ...c,
  pos: [c.pos[0] + a * Math.sin(f * 0.067), c.pos[1] + a * 0.8 * Math.sin(f * 0.051 + 1), c.pos[2] + a * Math.sin(f * 0.059 + 2)],
});
/** secousse amortie de la caméra à l'impact `t0` */
export const secousse = (c: Cam, f: number, t0: number, amp: number): Cam => {
  const t = f - t0;
  if (t < 0 || t > 14) return c;
  const k = amp * Math.exp(-t / 4) * Math.cos(t * 1.9);
  return { ...c, pos: [c.pos[0], c.pos[1] + k, c.pos[2]], target: [c.target[0], c.target[1] + k * 0.6, c.target[2]] };
};

// ——— repères sonores ———
type CatSon = Record<string, { repere_s?: Record<string, number | number[]>; gain_db_conseille?: number }>;
const CAT = sonsData as unknown as CatSon;
/** image où DÉBUTE le fichier pour que son repère tombe sur `image` */
export const cale = (son: string, repere: string, image: number) => {
  const r = CAT[son]?.repere_s?.[repere];
  return image - Math.round((typeof r === 'number' ? r : 0) * 30);
};
/** gain conseillé du catalogue + correction */
export const gain = (son: string, plus = 0) => Math.round(((CAT[son]?.gain_db_conseille ?? 0) + plus) * 10) / 10;
