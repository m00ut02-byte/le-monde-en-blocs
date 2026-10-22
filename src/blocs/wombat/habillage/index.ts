// Habillage 2D de la vidéo « le wombat et ses cubes » : LE fichier à importer dans un chapitre.
//   import { CompteurCubes, EtiquetteSurtitre, TEXTES, ETIQUETTE_IMPACT } from '../habillage/index';  // « /index » OBLIGATOIRE : sous Windows « ../habillage » désigne Habillage.tsx
// Notice : src/blocs/notices/habillage.md (section « Vidéo 4 »).

/** Les textes EXACTS de la vidéo (storyboard) : ne jamais les retaper. */
export const TEXTES = {
  /** trois lignes à l'écran : « CET ANIMAL » / « FAIT DES » / « CUBES » */
  hook: ['CET ANIMAL', 'FAIT DES', 'CUBES'],
  serie: 'ANIMAUX',
  S02: { regle: '2 CM', total: 100, mention: 'PAR JOUR' },
  S03: { pierre: 'PIERRE', souche: 'SOUCHE' },
  /** `lignes` : la version sur deux rangs, qui tient dans une demi-image (S04 est coupé en deux) */
  S04: { texte: 'NE ROULE PAS', lignes: ['NE ROULE', 'PAS'] },
  S06: { texte: 'SORTIE CARRÉE ?', tampon: 'RATÉ' },
  S07: { texte: '10 MÈTRES' },
  S08: { dur: 'DUR', souple: 'SOUPLE' },
  /** `texte` n'est écrit que par EtiquetteFleche (la flèche n'existe pas dans le lettrage de la vidéo 3) */
  S09: { gauche: 'CONTRACTION', droite: 'COIN', texte: 'CONTRACTION → COIN' },
} as const;

// ——— neufs (vidéo 4) ———
export {
  COMPTEUR_CUBES_POS,
  CompteurCubes,
  ETIQUETTE_FLECHE_IMPACT,
  EtiquetteFleche,
  GrandInterrogation,
  ICONE_CUBE,
  LigneMetres,
  REGLE_POSEE,
  RegleCm,
  SEPARATEUR_CLAQUE,
  SeparateurMoities,
  TamponRate,
  boiteCompteurCubes,
  boiteEtiquetteFleche,
} from './calques';
export type { CompteurCubesProps, EtiquetteFlecheProps, LigneMetresProps, RegleCmProps, SeparateurMoitiesProps, TamponRateProps } from './calques';
export { creerRenduSousTitres, textePaquet } from './sousTitres';
export type { RenduSousTitres } from './sousTitres';
// lettrage de la vidéo 3 + « Ç » et « → » (à utiliser pour tout texte neuf)
export { Lettres, aUnSigneWombat, largeurLettres, pxQuiTient, unites } from './texte';
export type { LettresProps } from './texte';

// ——— repris tels quels de la vidéo 3 (src/blocs/parachute/habillage, non modifié) ———
// Attention : ces calques écrivent avec le lettrage de la vidéo 3, qui ne connaît ni « Ç » ni « → ».
export {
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
  // briques paramétrées par le minutage
  HookKaraoke,
  ICONE_PATTE,
  PastilleSerie,
  SERIE_ANIMAUX,
  afficheMot,
  creerSousTitres,
  derniereImageHook,
  largeursHook,
  sortieHook,
  // traits et aides
  aUnAccent,
  haloSombre,
  traitEncre,
  traitImage,
  traitPanneau,
  // repris des vidéos 1 et 2
  BANDE_SOUS_TITRES,
  COULEURS,
  CX_UTILE,
  Interrogation,
  LignePointillee,
  SAFE,
  clamp,
  clamp01,
  coinsPixel,
} from '../../parachute/habillage/index';
export type {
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
  SousTitresCrees,
  TamponEncreProps,
  Trait,
} from '../../parachute/habillage/index';
