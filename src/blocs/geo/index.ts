// Briques « géographie » de la chaîne (globe en blocs, maquette du Canada, repère, lumières).
// Données : grilleMonde.ts / grilleCanada.ts, GÉNÉRÉES par outils/generer_cartes.py à partir des tracés
// dessinés à la main dans outils/traces.py (on peut aussi retoucher les caractères à la main).

export {
  GLOBE_R, GLOBE_CENTRE, NUAGES_R, BARRAGE_LAT, BARRAGE_LON,
  latLonVersLocal, latLonVersMonde, normaleGlobe, rotationPourVoir,
  Globe, Atmosphere, Etoiles,
} from './Globe';
export { CarteCanada, Table, CARTE_CANADA, PARC_WOOD_BUFFALO, CODE_PROVINCE, canadaVersMonde, canadaVersCase, hauteurCarte } from './CarteCanada';
export type { Province } from './CarteCanada';
export { Repere } from './Repere';
export { LOOK_ESPACE, LOOK_MAQUETTE, soleil } from './looks';
export { biomeMonde, distanceCote, caseMonde } from './donneesMonde';
export type { BiomeMonde } from './donneesMonde';
