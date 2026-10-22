import { getInputProps } from 'remotion';
import type { Cam, V3 } from '../../../kit/camera';

// Outils communs aux deux plans du chapitre C3 (S06 le hangar, S07 la table d'atelier).

export const sat = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lisse = (a: number, b: number, v: number) => {
  const t = sat((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
export const mel = (a: number, b: number, t: number) => a + (b - a) * t;
export const ajoute = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const mel3 = (a: V3, b: V3, t: number): V3 => [mel(a[0], b[0], t), mel(a[1], b[1], t), mel(a[2], b[2], t)];

/**
 * Mode essai (réglage des cadrages et de la mise en place sans toucher au code) : une image de la composition = un essai.
 *   npx remotion render src/index.ts ParachuteC3 dossier --sequence --image-format=png --frames=0-N --gl=angle --props=essais.json
 *   essais.json : {"c3":{"essais":[{"f":560,"cam":{"pos":[…],"target":[…],"fov":40},"r":{"lacet":110}},{"f":700}]}}
 * `f` = image GLOBALE rendue, `cam` = caméra imposée, `r` = réglages numériques du plan (voir REGLAGES dans S06.tsx).
 * Sans cette prop (vidéo finale), rien n'est modifié.
 */
export type EssaiC3 = { f: number; cam?: Cam; r?: Record<string, number> };
export function essaisC3(): EssaiC3[] | null {
  if (typeof window === 'undefined') return null;
  const p = getInputProps() as { c3?: { essais?: EssaiC3[] } } | undefined;
  return p?.c3?.essais ?? null;
}
