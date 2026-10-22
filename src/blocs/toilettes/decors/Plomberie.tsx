import type { V3 } from '../../kit/camera';
import { CAMERAS_PLOMBERIE, COLONNE, NIVEAU_LAVABO, NIVEAU_SIPHON_WC, RES, Y_CHAPEAU, Y_TOIT_COLONNE } from './plomberie/cotes';
import { POINTS_PLOMBERIE } from './plomberie/maison';
import { CYCLE_CHASSE } from './plomberie/reservoir';

// Brique « plomberie » de la vidéo 15 (toilettes) : à poser DANS la maison de la vidéo 14 ouverte
// (`<MaisonTerrain coupe={1} {...ETATS_MAISON.S15} />` + `<InterieurMaison />`, même Stage).
// Voir la notice src/blocs/notices/plomberie-toilettes.md.

export { PlomberieMaison } from './plomberie/maison';
export type { PropsPlomberieMaison } from './plomberie/maison';
export { ReservoirCoupe, niveauChasse, CYCLE_CHASSE } from './plomberie/reservoir';
export type { PropsReservoirCoupe } from './plomberie/reservoir';

export const REPERES_PLOMBERIE = {
  /** caméras conseillées (1080 × 1920) ; toutes de face sur la coupe (azimut 90°), sauf `reservoir` (gros plan autonome) */
  cameras: CAMERAS_PLOMBERIE,
  /** demi-largeur des ombres conseillée (prop shadowSize du Stage) et centre */
  ombres: { salleDeBain: 5, reservoir: 1, siphon: 3, lavabo: 3.5, colonne: 6 },
  centreOmbres: [3.0, 1.0, -0.9] as V3,
  points: POINTS_PLOMBERIE,
  /** Mondo (CENTRE du corps, taille 0,6) */
  mondo: {
    /** S07 : devant le lavabo (il le regarde vers +Z), à gauche du WC à l'écran */
    s07: [2.62, 0.68, -0.76] as V3,
    /** S15 : sorti de la salle de bain, dans le salon près de la cloison (à droite du poêle à l'écran) */
    s15: [2.9, 0.68, 0.55] as V3,
    taille: 0.6,
  },
  colonne: { x: COLONNE.x, z: COLONNE.z, toit: Y_TOIT_COLONNE, chapeau: Y_CHAPEAU },
  niveaux: { siphonWC: NIVEAU_SIPHON_WC, lavabo: NIVEAU_LAVABO, reservoirPlein: RES.plein },
  /** fractions du cycle de `chasse` (ReservoirCoupe) pour caler les sons */
  cycleChasse: CYCLE_CHASSE,
};
