// Habillage 2D de la vidéo « et si on bouchait le détroit de Gibraltar ? » (série ET SI… ?) : LE fichier à importer.
//   import { Ligne14Km, LigneSel, POSITIONS_DEFAUT } from '../habillage/index';  // « /index » OBLIGATOIRE : sous Windows « ../habillage » désigne Habillage.tsx
// Notice : src/blocs/notices/habillage.md (section « Vidéo 13 »). NB : tous ces calques sont DÉJÀ posés par le calque global.

export { TEXTES } from './textes';

// ——— dessin neuf et réglages (vidéo 13) ———
export { CompteurAns, CompteurMetreAn, CompteurMetreJour, EtiquetteAmazone, FlechesEvaporation, IconeRobinet, Ligne14Km, LigneSel, POSITIONS_DEFAUT, TAMPON_CLAQUE_G, TamponDeuxAns, TamponMillions } from './calques';
export type { CompteurMesureProps, EtiquetteAmazoneProps, FlechesEvaporationProps, IconeRobinetProps, Ligne14KmProps, LigneSelProps, TamponGibraltarProps } from './calques';
export { Lettres, aUnSigneGibraltar, largeurLettres, pxQuiTient, unites } from './texte';
export type { LettresProps } from './texte';

// ——— repris tels quels des vidéos 3 à 12 (non modifiés) ———
export { creerRenduSousTitresTermites } from '../../termites/habillage/index';
export { SERIE_ET_SI } from '../../tunnel/habillage/index';
export { COULEURS, CX_UTILE, ETIQUETTE_IMPACT, HookKaraoke, PastilleSerie, SAFE, creerSousTitres, derniereImageHook, largeursHook, sortieHook } from '../../tunnel/habillage/index';
export type { LigneHook, MotHook, PointEcran } from '../../tunnel/habillage/index';
