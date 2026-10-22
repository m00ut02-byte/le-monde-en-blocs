import { E, kf } from '../../../anim/motion';

// Constantes de minutage et de gabarit des actions ajoutées pour la vidéo 3 « les castors parachutés »
// (caisseVent, caisseSerein, surchauffe, sortCaisse, blase, soupir, retourCaisse, assisCroise, fier, file).
// Module « feuille » (aucun import du perso). Toutes les images sont LOCALES à l'action (0 = début),
// toutes les longueurs sont données pour taille 1 (à multiplier par la prop taille).

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));

// ——— Le castor assis dans une caisse ———
/**
 * Ce dont le castor ASSIS a besoin (taille 1). Point d'ancrage : la prop `at` du castor = le CENTRE DU PLANCHER
 * intérieur de la caisse (dessus des planches du fond), le castor regarde +Z local = le devant ouvert de la caisse.
 *  - largeur / profondeur : dimensions INTÉRIEURES minimales (X, Z) ;
 *  - bord : [hauteur, z] du dessus du bord avant où s'agrippent les pattes (réglable par la prop `bord`) ;
 *  - murMax : hauteur maximale des trois autres parois pour que la tête reste entièrement visible de côté ;
 *  - tete : [bas, haut] de la tête au-dessus du plancher ; museau : z du bout du museau (il dépasse du bord) ;
 *  - eventail : dans 'surchauffe', la queue s'agite à côté de la tête, jusqu'à cette hauteur et ce débord en X.
 */
export const ASSISE_CAISSE = {
  largeur: 0.76,
  profondeur: 0.8,
  bord: [0.45, 0.42] as [number, number],
  murMax: 0.62,
  tete: [0.64, 1.16] as [number, number],
  museau: 0.46,
  eventail: { hauteur: 1.35, debordX: 0.85 },
} as const;
/** Pose assise : tangage du corps et décalage du pivot vers l'avant (le castor est centré dans la caisse). */
export const ASSIS = { pitch: -58, z: 0.27 } as const;

// ——— sortCaisse ———
/**
 * Sortie de caisse : accroupi (anticipation), bond par-dessus le bord, réception, puis il titube ou se fige selon
 * le niveau de « blasé ». `avance` : distance entre le centre de la caisse et l'endroit où il se pose.
 */
export const SORT_CAISSE = { envol: 6, sol: 17, fin: 54, avance: 1.1 } as const;
/** Avance le long de +Z local pendant 'sortCaisse' (taille 1). */
export function avanceSortie(f: number): number {
  const k = clamp01((f - SORT_CAISSE.envol) / (SORT_CAISSE.sol - SORT_CAISSE.envol));
  return SORT_CAISSE.avance * (0.15 * k + 0.85 * E.inOut(k));
}

// ——— soupir ———
/** Soupir : il se redresse en inspirant, puis tout retombe (épaules, tête, oreilles) ; `fin` = pose résignée tenue. */
export const SOUPIR = { inspire: 0, expire: 11, fin: 28 } as const;

// ——— retourCaisse ———
/** Distance par défaut entre le castor et le centre de la caisse, qui est DERRIÈRE lui (−Z local). */
export const RETOUR_DISTANCE = 1.7;
/** Il s'arrête à cette distance du centre de la caisse avant de sauter dedans. */
export const RETOUR_APPEL = 1.0;
/** Vitesse de la marche traînante (blocs par image, taille 1). */
export const RETOUR_VITESSE = 0.04;
/**
 * Images clés de 'retourCaisse' pour une distance donnée : soupir (0), expire, demiTour, marche, grimpe (appel du
 * saut), dedans (réception dans la caisse), retourne (fin du second demi-tour), assis (il se laisse tomber assis),
 * croise (il croise les bras), regard (il tourne les yeux vers la caméra), sourcil (un sourcil se lève), fin.
 */
export function imagesRetour(distance = RETOUR_DISTANCE) {
  const demiTour = SOUPIR.fin;
  const marche = demiTour + 14;
  const grimpe = marche + Math.max(4, Math.ceil((distance - RETOUR_APPEL) / RETOUR_VITESSE));
  const dedans = grimpe + 11;
  const retourne = dedans + 12;
  const assis = retourne + 7;
  const croise = assis + 7;
  const regard = croise + 14;
  const sourcil = regard + 12;
  return { soupir: 0, expire: SOUPIR.expire, demiTour, marche, grimpe, dedans, retourne, assis, croise, regard, sourcil, fin: sourcil + 14 };
}
/** Avance le long de +Z local pendant 'retourCaisse' (taille 1) : NÉGATIVE, il repart vers la caisse derrière lui. */
export function avanceRetour(f: number, distance = RETOUR_DISTANCE): number {
  const I = imagesRetour(distance);
  const pied = Math.max(0, distance - RETOUR_APPEL);
  return -kf(f, [[I.marche, 0], [I.grimpe, pied, E.linear], [I.dedans, distance, E.inOut]]);
}
/** assisCroise : images (locales) où les bras se croisent, où il regarde la caméra, où un sourcil se lève. */
export const ASSIS_CROISE = { croise: 0, regard: 14, sourcil: 26 } as const;

// ——— fier ———
/** Il se dresse (anticipation), bombe le torse ; `pose` = image où la pose est prise. */
export const FIER = { pose: 12 } as const;

// ——— file ———
/** Période d'un bond de 'file' (la marche par bonds de porteBranche, plus vive et sans branche). */
export const FILE_CYCLE = 6;
