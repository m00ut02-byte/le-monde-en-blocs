import type { Cam, V3 } from '../../../kit/camera';
import { E } from '../../../../anim/motion';
import sonsData from '../../sons.json';
import { motDe } from '../../timing';

/** coupe franche S05 → réseau : 2 images après la traversée de la terre (fin de plongée au noir de la terre) */
export const RESEAU_DEBUT = motDe('L05', 'dessous') - 3 + 8 + 2;

// Outils communs du chapitre C2 (S05 plongée, S06 réseau + litière, S07 galerie + sommet + butte qui grandit).
export const W = 1080;
export const H = 1920;
export const cl = (v: number) => Math.max(0, Math.min(1, v));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const lerp3 = (a: V3, b: V3, t: number): V3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
/** progression adoucie de a à b (images) */
export const ss = (a: number, b: number, f: number) => E.inOut(cl((f - a) / (b - a)));
/** interpolation de deux caméras */
export const mixCam = (a: Cam, b: Cam, t: number): Cam => ({
  ...b,
  pos: lerp3(a.pos, b.pos, t),
  target: lerp3(a.target, b.target, t),
  fov: lerp(a.fov, b.fov, t),
  bokeh: lerp(a.bokeh ?? 0, b.bokeh ?? 0, t),
  roll: lerp(a.roll ?? 0, b.roll ?? 0, t),
});
/** petite dérive de caméra à l'épaule (amplitude en unités monde) */
export const derive = (c: Cam, f: number, a: number): Cam => ({
  ...c,
  pos: [c.pos[0] + a * Math.sin(f * 0.067), c.pos[1] + a * 0.8 * Math.sin(f * 0.051 + 1), c.pos[2] + a * Math.sin(f * 0.059 + 2)],
});

// ——— repères sonores ———
type CatSon = Record<string, { repere_s?: Record<string, number>; gain_db_conseille?: number }>;
const CAT = sonsData as unknown as CatSon;
/** image où DÉBUTE le fichier pour que son repère tombe sur `image` */
export const cale = (son: string, repere: string, image: number) => image - Math.round((CAT[son]?.repere_s?.[repere] ?? 0) * 30);
/** gain conseillé du catalogue + correction */
export const gain = (son: string, plus = 0) => Math.round(((CAT[son]?.gain_db_conseille ?? 0) + plus) * 10) / 10;
