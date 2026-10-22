// Habillage 2D de la vidéo « Chicago a soulevé ses immeubles » : LE fichier à importer dans un chapitre.
//   import { TamponAnnee, CompteurVerins, LigneMetres, TEXTES, TAMPON_CLAQUE } from '../habillage/index';  // « /index » OBLIGATOIRE : sous Windows « ../habillage » désigne Habillage.tsx
// Notice : src/blocs/notices/habillage.md (section « Vidéo 8 »).

export { TEXTES } from './textes';

// ——— réglages et dessins neufs (vidéo 8) ———
export {
  COMPTEUR_POS,
  CompteurJours,
  CompteurOuvriers,
  CompteurVerins,
  EtiquetteCoupe,
  FlecheHaut,
  ICONE_OUVRIER,
  ICONE_VERIN,
  LigneMetres,
  TamponAnnee,
  TamponCholera,
  boiteCompteur,
  virgule,
} from './calques';
export type { CompteurIconeProps, CompteurJoursProps, EtiquetteCoupeProps, FlecheHautProps, LigneMetresProps, TamponAnneeProps, TamponCholeraProps } from './calques';

// ——— repris tels quels des vidéos 3 à 6 (non modifiés) ———
export { SERIE_CHANTIERS, ICONE_GRADINS, valeurCompteur } from '../../pont/habillage/index';
export * from '../../tunnel/habillage/index';
