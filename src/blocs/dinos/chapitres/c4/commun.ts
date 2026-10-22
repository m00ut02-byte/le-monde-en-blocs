import type { Cam, V3 } from '../../../kit/camera';
import { REPERES_FORET } from '../../decors/index';

// Outils communs du chapitre C4 de la vidéo 16 (S10, S11, S12). Petites fonctions de temps reprises du C4 de la vidéo 14.
export { vivante, rampe, lin, lerp, lisse, clamp01 } from '../../../maison/chapitres/c4/commun';

const l = (a: number, b: number, t: number) => a + (b - a) * t;
export const mixCam = (a: Cam, b: Cam, t: number): Cam => ({
  ...a,
  pos: [l(a.pos[0], b.pos[0], t), l(a.pos[1], b.pos[1], t), l(a.pos[2], b.pos[2], t)],
  target: [l(a.target[0], b.target[0], t), l(a.target[1], b.target[1], t), l(a.target[2], b.target[2], t)],
  fov: l(a.fov, b.fov, t),
});
/** cubique entrée-sortie */
export const doux3 = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

/** feu du camp (brique camp, cotes du contrat) */
export const FEU: V3 = REPERES_FORET.feu;
/** place du voyageur assis au feu (S11 croque, S12 insouciant) : même endroit d'un plan à l'autre */
export const SIEGE: V3 = [0.35, 0.02, 0.55];
/** lumière du jour des trois plans (S09 était le matin) */
export const LOOK_C4 = 'jour' as const;
