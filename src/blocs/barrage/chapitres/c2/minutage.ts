import { motAt, SHOTS } from '../../timing';
import { POINTE_COUPS, SURPRIS_RETOMBE, SURPRIS_SAUT } from '../../../persos/Humain';

// Minutage du chapitre C2 (images GLOBALES), entièrement dérivé de SHOTS / motAt : aucun numéro en dur.
//
// S04 (L03 « Et pourtant, personne ne le connaissait. »)
//   montée continue depuis la vue de dessus de fin de C1 → le monde rapetisse et se fond dans le globe
//   → la Terre en blocs tourne lentement ; l'épingle du barrage tombe sur « personne », le « ? » sur « connaissait ».
// S05 (L04 « En 2007, un chercheur le repère… sur Google Earth. »)
//   plan large (tampon 2007) → vue subjective de l'écran (le globe virtuel zoome jusqu'au barrage) →
//   contrechamp sur son visage (il scrute, SURSAUTE sur « sur ») → lui et l'écran : il plante son doigt dessus (« Earth »).

// ——— S04 ———
export const S04_DEBUT = SHOTS.S04.from;
export const S04_FIN = SHOTS.S04.to;
/** « personne » (L03, mot 2) : l'épingle touche le globe. */
export const MOT_PERSONNE = motAt('L03', 2);
/** « connaissait » (L03, mot 5) : le « ? » jaillit. */
export const MOT_CONNAISSAIT = motAt('L03', 5);
/** Fondu monde → globe (masque circulaire qui se referme sur le barrage). */
export const FONDU_DEBUT = S04_DEBUT + 5;
export const FONDU_FIN = MOT_PERSONNE - 9;
/** L'épingle (Repere) commence sa chute 9 images avant l'impact : impact pile sur « personne ». */
export const REPERE_IMPACT = MOT_PERSONNE;
export const REPERE_DEBUT = REPERE_IMPACT - 9;
/** Le « ? » (Interrogation) : pop 2 images avant « connaissait », sortie 6 images avant la coupe. */
export const INTERRO_DEBUT = MOT_CONNAISSAIT - 2;
export const INTERRO_FIN = S04_FIN - 7;

// ——— S05 ———
export const S05_DEBUT = SHOTS.S05.from;
export const S05_FIN = SHOTS.S05.to;
/** « 2007 » (L04, mot 1) : le tampon frappe dessus. */
export const MOT_2007 = motAt('L04', 1);
/** Le tampon « 2007 » reste lisible jusqu'à « un chercheur » (L04, mot 2), puis sort en 8 images (bien après la coupe, pas à cheval dessus). */
export const TAMPON_FIN = motAt('L04', 2);
/** « sur » (L04, mot 6) : il sursaute. « Earth » (L04, mot 8) : son doigt touche la vitre. */
export const MOT_SUR = motAt('L04', 6);
export const MOT_EARTH = motAt('L04', 8);
/** Sursaut : le saut (SURPRIS_SAUT) tombe 1 image après le début de « sur ». */
export const SURPRIS_DEBUT = MOT_SUR + 1 - SURPRIS_SAUT;
/** Il pointe : le 1er coup de doigt (POINTE_COUPS[0]) tombe sur « Earth ». */
export const POINTE_DEBUT = MOT_EARTH - POINTE_COUPS[0];
/** Coupes (changement de caméra) : large → écran (vue subjective) → visage (contrechamp) → duo (lui + l'écran). */
export const COUPE_EPAULE = motAt('L04', 2) - 6; // juste avant « un chercheur »
// (revue v4 : la vue de l'écran durait 21 images et le barrage n'y était posé que 7 ; on coupe 4 images plus tard,
// pendant « le », qui désigne le barrage.)
export const COUPE_VISAGE = motAt('L04', 5) - 4; // dans « le », juste avant « repère… »
/**
 * Coupe vers le plan où il montre l'écran : dès qu'il est retombé du sursaut (SURPRIS_RETOMBE),
 * et au plus tard quand son bras part en arrière pour pointer (4 images avant le coup de doigt).
 */
export const COUPE_POINTE = Math.min(SURPRIS_DEBUT + SURPRIS_RETOMBE - 1, MOT_EARTH - 4);
/**
 * Il scrute (petit recul, puis se penche le nez sur l'écran) : la pose met 21 images à arriver penchée au maximum,
 * instant où le sursaut l'interrompt (AVANT que sa main ne monte vers ses lunettes : pas de saut de pose).
 * Elle démarre donc 21 images avant le sursaut, quitte à commencer hors champ, pendant la vue de l'écran.
 */
export const SCRUTE_DEBUT = SURPRIS_DEBUT - 21;
/** Zoom du globe virtuel à l'écran (après le coup d'« Entrée ») et ellipse rouge sur « repère ». */
export const ZOOM_DEBUT = COUPE_EPAULE + 1;
export const ZOOM_FIN = COUPE_VISAGE - 6; // le barrage est posé à l'écran 6 images avant la coupe
export const ELLIPSE_DEBUT = motAt('L04', 5);
