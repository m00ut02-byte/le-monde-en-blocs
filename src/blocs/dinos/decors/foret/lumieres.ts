import { GOLDEN_HOUR, Look } from '../../../kit/Stage';
import { soleil } from '../../../kit/saisons';
import type { EauStyle } from '../../../kit/matieres';

// Les trois lumières de la forêt du Crétacé. Convention du kit : soleil(azimut, hauteur), azimut 0 = sud (+Z),
// 90 = est (+X), 180 = nord, −90 = ouest. Les caméras regardent surtout le nord (la rivière) : le soleil du jour vient
// du nord-ouest, en contre-jour léger, pour les rais de lumière ; celui du matin rase depuis l'est.

const BASE: Look = { ...GOLDEN_HOUR, feuillage: 0, neige: 0, glace: 0, etoiles: 0 };

/** Rivière brune-verte, opaque et lente. */
const EAU: Partial<EauStyle> = {
  peu: '#5c5e30',
  profond: '#2f3a1e',
  profondeur: 1.2,
  alphaPeu: 0.88,
  alphaProfond: 0.97,
  reflet: 0.5,
  refletTeinte: '#9fb4c0',
  refletNeutre: 0.35,
  lisiere: '#1e2e16',
  rive: 0.9,
  ecume: '#a39a78',
  ecumeForce: 0,
  vagues: 0.85,
  scintille: 0.7,
  vitesse: 0.45,
  pixel: 16,
};

/** JOUR : soleil chaud filtré par les cimes, brume dorée humide, rais de lumière. */
export const JOUR: Look = {
  ...BASE,
  sunDir: soleil(-140, 46),
  sunColor: '#ffe0a4',
  sunIntensity: 3.3,
  skyLight: '#bcd2b8',
  groundLight: '#5c5a30',
  hemiIntensity: 0.8,
  horizon: '#aab49a',
  zenith: '#5f86ae',
  fog: '#d9d2a2',
  fogNear: 10,
  fogFar: 300,
  brumeCiel: 0.05,
  exposure: 0.95,
  bloom: 0.42,
  vignette: 0.42,
  saturation: 0.14,
  contrast: 0.08,
  eau: EAU,
};

/** MATIN : soleil rasant de l'est, brume basse au sol, lumière rosée-dorée. */
export const MATIN: Look = {
  ...BASE,
  sunDir: soleil(98, 11),
  sunColor: '#ffc690',
  sunIntensity: 3.0,
  skyLight: '#bcc6e6',
  groundLight: '#6a5a44',
  hemiIntensity: 0.78,
  horizon: '#cdbfae',
  zenith: '#7290bc',
  fog: '#e8dac4',
  fogNear: 9,
  fogFar: 230,
  brumeCiel: 0.07,
  exposure: 1.0,
  bloom: 0.5,
  vignette: 0.42,
  saturation: 0.1,
  contrast: 0.07,
  eau: { ...EAU, refletTeinte: '#e6d6c4', scintille: 1 },
};

/** NUIT : lune bleue froide, forêt sombre mais lisible (le feu de camp, posé par le chapitre, sera la lumière chaude). */
export const NUIT: Look = {
  ...BASE,
  sunDir: soleil(200, 38),
  sunColor: '#a9c2ff',
  sunIntensity: 1.7,
  skyLight: '#5f7fd0',
  groundLight: '#28385e',
  hemiIntensity: 1.05,
  horizon: '#2e4880',
  zenith: '#070f2a',
  fog: '#1d2f58',
  fogNear: 8,
  fogFar: 210,
  exposure: 1.55,
  bloom: 0.62,
  vignette: 0.52,
  saturation: 0.02,
  contrast: 0.08,
  etoiles: 0.9,
  eau: { ...EAU, peu: '#2c3a4a', profond: '#141c2a', refletTeinte: '#7d96d0', scintille: 0.5 },
};

export const LOOKS_FORET = { jour: JOUR, matin: MATIN, nuit: NUIT };
export type LookForet = keyof typeof LOOKS_FORET;

/** teinte des volcans et collines lointains (sans brume : couleur de lointain déjà mêlée de brume) */
export const TEINTE_LOINTAIN: Record<LookForet, string> = { jour: '#b9c3be', matin: '#d4ccd0', nuit: '#2c3d66' };
/** couleur des rais de lumière */
export const TEINTE_RAIS: Record<LookForet, string> = { jour: '#ffe2a0', matin: '#ffcf9a', nuit: '#8eaeff' };
/** force des rais, de la brume basse, des lucioles */
export const VIE: Record<LookForet, { rais: number; brume: number; lucioles: number; poussiere: number }> = {
  jour: { rais: 1, brume: 0.12, lucioles: 0, poussiere: 1 },
  matin: { rais: 0.8, brume: 0.5, lucioles: 0, poussiere: 0.7 },
  nuit: { rais: 0.35, brume: 0.25, lucioles: 1, poussiere: 0 },
};
