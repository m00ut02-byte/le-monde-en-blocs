// Habillage 2D de la vidéo « comment quatre murs deviennent une maison » (série CHANTIERS) : LE fichier à importer.
//   import { EtiquetteGel, MedaillonSucre, POSITIONS_DEFAUT } from '../habillage/index';  // « /index » OBLIGATOIRE : sous Windows « ../habillage » désigne Habillage.tsx
// Notice : src/blocs/notices/habillage.md (section « Vidéo 14 »). NB : tous ces calques sont DÉJÀ posés par le calque global.

export { TEXTES } from './textes';

// ——— dessin neuf (vidéo 14) ———
export { CompteurLitres, EtiquetteGel, EtiquetteTiers, EtiquetteVMC, HookMaison, MedaillonSucre, POSITIONS_DEFAUT, hauteurHookMaison, largeursHookMaison } from './calques';
export type { CompteurLitresProps, EtiquetteGelProps, EtiquetteTiersProps, EtiquetteVMCProps, HookMaisonProps, LigneHookMaison, MedaillonSucreProps, MotHookMaison } from './calques';

// ——— repris tels quels des vidéos 3 à 13 (non modifiés) ———
export { Lettres, largeurLettres, pxQuiTient, unites } from '../../gibraltar/habillage/index';
export { creerRenduSousTitresTermites } from '../../termites/habillage/index';
export { SERIE_CHANTIERS } from '../../pont/habillage/index';
export { COULEURS, CX_UTILE, PastilleSerie, SAFE, creerSousTitres, derniereImageHook, sortieHook } from '../../tunnel/habillage/index';
export type { PointEcran } from '../../tunnel/habillage/index';
