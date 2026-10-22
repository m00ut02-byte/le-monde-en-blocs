// LA PYRAMIDE : le décor central de la vidéo « la Grande Pyramide » (plans S01, S02, S03, S04, S07, S09, S11).
// Point d'entrée unique de la brique : tout s'importe depuis ce fichier.
//
//   import { GABARIT, Pyramide, ContourPointille, AssiseTravail, REPERES_ASSISE, loiMontee, assisesAuTemps }
//     from '../decors/Pyramide';
//
//  - GABARIT + fonctions (yAssise, demiCoteAssise, pointArete, centreFace…) : decors/pyramide/gabarit.ts
//  - <Pyramide> : gradins, troncature avec « pop », ravalement, vue écorchée : decors/pyramide/Gradins.tsx
//  - <ContourPointille> : contour de la future pyramide : decors/pyramide/Contour.tsx
//  - <AssiseTravail> + REPERES_ASSISE : le dessus du chantier à mi-hauteur : decors/pyramide/Assise.tsx
//  - <PlateauLointain> : le sol lointain vu d'en haut (fond) : decors/pyramide/PlateauLointain.tsx
//  - lookGrandRecul (grands reculs), lookAssise (plans tournés sur le chantier) : decors/pyramide/looks.ts
// Mode d'emploi complet : out/blocs/pyramide/rapports/pyramide.md

export {
  GABARIT,
  SIGNES_COIN,
  DIR_FACE,
  yAssise,
  yTerrasse,
  demiCoteAssise,
  demiCoteA,
  blocsParCote,
  assiseA,
  pointArete,
  nezGradin,
  pointFace,
  centreFace,
  normaleFace,
  blocDuPourtour,
  blocEcorche,
  loiMontee,
  tempsDeHauteur,
  assisesAuTemps,
} from './pyramide/gabarit';
export type { Coin, Face } from './pyramide/gabarit';
export { Pyramide, popAssise } from './pyramide/Gradins';
export type { PropsPyramide } from './pyramide/Gradins';
export { ContourPointille, LONGUEUR_ARETE, PAS_TIRET, LONGUEUR_TIRET } from './pyramide/Contour';
export type { PropsContour } from './pyramide/Contour';
export { AssiseTravail, REPERES_ASSISE, reperesAssise, ASSISE_EN_COURS } from './pyramide/Assise';
export type { PropsAssiseTravail, CoteAssise, Logement, ReperesAssise } from './pyramide/Assise';
export { PlateauLointain } from './pyramide/PlateauLointain';
export type { PropsPlateauLointain } from './pyramide/PlateauLointain';
export { lookGrandRecul, lookAssise } from './pyramide/looks';
