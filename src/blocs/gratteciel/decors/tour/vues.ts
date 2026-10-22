import { Cam, V3 } from '../../../kit/camera';
import { EtatDeformation, deformePoint } from '../deformation';
import { COTES_TOUR } from './cotes';
import { hautPile } from './construction';

// Caméras conseillées (format vertical 1080 × 1920, la caméra regarde la coupe depuis +Z) et points utiles.

const cam = (pos: V3, target: V3, fov: number): Cam => ({ pos, target, fov, near: 0.5, far: 6000 });

const P = COTES_TOUR.paratonnerre;
const POINTE: V3 = [P.x, COTES_TOUR.toit + P.socle + P.longueur + 0.25, P.z];

export const REPERES_TOUR = {
  cameras: {
    /** plan large : la tour entière dans la ville, légèrement de 3/4 */
    ville: cam([150, 140, 600], [0, 195, 0], 44),
    /** pied de la tour (étages du bas, entrée) */
    base: cam([48, 18, 92], [0, 26, 0], 42),
    /** façade de 3/4, mi-hauteur */
    facade: cam([95, 150, 150], [0, 175, 0], 46),
    /** coupe des étages du bas (écrasement, ossature) avec la tranche du sol */
    coupeBas: cam([6, 26, 82], [0, 22, -8], 46),
    /** coupe du haut : atrium du pendule, bureau, couronne */
    coupeHaut: cam([4, 372, 96], [0, 374, -8], 46),
    /** toit, paratonnerre, Mondo */
    sommet: cam([42, 418, 70], [0, 404, -2], 40),
    /** coupe entière (noyau qui monte, réseaux) */
    coupeTour: cam([0, 205, 560], [0, 200, -10], 44),
    /** recul final au coucher du soleil */
    recul: cam([-170, 110, 720], [0, 210, 0], 42),
  } satisfies Record<string, Cam>,
  /** shadowSize conseillé par caméra */
  ombres: { ville: 260, base: 60, facade: 200, coupeBas: 60, coupeHaut: 60, sommet: 50, coupeTour: 260, recul: 260 },
  points: {
    toit: [0, COTES_TOUR.toit, 0] as V3,
    /** pointe du paratonnerre déployé (cible de l'éclair), au repos */
    paratonnerre: POINTE,
    noyauHaut: [0, COTES_TOUR.noyau.yHaut, 0] as V3,
    /** Mondo sur le toit (côté coupe, devant le mât) */
    mondoToit: [6, COTES_TOUR.toit, -4] as V3,
  },
  /** hauteur au repos du dessus de la pile pendant l'empilement (caméra qui monte avec les étages) */
  hautPile,
  /** point au repos → position déformée (enfoncement, penche, flexion, tremblement) */
  suit: (p: V3, e: EtatDeformation): V3 => deformePoint(p, e),
};
