import type { V3 } from '../../../kit/camera';
import { REPERES_RUE as RR } from '../../decors/index';
import { W as LARGEUR, H as HAUTEUR } from '../../timing';
import sons from '../../sons.json';

// Outils communs du chapitre C2 (S04 la rue malade, S05 la coupe, S06 la maison sur rondins).

export const W = LARGEUR;
export const H = HAUTEUR;
export const sat = (v: number) => Math.min(1, Math.max(0, v));
export const lisse = (a: number, b: number, v: number) => {
  const t = sat((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];

/** hauteur de la boue LISSÉE (moyenne de 9 points sur ± r) : les pieds ne sautent pas de palier en palier */
export const solLisse = (x: number, z: number, r = 0.35) => {
  let s = 0;
  for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) s += RR.hauteur(x + i * r, z + j * r);
  return s / 9;
};

// ——— sons ———
type Catalogue = Record<string, { gain_db_conseille?: number; repere_s?: Record<string, number | number[]> }>;
const CAT = sons as unknown as Catalogue;
/** Gain ABSOLU d'un repère : gain conseillé du catalogue + écart en dB */
export const gain = (son: string, ecart: number): number => Math.round(((CAT[son]?.gain_db_conseille ?? 0) + ecart) * 10) / 10;
/** image de DÉBUT du fichier pour que son repère `repere` (le `rang`-ième s'il y en a plusieurs) tombe sur l'image `image` */
export const cale = (son: string, repere: string, image: number, rang = 0) => {
  const r = CAT[son]?.repere_s?.[repere];
  const s = Array.isArray(r) ? r[rang] ?? 0 : r ?? 0;
  return image - Math.round(s * 30);
};
