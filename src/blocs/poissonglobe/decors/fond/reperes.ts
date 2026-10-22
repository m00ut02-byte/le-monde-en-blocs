import type { Cam, V3 } from '../../../kit/camera';
import { Look } from '../../../kit/Stage';
import type { PropsCercle } from '../CercleSable';
import { LOOK_MER_JOUR } from './looks';

// Caméras et places conseillées (format vertical 1080 × 1920). `ombres` = shadowSize conseillé du Stage.
const SILLON3 = (3.5 / 28) * Math.PI * 2; // sillon n° 3 : direction (0,707 ; 0,707)
const cs = Math.cos(SILLON3), sn = Math.sin(SILLON3);

export const CERCLES_S03: PropsCercle[] = [{ at: [0, 0, 0] }, { at: [15, 0, -36], yaw: 40 }, { at: [-13, 0, -76], yaw: -20 }];
export const CERCLE_S07: PropsCercle = { at: [0, 0, 0], echelle: 15 };

export const REPERES_FOND = {
  centre: [0, 0, 0] as V3,
  oeufs: [0, 0.04, 0] as V3,
  /** S01 : deux plongeurs qui descendent au-dessus du cercle (pivot des pieds, groupe scale 10) */
  plongeursS01: [[-7, 12, 4], [5, 15, 8]] as V3[],
  /** S07 : le plongeur témoin debout sur le talus du cercle géant, regarde −Z (yaw 180) */
  plongeurS07: [0, 0.9, 172] as V3,
  /** S08 : point du sillon n° 3 à r = 7 (le poisson y laboure, direction (cs, sn)) */
  sillonS08: { k: 3, point: [7 * cs, 0, 7 * sn] as V3, dir: [cs, 0, sn] as V3 },
  cameras: {
    s01: { pos: [10, 40, 44], target: [0, 4, 0], fov: 50 } as Cam,
    /** S02 : descente verticale de a vers b (up −Z : le nord en haut) */
    s02a: { pos: [0, 62, 0.01], target: [0, 0, 0], fov: 45, up: [0, 0, -1] } as Cam,
    s02b: { pos: [0, 15, 0.01], target: [0, 0, 0], fov: 45, up: [0, 0, -1] } as Cam,
    s03: { pos: [6, 19, 30], target: [2, 0, -36], fov: 55 } as Cam,
    s07: { pos: [40, 75, 250], target: [0, 0, 70], fov: 50 } as Cam,
    s08: { pos: [7 * cs - 5 * sn, 1.5, 7 * sn + 5 * cs], target: [7 * cs, 0.25, 7 * sn], fov: 40, bokeh: 2 } as Cam,
    s09: { pos: [0, 52, 0.01], target: [0, 0, 0], fov: 45, up: [0, 0, -1] } as Cam,
    s15: { pos: [0, 46, 16], target: [0, 0, 0], fov: 45 } as Cam,
    s16: { pos: [0, 1.5, 6.5], target: [0, 0.35, 0], fov: 40, bokeh: 2 } as Cam,
  },
  ombres: { s01: 34, s02: 30, s03: 60, s07: 300, s08: 8, s09: 26, s15: 28, s16: 8 },
};

/** S07 : brume repoussée pour embrasser un cercle de 300 unités. */
export const LOOK_MER_GEANT: Look = { ...LOOK_MER_JOUR, fogNear: 30, fogFar: 560 };
