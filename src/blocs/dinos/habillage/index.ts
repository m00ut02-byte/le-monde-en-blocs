// Habillage 2D de la vidéo « et si tu étais téléporté chez les dinosaures ? » (série ET SI… ?) : LE fichier à importer.
//   import { PastillePriorite, POSITIONS_DEFAUT } from '../habillage/index';  // « /index » OBLIGATOIRE : sous Windows « ../habillage » désigne Habillage.tsx
// Notice : src/blocs/notices/habillage.md (section « Vidéo 16 »). NB : tous ces calques sont DÉJÀ posés par le calque global.

export { TEXTES } from './textes';

// ——— dessin neuf (vidéo 16) ———
export { Etiquette10M, POSITIONS_DEFAUT, PanneauToxique, PastillePriorite, TamponsBarres } from './calques';
export type { Etiquette10MProps, PanneauToxiqueProps, PastillePrioriteProps, TamponsBarresProps } from './calques';

// ——— repris tels quels des vidéos précédentes (non modifiés) ———
export { HookMaison, hauteurHookMaison, largeursHookMaison } from '../../maison/habillage/index';
export type { LigneHookMaison } from '../../maison/habillage/index';
export { Lettres, largeurLettres, unites } from '../../gibraltar/habillage/index';
export { creerRenduSousTitresTermites } from '../../termites/habillage/index';
export { SERIE_ET_SI } from '../../tunnel/habillage/index';
export { COULEURS, CX_UTILE, PastilleSerie, SAFE, creerSousTitres, derniereImageHook, sortieHook } from '../../tunnel/habillage/index';
export type { PointEcran } from '../../tunnel/habillage/index';
