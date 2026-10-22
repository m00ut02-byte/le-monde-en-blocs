import { getInputProps } from 'remotion';
import type { Cam, V3 } from '../../../kit/camera';
import { W as LARGEUR, H as HAUTEUR } from '../../timing';

// Outils communs aux trois plans du chapitre C2 (S03 le chalet inondé, S04 la maquette, S05 le gag de la mule).

export const W = LARGEUR;
export const H = HAUTEUR;

export const sat = (v: number) => Math.min(1, Math.max(0, v));
export const lisse = (a: number, b: number, v: number) => {
  const t = sat((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
export const ajoute = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const mel = (a: V3, b: V3, t: number): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

/**
 * Mode essai (réglage des cadrages sans toucher au code) : une image de la composition = un essai.
 *   --props fichier.json : {"c2":{"essais":[{"f":300,"cam":{"pos":[…],"target":[…],"fov":40}},{"f":420}]}}
 * `f` = image GLOBALE rendue, `cam` = caméra imposée (absente : celle du plan). Sans cette prop (vidéo finale), rien n'est modifié.
 */
export type EssaiC2 = { f: number; cam?: Cam };
export function essaisC2(): EssaiC2[] | null {
  const p = getInputProps() as { c2?: { essais?: EssaiC2[] } } | undefined;
  return p?.c2?.essais ?? null;
}
