// Index PARTAGÉ des objets de la vidéo 10 : chaque agent n'y AJOUTE que ses propres lignes export … from.
export {};
// — agent « objets » (notice : src/blocs/notices/objets-hoover.md)
export { UsineGlace, SolDesert, REPERES_USINE, CAM_USINE, LOOK_USINE, pointUsine, periodePains, chutesPains, DUREE_PAIN } from './UsineGlace';
export type { PropsUsineGlace } from './UsineGlace';
export { PainGlace, DIM_PAIN, DIM_PAIN_DEBOUT } from './glace/PainGlace';
export type { PropsPainGlace } from './glace/PainGlace';
export { VapeurFroide } from './glace/outils';
export type { PropsVapeurFroide } from './glace/outils';
export { Explosion, Etincelles, AirChaud, Thermometre, SEUIL_ECLAT, DUREE_EXPLOSION, COULEURS_POUSSIERE_ROCHE, COULEURS_ROCHERS } from './Effets';
export type { PropsExplosion, PropsEtincelles, PropsAirChaud, ZoneEcran, PropsThermometre } from './Effets';
// — agent « persos » (notice : src/blocs/notices/persos-hoover.md)
export { Corde, MarteauPiqueur, MARTEAU, BatonDynamite, Allumette, PlanIngenieur, PLAN_ING, SelleCorde, SELLE, Brin, CasqueBouilli } from './Outils';
