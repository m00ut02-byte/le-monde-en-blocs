import type { Cam, V3 } from '../../../kit/camera';
import type { Look } from '../../../kit/Stage';
import { LOOK_CIMETIERE, LOOK_CINEMA, LOOK_LEGISTE } from '../../decors/index';

// Réglages communs du chapitre C4 : les looks des trois décors, retendus (les planches des briques étaient trop pâles).

export const cam = (pos: V3, target: V3, fov: number, bokeh = 0, focus?: number): Cam => ({ pos, target, fov, bokeh, ...(focus ? { focus } : {}) });

/** Légiste : la salle carrelée sort du blanc délavé ; c'est la lampe chaude et dure qui fait l'image (ombres franches). */
export const LOOK_LEGISTE_C4: Look = {
  ...LOOK_LEGISTE,
  sunIntensity: 0.25,
  sunColor: '#bfe0d4',
  hemiIntensity: 0.22,
  skyLight: '#9fc8b8',
  groundLight: '#28302c',
  horizon: '#4a5a52',
  zenith: '#2a3632',
  fog: '#26302c',
  fogNear: 5,
  fogFar: 16,
  exposure: 0.95,
  bloom: 0.55,
  vignette: 0.62,
  saturation: 0.12,
  contrast: 0.2,
};

/** Cimetière : ciel couvert dense et contrasté, brume au fond, herbe qui garde sa couleur. */
export const LOOK_CIMETIERE_C4: Look = {
  ...LOOK_CIMETIERE,
  sunDir: [-0.5, 0.55, 0.45],
  sunColor: '#ffe6c4',
  sunIntensity: 1.25,
  skyLight: '#8c9cb0',
  groundLight: '#4a4636',
  hemiIntensity: 0.5,
  horizon: '#9aa2a8',
  zenith: '#3e4a5a',
  fog: '#8e979c',
  fogNear: 5,
  fogFar: 34,
  exposure: 0.84,
  bloom: 0.25,
  vignette: 0.5,
  saturation: 0.02,
  contrast: 0.22,
};

/** Cinéma : plus noir en haut (faisceau fin), la lumière vient de l'écran. */
export const LOOK_CINEMA_C4: Look = { ...LOOK_CINEMA, exposure: 1.3, hemiIntensity: 0.6, bloom: 0.8, vignette: 0.6, contrast: 0.14, saturation: 0.16 };
