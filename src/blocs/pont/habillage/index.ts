// Habillage 2D de la vidéo « le pont de Londres déménagé dans le désert » : LE fichier à importer dans un chapitre.
//   import { CompteurDollars, TamponAnnee, TEXTES, TAMPON_CLAQUE } from '../habillage/index';  // « /index » OBLIGATOIRE : sous Windows « ../habillage » désigne Habillage.tsx
// Notice : src/blocs/notices/habillage.md (section « Vidéo 5 »).

export { TEXTES } from './textes';

// ——— réglages et compteur neuf (vidéo 5) ———
export {
  COMPTEUR_POS,
  CompteurBlocs,
  CompteurDollars,
  EtiquetteGoutte,
  EtiquetteLieu,
  EtiquetteTrajet,
  ICONE_BILLET,
  ICONE_GRADINS,
  LigneMetres,
  SERIE_CHANTIERS,
  TamponAnnee,
  boiteCompteurBlocs,
  boiteCompteurDollars,
  boiteEtiquetteGoutte,
  boiteEtiquetteTrajet,
  valeurCompteur,
} from './calques';
export type { CompteurBlocsProps, CompteurDollarsProps, CompteurNombreProps, EtiquetteGoutteProps, EtiquetteLieuProps, EtiquetteTrajetProps, LigneMetresProps, TamponAnneeProps } from './calques';
// lettrage de la vidéo 4 + « $ » (à utiliser pour tout texte neuf)
export { Lettres, aUnSignePont, largeurLettres, pxQuiTient, unites } from './texte';
export type { LettresProps } from './texte';

// ——— repris tels quels des vidéos 3 et 4 (non modifiés) ———
// Attention : EtiquetteSurtitre et TamponEncre écrivent avec le lettrage de la vidéo 3 (ni « Ç », ni « → », ni « $ »).
export {
  ETIQUETTE_FLECHE_IMPACT,
  EtiquetteFleche,
  GrandInterrogation,
  boiteEtiquetteFleche,
  creerRenduSousTitres,
  textePaquet,
  ETIQUETTE_CHUTE_PX,
  ETIQUETTE_IMPACT,
  ETIQUETTE_POINTE,
  EtiquetteSurtitre,
  FLECHE_TOUCHE,
  Fleche,
  Fleches,
  TAMPON_CLAQUE,
  TamponEncre,
  boiteEtiquette,
  HookKaraoke,
  PastilleSerie,
  afficheMot,
  creerSousTitres,
  derniereImageHook,
  largeursHook,
  sortieHook,
  aUnAccent,
  haloSombre,
  traitEncre,
  traitImage,
  traitPanneau,
  BANDE_SOUS_TITRES,
  COULEURS,
  CX_UTILE,
  Interrogation,
  LignePointillee,
  SAFE,
  clamp,
  clamp01,
  coinsPixel,
} from '../../wombat/habillage/index';
export type {
  EtiquetteFlecheProps,
  EtiquetteSurtitreProps,
  FlecheProps,
  FlechesProps,
  HookKaraokeProps,
  InterrogationProps,
  LigneHook,
  LignePointilleeProps,
  MinutageSousTitres,
  MotHook,
  Paquet,
  PastilleSerieProps,
  PointEcran,
  ReglagesSousTitres,
  RenduSousTitres,
  SousTitresCrees,
  TamponEncreProps,
  Trait,
} from '../../wombat/habillage/index';
