// Objets de la vidéo 4 « le wombat et ses cubes ». Un seul import suffit :
// import { Cube, PileCubes, COTE_CUBE, Boulette, TuyauRond, TableauSchema, IntestinSerpentin, Autobus, CoupeIntestin, Trophee, … } from '../objets/index';
// Notice : src/blocs/notices/wombat-objets.md

export { COTE_CUBE, DUREE_POP, Cube, popCube, PileCubes, placesCubes, Boulette, RAYON_BOULETTE, trajectoireBoulette, instantsBoulette } from './Cube';
export type { PropsCube, PropsPileCubes, Disposition, PlaceCube, PropsBoulette, OptionsBoulette, EtatBoulette } from './Cube';

export { TuyauRond, REPERES_TUYAU, pointTuyau } from './TuyauRond';
export type { PropsTuyauRond } from './TuyauRond';

export { TableauSchema, REPERES_TABLEAU, pointTableau } from './TableauSchema';
export type { PropsTableauSchema } from './TableauSchema';

export { IntestinSerpentin, SERPENTIN, ECHELLE_SERPENTIN_WOMBAT, pointSerpentin, cheminSerpentin, pointIntestin, Autobus, AUTOBUS } from './Intestin';
export type { PropsIntestinSerpentin, PropsAutobus } from './Intestin';

export {
  CoupeIntestin,
  COUPE,
  SECTEURS_COUPE,
  ANCRES_COUPE,
  DEMI_COTE_COUPE,
  DUREE_SORTIE_COUPE,
  SORTIE_CONTACT_COUPE,
  rayonSection,
  surfaceSecteur,
  trajectoireCubeCoupe,
  pointCoupe,
} from './CoupeIntestin';
export type { PropsCoupeIntestin, TypeSecteur } from './CoupeIntestin';

export { Trophee, REPERES_TROPHEE, pointTrophee, Curseur, roulisCurseur } from './Trophee';
export type { PropsTrophee, PropsCurseur } from './Trophee';

export { BRUN, ROSE } from './outils';
