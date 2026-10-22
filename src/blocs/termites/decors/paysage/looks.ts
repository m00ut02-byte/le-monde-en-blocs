import type { Look } from '../../../kit/Stage';
import { mixLook } from '../../../kit/saisons';
import { dirSoleil } from './commun';

// Looks de la plaine aux buttes (caatinga, nord-est du Brésil). Convention du kit : +X = est, +Z = sud,
// azimut 0 = sud, 90 = est. Le soleil bas est à l'OUEST-sud-ouest : les ombres filent vers l'est-nord-est.
// Contre la « plaque orange » : ciel bleu franc, lumière d'ambiance froide (ombres violettes), brume claire au loin.

export type NomLookPaysage = 'dore' | 'jour' | 'crepuscule' | 'coucher';

/** Soleil bas doré (S01-S03) : 11° au-dessus de l'horizon, ombres longues, poussière dorée. */
export const LOOK_DORE: Look = {
  sunDir: dirSoleil(-62, 11),
  sunColor: '#ffc88c',
  sunIntensity: 3.7,
  skyLight: '#b4c2ea',
  groundLight: '#b07a58',
  hemiIntensity: 0.5,
  horizon: '#f3cfa4',
  zenith: '#3f72c6',
  fog: '#edc49a',
  fogNear: 70,
  fogFar: 2300,
  brumeCiel: 0.075,
  exposure: 0.86,
  bloom: 0.34,
  vignette: 0.4,
  saturation: 0.1,
  contrast: 0.12,
};

/** Plein jour (S04, S08-S11) : lumière franche, ciel bleu pâle, brume de chaleur au loin. */
export const LOOK_JOUR: Look = {
  sunDir: dirSoleil(-38, 42),
  sunColor: '#fff0da',
  sunIntensity: 3.5,
  skyLight: '#c4d4f0',
  groundLight: '#c09a74',
  hemiIntensity: 0.46,
  horizon: '#d6e2ee',
  zenith: '#3b7bd4',
  fog: '#e2dccb',
  fogNear: 90,
  fogFar: 2700,
  brumeCiel: 0.05,
  exposure: 0.76,
  bloom: 0.24,
  vignette: 0.34,
  saturation: 0.1,
  contrast: 0.14,
};

/** Crépuscule (S12 en surface) : bleu-violet, dernier liseré chaud à l'ouest. */
export const LOOK_CREPUSCULE: Look = {
  sunDir: dirSoleil(-80, 2.5),
  sunColor: '#ff9a72',
  sunIntensity: 1.7,
  skyLight: '#8f8fd0',
  groundLight: '#6b4f62',
  hemiIntensity: 0.7,
  horizon: '#e7a796',
  zenith: '#2f3478',
  fog: '#a98aa6',
  fogNear: 50,
  fogFar: 1900,
  brumeCiel: 0.1,
  exposure: 1.0,
  bloom: 0.4,
  vignette: 0.46,
  saturation: 0.06,
  contrast: 0.1,
  etoiles: 0.05,
};

/** Coucher de soleil (S13) : soleil à 5°, rasant orangé, buttes en silhouettes ourlées, ombres qui striment la plaine. */
export const LOOK_COUCHER: Look = {
  sunDir: dirSoleil(-74, 5),
  sunColor: '#ff9d5c',
  sunIntensity: 3.9,
  skyLight: '#8f95d8',
  groundLight: '#7c5048',
  hemiIntensity: 0.38,
  horizon: '#ffb07a',
  zenith: '#4256a6',
  fog: '#eea27c',
  fogNear: 50,
  fogFar: 2100,
  brumeCiel: 0.12,
  exposure: 0.92,
  bloom: 0.46,
  vignette: 0.44,
  saturation: 0.1,
  contrast: 0.12,
};

export const LOOKS_PAYSAGE: Record<NomLookPaysage, Look> = { dore: LOOK_DORE, jour: LOOK_JOUR, crepuscule: LOOK_CREPUSCULE, coucher: LOOK_COUCHER };

/** Teinte multipliée sur les ombres analytiques (ciel froid = ombres violettes), par look. */
export const OMBRE_TEINTE: Record<NomLookPaysage, [number, number, number]> = {
  dore: [0.36, 0.36, 0.56],
  jour: [0.42, 0.44, 0.62],
  crepuscule: [0.6, 0.58, 0.72],
  coucher: [0.36, 0.33, 0.55],
};

/** Nombre de journées parcourues par `ombresAccelerees` de 0 à 1. */
export const JOURS_ACCELERES = 4;

/**
 * Look « jours en accéléré » (S10) : `u` 0…1 fait passer JOURS_ACCELERES journées ; le soleil se lève à l'est,
 * passe au nord (hémisphère sud, l'été plus haut que l'hiver : saisons) et se couche à l'ouest, les ombres
 * tournent. Les nuits sont escamotées (bref creux de lumière, jamais noir : pas d'effet stroboscope).
 */
export function lookAccelere(u: number, base: Look = LOOK_JOUR): Look {
  const t = Math.max(0, Math.min(1, u)) * JOURS_ACCELERES;
  const jour = Math.min(JOURS_ACCELERES - 1, Math.floor(t));
  const phi = t - jour; // 0 = lever, 1 = coucher
  const saison = 0.5 + 0.5 * Math.cos((jour / JOURS_ACCELERES) * Math.PI * 2);
  const hMax = 48 + 20 * saison;
  const hauteur = 4 + (hMax - 4) * Math.sin(Math.PI * phi);
  const azimut = 95 + 170 * phi; // est → nord (180) → ouest
  const bas = 1 - Math.sin(Math.PI * phi); // 1 près de l'horizon
  const l = mixLook(base, LOOK_DORE, Math.pow(bas, 2.2) * 0.85);
  const creux = 0.55 + 0.45 * Math.min(1, Math.sin(Math.PI * phi) * 4);
  return { ...l, sunDir: dirSoleil(azimut, hauteur), sunIntensity: l.sunIntensity * creux, exposure: l.exposure * (0.92 + 0.08 * creux) };
}

/** Le look à passer au Stage ET à la Plaine (même soleil pour les ombres analytiques). */
export function lookPaysage(nom: NomLookPaysage, ombresAccelerees?: number): Look {
  const base = LOOKS_PAYSAGE[nom];
  return ombresAccelerees === undefined ? base : lookAccelere(ombresAccelerees, base);
}
