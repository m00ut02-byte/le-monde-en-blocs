// Cotes et mouvement PARTAGÉS de la fusée (vidéo 18, pas de tir). SOURCE UNIQUE : la fusée, sa flamme, les bras de la tour,
// les pinces et les cierges passent tous par ici, pour que rien ne se décale quand la fusée tremble, bascule ou décolle
// (leçon des vidéos 15 et 17 : un objet qui bouge et porte d'autres briques = un module commun figé dans le contrat).
// Ne pas modifier sans prévenir l'assemblage.
//
// Repère : 1 unité = 1 m, +Y en haut, dessus de la dalle à y = 0, la caméra regarde la coupe depuis +Z.
// La fusée est posée sur l'axe vertical (FUSEE.x, FUSEE.z) ; sa base (bas des tuyères) est à y = 0.

export type V3 = [number, number, number];

export const FUSEE = {
  x: 0,
  z: -10,
  /** rayon du corps (diamètre 6 m) */
  rayon: 3,
  /** bas des tuyères */
  yBase: 0,
  /** haut de la jupe des moteurs = bas du corps cylindrique */
  yJupe: 3,
  /** sommet de la coiffe */
  hauteur: 62,
  /** 3 moteurs : centres des tuyères dans le plan y = 0 (relatifs à l'axe) */
  tuyeres: [[-1.6, 0, 0.9], [1.6, 0, 0.9], [0, 0, -1.8]] as V3[],
  /** points d'accroche des bras de la tour ombilicale (sur la paroi côté +X) */
  accroches: [[3, 20, 0], [3, 38, 0], [3, 54, 0]] as V3[],
} as const;

/** Angle maximal (degrés) de la bascule de S08 (gag : un moteur toussote, la fusée part de travers vers −X). */
export const BASCULE_MAX = 28;
/** Amplitude (m) du tremblement au sommet quand `tremble` = 1, et sa période (images). */
export const TREMBLE_MAX = 0.6;
export const TREMBLE_PERIODE = 3;
/** Altitude (m) atteinte quand `decolle` = 1 (courbe en carré : départ lent, puis de plus en plus vite). */
export const DECOLLAGE_MAX = 260;

export type EtatFusee = {
  /** image globale (pour le tremblement) */
  f: number;
  /** 0…1 : la fusée descend du ciel et se pose (1 = posée) ; < 1 = suspendue au-dessus (hauteur 40 × (1 − pose)²) */
  pose?: number;
  /** 0…1 : vibrations (bruit, S04 ; moteur qui toussote, S08) */
  tremble?: number;
  /** 0…1 : bascule autour du bord −X de sa base (1 = BASCULE_MAX degrés) */
  bascule?: number;
  /** 0…1 : décollage (S12) */
  decolle?: number;
};

/** Transformation de la fusée : position de son point de base (axe, y = 0 local) et rotation autour de Z (rad). */
export function transformFusee(e: EtatFusee): { position: V3; rotationZ: number; pivot: V3 } {
  const pose = e.pose ?? 1;
  const haut = 40 * (1 - pose) * (1 - pose) + DECOLLAGE_MAX * (e.decolle ?? 0) * (e.decolle ?? 0);
  const tr = (e.tremble ?? 0) * TREMBLE_MAX;
  const dx = tr * Math.sin((2 * Math.PI * e.f) / TREMBLE_PERIODE) * 0.5;
  const dz = tr * Math.cos((2 * Math.PI * e.f) / (TREMBLE_PERIODE * 1.3)) * 0.3;
  const angle = ((e.bascule ?? 0) * BASCULE_MAX * Math.PI) / 180;
  return { position: [FUSEE.x + dx, FUSEE.yBase + haut, FUSEE.z + dz], rotationZ: angle, pivot: [-FUSEE.rayon, 0, 0] };
}

/**
 * Position monde d'un point donné dans le repère de la fusée au repos (origine = centre de sa base, y vers le haut).
 * Exemple : la flamme sous une tuyère = pointFusee(FUSEE.tuyeres[0], etat) ; un bras de la tour vise pointFusee(FUSEE.accroches[1], etat).
 */
export function pointFusee(p: V3, e: EtatFusee): V3 {
  const { position, rotationZ, pivot } = transformFusee(e);
  // rotation autour de Z (vers −X, donc angle positif = sens trigonométrique vu de +Z) autour du pivot
  const x = p[0] - pivot[0];
  const y = p[1] - pivot[1];
  const c = Math.cos(rotationZ);
  const s = Math.sin(rotationZ);
  return [position[0] + pivot[0] + x * c - y * s, position[1] + pivot[1] + x * s + y * c, position[2] + p[2]];
}
