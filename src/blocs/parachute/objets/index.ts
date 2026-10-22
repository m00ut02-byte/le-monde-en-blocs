// Accessoires de la vidéo 3 « les castors parachutés ». Un seul import suffit :
// import { CaisseParachute, Caisse, Avion, TasParachutes, Ampoule, etatDescente, … } from '../objets';
// Notice : src/blocs/notices/parachute-objets.md

export { Caisse, CAISSE, REPERES_CAISSE, attachesCaisse, pointCaisse, lesOuvertures, matiereBoisCaisse } from './Caisse';
export type { PropsCaisse, Ouverture } from './Caisse';

export { Toile, TOILE, attachesToile, sommetToile } from './Toile';
export type { PropsToile, FormeToile } from './Toile';

export { CaisseParachute, ParachuteLoin, PARACHUTE, poseSuspendue } from './CaisseParachute';
export type { PropsCaisseParachute, Balancement } from './CaisseParachute';

export { etatDescente, propsDescente, instantsDescente, ribambelle, gonflementPop, ouvertureClac, ecraseContact } from './descente';
export type { OptionsDescente, EtatDescente, Instants } from './descente';

export { Avion, REPERES_AVION, pointAvion, passageAvion } from './Avion';
export type { PropsAvion, OptionsPassage } from './Avion';

export { TasParachutes, REPERES_TAS, pointTas, instantsTas } from './TasParachutes';
export type { PropsTasParachutes } from './TasParachutes';

export { Ampoule, allumageAmpoule } from './Ampoule';
export type { PropsAmpoule } from './Ampoule';

export { Segment, Fil, texPlanches, texToile, BOIS_CAISSE } from './outils';
