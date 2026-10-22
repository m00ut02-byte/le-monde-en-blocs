// LE PONT DE LONDRES de 1831 (cinq arches de granit) en blocs numérotés : la vedette de la vidéo 5.
// Point d'entrée unique de la brique : tout s'importe depuis ce fichier.
//
//   import { Pont, BLOC, BlocNumerote, PileBlocs, REPERES_PONT, positionBloc } from '../decors/Pont';
//
//  - gabarit, liste des blocs, numéros, repères, caméras conseillées : decors/pont/gabarit.ts
//  - <Pont> (un InstancedMesh, progres / numeros / noyau / vides) : decors/pont/Ouvrage.tsx
//  - <BlocNumerote>, <PileBlocs>, casesPile : decors/pont/Blocs.tsx
//  - matière du granit numéroté (shader) : decors/pont/matiere.ts
//  - <Lampadaire> : decors/pont/Lampadaire.tsx
// Mode d'emploi : src/blocs/notices/pont.md

import { reperesPont } from './pont/gabarit';

export { BLOC, blocsPont, nbVisibles, positionBloc, tempsBloc, progresPourBloc, FENETRE_DEFAUT } from './pont/gabarit';
export type { BlocPont, GenreBloc, RepereBloc, ArchePont, PilePont, ReperesPont, Lampadaire as RepereLampadaire } from './pont/gabarit';
export { Pont } from './pont/Ouvrage';
export type { PropsPont } from './pont/Ouvrage';
export { BlocNumerote, PileBlocs, casesPile } from './pont/Blocs';
export type { PropsBlocNumerote, PropsPileBlocs, CasePile } from './pont/Blocs';
export { Lampadaire } from './pont/Lampadaire';
export { COULEURS_GRANIT } from './pont/matiere';

/** Repères du pont : cotes, piles, arches et clés, parapets, lampadaires, bloc vedette (S11), bloc n° 7 (S07), caméras. */
export const REPERES_PONT = reperesPont();
