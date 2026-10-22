// Habillage 2D de la vidéo « et si on creusait un trou à travers la Terre ? » : LE fichier à importer dans un chapitre.
//   import { CompteurVitesse, LigneKm, TEXTES, ETIQUETTE_IMPACT } from '../habillage/index';  // « /index » OBLIGATOIRE : sous Windows « ../habillage » désigne Habillage.tsx
// Notice : src/blocs/notices/habillage.md (section « Vidéo 6 »).

export { TEXTES } from './textes';

// ——— réglages et compteur neuf (vidéo 6) ———
export { COMPTEUR_VITESSE_POS, CompteurVitesse, EtiquettePoids, EtiquetteRecord, EtiquetteTemperature, ICONE_QUESTION, LigneKm, Pastille42, SERIE_ET_SI, boiteCompteurVitesse, boiteLigneKm, milliers } from './calques';
export type { CompteurVitesseProps, EtiquettePoidsProps, EtiquetteTexteProps, LigneKmProps } from './calques';
// lettrage de la vidéo 5 + « / » et « … » (à utiliser pour tout texte neuf)
export { Lettres, aUnSigneTunnel, largeurLettres, pxQuiTient, unites } from './texte';
export type { LettresProps } from './texte';

// ——— repris tels quels des vidéos 3, 4 et 5 (non modifiés) ———
// Attention : EtiquetteSurtitre, EtiquetteLieu, TamponEncre, PastilleSerie et les sous-titres n'écrivent ni « / » ni « … ».
export {
  EtiquetteLieu,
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
} from '../../pont/habillage/index';
export type {
  EtiquetteFlecheProps,
  EtiquetteLieuProps,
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
} from '../../pont/habillage/index';
