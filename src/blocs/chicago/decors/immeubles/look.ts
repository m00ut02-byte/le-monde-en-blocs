import type { Look } from '../../../kit/Stage';
import { GOLDEN_HOUR } from '../../../kit/Stage';
import { soleil } from '../../../kit/saisons';

/**
 * Matin doré de 1861 (S01, S10) : soleil bas à l'est-sud-est (les façades au sud prennent la lumière de biais, ombres
 * longues vers le nord-ouest), ciel pâle, brume chaude légère qui détache les lointains.
 */
export const LOOK_MATIN_DORE: Look = {
  ...GOLDEN_HOUR,
  sunDir: soleil(58, 15),
  sunColor: '#ffcf96',
  sunIntensity: 3.0,
  skyLight: '#a9c2e8',
  groundLight: '#6a5038',
  hemiIntensity: 0.55,
  horizon: '#ffd8a8',
  zenith: '#7c9fd6',
  fog: '#efd3ac',
  fogNear: 45,
  fogFar: 420,
  exposure: 0.9,
  bloom: 0.38,
  vignette: 0.4,
  saturation: 0.1,
  contrast: 0.1,
};
