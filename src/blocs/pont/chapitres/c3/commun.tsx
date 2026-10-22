import { getInputProps } from 'remotion';
import type { Cam, V3 } from '../../../kit/camera';

// Outils communs aux plans du chapitre C3 (S06 le voyage en trois vignettes, S07 le remontage en Arizona) :
// petites fonctions de courbe, repère d'un point par rapport à une caméra, mode essai.

export const sat = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lisse = (a: number, b: number, v: number) => {
  const t = sat((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
export const mel = (a: number, b: number, t: number) => a + (b - a) * t;
/** un nombre de secondes du catalogue des sons, en images */
export const im = (s: number) => Math.round(s * 30);

/** Lacet (degrés, convention des personnages : 0 = regarde +Z) qui fait regarder de `de` vers `vers`. */
export const lacetVers = (de: V3, vers: V3) => (Math.atan2(vers[0] - de[0], vers[2] - de[2]) * 180) / Math.PI;

/**
 * Point au sol placé par rapport à une caméra : `devant` unités dans l'axe de visée (à plat), `droite` unités sur sa
 * droite. Sert à poser un premier plan sans tâtonner.
 */
export function devantCam(cam: Cam, devant: number, droite = 0, y = 0): V3 {
  const dx = cam.target[0] - cam.pos[0], dz = cam.target[2] - cam.pos[2];
  const n = Math.hypot(dx, dz) || 1;
  const ux = dx / n, uz = dz / n;
  return [cam.pos[0] + ux * devant - uz * droite, y, cam.pos[2] + uz * devant + ux * droite];
}

/**
 * Mode essai (réglage des cadrages sans toucher au code) : une image de la composition = un essai.
 *   node out/blocs/pont/c3/stills.mjs <dossier> <liste.json>
 *   liste.json : [{"nom":"a","f":560,"cam":{"pos":[…],"target":[…],"fov":40},"r":{"lacet":-30}}]
 * `f` = image GLOBALE rendue, `cam` = caméra imposée, `r` = réglages numériques du plan. Sans la prop d'entrée
 * `c3.essais` (vidéo finale), rien n'est modifié.
 */
export type EssaiC3 = { f: number; nom?: string; cam?: Cam; r?: Record<string, number> };
export function essaisC3(): EssaiC3[] | null {
  if (typeof window === 'undefined') return null;
  const p = getInputProps() as { c3?: { essais?: EssaiC3[] } } | undefined;
  return p?.c3?.essais ?? null;
}
