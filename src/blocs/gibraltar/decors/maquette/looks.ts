import type { Look } from '../../../kit/Stage';
import type { V3 } from '../../../kit/camera';

// Looks de la maquette. Repère du kit : +X = est, +Z = SUD.

export type NomLookMaquette = 'soleil' | 'chaleur' | 'ancien';

const dir = (azimutDepuisSud: number, hauteur: number): V3 => {
  const a = (azimutDepuisSud * Math.PI) / 180, h = (hauteur * Math.PI) / 180;
  // azimut 0 = plein sud, 90 = est, -90 = ouest
  return [Math.sin(a) * Math.cos(h), Math.sin(h), Math.cos(a) * Math.cos(h)];
};

const EAU_MED = {
  peu: '#36b9b2',
  profond: '#0b3462',
  profondeur: 1.3,
  alphaPeu: 0.55,
  alphaProfond: 0.94,
  reflet: 0.42,
  refletTeinte: '#a6d2ee',
  refletNeutre: 0.45,
  lisiere: '#3d4b3a',
  rive: 0.25,
  ecume: '#f2f7f5',
  ecumeForce: 0.55,
  ecumeLargeur: 0.5,
  vagues: 0.55,
  scintille: 1.3,
  vitesse: 0.6,
  pixel: 8,
};

/** S01-S05, S13 : soleil méditerranéen franc (sud-sud-est, 26°), mer turquoise et bleu profond, ombres longues. */
export const LOOK_MAQUETTE_SOLEIL: Look = {
  sunDir: dir(28, 26),
  sunColor: '#fff0d8',
  sunIntensity: 3.6,
  skyLight: '#bcd2f2',
  groundLight: '#b59a78',
  hemiIntensity: 0.5,
  horizon: '#cfe0f0',
  zenith: '#2f6fd0',
  fog: '#d8e4ee',
  fogNear: 380,
  fogFar: 2600,
  brumeCiel: 0.05,
  exposure: 0.8,
  bloom: 0.26,
  vignette: 0.36,
  saturation: 0.2,
  contrast: 0.16,
  eau: EAU_MED,
};

/** S06 : chaleur blanche écrasante (soleil haut), brume de sel, reflets aveuglants des lacs salés. */
export const LOOK_MAQUETTE_CHALEUR: Look = {
  sunDir: dir(58, 36),
  sunColor: '#fffaf0',
  sunIntensity: 4.3,
  skyLight: '#e6e8ee',
  groundLight: '#d8c8aa',
  hemiIntensity: 0.55,
  horizon: '#f4efe4',
  zenith: '#8fb0d8',
  fog: '#efe6d6',
  fogNear: 160,
  fogFar: 1500,
  brumeCiel: 0.14,
  exposure: 0.84,
  bloom: 0.5,
  vignette: 0.3,
  saturation: 0.04,
  contrast: 0.16,
  eau: { ...EAU_MED, peu: '#7fd6cc', profond: '#2c8a92', scintille: 2.2, reflet: 0.5 },
};

/** S07, S09-S12 : il y a 6 millions d'années, ciel orangé poussiéreux, roche brune, pas de villes. */
export const LOOK_MAQUETTE_ANCIEN: Look = {
  sunDir: dir(-62, 16),
  sunColor: '#ffbe84',
  sunIntensity: 3.4,
  skyLight: '#c9a890',
  groundLight: '#8a6448',
  hemiIntensity: 0.55,
  horizon: '#f0b27a',
  zenith: '#6b6e9e',
  fog: '#e1a774',
  fogNear: 260,
  fogFar: 2000,
  brumeCiel: 0.12,
  exposure: 0.86,
  bloom: 0.34,
  vignette: 0.44,
  saturation: 0.06,
  contrast: 0.14,
  eau: { ...EAU_MED, peu: '#4aa59a', profond: '#123e5a', refletTeinte: '#e6b48c', refletNeutre: 0.6 },
};

export const LOOKS_MAQUETTE: Record<NomLookMaquette, Look> = {
  soleil: LOOK_MAQUETTE_SOLEIL,
  chaleur: LOOK_MAQUETTE_CHALEUR,
  ancien: LOOK_MAQUETTE_ANCIEN,
};
