import type { Look } from '../../../kit/Stage';
import type { Cam, V3 } from '../../../kit/camera';
import { ETE, soleil } from '../../../kit/saisons';

// Lumière de Floride et caméras conseillées de la brique crawler (vertical 1080 × 1920).
// Scène S10 (Hangar + Chenillard) : façade du hangar sur z = −60 (Hangar at [0, 0, −60]), route vers +Z, crawler
// centré sur la route (x = 0). Les caméras « route » et « pieton » sont données pour un crawler en z = 0 :
// `camSuit(cam, zCrawler)` les décale avec lui.

export const LOOK_CRAWLER: Look = {
  ...ETE,
  sunDir: soleil(38, 44),
  sunColor: '#fff0da',
  sunIntensity: 3.0,
  skyLight: '#a3c9f0',
  groundLight: '#5d6440',
  hemiIntensity: 0.6,
  horizon: '#cfe3ee',
  zenith: '#3a84da',
  fog: '#d2e2e8',
  fogNear: 250,
  fogFar: 1500,
  exposure: 0.9,
  bloom: 0.2,
  vignette: 0.32,
  saturation: 0.16,
  contrast: 0.1,
};

const cam = (pos: V3, target: V3, fov: number, near = 0.5): Cam => ({ pos, target, fov, near, far: 5000 });

export const REPERES_CRAWLER = {
  /** position du hangar dans la scène S10 */
  hangar: [0, 0, -60] as V3,
  cameras: {
    /** plan large de S10 : façade entière du hangar, porte, début de la route ; crawler vers z ≈ −40 */
    hangar: cam([95, 38, 175], [-4, 66, -55], 52, 1),
    /** route vue de haut, de trois quarts : deux voies de galets, bande d'herbe, marais, crawler chargé (z = 0) */
    route: cam([70, 58, 105], [0, 24, -6], 50, 1),
    /** au ras du sol, devant à droite : le piéton marche le long de la chenille avant droite et la dépasse (z = 0) */
    pieton: cam([29, 1.5, 21], [17, 6.5, 2], 56, 0.2),
    /** coupe de la route (CoupeRoute, scène à part) */
    coupeRoute: cam([5, 2.6, 13.5], [0, 0.2, -2], 50, 0.2),
  },
  /** départ conseillé du piéton pour la caméra « pieton » (crawler en z = 0) : bord de la voie droite, derrière l'avant */
  pietonDepart: [23.5, 0.08, 4] as V3,
};

/** Décale une caméra de `dz` le long de la route (pour suivre le crawler). */
export function camSuit(c: Cam, dz: number): Cam {
  return { ...c, pos: [c.pos[0], c.pos[1], c.pos[2] + dz], target: [c.target[0], c.target[1], c.target[2] + dz] };
}
