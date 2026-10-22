import { E, kf } from '../../../../anim/motion';
import { motAt, SHOTS } from '../../timing';

// Minutage du chapitre C3 (plans S06 et S07), en images GLOBALES.
// Tout est dérivé de SHOTS et des mots de la voix (motAt) : aucun numéro d'image en dur.
//
// Mots utiles (index dans la phrase) :
//  L05 « Il(0) est(1) perdu(2) au(3) fond(4) du(5) parc(6) Wood(7) Buffalo,(8) sans(9) route(10) ni(11) sentier.(12) »
//  L06 « Pour(0) le(1) bâtir :(2) des(3) branches,(4) de(5) la(6) boue…(7) et(8) des(9) dents(10) orange,(11) durcies(12) au(13) fer.(14) »

const S06 = SHOTS.S06;
const S07 = SHOTS.S07;

/** Interpolation linéaire par morceaux (remappage du temps d'une action). */
export const lineaire = (f: number, cles: [number, number][]) => kf(f, cles.map(([a, b]) => [a, b, E.linear] as [number, number, typeof E.linear]));

// ——— S06 : la maquette du Canada, puis la forêt ———
// Voix ElevenLabs (mesurée à l'enveloppe du signal, images globales pour L05.from = 339) :
//   « Il est perdu au fond du parc » 341 → 381 · « Wood Buffalo » 383 → 405 · silence 406 → 413 ·
//   « sans route ni sentier » 413 → 452. Le fondu maquette → forêt tient donc dans le silence.
export const S06_DEBUT = S06.from;
export const S06_FIN = S06.to;
/** L'Alberta sort de la maquette (anticipation + rebond) dès « Il est », et reste levée (le repère monte avec elle). */
export const ALBERTA_MONTE = motAt('L05', 0) - 4;
/** Contour du parc : apparaît sur « au fond du parc ». */
export const PARC_DEBUT = motAt('L05', 3);
export const PARC_PLEIN = motAt('L05', 6);
/** Le repère tombe : son impact (debut + 9, voir geo/Repere.tsx) tombe sur « parc ». */
export const REPERE_IMPACT = motAt('L05', 6) + 2;
export const REPERE_DEBUT = REPERE_IMPACT - 9;
/**
 * Étiquette « PARC NATIONAL / WOOD BUFFALO » : le point pulse dès que le repère a touché le sol, le trait se
 * trace, le panneau éclot (debut + 6 → + 11) pile sur « Wood » : il reste lisible pendant tout « Wood Buffalo ».
 */
export const ETIQUETTE_DEBUT = Math.max(REPERE_IMPACT + 1, motAt('L05', 7) - 7);
/** Fondu maquette → vraie forêt : dans le silence entre « Buffalo, » et « sans » ; la forêt est nette sur « sans ». */
export const FONDU_DEBUT = motAt('L05', 9) - 7;
export const FONDU_FIN = motAt('L05', 9) + 2;
/** Plongée finale vers la forêt de la maquette (départ lent : le panneau reste lisible jusqu'à la fin de « Buffalo »). */
export const PLONGEE_DEBUT = FONDU_DEBUT - 9;
/** L'étiquette sort (8 images) avec la maquette, pendant le fondu. */
export const ETIQUETTE_FIN = FONDU_DEBUT - 1;

// ——— S07 : la construction (plans courts calés sur les mots) ———
// Voix (enveloppe du signal, L06.from = 462) : « Pour le bâtir : » 463 → 485 · souffle 486 ·
//   « des branches, » 488 → 508 · « de la boue… » 509 → 526 · silence 526 → 531 ·
//   « et des dents » 532 → 544 · « orange, » 546 → 564 · « durcies au » 565 → 580 · « fer. » 581 → 590.
// L'alignement ElevenLabs annonce l'attaque d'un groupe 2 à 4 images trop tard : les coupes sont posées
// 2 images AVANT le mot (motAt − 2), les impacts dans les silences.
export const S07_DEBUT = S07.from;
export const S07_FIN = S07.to;

/** chuteA de l'action 'ronge' (image LOCALE de l'action où l'arbre bascule). */
export const RONGE_CHUTE = 30;
/**
 * « Pour le bâtir : » = l'arbre abattu. Il ronge déjà quand on coupe dessus (1re morsure sur la coupe),
 * le tronc craque sur « Pour », l'arbre tombe pendant « le bâtir » et touche le sol dans le souffle
 * qui précède « des » (l'impact ne couvre aucun mot). Du craquement à l'impact, l'action est jouée ×1,5.
 */
export const RONGE_CRAC_G = motAt('L06', 0);
export const RONGE_IMPACT_G = motAt('L06', 3) - 6;
/** Image globale où l'arbre commence à basculer (local RONGE_CHUTE). */
export const RONGE_CHUTE_G = RONGE_CRAC_G + Math.round((RONGE_IMPACT_G - RONGE_CRAC_G) / 3);
export const tempsRonge = (f: number) =>
  lineaire(f, [
    [S07.from, RONGE_CHUTE - 10 - (RONGE_CRAC_G - S07.from)],
    [RONGE_CRAC_G, RONGE_CHUTE - 10],
    [RONGE_CHUTE_G, RONGE_CHUTE],
    [RONGE_IMPACT_G, RONGE_CHUTE + 20],
    [RONGE_IMPACT_G + 200, RONGE_CHUTE + 220],
  ]);

/**
 * Coupes de S07 : A1 gros plan qui ronge → A2 large (chute) → B branches → C boue → D dents.
 * Chaque matière est à l'image quand son mot est dit : B sur « des branches, », C sur « de la boue… »,
 * D pendant « des » (les dents sortent sur « dents »).
 */
export const COUPE_A2 = RONGE_CRAC_G + 4;
export const COUPE_B = motAt('L06', 3) - 2;
export const COUPE_C = motAt('L06', 5);
export const COUPE_D = motAt('L06', 10) - 2;

/** 'porteBranche' : départ (image globale) — il est déjà lancé quand on coupe dessus. */
export const BRANCHE_DEPART = COUPE_B - 6;
/**
 * 'tasseBoue' : le 1er coup de patte (TASSE_BOUE_COUPS[0] = 6) tombe sur « boue », le 2e à la fin du mot,
 * la claque de queue (20) dans le silence qui suit. À la coupe, il sort de la claque précédente (boue en l'air).
 */
export const BOUE_DEPART = motAt('L06', 7) + 1 - 6;

/** Étincelle sur les dents (MONTRE_DENTS.etincelle) : part 2 images avant « fer », en pleine taille sur la voyelle. */
export const DENTS_ETINCELLE_G = motAt('L06', 14) - 2;
/**
 * Temps local de 'montreDents' (MONTRE_DENTS : sourire 8, reflet 14 → 30, étincelle 30) :
 * sourire sur « dents », le reflet métallique balaie pendant « orange, durcies au », l'étincelle éclate sur « fer ».
 */
export const tempsDents = (f: number) =>
  lineaire(f, [
    [COUPE_D, 6],
    [motAt('L06', 10), 8],
    [motAt('L06', 11), 14],
    [DENTS_ETINCELLE_G, 30],
    [DENTS_ETINCELLE_G + 60, 90],
  ]);
/** Étiquette « DENTS / FER » : le point pulse juste avant « durcies », le panneau éclot pendant le mot, lisible sur « fer ». */
export const FER_DEBUT = motAt('L06', 12) - 3;
