// Habillage 2D de la vidéo « le poisson-globe qui dessine des cercles » : LE fichier à importer dans un chapitre.
//   import { SuiteTampons, TamponAnnee, CadrePhoto, TEXTES } from '../habillage/index';  // « /index » OBLIGATOIRE : sous Windows « ../habillage » désigne Habillage.tsx
// Notice : src/blocs/notices/habillage.md (section « Vidéo 9 »).

export { TEXTES } from './textes';

// ——— réglages des vidéos 4, 7, 8 et dessins neufs (vidéo 9) ———
export { CADRE_FLASH, CadrePhoto, CompteurJours, EtiquetteGeante, EtiquettesHypotheses, LigneMetres, RegleCm, SuiteTampons, TamponAnnee } from './calques';
export type { CadrePhotoProps, CompteurJoursProps, EtiquetteGeanteProps, EtiquettesHypothesesProps, LigneMetresProps, RegleCmProps, SuiteTamponsProps, TamponAnneeProps } from './calques';

// ——— repris tels quels des vidéos 3 à 6 (non modifiés) ———
export { SERIE_ANIMAUX } from '../../parachute/habillage/index';
export * from '../../tunnel/habillage/index';
