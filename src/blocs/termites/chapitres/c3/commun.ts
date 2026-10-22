// Outils communs du chapitre C3 (fonctions pures).
export const borne = (x: number) => Math.min(1, Math.max(0, x));
export const lisse = (t: number) => t * t * (3 - 2 * t);
/** interpolation logarithmique (altitudes du dézoom) */
export const logLerp = (a: number, b: number, u: number) => a * Math.pow(b / a, u);
