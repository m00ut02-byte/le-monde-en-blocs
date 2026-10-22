import type { Cam, V3 } from '../../../kit/camera';
import { project } from '../../../kit/camera';
import { H, W } from '../../timing';

// Chapitre C1 de la vidéo 6 : petits outils partagés par S01, S02 et S03 (aucun état, tout est pur).

export const sat = (t: number) => Math.min(1, Math.max(0, t));
export const mel = (a: number, b: number, t: number) => a + (b - a) * t;
/** départ et arrivée doux */
export const doux = (t: number) => {
  const x = sat(t);
  return x * x * (3 - 2 * x);
};
/** arrivée douce seulement (départ vif) */
export const freine = (t: number) => 1 - (1 - sat(t)) ** 3;
/** secondes du catalogue de sons → images */
export const im = (s: number) => Math.round(s * 30);

const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const norme = (a: V3): V3 => {
  const n = Math.hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / n, a[1] / n, a[2] / n];
};
const croix = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const scal = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
/** repère de la caméra : avant, droite, haut */
function repere(cam: Cam) {
  const F = norme(sub(cam.target, cam.pos));
  const D = norme(croix(F, [0, 1, 0]));
  return { F, D, U: croix(D, F) };
}

/**
 * Caméra placée pour qu'un point du monde tombe à un pixel donné de l'écran (1080 × 1920).
 * `cap` : 0 = elle regarde le nord (−Z), 90 = l'est (+X), 180 = le sud ; `plongee` en degrés vers le bas ;
 * `distance` = profondeur du point le long de l'axe (c'est aussi la mise au point).
 */
export function cadrer(point: V3, ecran: [number, number], cap: number, plongee: number, distance: number, fov: number, bokeh = 0): Cam {
  const c = (cap * Math.PI) / 180, p = (plongee * Math.PI) / 180;
  const F: V3 = [Math.sin(c) * Math.cos(p), -Math.sin(p), -Math.cos(c) * Math.cos(p)];
  const D: V3 = [Math.cos(c), 0, Math.sin(c)];
  const U: V3 = [-D[2] * F[1], D[2] * F[0] - D[0] * F[2], D[0] * F[1]];
  const tv = Math.tan((fov * Math.PI) / 360);
  const nx = ((ecran[0] - W / 2) / (H / 2)) * tv, ny = ((H / 2 - ecran[1]) / (H / 2)) * tv;
  const pos: V3 = [0, 1, 2].map((i) => point[i] - distance * (F[i] + nx * D[i] + ny * U[i])) as V3;
  return { pos, target: [pos[0] + F[0] * distance, pos[1] + F[1] * distance, pos[2] + F[2] * distance], fov, bokeh, focus: distance };
}

/** La même caméra, rapprochée (k < 1) ou éloignée (k > 1) de sa cible, sans changer la visée. */
export function rapprocher(cam: Cam, k: number): Cam {
  const v = sub(cam.pos, cam.target);
  return { ...cam, pos: [cam.target[0] + v[0] * k, cam.target[1] + v[1] * k, cam.target[2] + v[2] * k] };
}

/** La même caméra, glissée sans tourner pour que `point` tombe au pixel `ecran` (la taille à l'image ne change pas). */
export function viser(cam: Cam, point: V3, ecran: [number, number]): Cam {
  const { F, D, U } = repere(cam);
  const z = scal(sub(point, cam.pos), F);
  const p = project(cam, point, W, H);
  const ppu = H / 2 / (z * Math.tan((cam.fov * Math.PI) / 360));
  const dx = -(ecran[0] - p.x) / ppu, dy = (ecran[1] - p.y) / ppu;
  const g: V3 = [D[0] * dx + U[0] * dy, D[1] * dx + U[1] * dy, D[2] * dx + U[2] * dy];
  return { ...cam, pos: [cam.pos[0] + g[0], cam.pos[1] + g[1], cam.pos[2] + g[2]], target: [cam.target[0] + g[0], cam.target[1] + g[1], cam.target[2] + g[2]] };
}

/** Point du sol (y = `y`) vu au pixel `ecran` par la caméra. */
export function auSol(cam: Cam, ecran: [number, number], y = 0): V3 {
  const { F, D, U } = repere(cam);
  const tv = Math.tan((cam.fov * Math.PI) / 360);
  const nx = ((ecran[0] - W / 2) / (H / 2)) * tv, ny = ((H / 2 - ecran[1]) / (H / 2)) * tv;
  const d: V3 = [F[0] + nx * D[0] + ny * U[0], F[1] + nx * D[1] + ny * U[1], F[2] + nx * D[2] + ny * U[2]];
  const t = (y - cam.pos[1]) / d[1];
  return [cam.pos[0] + d[0] * t, y, cam.pos[2] + d[2] * t];
}

/** La pelleteuse de la prairie : derrière le voyageur, au sud-ouest du trou, le bras tourné vers le trou. */
export const PELLE = { position: [-4.6, 0, 8.6] as V3, lacet: 62, echelle: 0.85 };
