// Habillage 2D de la vidéo « castors parachutés » : LE fichier à importer dans un chapitre.
//   import { CompteurCastors, EtiquetteSurtitre, TEXTES, ETIQUETTE_IMPACT } from '../habillage/index';  // « /index » OBLIGATOIRE : sous Windows « ../habillage » désigne Habillage.tsx
// Notice : src/blocs/notices/habillage.md (section « Vidéo 3 »).

/** Les textes EXACTS de la vidéo (storyboard) : ne jamais les retaper. Le « c » minuscule de « McCALL » est voulu. */
export const TEXTES = {
  hook: ['1948 :', 'DES CASTORS', 'EN PARACHUTE'],
  serie: 'ANIMAUX',
  S01: { annee: '1948' },
  S02: { total: 76 },
  S03: { texte: 'McCALL, IDAHO' },
  S04: { texte: 'AUCUNE ROUTE' },
  S06: { texte: 'SURPLUS · 1945' },
  S07: { lignes: ["S'OUVRE À", "L'ATTERRISSAGE"] },
  S08: { nom: 'GERONIMO', essai: 'ESSAI N°' },
  S10: { texte: '75 SUR 76', surtitre: 'ARRIVÉS VIVANTS' },
} as const;

// ——— neufs (vidéo 3) ———
export {
  COMPTEUR_CASTORS_POS,
  COMPTEUR_ESSAIS_POS,
  CompteurCastors,
  CompteurEssais,
  ETIQUETTE_CHUTE_PX,
  ETIQUETTE_IMPACT,
  ETIQUETTE_POINTE,
  EtiquetteSurtitre,
  FLECHE_TOUCHE,
  Fleche,
  Fleches,
  TAMPON_ANNEE_POS,
  TAMPON_CLAQUE,
  TAMPON_SURPLUS_POS,
  TamponAnnee,
  TamponEncre,
  TamponSurplus,
  boiteCompteurEssais,
  boiteEtiquette,
  valeurCastors,
} from './calques';
export type { CompteurCastorsProps, CompteurEssaisProps, EtiquetteSurtitreProps, FlecheProps, FlechesProps, TamponEncreProps, TamponFixeProps } from './calques';

// ——— briques paramétrées (réutilisables telles quelles par la vidéo suivante) ———
export { creerSousTitres, afficheMot } from './sousTitres';
export type { MinutageSousTitres, Paquet, ReglagesSousTitres, SousTitresCrees } from './sousTitres';
export { HookKaraoke, ICONE_PATTE, PastilleSerie, SERIE_ANIMAUX, derniereImageHook, largeursHook, sortieHook } from './entete';
export type { HookKaraokeProps, LigneHook, MotHook, PastilleSerieProps } from './entete';
export { Lettres, aUnAccent, haloSombre, largeurLettres, pxQuiTient, traitEncre, traitImage, traitPanneau, unites } from './texte';
export type { LettresProps, Trait } from './texte';

// ——— repris de la vidéo 2 (src/blocs/pyramide/habillage/ui.tsx, non modifié) ———
// Attention : ces calques écrivent avec le lettrage de la vidéo 2, qui ne connaît ni « Â Ù Û ° » ni le petit « c »
// (ils deviennent « ? ») : pour un texte qui en contient, utiliser EtiquetteSurtitre / TamponEncre ci-dessus.
export {
  BANDE_SOUS_TITRES,
  COULEURS,
  CX_UTILE,
  ETIQUETTE_CHUTE,
  EtiquettePosee,
  Interrogation,
  LignePointillee,
  SAFE,
  TAMPON_CHUTE,
  TamponTexte,
  boiteEtiquettePosee,
  clamp,
  clamp01,
  coinsPixel,
} from '../../pyramide/habillage/ui';
export type { EtiquettePoseeProps, InterrogationProps, LignePointilleeProps, PointEcran, TamponTexteProps } from '../../pyramide/habillage/ui';
