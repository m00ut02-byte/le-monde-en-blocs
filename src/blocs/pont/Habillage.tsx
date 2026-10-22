import React from 'react';
import { AbsoluteFill } from 'remotion';
import { FIN_MARQUE, FPS, H, SHOTS, VOIX, W, ligne, motAt, motDe } from './timing';
import { Filigrane, visibiliteFiligrane } from '../marque';
import { HookKaraoke, PastilleSerie, SERIE_CHANTIERS, TEXTES, creerRenduSousTitres, creerSousTitres, derniereImageHook, largeursHook, sortieHook } from './habillage/index';
import type { LigneHook } from './habillage/index';

// Calque 2D GLOBAL de la vidéo « le pont de Londres déménagé dans le désert » (posé par l'assemblage par-dessus les
// chapitres) :
//  1) le HOOK pendant S01 : « IL A ACHETÉ / LE PONT / DE LONDRES » en très gros (y ≈ 300-710), complet et lisible dès
//     l'image 0 sans le son ; « LE PONT » est le mot-clé jaune (presque toute la largeur). Karaoké sur la fin de L01 :
//     chaque mot s'allume quand la voix le dit (« a », « acheté », « le », « pont », « de », « Londres ») ; effacé à
//     la coupe S01 → S02 ;
//  2) la pastille de série « CHANTIERS » (orange, celle de la vidéo 2) en haut à gauche ;
//  3) les sous-titres mot par mot de L01 à L11 (bande y ≈ 1215-1390). Pour L01, seuls « EN 1968, » et « UN AMÉRICAIN »
//     sont sous-titrés : la suite de la phrase est exactement le hook, qui prend le relais en karaoké ;
//  4) le filigrane de la chaîne, en haut à droite, à partir de S02 (jamais pendant le hook).
// À partir de FIN_MARQUE.from le calque ne dessine RIEN : la fin de marque est seule à l'écran.
// Tout vient des vidéos 3 et 4 (src/blocs/parachute/habillage, src/blocs/wombat/habillage, non modifiés) : seuls les
// réglages sont ici. Les calques qui suivent la 3D sont dans ./habillage (index.ts) et posés par les chapitres.
// Tout est une fonction pure de f ; aucun numéro d'image en dur.

const L01 = ligne('L01');

// ---------------------------------------------------------------------------------------------
// 1) HOOK
// ---------------------------------------------------------------------------------------------

/** Avance (images) du surlignage sur le minutage de voix.json (l'alignement ElevenLabs retarde d'environ 2 images). */
export const AVANCE_MOT = 2;
/** Image où la voix dit le mot EXACT `mot` de L01 (« a » ne doit pas trouver « Américain »). */
const dit = (mot: string) => {
  const i = L01.mots.findIndex((m) => m.mot.replace(/[.,;:!?…]+$/, '').toLowerCase() === mot);
  if (i < 0) throw new Error(`Hook : mot « ${mot} » introuvable dans L01 (${L01.affiche})`);
  return Math.max(0, motAt('L01', i) - AVANCE_MOT);
};

const [H1, H2, H3] = TEXTES.hook.map((l) => l.split(' '));
/** Les trois lignes du hook : « LE PONT », en jaune, fait presque toute la largeur. */
const HOOK: LigneHook[] = [
  // « IL » + « A » s'allument ensemble sur « a », puis « ACHETÉ »
  { mots: [{ texte: H1[0], allume: dit('a') }, { texte: H1[1], allume: dit('a') }, { texte: H1[2], allume: dit('acheté') }], px: 11, rot: -2 },
  { mots: [{ texte: H2[0], allume: dit('le') }, { texte: H2[1], allume: dit('pont') }], px: 19, rot: 1, cle: true },
  { mots: [{ texte: H3[0], allume: dit('de') }, { texte: H3[1], allume: dit('londres') }], px: 12.5, rot: -1.5 },
];
/** Haut du bloc du hook (il occupe y ≈ 300-710 ; l'accent de « ACHETÉ » monte à y ≈ 270). */
export const HOOK_HAUT = 300;
/** Début de la sortie en cascade, et dernière image où le hook est visible (contrôle : < SHOTS.S01.to). */
export const HOOK_SORTIE = sortieHook(HOOK.length, SHOTS.S01.to, L01.to);
export const HOOK_DERNIERE_IMAGE = derniereImageHook(HOOK.length, HOOK_SORTIE);
/** Largeur (px) de chaque ligne du hook (contrôle : toutes < 884). */
export const HOOK_LARGEURS = largeursHook(HOOK);
/** Images où chaque mot du hook s'allume. */
export const HOOK_ALLUMAGES = HOOK.flatMap((l) => l.mots).map((m) => ({ texte: m.texte, image: m.allume as number }));
/**
 * Image du choc de S01 qui fait sursauter le hook et la pastille. Défaut : le mot « acheté » (la pancarte « VENDU »
 * se plante) ; le chapitre C1 peut imposer la sienne (prop `impact`).
 */
export const IMPACT_HOOK_DEFAUT = motDe('L01', 'acheté');

// ---------------------------------------------------------------------------------------------
// 3) SOUS-TITRES
// ---------------------------------------------------------------------------------------------

/**
 * Découpage éditorial (un élément = un paquet ; « / » = second rang). Mots de `mots` (voix.json), dans l'ordre :
 * une ponctuation isolée fait partie de son mot (« Tamise : », « mètres ? »). On coupe au sens (jamais après un
 * article), chaque paquet tient au moins 0,6 s ; L01 est PARTIELLE (le hook écrit la suite).
 */
export const DECOUPE: Record<string, string[]> = {
  L01: ['En 1968,', 'un Américain'],
  L02: ["Il s'enfonçait / dans la Tamise :", "la ville l'a / mis en vente."],
  L03: ['Prix : / deux millions', 'et demi / de dollars.'],
  L04: ['Mais comment / emporter un pont', 'de près de / 300 mètres ?'],
  L05: ['En pièces / détachées :', 'dix mille blocs / de granit,', 'chacun / numéroté.'],
  L06: ['Un cargo,', 'le canal / de Panama,', 'puis / des camions.'],
  L07: ['En Arizona,', 'on le remonte', 'bloc par bloc,', 'comme un / puzzle géant.'],
  L08: ['Petit problème :', 'il est en / plein désert.', "Pas une goutte / d'eau dessous."],
  L09: ['Alors on a / creusé un canal,', 'et fait venir', "l'eau / sous le pont."],
  L10: ['Trois ans / plus tard,', 'le pont / de Londres', 'enjambe / un lac', "d'Arizona."],
  L11: ['Un monument, / au fond,', "c'est juste", 'des blocs / bien rangés.'],
};
const SOUS = creerSousTitres({ fps: FPS, voix: VOIX, plans: Object.values(SHOTS), fin: FIN_MARQUE.from }, { decoupe: DECOUPE, partielles: ['L01'] });
/** Dessin de la vidéo 4 : son lettrage connaît « Ç » (« S'ENFONÇAIT »). */
const SousTitres = creerRenduSousTitres(SOUS, { fin: FIN_MARQUE.from });
export const PAQUETS = SOUS.PAQUETS;
export const DECOUPE_SUIVIE = SOUS.DECOUPE_SUIVIE;
export const SOUS_Y = SOUS.Y;
export const AVANCE_PAQUET = SOUS.AVANCE_PAQUET;

// ---------------------------------------------------------------------------------------------
// Composant principal
// ---------------------------------------------------------------------------------------------

/** Le filigrane de la chaîne arrive au début de S02 (jamais pendant le hook : la première seconde est au sujet). */
export const FILIGRANE_DEBUT = SHOTS.S02.from;
/** Première image SANS habillage : la fin de marque est seule à l'écran. */
export const HABILLAGE_FIN = FIN_MARQUE.from;
/** La pastille se range (échelle 0,78) peu après la coupe S01 → S02. */
export const PASTILLE_RANGE = SHOTS.S02.from + 12;

export type HabillageProps = {
  /** image GLOBALE de la vidéo (0 … DURATION − 1) */
  f: number;
  /** image du choc de S01 (défaut IMPACT_HOOK_DEFAUT : le mot « acheté ») : le hook et la pastille sursautent */
  impact?: number;
  /** false = ne pas dessiner le filigrane de la chaîne (défaut true : l'assemblage n'a RIEN à poser) */
  filigrane?: boolean;
  /** intervalles [de, à] (images globales) où un visage traverse la zone du filigrane : il s'éclipse (défaut : aucun) */
  eclipses?: [number, number][];
  /** false = sans les sous-titres (défaut true) */
  sousTitres?: boolean;
  /** false = sans « EN 1968, » / « UN AMÉRICAIN » pendant le hook (défaut true) */
  sousTitreAccroche?: boolean;
};

const SANS_ECLIPSE: [number, number][] = [];

export const Habillage: React.FC<HabillageProps> = ({ f, impact = IMPACT_HOOK_DEFAUT, filigrane = true, eclipses = SANS_ECLIPSE, sousTitres = true, sousTitreAccroche = true }) => {
  // fin de marque : plus rien (ni pastille, ni filigrane, ni sous-titre) — coupe franche avec le plan S11
  if (f >= HABILLAGE_FIN) return null;
  return (
    <AbsoluteFill style={{ pointerEvents: 'none', width: W, height: H }}>
      {sousTitres ? <SousTitres f={f} accroche={sousTitreAccroche} /> : null}
      <HookKaraoke f={f} lignes={HOOK} sortie={HOOK_SORTIE} coupe={SHOTS.S01.to} impact={impact} haut={HOOK_HAUT} />
      <PastilleSerie f={f} {...SERIE_CHANTIERS} impact={impact} range={PASTILLE_RANGE} />
      {filigrane ? <Filigrane f={f} visible={visibiliteFiligrane(f, FILIGRANE_DEBUT, HABILLAGE_FIN, eclipses)} /> : null}
    </AbsoluteFill>
  );
};

// Les calques des chapitres vivent dans ./habillage ; les noms imposés par le contrat sont aussi réexportés d'ici.
export { CompteurBlocs, CompteurDollars, EtiquetteFleche, EtiquetteGoutte, EtiquetteLieu, EtiquetteSurtitre, EtiquetteTrajet, GrandInterrogation, LigneMetres, TEXTES, TamponAnnee, TamponEncre } from './habillage/index';
export type { CompteurBlocsProps, CompteurDollarsProps, EtiquetteFlecheProps, EtiquetteGoutteProps, EtiquetteLieuProps, EtiquetteSurtitreProps, EtiquetteTrajetProps, LigneMetresProps, TamponAnneeProps } from './habillage/index';
