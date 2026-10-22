// Habillage 2D de la vidéo « comment une dalle de béton devient un pas de tir » (série CHANTIERS) : LE fichier à importer.
//   import { EtiquetteNom } from '../habillage/index';  // « /index » OBLIGATOIRE : sous Windows « ../habillage » désigne Habillage.tsx
// Notice : src/blocs/notices/habillage.md. NB : tous ces calques sont DÉJÀ posés par le calque global.

export { TEXTES } from './textes';
export { COULEURS_CHIFFRES, EtiquetteChiffre, EtiquetteNom, POSITIONS_DEFAUT } from './calques';
export type { ChiffrePasDeTir, EtiquetteChiffreProps, EtiquetteNomProps, NomPasDeTir } from './calques';

// ——— repris tels quels des vidéos 14 et 17 (non modifiés) ———
export { HookMaison, hauteurHookMaison, largeursHookMaison } from '../../maison/habillage/index';
export type { LigneHookMaison } from '../../maison/habillage/index';
export {
  COULEURS,
  CX_UTILE,
  PastilleSerie,
  SAFE,
  SERIE_CHANTIERS,
  creerRenduSousTitresTermites,
  creerSousTitres,
  derniereImageHook,
  sortieHook,
} from '../../gratteciel/habillage/index';
export type { PointEcran, PositionNom } from '../../gratteciel/habillage/index';
