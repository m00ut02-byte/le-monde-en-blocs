import { Cam } from '../../../kit/camera';
import { EtatFusee, FUSEE, pointFusee, V3 } from '../fusee';
import { COTES_EQUIP } from './cotes';
import { teteCierge } from './cierges';
import { sommetParatonnerre } from './paratonnerres';
import { hautTour } from './tour';

// Caméras conseillées (vertical 1080 × 1920, la caméra regarde depuis +Z) et points utiles de la brique « équipements ».

const cam = (pos: V3, target: V3, fov: number): Cam => ({ pos, target, fov, near: 0.5, far: 6000 });
const T = COTES_EQUIP.tour;

export const REPERES_EQUIPEMENTS = {
  cameras: {
    /** fusée + tour entières, de 3/4 avant droit */
    tour: cam([-34, 34, 96], [5, 35, -10], 46),
    /** les 3 bras branchés sur la fusée */
    bras: cam([-4, 44, 34], [6, 37, -10], 46),
    /** les pinces autour de la jupe */
    pinces: cam([9, 9, 14], [0, 1.4, -10], 50),
    /** les cierges et le dessous des tuyères */
    cierges: cam([-13, 4.5, 6], [-2.5, 1.2, -12], 50),
    /** les 3 paratonnerres et leurs câbles */
    paratonnerres: cam([30, 58, 200], [0, 52, -55], 46),
    /** le mât frappé par la foudre */
    frappe: cam([78, 64, 30], [40, 62, -50], 44),
  } satisfies Record<string, Cam>,
  ombres: { tour: 70, bras: 40, pinces: 14, cierges: 12, paratonnerres: 140, frappe: 80 },
  points: {
    /** pivots des 3 bras (face x = 9 de la tour) */
    pivots: T.bras.map((y) => [T.xPivot, y, T.zPivot] as V3),
    /** sommet de la tour */
    sommetTour: [13, T.hauteur, -10] as V3,
    /** cible de l'éclair : pointe du mât (40, 0, −50) déployé */
    cibleFoudre: ((): V3 => { const s = sommetParatonnerre(COTES_EQUIP.paratonnerres.frappe); return [s[0], s[1] + 4.5, s[2]]; })(),
    /** pointes des 3 paratonnerres déployés */
    pointes: [0, 1, 2].map((i) => { const s = sommetParatonnerre(i); return [s[0], s[1] + 4.5, s[2]] as V3; }),
    /** buses des 2 cierges */
    buses: [teteCierge(0).buse, teteCierge(1).buse],
  },
  /** hauteur du haut de la tour pendant la montée (caméra qui suit) */
  hautTour,
  /** point d'accroche du bras i sur la fusée, pour un état donné */
  accroche: (i: number, e: EtatFusee): V3 => pointFusee(FUSEE.accroches[i], e),
  /** sommet (base de la pointe) du paratonnerre i pendant la sortie */
  sommetParatonnerre,
};
