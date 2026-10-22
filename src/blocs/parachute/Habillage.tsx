import React from 'react';
import { AbsoluteFill } from 'remotion';
import { FIN_MARQUE, FPS, H, SHOTS, VOIX, W, ligne, motDe } from './timing';
import { Filigrane, visibiliteFiligrane } from '../marque';
import { HookKaraoke, PastilleSerie, SERIE_ANIMAUX, derniereImageHook, largeursHook, sortieHook } from './habillage/entete';
import type { LigneHook } from './habillage/entete';
import { creerSousTitres } from './habillage/sousTitres';

// Calque 2D GLOBAL de la vidéo « les castors parachutés » (posé par l'assemblage par-dessus les chapitres) :
//  1) le HOOK pendant S01 : « 1948 : / DES CASTORS / EN PARACHUTE » en très gros (y ≈ 300-665), complet et lisible
//     dès l'image 0 sans le son, surlignage karaoké calé sur les mots de L01, effacé à la coupe S01 → S02 ;
//  2) la pastille de série « ANIMAUX » en haut à gauche ;
//  3) les sous-titres mot par mot de L02 à L11 (bande y ≈ 1180-1420) et, pendant le hook, seulement ce que le hook
//     ne dit pas : « L'IDAHO » puis « DEPUIS UN AVION » ;
//  4) le filigrane de la chaîne, en haut à droite, à partir de S02 (jamais pendant le hook).
// À partir de FIN_MARQUE.from le calque ne dessine RIEN : la fin de marque est seule à l'écran.
// Les calques qui suivent la 3D (tampons, compteurs, étiquettes, flèches) sont dans ./habillage (index.ts) et posés
// par les chapitres. Tout est une fonction pure de f ; aucun numéro d'image en dur.

const L01 = ligne('L01');

// ---------------------------------------------------------------------------------------------
// 1) HOOK
// ---------------------------------------------------------------------------------------------

/** Avance (images) du surlignage sur le minutage de voix.json (l'alignement ElevenLabs retarde d'environ 2 images). */
export const AVANCE_MOT = 2;
const dit = (fragment: string) => motDe('L01', fragment) - AVANCE_MOT;

/** Les trois lignes du hook. La voix dit « parachuté » AVANT « des castors » : chaque mot s'allume quand il est dit. */
const HOOK: LigneHook[] = [
  { mots: [{ texte: '1948', allume: dit('1948') }, { texte: ':', allume: dit('1948') }], px: 17, rot: -2 },
  { mots: [{ texte: 'DES', allume: dit('des') }, { texte: 'CASTORS', allume: dit('castors') }], px: 11, rot: 1 },
  { mots: [{ texte: 'EN', allume: dit('parachuté') }, { texte: 'PARACHUTE', allume: dit('parachuté') }], px: 10, rot: -2, cle: true },
];
/** Haut du bloc du hook (il occupe y ≈ 300-665). */
export const HOOK_HAUT = 300;
/** Début de la sortie en cascade, et dernière image où le hook est visible (contrôle : < SHOTS.S01.to). */
export const HOOK_SORTIE = sortieHook(HOOK.length, SHOTS.S01.to, L01.to);
export const HOOK_DERNIERE_IMAGE = derniereImageHook(HOOK.length, HOOK_SORTIE);
/** Plus aucun mot du hook n'est allumé quand la voix passe à « depuis un avion » (le sous-titre prend le relais). */
export const HOOK_ETEINT = dit('depuis');
/** Largeur (px) de chaque ligne du hook (contrôle : toutes < 884). */
export const HOOK_LARGEURS = largeursHook(HOOK);
/** Images où chaque mot du hook s'allume (karaoké). */
export const HOOK_ALLUMAGES = HOOK.flatMap((l) => l.mots).map((m) => ({ texte: m.texte, image: m.allume as number }));
/**
 * Image du choc de S01 qui fait sursauter le hook et la pastille. Défaut : le tampon « 1948 » qui claque sur le mot ;
 * le chapitre C1 peut imposer la sienne (prop `impact`).
 */
export const IMPACT_HOOK_DEFAUT = motDe('L01', '1948');

// ---------------------------------------------------------------------------------------------
// 3) SOUS-TITRES
// ---------------------------------------------------------------------------------------------

/**
 * Découpage éditorial (un élément = un paquet ; « / » = second rang). Mots de `affiche` (voix.json), dans l'ordre.
 * L01 est PARTIELLE : seulement ce que le hook n'écrit pas.
 */
export const DECOUPE: Record<string, string[]> = {
  L01: ["l'Idaho", 'depuis un avion.'],
  L02: ['76 castors,', 'lâchés / en pleine montagne.'],
  L03: ['Pourquoi ?', 'Près des maisons,', 'ils inondaient tout.'],
  L04: ['Il fallait / les emmener loin,', 'là où aucune / route ne va.'],
  L05: ['À dos de mule ?', 'Les castors / surchauffaient,', 'les mules / paniquaient.'],
  L06: ['Mais des / parachutes', 'de la guerre,', 'il en restait plein.'],
  L07: ['Un garde invente', "une caisse / qui s'ouvre", 'toute seule', 'au sol.'],
  L08: ['Son testeur :', 'un vieux castor,', 'Geronimo,', 'largué encore', 'et encore.'],
  L09: ['À la fin,', 'il retournait / tout seul', 'dans sa caisse.'],
  L10: ['Bilan :', 'un seul castor / perdu', 'sur 76.'],
  L11: ['Et Geronimo ?', 'Premier à sauter', 'pour de bon,', 'avec trois / femelles.'],
};
const SOUS = creerSousTitres({ fps: FPS, voix: VOIX, plans: Object.values(SHOTS), fin: FIN_MARQUE.from }, { decoupe: DECOUPE, partielles: ['L01'] });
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
  /** image du choc de S01 (défaut IMPACT_HOOK_DEFAUT) : le hook et la pastille sursautent */
  impact?: number;
  /** false = ne pas dessiner le filigrane de la chaîne (défaut true : l'assemblage n'a RIEN à poser) */
  filigrane?: boolean;
  /** intervalles [de, à] (images globales) où un visage traverse la zone du filigrane : il s'éclipse (défaut : aucun) */
  eclipses?: [number, number][];
  /** false = sans les sous-titres (défaut true) */
  sousTitres?: boolean;
  /** false = sans les deux paquets de L01 (« L'IDAHO », « DEPUIS UN AVION ») pendant le hook (défaut true) */
  sousTitreAccroche?: boolean;
};

const SANS_ECLIPSE: [number, number][] = [];

export const Habillage: React.FC<HabillageProps> = ({ f, impact = IMPACT_HOOK_DEFAUT, filigrane = true, eclipses = SANS_ECLIPSE, sousTitres = true, sousTitreAccroche = true }) => {
  // fin de marque : plus rien (ni pastille, ni filigrane, ni sous-titre) — coupe franche avec le plan S11
  if (f >= HABILLAGE_FIN) return null;
  return (
    <AbsoluteFill style={{ pointerEvents: 'none', width: W, height: H }}>
      {sousTitres ? <SOUS.SousTitres f={f} accroche={sousTitreAccroche} /> : null}
      <HookKaraoke f={f} lignes={HOOK} sortie={HOOK_SORTIE} coupe={SHOTS.S01.to} impact={impact} eteint={HOOK_ETEINT} haut={HOOK_HAUT} />
      <PastilleSerie f={f} {...SERIE_ANIMAUX} impact={impact} range={PASTILLE_RANGE} />
      {filigrane ? <Filigrane f={f} visible={visibiliteFiligrane(f, FILIGRANE_DEBUT, HABILLAGE_FIN, eclipses)} /> : null}
    </AbsoluteFill>
  );
};

// Les calques des chapitres vivent dans ./habillage ; les noms imposés par le contrat sont aussi réexportés d'ici.
export { CompteurCastors, CompteurEssais, EtiquetteSurtitre, Fleche, Fleches, TEXTES, TamponAnnee, TamponEncre, TamponSurplus } from './habillage/index';
export type { CompteurCastorsProps, CompteurEssaisProps, EtiquetteSurtitreProps, FlecheProps, FlechesProps, TamponEncreProps } from './habillage/index';
