import type { Look } from '../../../kit/Stage';
import type { Cam, V3 } from '../../../kit/camera';
import { ETE, soleil } from '../../../kit/saisons';
import { COTES_SOL } from './cotes';

// Lumières et caméras conseillées de la brique sol-ville (vertical 1080 × 1920).

export const LOOKS_SOL: Record<'jour' | 'orage' | 'coucher', Look> = {
  /** soleil franc de face-droite : la coupe (face +Z) est éclairée, ombres courtes vers l'arrière-gauche */
  jour: {
    ...ETE,
    sunDir: soleil(32, 46),
    sunColor: '#fff0dc',
    sunIntensity: 3.0,
    skyLight: '#a6c8ee',
    groundLight: '#6a604f',
    hemiIntensity: 0.55,
    horizon: '#c6dcee',
    zenith: '#3b80d6',
    fog: '#c4d8e8',
    fogNear: 260,
    fogFar: 1700,
    exposure: 0.9,
    bloom: 0.22,
    vignette: 0.32,
    saturation: 0.14,
    contrast: 0.1,
  },
  /** ciel bas gris-violet, lumière plate et froide (pour l'éclair de S12) */
  orage: {
    ...ETE,
    sunDir: soleil(18, 40),
    sunColor: '#b4abc8',
    sunIntensity: 0.85,
    skyLight: '#77729a',
    groundLight: '#2e2c36',
    hemiIntensity: 0.75,
    horizon: '#5f5b74',
    zenith: '#2a2740',
    fog: '#58556f',
    fogNear: 160,
    fogFar: 1150,
    exposure: 1.0,
    bloom: 0.3,
    vignette: 0.5,
    saturation: -0.12,
    contrast: 0.12,
  },
  /** soleil bas orangé venu de la gauche, ombres longues vers la droite, fenêtres qui s'allument */
  coucher: {
    ...ETE,
    sunDir: soleil(-58, 8),
    sunColor: '#ffad6a',
    sunIntensity: 3.3,
    skyLight: '#8d8fc2',
    groundLight: '#5a4535',
    hemiIntensity: 0.48,
    horizon: '#f2b07c',
    zenith: '#4a5ca6',
    fog: '#dfa47e',
    fogNear: 260,
    fogFar: 1500,
    exposure: 0.95,
    bloom: 0.4,
    vignette: 0.42,
    saturation: 0.12,
    contrast: 0.1,
  },
};

const cam = (pos: V3, target: V3, fov: number, near: number): Cam => ({ pos, target, fov, near, far: 5000 });

export const REPERES_SOL = {
  cameras: {
    /** LA vue conseillée : coupe du sol en bas (jusqu'au rocher et au bout des pieux), pied de la tour en haut */
    coupe: cam([16, 4, 100], [0, -10, 0], 50, 1),
    /** plus serré sur les pieux et le radier */
    pieux: cam([10, -10, 70], [0, -18, 0], 50, 1),
    /** au ras de la surface, de trois quarts : la boue qui remonte en bourrelet autour de la tour */
    surface: cam([78, 30, 52], [16, 0, -12], 45, 0.5),
    /** plan large : la tour entière dans la ville, la coupe du sol en bas du cadre */
    ville: cam([150, 150, 560], [0, 170, -30], 50, 3),
    /** recul final (coucher) : plus haut et plus loin */
    recul: cam([230, 260, 780], [0, 180, -60], 48, 4),
  },
  /** `shadowSize` conseillé par caméra */
  ombres: { coupe: 70, pieux: 50, surface: 60, ville: 420, recul: 520 },
  points: {
    pieux: [-18, -9, 0, 9, 18].map((x) => [x, -20, 0.85] as V3),
    boutsPieux: [-18, -9, 0, 9, 18].map((x) => [x, COTES_SOL.pieux.bas, 0.85] as V3),
    radier: [0, -1.5, 1.05] as V3,
    argile: [-45, -19, 0] as V3,
    rocher: [-45, -40, 0] as V3,
    remblai: [-45, -3, 0] as V3,
    bourrelet: [24, 1.5, -10] as V3,
  },
};
