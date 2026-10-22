import React from 'react';
import { AbsoluteFill } from 'remotion';
import { FIN_MARQUE, FPS, H, SHOTS, VOIX, W, ligne, motDe } from './timing';
import { Filigrane, visibiliteFiligrane } from '../marque';
import { HookKaraoke, PastilleSerie, SERIE_ANIMAUX, TEXTES, creerRenduSousTitres, creerSousTitres, derniereImageHook, largeursHook, sortieHook } from './habillage/index';
import type { LigneHook } from './habillage/index';

// Calque 2D GLOBAL de la vidéo « le wombat et ses cubes » (posé par l'assemblage par-dessus les chapitres) :
//  1) le HOOK pendant S01 : « CET ANIMAL / FAIT DES / CUBES » en très gros (y ≈ 300-705), complet et lisible dès
//     l'image 0 sans le son. Il ne reprend pas la voix mot à mot : « CET ANIMAL » s'allume quand la voix dit
//     « wombat », « FAIT » sur « fait », « DES » + « CUBES » sur « cubes » ; effacé à la coupe S01 → S02 ;
//  2) la pastille de série « ANIMAUX » en haut à gauche ;
//  3) les sous-titres mot par mot de L01 à L11 (bande y ≈ 1215-1390) : L01 est sous-titrée EN ENTIER, le hook ne
//     disant pas la phrase ;
//  4) le filigrane de la chaîne, en haut à droite, à partir de S02 (jamais pendant le hook).
// À partir de FIN_MARQUE.from le calque ne dessine RIEN : la fin de marque est seule à l'écran.
// Tout vient de la vidéo 3 (src/blocs/parachute/habillage, non modifié) : seuls les réglages sont ici.
// Les calques qui suivent la 3D (compteur, règle, ligne de mesure, étiquettes, tampon) sont dans ./habillage (index.ts)
// et posés par les chapitres. Tout est une fonction pure de f ; aucun numéro d'image en dur.

const L01 = ligne('L01');

// ---------------------------------------------------------------------------------------------
// 1) HOOK
// ---------------------------------------------------------------------------------------------

/** Avance (images) du surlignage sur le minutage de voix.json (l'alignement ElevenLabs retarde d'environ 2 images). */
export const AVANCE_MOT = 2;
const dit = (fragment: string) => Math.max(0, motDe('L01', fragment) - AVANCE_MOT);

const [H1, H2, H3] = TEXTES.hook.map((l) => l.split(' '));
/** Les trois lignes du hook : le mot « CUBES », seul et en jaune, fait presque toute la largeur. */
const HOOK: LigneHook[] = [
  { mots: H1.map((texte) => ({ texte, allume: dit('wombat') })), px: 12, rot: -2 },
  { mots: [{ texte: H2[0], allume: dit('fait') }, { texte: H2[1], allume: dit('cubes') }], px: 11, rot: 1 },
  { mots: H3.map((texte) => ({ texte, allume: dit('cubes') })), px: 20, rot: -2, cle: true },
];
/** Haut du bloc du hook (il occupe y ≈ 300-705). */
export const HOOK_HAUT = 300;
/** Début de la sortie en cascade, et dernière image où le hook est visible (contrôle : < SHOTS.S01.to). */
export const HOOK_SORTIE = sortieHook(HOOK.length, SHOTS.S01.to, L01.to);
export const HOOK_DERNIERE_IMAGE = derniereImageHook(HOOK.length, HOOK_SORTIE);
/** Largeur (px) de chaque ligne du hook (contrôle : toutes < 884). */
export const HOOK_LARGEURS = largeursHook(HOOK);
/** Images où chaque mot du hook s'allume. */
export const HOOK_ALLUMAGES = HOOK.flatMap((l) => l.mots).map((m) => ({ texte: m.texte, image: m.allume as number }));
/**
 * Image du choc de S01 qui fait sursauter le hook et la pastille. Défaut : le « pop » du quatrième cube, sur le mot
 * « cubes » ; le chapitre C1 peut imposer la sienne (prop `impact`).
 */
export const IMPACT_HOOK_DEFAUT = motDe('L01', 'cubes');

// ---------------------------------------------------------------------------------------------
// 3) SOUS-TITRES
// ---------------------------------------------------------------------------------------------

/**
 * Découpage éditorial (un élément = un paquet ; « / » = second rang). Mots de `mots` (voix.json), dans l'ordre :
 * une ponctuation isolée fait partie de son mot (« cubes : », « rond ? »). La voix est rapide : presque tous les
 * paquets sont sur deux rangs, pour rester au moins une demi-seconde à l'écran.
 */
export const DECOUPE: Record<string, string[]> = {
  L01: ['Le wombat', 'est le seul / animal au monde', 'qui fait / des crottes', 'en cubes.'],
  L02: ['De vrais cubes :', 'près de 100', 'par jour.'],
  L03: ['Il les pose / en hauteur,', 'sur des pierres / et des souches.'],
  L04: ['Sans doute / pour marquer', 'son territoire :', 'un cube,', 'ça ne roule pas.'],
  L05: ['Mais comment / fabriquer', 'des coins', 'avec un / tuyau rond ?'],
  L06: ['On a longtemps / cru à une', 'sortie carrée.', 'Raté :', 'elle est ronde.'],
  L07: ['Le secret', 'est dans / son intestin :', '10 mètres / de long.'],
  L08: ['Vers la fin,', 'ses parois / sont dures ici,', 'souples là.'],
  L09: ['À chaque / contraction,', 'les zones dures', 'sculptent / les coins.'],
  L10: ['La découverte / a reçu un prix :', 'celui de / la science', 'qui fait rire,', 'puis réfléchir.'],
  L11: ['Dans la nature / aussi,', "quelqu'un / fabrique", 'des blocs.'],
};
const SOUS = creerSousTitres({ fps: FPS, voix: VOIX, plans: Object.values(SHOTS), fin: FIN_MARQUE.from }, { decoupe: DECOUPE });
/** Le dessin des sous-titres est celui de la vidéo 3, refait avec le lettrage qui connaît « Ç » (« A REÇU », « ÇA »). */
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
  /** image du choc de S01 (défaut IMPACT_HOOK_DEFAUT : le « pop » sur « cubes ») : le hook et la pastille sursautent */
  impact?: number;
  /** false = ne pas dessiner le filigrane de la chaîne (défaut true : l'assemblage n'a RIEN à poser) */
  filigrane?: boolean;
  /** intervalles [de, à] (images globales) où un visage traverse la zone du filigrane : il s'éclipse (défaut : aucun) */
  eclipses?: [number, number][];
  /** false = sans les sous-titres (défaut true) */
  sousTitres?: boolean;
};

const SANS_ECLIPSE: [number, number][] = [];

export const Habillage: React.FC<HabillageProps> = ({ f, impact = IMPACT_HOOK_DEFAUT, filigrane = true, eclipses = SANS_ECLIPSE, sousTitres = true }) => {
  // fin de marque : plus rien (ni pastille, ni filigrane, ni sous-titre) — coupe franche avec le plan S11
  if (f >= HABILLAGE_FIN) return null;
  return (
    <AbsoluteFill style={{ pointerEvents: 'none', width: W, height: H }}>
      {sousTitres ? <SousTitres f={f} /> : null}
      <HookKaraoke f={f} lignes={HOOK} sortie={HOOK_SORTIE} coupe={SHOTS.S01.to} impact={impact} haut={HOOK_HAUT} />
      <PastilleSerie f={f} {...SERIE_ANIMAUX} impact={impact} range={PASTILLE_RANGE} />
      {filigrane ? <Filigrane f={f} visible={visibiliteFiligrane(f, FILIGRANE_DEBUT, HABILLAGE_FIN, eclipses)} /> : null}
    </AbsoluteFill>
  );
};

// Les calques des chapitres vivent dans ./habillage ; les noms imposés par le contrat sont aussi réexportés d'ici.
export { CompteurCubes, EtiquetteFleche, EtiquetteSurtitre, Fleche, Fleches, GrandInterrogation, LigneMetres, RegleCm, SeparateurMoities, TEXTES, TamponEncre, TamponRate } from './habillage/index';
export type { CompteurCubesProps, EtiquetteFlecheProps, EtiquetteSurtitreProps, FlecheProps, FlechesProps, LigneMetresProps, RegleCmProps, SeparateurMoitiesProps, TamponRateProps } from './habillage/index';
