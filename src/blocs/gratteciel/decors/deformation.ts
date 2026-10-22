import React from 'react';

// Déformation PARTAGÉE de la tour (vidéo 17). SOURCE UNIQUE : la tour, l'intérieur du sommet, les pompes et les ascenseurs
// passent tous par ici, pour que rien ne se décale quand la tour s'enfonce, penche, plie ou tremble (leçon de la vidéo 15 :
// un raccord ne se définit jamais en cours de route par deux agents). Ne pas modifier sans prévenir l'assemblage.
//
// Repère : 1 unité = 1 m, base de la tour au centre (0, 0, 0) au niveau du sol, +Y en haut, la tour monte jusqu'à HAUTEUR_TOUR.
// La déformation se fait dans le plan X (le vent souffle vers +X) : la caméra regarde la coupe depuis +Z.

export const HAUTEUR_ETAGE = 4;
export const NB_ETAGES = 100;
export const HAUTEUR_TOUR = HAUTEUR_ETAGE * NB_ETAGES; // 400 m
export const DEMI_LARGEUR = 20; // empreinte x, z ∈ [-20, 20]
/** Profondeur maximale d'enfoncement (m) quand `enfonce` = 1. */
export const ENFONCEMENT_MAX = 8;
/** Flèche horizontale au sommet (m) quand `plie` = 1. */
export const FLECHE_MAX = 30;
/** Amplitude du tremblement au sommet (m) quand `tremble` = 1, et sa période (images). */
export const TREMBLE_MAX = 6;
export const TREMBLE_PERIODE = 18;

export type EtatDeformation = {
  /** image globale (pour le tremblement) */
  f: number;
  /** 0…1 : la tour s'enfonce dans le sol mou */
  enfonce?: number;
  /** angle de penche en degrés autour de la base (sens horaire vu de +Z = vers +X) */
  penche?: number;
  /** -1…1 : flexion sous le vent (parabolique, nulle à la base) */
  plie?: number;
  /** 0…1 : tremblement de gauche à droite (tourbillons) */
  tremble?: number;
  /** 0…1 : balancement lent résiduel au sommet (mal de mer, S08-S09) */
  balance?: number;
};

const DEG = Math.PI / 180;

/** Décalage horizontal (m) d'un point à la hauteur y, hors penche (flexion + tremblement + balancement). */
export function dxFlexion(y: number, e: EtatDeformation): number {
  const h = Math.max(0, Math.min(1, y / HAUTEUR_TOUR));
  const forme = h * h;
  const plie = (e.plie ?? 0) * FLECHE_MAX;
  const tremble = (e.tremble ?? 0) * TREMBLE_MAX * Math.sin((2 * Math.PI * e.f) / TREMBLE_PERIODE);
  const balance = (e.balance ?? 0) * 3 * Math.sin((2 * Math.PI * e.f) / 70);
  return (plie + tremble + balance) * forme;
}

/** Pente de la flexion (rad) à la hauteur y : l'inclinaison locale d'un étage. */
export function penteFlexion(y: number, e: EtatDeformation): number {
  const dy = 0.5;
  return Math.atan((dxFlexion(y + dy, e) - dxFlexion(y - dy, e)) / (2 * dy));
}

/** Position déformée d'un point [x, y, z] de la tour au repos. */
export function deformePoint(p: [number, number, number], e: EtatDeformation): [number, number, number] {
  const [x, y, z] = p;
  const enf = (e.enfonce ?? 0) * ENFONCEMENT_MAX;
  const x1 = x + dxFlexion(y, e);
  const y1 = y - enf;
  const a = -(e.penche ?? 0) * DEG; // penche vers +X
  // rotation autour du point de base (0, -enf, 0) dans le plan XY
  const c = Math.cos(a);
  const s = Math.sin(a);
  const ry = y1 + enf;
  return [x1 * c - ry * s, x1 * s + ry * c - enf, z];
}

/**
 * Enveloppe pour TOUT ce qui est accroché à la tour à la hauteur `y` (pièces du sommet, pendule, pompes, cabines…) :
 * les enfants sont modélisés au repos (repère de la tour non déformée) autour de la hauteur y, et suivent la tour.
 * Usage : <SuitTour y={380} etat={etat}><Bureau … /></SuitTour>
 */
export const SuitTour: React.FC<{ y: number; etat: EtatDeformation; children?: React.ReactNode }> = ({ y, etat, children }) => {
  const [ox, oy] = deformePoint([0, y, 0], etat);
  const angle = -(etat.penche ?? 0) * DEG - penteFlexion(y, etat);
  return React.createElement(
    'group',
    { position: [ox, oy, 0] },
    React.createElement('group', { rotation: [0, 0, angle] }, React.createElement('group', { position: [0, -y, 0] }, children)),
  );
};
