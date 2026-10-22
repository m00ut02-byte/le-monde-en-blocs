import { Look } from '../../../kit/Stage';
import { mixLook, soleil, SOUS_L_EAU } from '../../../kit/saisons';

// Looks du fond marin (partent de SOUS_L_EAU). Soleil assez bas (lumière rasante) : les sillons du cercle portent
// leur ombre. Brume réglée pour l'échelle de la vidéo (1 unité = 10 cm).

/** Turquoise lumineux de jour. */
export const LOOK_MER_JOUR: Look = {
  ...SOUS_L_EAU,
  sunDir: soleil(35, 30),
  sunColor: '#f0fff0',
  sunIntensity: 2.2,
  skyLight: '#8fdcd6',
  groundLight: '#2a5a54',
  hemiIntensity: 0.62,
  horizon: '#1f7f8c',
  zenith: '#9ae8e2',
  fog: '#237a86',
  fogNear: 6,
  fogFar: 125,
  exposure: 0.98,
  bloom: 0.32,
  vignette: 0.45,
  saturation: 0.15,
  contrast: 0.16,
};

/** Bleu nuit lisible (accéléré de S09) : lune froide, ombres encore présentes. */
export const LOOK_MER_NUIT: Look = {
  ...LOOK_MER_JOUR,
  sunDir: soleil(-50, 48),
  sunColor: '#8fb2ff',
  sunIntensity: 1.25,
  skyLight: '#3a5fa0',
  groundLight: '#0f1e3a',
  hemiIntensity: 0.75,
  horizon: '#0d2346',
  zenith: '#24508a',
  fog: '#0f2a4c',
  fogNear: 5,
  fogFar: 95,
  exposure: 1.3,
  bloom: 0.45,
  saturation: 0.05,
};

/** Doré (ponte et éclosion) : rais chauds, eau verte dorée. */
export const LOOK_MER_DORE: Look = {
  ...LOOK_MER_JOUR,
  sunDir: soleil(60, 28),
  sunColor: '#ffd89a',
  sunIntensity: 2.4,
  skyLight: '#a8d8b0',
  groundLight: '#4a5030',
  horizon: '#2f7a72',
  zenith: '#d8e8a8',
  fog: '#3a7e74',
  fogFar: 110,
  bloom: 0.6,
  saturation: 0.18,
};

/** Fondu jour (0) → nuit (1). */
export const mixJourNuit = (t: number): Look => mixLook(LOOK_MER_JOUR, LOOK_MER_NUIT, Math.min(1, Math.max(0, t)));
