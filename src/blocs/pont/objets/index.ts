// Objets de la vidéo 5 « le pont de Londres déménagé dans le désert ».
// Un seul import : import { Pancarte, Cargo, Camion, … } from '../objets/index';
// Notice : src/blocs/notices/pont-objets.md

export { BlocGranit, GRANIT } from './BlocGranit';
export type { PropsBlocGranit } from './BlocGranit';

export { Pancarte, PANCARTE, taillePancarte } from './Pancarte';
export type { PropsPancarte, StylePancarte } from './Pancarte';

export { Valise, VALISE, REPERES_VALISE, ouvertureValise } from './Valise';
export type { PropsValise } from './Valise';

export { Cargo, CARGO, REPERES_CARGO, BLOCS_CARGO, houleCargo, pointCargo, Ocean, EAU_OCEAN, TAILLE_CARRE_OCEAN } from './Cargo';
export type { PropsCargo } from './Cargo';

export { Camion, CAMION, REPERES_CAMION, COULEURS_CAMION, cahotsCamion, fileCamions, pointCamion } from './Camion';
export type { PropsCamion, OptionsFile } from './Camion';

export { Pelleteuse, PELLETEUSE, REPERES_PELLETEUSE, INSTANTS_PELLE, poseCycle, pointeGodet, pointPelleteuse } from './Pelleteuse';
export type { PropsPelleteuse } from './Pelleteuse';

export { Bateau, BATEAU, REPERES_BATEAU, pointBateau } from './Bateau';
export type { PropsBateau } from './Bateau';

export { PlanChantier, PLAN, REPERES_PLAN, Pinceau, PINCEAU, REPERES_PINCEAU, Vanne, VANNE, REPERES_VANNE } from './Accessoires';
export type { PropsPlanChantier, PropsPinceau, PropsVanne } from './Accessoires';

export { TrajetGlobe, LIEUX_TRAJET, SEUILS_TRAJET, ROTATION_TRAJET, LOOK_TRAJET, camTrajetGlobe, pointTrajetGlobe } from './TrajetGlobe';
export type { PropsTrajetGlobe, OptionsPointTrajet } from './TrajetGlobe';

// La corde tendue : celle de la vidéo 2 suffit (polyligne de points, vibration par à-coups).
export { Corde as CordeTendue, longueurCorde } from '../../pyramide/objets/Corde';
export type { PropsCorde as PropsCordeTendue } from '../../pyramide/objets/Corde';

export { Panache, pop, vibre } from './outils';
export type { PropsPanache } from './outils';
