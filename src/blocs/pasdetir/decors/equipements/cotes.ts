import { FUSEE, V3 } from '../fusee';

// Cotes de la brique « équipements » (contrat, section « Cotes → Équipements »). 1 unité = 1 m, dessus de la dalle à y = 0.

export const COTES_EQUIP = {
  tour: {
    x0: 9, x1: 17, z0: -14, z1: -6,
    niveaux: 14, hNiveau: 5, hauteur: 70,
    /** hauteurs des 3 bras (pivots sur la face x = 9) */
    bras: [20, 38, 54],
    /** axe des pivots (juste devant la face x = 9) */
    xPivot: 8.2,
    zPivot: FUSEE.z,
  },
  pinces: {
    rayon: 4.5,
    centres: [[4.5, 0, -10], [-4.5, 0, -10], [0, 0, -5.5], [0, 0, -14.5]] as V3[],
    hauteur: 3,
  },
  cierges: {
    pieds: [[-6, 0, -13.5], [6, 0, -13.5]] as V3[],
    hauteur: 4,
  },
  paratonnerres: {
    pieds: [[-40, 0, -50], [40, 0, -50], [0, 0, -85]] as V3[],
    hauteur: 90,
    /** index du mât frappé par la foudre (40, 0, −50) */
    frappe: 1,
  },
};
