// Habillage 2D de la vidéo « les termites et leurs 4 000 pyramides » (série ANIMAUX) : LE fichier à importer.
//   import { LignesButte, EtiquetteGB, POSITIONS_DEFAUT } from '../habillage/index';  // « /index » OBLIGATOIRE : sous Windows « ../habillage » désigne Habillage.tsx
// Notice : src/blocs/notices/habillage.md (section « Vidéo 12 »). NB : tous ces calques sont DÉJÀ posés par le calque global.

export { TEXTES } from './textes';

// ——— dessin neuf et réglages (vidéo 12) ———
export { BARRE_APRES, BARRE_DUREE, Compteur200M, Compteur4000, EtiquetteGB, EtiquettesBarrees, ICONE_BUTTE, ICONE_PYRAMIDE, LignesButte, POSITIONS_DEFAUT, ROUGE_BARRE, TamponAnnee, TamponAns, largeurKm3 } from './calques';
export type { Compteur4000Props, CompteurIconeProps, EtiquetteGBProps, EtiquettesBarreesProps, LignesButteProps, TamponAnneeProps, TamponProps } from './calques';
export { Lettres, aUnSigneTermites, largeurLettres, pxQuiTient, unites } from './texte';
export type { LettresProps } from './texte';
export { creerRenduSousTitresTermites } from './sousTitres';

// ——— repris tels quels des vidéos 3 à 8 (non modifiés) ———
export { SERIE_ANIMAUX } from '../../parachute/habillage/index';
export { valeurCompteur } from '../../pont/habillage/index';
export {
  COULEURS,
  CX_UTILE,
  ETIQUETTE_IMPACT,
  HookKaraoke,
  PastilleSerie,
  SAFE,
  TAMPON_CLAQUE,
  creerSousTitres,
  derniereImageHook,
  largeursHook,
  sortieHook,
} from '../../tunnel/habillage/index';
export type { LigneHook, MotHook, PointEcran } from '../../tunnel/habillage/index';
