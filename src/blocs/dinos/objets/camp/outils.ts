import type { V3 } from '../../../kit/camera';

// Outils communs du camp (vidéo 16). Tout est fonction pure de l'image : ni Math.random, ni useFrame.
// Les pavés instanciés (Blocs, BlocsFondus) et hh / lisse / clamp01 viennent de la vidéo 14 (lecture seule).
export { Blocs, BlocsFondus, hh, lisse, clamp01 } from '../../../maison/decors/interieur/cubes';
export type { Bloc } from '../../../maison/decors/interieur/cubes';
export { noise } from '../../../../anim/motion';
export { memo, texHalo } from '../../../parachute/decors/interieurs/outils';

export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** Cotes du camp, aux valeurs du CONTRAT (1 u = 1 m, sol de la forêt à y = 0). */
export const CAMP = {
  feu: [1.5, 0, 1.5] as V3,
  tronc: [5, 0, -3] as V3,
  rayonTronc: 0.6,
  hauteurPlateforme: 4.5,
  /** les objets posés au sol commencent à cette hauteur (le sol appartient à la brique forêt) */
  sol: 0.02,
};

/** Mélange de deux couleurs '#rrggbb'. */
export function mix(a: string, b: string, t: number): string {
  const pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16);
  const k = Math.min(1, Math.max(0, t));
  const c = (s: number) => Math.round(((pa >> s) & 255) * (1 - k) + ((pb >> s) & 255) * k);
  return '#' + ((1 << 24) | (c(16) << 16) | (c(8) << 8) | c(0)).toString(16).slice(1);
}

/** Point local [x, y, z] tourné de `yaw` degrés autour de Y puis décalé de `at`. */
export function versMonde(at: V3, yaw: number, p: V3): V3 {
  const a = (yaw * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a);
  return [at[0] + p[0] * c + p[2] * s, at[1] + p[1], at[2] - p[0] * s + p[2] * c];
}
