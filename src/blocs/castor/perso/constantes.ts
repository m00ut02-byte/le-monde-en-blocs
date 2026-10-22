import { E } from '../../../anim/motion';

// Constantes de minutage et de gabarit des actions ajoutées pour la vidéo complète
// (ronge, montreDents, dortHutte, mangeBrindille, nageSousEau, perplexe, grandit).
// Module « feuille » (aucun import du perso) : lu à la fois par poses.ts, actions.ts et Arbre.tsx.
// Toutes les images sont LOCALES à l'action (0 = début de l'action).

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));

// ——— ronge + arbre qui tombe ———
/** Première morsure dans l'écorce (avant : il se dresse contre le tronc). */
export const RONGE_DEBUT = 10;
/** chuteA par défaut (image où l'arbre commence à basculer). */
export const RONGE_CHUTE_DEFAUT = 60;
/** Le craquement précède la chute de ce nombre d'images (le castor s'arrête, lève les yeux). */
export const RONGE_CRAC_AVANT = 10;
/** L'arbre touche le sol ce nombre d'images après chuteA (nuage de feuilles, secousse caméra). */
export const RONGE_IMPACT_APRES = 20;
/** Fin utile de l'action après chuteA (après : il respire, fier). */
export const RONGE_FIN_APRES = 50;
/** Distance (repère local du castor, axe +Z, taille 1) entre le pivot du castor et l'axe du tronc. */
export const RONGE_TRONC_Z = 0.62;
/** Hauteur du centre de l'entaille (où il mord). */
export const RONGE_ENTAILLE_Y = 0.58;
/** Gabarit de l'arbre (tremble) : rayon du fût, hauteur du fût, hauteur totale, portée au sol une fois tombé. */
export const ARBRE = { r: 0.15, fut: 3.0, hauteur: 4.5, portee: 4.4 } as const;

/** Images clés de 'ronge' (locales) pour un chuteA donné : à utiliser pour caler sons et caméra. */
export function imagesRonge(chuteA = RONGE_CHUTE_DEFAUT) {
  return {
    debut: RONGE_DEBUT,
    crac: chuteA - RONGE_CRAC_AVANT,
    chute: chuteA,
    impact: chuteA + RONGE_IMPACT_APRES,
    fin: chuteA + RONGE_FIN_APRES,
  };
}

/**
 * Pause au milieu du travail (il recule la tête, mâche, lève les yeux vers la cime, puis reprend) :
 * image locale de début et durée — seulement si la phase de rongement dure au moins 24 images, sinon null.
 */
export const RONGE_PAUSE_DUREE = 10;
export function pauseRonge(chuteA = RONGE_CHUTE_DEFAUT): { a: number; b: number } | null {
  const fin = chuteA - RONGE_CRAC_AVANT;
  if (fin - RONGE_DEBUT < 24) return null;
  const a = RONGE_DEBUT + Math.round((fin - RONGE_DEBUT - RONGE_PAUSE_DUREE) * 0.45);
  return { a, b: a + RONGE_PAUSE_DUREE };
}

/** Avancement de l'entaille (0 → 1) : le tronc se creuse en sablier jusqu'au craquement (gelé pendant la pause). */
export function entailleRonge(f: number, chuteA = RONGE_CHUTE_DEFAUT): number {
  const fin = chuteA - RONGE_CRAC_AVANT;
  const pz = pauseRonge(chuteA);
  const utile = (t: number) => t - RONGE_DEBUT - (pz ? clamp01((t - pz.a) / (pz.b - pz.a)) * (pz.b - pz.a) : 0);
  return clamp01(utile(f) / Math.max(1, utile(fin))) ** 0.85;
}

// ——— montreDents ———
/** Images clés de 'montreDents' : sourire (les dents sortent), balayage du reflet, étincelle, durée utile. */
export const MONTRE_DENTS = { sourire: 8, refletDebut: 14, refletFin: 30, etincelle: 30, duree: 60 } as const;

// ——— mangeBrindille ———
/** Brindille tenue dans les pattes avant : longueur, rayon. */
export const BRINDILLE = { long: 0.56, r: 0.026 } as const;
/** Durée d'un aller-retour de la brindille devant les dents (comme un épi de maïs). */
export const MANGE_BRINDILLE_PASSE = 40;

// ——— nageSousEau ———
/** Vitesse moyenne sous l'eau (blocs par image, taille 1) et période d'un coup de pattes arrière. */
export const NAGE_SOUS_EAU_VITESSE = 0.028;
export const NAGE_SOUS_EAU_CYCLE = 20;
/** Déplacement le long de +Z local (taille 1) : avance par poussées (accélère à chaque coup de pattes). */
export function avanceSousEau(f: number): number {
  const t = Math.max(0, f);
  const P = NAGE_SOUS_EAU_CYCLE;
  return NAGE_SOUS_EAU_VITESSE * (t + ((0.75 * P) / (2 * Math.PI)) * Math.sin((2 * Math.PI * t) / P));
}

// ——— perplexe ———
/** Image où le « ? » (prop signe) apparaît par défaut dans 'perplexe'. */
export const PERPLEXE_SIGNE = 8;

// ——— grandit ———
/** Durée par défaut de 'grandit' (prop duree) et taille de départ (multiplie la prop taille). */
export const GRANDIT_DUREE = 90;
export const GRANDIT_DEPART = 0.5;
/** Facteur d'échelle de 'grandit' à l'image f : 0,5 → 1, croissance douce + trois petites poussées. */
export function echelleGrandit(f: number, duree = GRANDIT_DUREE): number {
  const t = clamp01(f / Math.max(1, duree));
  const lisse = E.inOut(t);
  // trois « poussées » visibles (léger dépassement amorti), sans jamais rapetisser
  let pousse = 0;
  for (const c of [0.25, 0.55, 0.85]) {
    const u = (t - c) * duree;
    if (u > 0 && u < 14) pousse += 0.035 * Math.sin((u / 14) * Math.PI) * Math.exp(-u / 8);
  }
  return GRANDIT_DEPART + (1 - GRANDIT_DEPART) * lisse + pousse * (1 - t * 0.5);
}
