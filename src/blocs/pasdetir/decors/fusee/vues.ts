import { Cam, V3 } from '../../../kit/camera';
import { FUSEE } from '../fusee';
import { RESERVOIRS } from './modele';

// Caméras conseillées (1080 × 1920, la caméra regarde la coupe depuis +Z), fusée posée en (0, 0, −10).
const cam = (pos: V3, target: V3, fov: number): Cam => ({ pos, target, fov, near: 0.3, far: 3000 });
const Z = FUSEE.z;

export const REPERES_FUSEE = {
  cameras: {
    /** pied de la fusée : jupe, ailerons, tuyères, boulons */
    pied: cam([11, 5, Z + 19], [0, 4.2, Z], 46),
    /** la fusée entière, de 3/4 */
    entiere: cam([34, 30, Z + 98], [0, 31, Z], 40),
    /** la coupe (moitié avant ouverte) : réservoirs oxygène en haut, hydrogène en bas */
    coupe: cam([4, 28, Z + 66], [0, 27.5, Z], 50),
    /** tuyères au ras de la dalle (lueur des moteurs) */
    tuyeres: cam([6.5, 0.7, Z + 11], [0, 1.4, Z], 50),
  } satisfies Record<string, Cam>,
  /** shadowSize conseillé par caméra */
  ombres: { pied: 14, entiere: 48, coupe: 44, tuyeres: 10 },
  /** points dans le repère de la fusée au repos (à passer à pointFusee pour suivre la fusée) */
  points: {
    sommet: [0, FUSEE.hauteur, 0] as V3,
    jupe: [0, FUSEE.yJupe, 0] as V3,
    oxygene: [0, (RESERVOIRS.o2.y0 + RESERVOIRS.o2.y1) / 2, 0] as V3,
    hydrogene: [0, (RESERVOIRS.h2.y0 + RESERVOIRS.h2.y1) / 2, 0] as V3,
    /** Mondo au pied, sur la dalle côté caméra */
    mondoPied: [4.5, 0, 4] as V3,
  },
};
