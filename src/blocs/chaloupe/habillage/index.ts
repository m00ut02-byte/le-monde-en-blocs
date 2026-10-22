// Habillage 2D de la vidéo « la chaloupe du William Brown » (série HISTOIRES VRAIES) : LE fichier à importer.
//   import { CompteurPersonnes, Compteur14, TEXTES } from '../habillage/index';  // « /index » OBLIGATOIRE : sous Windows « ../habillage » désigne Habillage.tsx
// Notice : src/blocs/notices/habillage.md (section « Vidéo 11 »). NB : tous ces calques sont DÉJÀ posés par le calque global.

export { TEXTES } from './textes';

// ——— réglages et panneau neuf (vidéo 11) ———
export { BLEU_NUIT, CHAUD_LANTERNE, Compteur14, CompteurPersonnes, Etiquette6Mois, EtiquettesVerdict, ICONE_SILHOUETTE, ROSE_AUBE, TamponAnnee } from './calques';
export type { Compteur14Props, CompteurPersonnesProps, Etiquette6MoisProps, EtiquettesVerdictProps, TamponAnneeProps } from './calques';

// ——— repris tels quels des vidéos 3 à 7 (non modifiés) ———
export { ICONE_CRANE, ORANGE_HALLOWEEN, SERIE_HISTOIRES_VRAIES } from '../../mccurdy/habillage/index';
export { valeurCompteur } from '../../pont/habillage/index';
export * from '../../tunnel/habillage/index';
