// Habillage 2D de la vidéo « le mannequin du train fantôme » (Elmer McCurdy) : LE fichier à importer dans un chapitre.
//   import { TamponAnnee, Compteur46, AfficheSheFreak, TEXTES } from '../habillage/index';  // « /index » OBLIGATOIRE : sous Windows « ../habillage » désigne Habillage.tsx
// Notice : src/blocs/notices/habillage.md (section « Vidéo 7 »).

export { TEXTES } from './textes';

// ——— réglages et dessins neufs (vidéo 7) ———
export { AfficheSheFreak, Compteur46, ETIQUETTE_COLLE, EtiquetteMannequin, ICONE_CRANE, ORANGE_HALLOWEEN, SERIE_HISTOIRES_VRAIES, SuiteTampons, TamponAnnee, boiteCompteur46, hauteurAffiche } from './calques';
export type { AfficheSheFreakProps, Compteur46Props, EtiquetteMannequinProps, SuiteTamponsProps, TamponAnneeProps } from './calques';

// ——— repris tels quels des vidéos 3 à 6 (non modifiés) ———
export { valeurCompteur } from '../../pont/habillage/index';
export * from '../../tunnel/habillage/index';
