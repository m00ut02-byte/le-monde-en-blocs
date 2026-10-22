import type { Look } from '../../../kit/Stage';
import type { Cam, V3 } from '../../../kit/camera';
import { soleil } from '../../../kit/saisons';

// Les trois lumières de la mer (vidéo 11) et les repères des plans en mer.
// Monde : 1 unité = 1 m, mer au repos à y = 0, +X = est, +Z = sud. La LUNE est au NORD (−Z), basse :
// les caméras regardent vers le nord pour l'avoir en contre-jour (chemin de reflets argentés sur l'eau,
// liserés sur les têtes et le plat-bord). Le soleil de l'aube se lève lui aussi côté nord-est, dans le même axe.

/** Direction de la lune (= lumière principale du look nuit) : plein nord, 16° au-dessus de l'horizon. */
export const DIR_LUNE: V3 = soleil(180, 16);
/** Direction du soleil levant (look aube) : nord-nord-est, 7°. */
export const DIR_SOLEIL_AUBE: V3 = soleil(160, 7);

/** NUIT (S01-S08) : bleu nuit profond mais lisible, lune voilée froide en contre-jour, reflets argentés. */
export const LOOK_MER_NUIT: Look = {
  sunDir: DIR_LUNE,
  sunColor: '#c4d4ff',
  sunIntensity: 2.1,
  skyLight: '#5a78c0',
  groundLight: '#1a2440',
  hemiIntensity: 1.25,
  horizon: '#2b4276',
  zenith: '#060e28',
  fog: '#24386a',
  fogNear: 50,
  fogFar: 760,
  exposure: 1.15,
  bloom: 0.6,
  vignette: 0.38,
  saturation: -0.02,
  contrast: 0.07,
  etoiles: 0.35,
  eau: {
    peu: '#2d7096',
    profond: '#123060',
    alphaProfond: 0.96,
    reflet: 0.42,
    refletTeinte: '#9db8ec',
    refletNeutre: 0.35,
    lisiere: '#22345e',
    rive: 0.35,
    ecume: '#d6e2f6',
    ecumeForce: 0,
    scintille: 0.45,
    vagues: 1.1,
  },
};

/** TEMPÊTE (S04) : gris ardoise, lune cachée, brume serrée, pluie ; plus clair que la nuit pour rester lisible. */
export const LOOK_MER_TEMPETE: Look = {
  sunDir: soleil(185, 30),
  sunColor: '#a9b8d6',
  sunIntensity: 1.2,
  skyLight: '#6a7ea4',
  groundLight: '#222a3a',
  hemiIntensity: 1.35,
  horizon: '#52617e',
  zenith: '#1b2436',
  fog: '#465570',
  fogNear: 18,
  fogFar: 300,
  exposure: 1.3,
  bloom: 0.4,
  vignette: 0.45,
  saturation: -0.12,
  contrast: 0.1,
  etoiles: 0,
  eau: {
    peu: '#3a6274',
    profond: '#172a3c',
    alphaProfond: 0.97,
    reflet: 0.45,
    refletTeinte: '#a4b2c8',
    refletNeutre: 0.6,
    lisiere: '#2a3444',
    rive: 0.3,
    ecume: '#e2e8ee',
    ecumeForce: 0,
    scintille: 0.25,
    vagues: 1.4,
    vitesse: 1.4,
  },
};

/** AUBE (S09-S10, S13) : rose et gris perle, soleil bas qui perce au nord-nord-est, mer calmée. */
export const LOOK_MER_AUBE: Look = {
  sunDir: DIR_SOLEIL_AUBE,
  sunColor: '#ffc39c',
  sunIntensity: 2.2,
  skyLight: '#c4b6d8',
  groundLight: '#5c4a54',
  hemiIntensity: 0.9,
  horizon: '#f0a07c',
  zenith: '#4c5f88',
  fog: '#c99a92',
  fogNear: 60,
  fogFar: 1400,
  exposure: 0.8,
  bloom: 0.3,
  vignette: 0.34,
  saturation: 0.1,
  contrast: 0.14,
  etoiles: 0,
  brumeCiel: 0.025,
  eau: {
    peu: '#4a667e',
    profond: '#1e3048',
    alphaProfond: 0.96,
    reflet: 0.4,
    refletTeinte: '#c4b4bc',
    refletNeutre: 0.55,
    lisiere: '#8a7c92',
    rive: 0.3,
    ecume: '#fbf2ee',
    ecumeForce: 0,
    scintille: 1,
    vagues: 0.8,
  },
};

export type NomLookMer = 'nuit' | 'tempete' | 'aube';
export const LOOKS_MER: Record<NomLookMer, Look> = { nuit: LOOK_MER_NUIT, tempete: LOOK_MER_TEMPETE, aube: LOOK_MER_AUBE };

/** Réglages de la mer qui ne sont pas dans le Look (astre visible, nuages, brume, force par défaut). */
export const STYLE_MER: Record<NomLookMer, { astre: V3; astreCol: string; astreForce: number; voile: number; nuages: string; nuagesBord: string; brume: string; force: number; lune: boolean }> = {
  nuit: { astre: DIR_LUNE, astreCol: '#dfe8ff', astreForce: 1, voile: 0.55, nuages: '#1f2f5a', nuagesBord: '#8ea6dc', brume: '#5670a8', force: 0.55, lune: true },
  tempete: { astre: soleil(185, 30), astreCol: '#9fb0cc', astreForce: 0.25, voile: 1, nuages: '#2e3a52', nuagesBord: '#6a7a98', brume: '#6a7894', force: 1, lune: false },
  aube: { astre: DIR_SOLEIL_AUBE, astreCol: '#ffd2b0', astreForce: 1, voile: 0.25, nuages: '#8c7f98', nuagesBord: '#ffc89c', brume: '#d4a296', force: 0.12, lune: false },
};

/**
 * Repères des plans en mer. La chaloupe est à l'origine, proue vers +X (cotes du contrat).
 * Le flash-back S02-S03 (trois-mâts, iceberg, canot) est une autre scène, placée plus au nord.
 */
export const REPERES_MER = {
  chaloupe: { at: [0, 0, 0] as V3, lacet: 0 },
  /** S02-S03 : le trois-mâts (centre de la coque, à la flottaison), cap vers le nord-nord-est (lacet en degrés, 0 = proue vers +X, 90 = vers −Z). */
  troisMats: { at: [0, 0, -60] as V3, lacet: 70 },
  /** S02 : l'iceberg devant l'étrave (centre de la base) */
  iceberg: { at: [14, 0, -104] as V3, lacet: 20 },
  /** S02 : le glaçon de Mondo, au premier plan en bas à gauche du cadre s02 */
  glacon: { at: [3.5, 0, -6.5] as V3 },
  /** S03 : le canot du capitaine qui s'éloigne (départ → arrivée), à poser par le chapitre */
  canot: { depart: [-6, 0, -48] as V3, arrivee: [-30, 0, -20] as V3 },
  /** S09 : le navire sauveteur (azimut en degrés, 0 = sud, 180 = nord) et ses distances */
  navire: { azimut: 175, loin: 900, pres: 230 },
  lune: DIR_LUNE,
  soleilAube: DIR_SOLEIL_AUBE,
  /** Caméras conseillées (Stage width 1080, height 1920). `s01` → `s01Fin` = lent zoom. */
  cameras: {
    s01: { pos: [-9, 11.5, 12.5], target: [0.4, 0.1, -0.6], fov: 46 } as Cam,
    s01Fin: { pos: [-7, 9, 9.8], target: [0.4, 0.15, -0.5], fov: 44 } as Cam,
    /** trois-mâts trois-quarts arrière, lune et iceberg derrière ; glaçon de Mondo en bas à gauche */
    s02: { pos: [9, 4.2, 12], target: [2, 10, -70], fov: 50 } as Cam,
    /** le trois-mâts qui sombre, poupe levée, vu de la chaloupe (coupe de S03) */
    s03: { pos: [6, 2.2, -8], target: [0, 9, -60], fov: 46 } as Cam,
    /** vue de haut, chaloupe à moitié vide */
    s08: { pos: [-2.2, 15.5, 4.2], target: [0.2, 0, -0.2], fov: 44 } as Cam,
    /** aube : de la chaloupe vers l'horizon nord où apparaît la voile */
    s09: { pos: [-6, 2.6, 6.5], target: [2, 1.6, -30], fov: 48 } as Cam,
    /** plan fixe sur les bancs vides, lumière du matin */
    s10: { pos: [-3.2, 3.4, 4.6], target: [0.6, 0.2, -0.2], fov: 42 } as Cam,
    /** Holmes à l'arrière (x ≈ −4), face caméra, aube derrière lui */
    s13: { pos: [-1.6, 1.4, 0.4], target: [-4.0, 1.0, -0.2], fov: 40 } as Cam,
  },
};
