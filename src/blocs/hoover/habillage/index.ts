// Habillage 2D de la vidéo « le barrage qui aurait mis 125 ans à refroidir » : LE fichier à importer dans un chapitre.
//   import { CompteurAnnees, EtiquetteTunnels, LigneMetres, LigneKm, TEXTES } from '../habillage/index';  // « /index » OBLIGATOIRE : sous Windows « ../habillage » désigne Habillage.tsx
// Notice : src/blocs/notices/habillage.md (section « Vidéo 10 »).

export { TEXTES } from './textes';

// ——— réglages des vidéos 3 à 8 et dessin neuf (vidéo 10) ———
export {
  BLEU_GLACE,
  CompteurAnnees,
  CompteurColonnes,
  CompteurGlace,
  EtiquetteAvance,
  EtiquetteTunnels,
  ICONE_GLACE,
  ICONE_SABLIER,
  LigneKm,
  LigneMetres,
  ROUGE_CHALEUR,
  TamponAnnee,
  TamponFaux,
  boiteCompteurAnnees,
  boiteCompteurGlace,
} from './calques';
export type { CompteurAnneesProps, CompteurColonnesProps, CompteurGlaceProps, EtiquetteTexteProps, LigneKmProps, LigneMetresProps, TamponAnneeProps, TamponFauxProps } from './calques';

// ——— repris tels quels des vidéos 3 à 8 (non modifiés) ———
export { SERIE_CHANTIERS, valeurCompteur } from '../../pont/habillage/index';
export { virgule } from '../../chicago/habillage/index';
export * from '../../tunnel/habillage/index';
