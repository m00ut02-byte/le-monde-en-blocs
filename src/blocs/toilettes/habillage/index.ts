// Habillage 2D de la vidéo « comment un trou devient des toilettes » (série CHANTIERS) : LE fichier à importer.
//   import { EtiquettePente } from '../habillage/index';  // « /index » OBLIGATOIRE : sous Windows « ../habillage » désigne Habillage.tsx
// Notice : src/blocs/notices/habillage.md (section « Vidéo 15 »). NB : tous ces calques sont DÉJÀ posés par le calque global.

export { TEXTES } from './textes';

// ——— dessin neuf (vidéo 15) ———
export { EtiquetteFosse, EtiquettePente, EtiquetteSiphon, POSITIONS_DEFAUT } from './calques';
export type { EtiquetteFosseProps, EtiquettePenteProps, EtiquetteSiphonProps } from './calques';

// ——— repris tels quels des vidéos 3 à 14 (non modifiés) ———
export { HookMaison, hauteurHookMaison, largeursHookMaison } from '../../maison/habillage/index';
export type { LigneHookMaison } from '../../maison/habillage/index';
export { Lettres, largeurLettres, unites } from '../../gibraltar/habillage/index';
export { creerRenduSousTitresTermites } from '../../termites/habillage/index';
export { SERIE_CHANTIERS } from '../../pont/habillage/index';
export { COULEURS, CX_UTILE, PastilleSerie, SAFE, creerSousTitres, derniereImageHook, sortieHook } from '../../tunnel/habillage/index';
export type { PointEcran } from '../../tunnel/habillage/index';
