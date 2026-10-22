import type { V3 } from '../../../kit/camera';
import { noise } from '../../../../anim/motion';
import sons from '../../sons.json';

// Outils communs du chapitre C2 (S05 la benne, S06 le béton qui chauffe, S07 le monolithe, S08 le damier de colonnes).

export const sat = (v: number) => Math.min(1, Math.max(0, v));
export const lisse = (a: number, b: number, v: number) => {
  const t = sat((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const add = (...vs: V3[]): V3 => vs.reduce((a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], [0, 0, 0] as V3);
export const mix3 = (a: V3, b: V3, t: number): V3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
/** petite vie de caméra (amplitude en mètres, période en images) */
export const vie = (graine: string, f: number, amp: number, periode = 40): V3 => [
  amp * noise(graine + 'x', f / periode),
  amp * 0.8 * noise(graine + 'y', f / (periode * 1.1)),
  amp * noise(graine + 'z', f / (periode * 1.05)),
];

// ——— sons ———
type Catalogue = Record<string, { gain_db_conseille?: number; repere_s?: Record<string, number | number[]> }>;
const CAT = sons as unknown as Catalogue;
/** gain ABSOLU : gain conseillé du catalogue + écart en dB */
export const gain = (son: string, ecart = 0): number => Math.round(((CAT[son]?.gain_db_conseille ?? 0) + ecart) * 10) / 10;
/** image de DÉBUT du fichier pour que son repère `repere` tombe sur `image` */
export const cale = (son: string, repere: string, image: number, rang = 0) => {
  const r = CAT[son]?.repere_s?.[repere];
  const s = Array.isArray(r) ? r[rang] ?? 0 : r ?? 0;
  return image - Math.round(s * 30);
};
