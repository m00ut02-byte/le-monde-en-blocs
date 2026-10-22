import type { Cam, V3 } from '../../../kit/camera';
import { CAISSE } from '../../objets';

// Chapitre C1 « le largage » : petits outils partagés par S01 et S02 (aucun état, tout est pur).

export const sat = (t: number) => Math.min(1, Math.max(0, t));
export const mel = (a: number, b: number, t: number) => a + (b - a) * t;
export const mel3 = (a: V3, b: V3, t: number): V3 => [mel(a[0], b[0], t), mel(a[1], b[1], t), mel(a[2], b[2], t)];
export const plus = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
/** départ et arrivée doux */
export const doux = (t: number) => {
  const x = sat(t);
  return x * x * (3 - 2 * x);
};
/** part vite, se pose en douceur */
export const pose = (t: number, p = 3) => 1 - Math.pow(1 - sat(t), p);
/** images → secondes du catalogue de sons */
export const im = (s: number) => Math.round(s * 30);

/**
 * Caméra placée pour qu'un point du monde tombe à un pixel donné de l'écran (1080 × 1920).
 * `cap` : 0 = elle regarde le nord (−Z), positif = vers l'est ; `plongee` en degrés vers le bas (négatif = contre-plongée) ;
 * `distance` = profondeur du point le long de l'axe (c'est aussi la mise au point : le point est net).
 */
export function cadrer(point: V3, ecran: [number, number], cap: number, plongee: number, distance: number, fov: number, bokeh = 0): Cam {
  const c = (cap * Math.PI) / 180, p = (plongee * Math.PI) / 180;
  const F: V3 = [Math.sin(c) * Math.cos(p), -Math.sin(p), -Math.cos(c) * Math.cos(p)];
  const D: V3 = [Math.cos(c), 0, Math.sin(c)];
  const U: V3 = [-D[2] * F[1], D[2] * F[0] - D[0] * F[2], D[0] * F[1]];
  const tv = Math.tan((fov * Math.PI) / 360);
  const nx = ((ecran[0] - 540) / 960) * tv, ny = ((960 - ecran[1]) / 960) * tv;
  const pos: V3 = [0, 1, 2].map((i) => point[i] - distance * (F[i] + nx * D[i] + ny * U[i])) as V3;
  return { pos, target: [pos[0] + F[0] * distance, pos[1] + F[1] * distance, pos[2] + F[2] * distance], fov, bokeh, focus: distance };
}

// ——— le castor assis dans la VRAIE caisse (S01 : le héros ; S02 : le premier qui se pose) ———
// Plancher à 0,125 ; fenêtre de 1,0 × 0,56 dont le seuil est à 0,375 au-dessus du plancher et le linteau à 0,94 ;
// façade à z = 0,56. Assis comme le prévoit sa notice (taille 1, tête de 0,64 à 1,16), il aurait les yeux derrière le
// linteau. Ici : taille 0,88, avancé de 0,27 : la tête (0,53 → 0,99) s'encadre dans la fenêtre, le museau et les
// pattes en sortent. (Descendu de plus de 0,05, ses pieds traversent le plancher.)
// Réglé après le premier montage (l'utilisateur : « il dépasse trop de la boîte ») : reculé et un peu réduit,
// la tête reste DANS la fenêtre, seules les pattes agrippent le seuil.
const TAILLE = 0.8;
const AT: V3 = [0, 0, 0.06];
export const CASTOR_CAISSE = {
  taille: TAILLE,
  at: AT,
  /** dessus du seuil de la fenêtre, vu du castor (taille 1) : là où s'agrippent ses pattes */
  bord: [(CAISSE.seuil - CAISSE.plancher - AT[1]) / TAILLE + 0.01, (CAISSE.profondeur / 2 - CAISSE.planche / 2 - AT[2]) / TAILLE] as [number, number],
};
