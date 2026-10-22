import type { V3 } from '../../../kit/camera';

// GABARIT UNIQUE de la Grande Pyramide en blocs (vidéo « pyramide », série CHANTIERS).
//
// Monde : 1 bloc = 1 unité ≈ 1 m ; Y vers le haut ; +X = est, +Z = sud (le nord est vers −Z).
// La pyramide est centrée à l'origine, base à y = 0.
//
// Pente retenue : 5 cubes de montée pour 4 de retrait (51,3°), des assises d'UNE unité de haut et
// 0,8 de retrait. Avec un côté de 240, cela donne 150 assises et un sommet à y = 150 (0,625 × côté,
// pour le « 0,64 » nominal du storyboard : 2,4 % d'écart, invisible). Avantages : un bloc de pierre
// reste un cube d'une unité, et toutes les 5 assises le demi-côté est un entier (l'assise de travail,
// la 75, tombe pile sur la grille : demi-côté 60).

export const GABARIT = {
  /** côté de la base (unités) */
  cote: 240,
  /** demi-côté de la base */
  demiCote: 120,
  /** nombre d'assises de la pyramide complète */
  assises: 150,
  /** hauteur d'une assise (un cube) */
  hauteurAssise: 1,
  /** retrait horizontal d'une assise sur la précédente */
  retrait: 0.8,
  /** hauteur du sommet (y) : 150 assises d'une unité */
  hauteur: 150,
  /** hauteur / côté (réel : 0,625 ; nominal du storyboard : 0,64) */
  rapport: 0.625,
  /** pente des faces : montée / retrait */
  pente: 1.25,
  /** pente des faces en degrés */
  penteDeg: 51.34,
  /** le sommet */
  sommet: [0, 150, 0] as V3,
} as const;

/** Coins de la pyramide : N = −Z, S = +Z, E = +X, O = −X. */
export type Coin = 'NE' | 'NO' | 'SE' | 'SO';
/** Faces de la pyramide (côté vers lequel elles regardent). */
export type Face = 'N' | 'S' | 'E' | 'O';

/** Signes (x, z) d'un coin. */
export const SIGNES_COIN: Record<Coin, [number, number]> = { NE: [1, -1], NO: [-1, -1], SE: [1, 1], SO: [-1, 1] };
/** Direction horizontale (x, z) vers laquelle regarde une face. */
export const DIR_FACE: Record<Face, [number, number]> = { N: [0, -1], S: [0, 1], E: [1, 0], O: [-1, 0] };

const borne = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

/** y du DESSOUS de l'assise i (i = 0 pour la première, posée sur le rocher). Son dessus est à yAssise(i) + 1. */
export const yAssise = (i: number): number => i * GABARIT.hauteurAssise;
/** y du dessus du chantier quand n assises sont posées (la terrasse où l'on marche). */
export const yTerrasse = (n: number): number => n * GABARIT.hauteurAssise;
/** Demi-côté (bord extérieur) de l'assise i (i de 0 à 149) : 120 − 0,8 × i. */
export const demiCoteAssise = (i: number): number => GABARIT.demiCote - GABARIT.retrait * i;
/**
 * Demi-côté de la pyramide LISSE (faces ravalées, contour pointillé) à la hauteur y : 120 − 0,8 × y.
 * Les faces lisses passent par le pied de chaque gradin (les gradins bruts dépassent devant elles).
 */
export const demiCoteA = (y: number): number => Math.max(0, GABARIT.demiCote - (GABARIT.retrait / GABARIT.hauteurAssise) * y);
/** Nombre de blocs le long d'un côté de l'assise i (blocs d'une unité, étirés de moins de 0,5 % pour tomber juste). */
export const blocsParCote = (i: number): number => Math.max(1, Math.round(2 * demiCoteAssise(i)));
/** Indice de l'assise qui contient la hauteur y (0 à 149). */
export const assiseA = (y: number): number => borne(Math.floor(y / GABARIT.hauteurAssise), 0, GABARIT.assises - 1);

/**
 * Point d'une ARÊTE (lisse : celle du contour pointillé et du parement ravalé) à la hauteur y.
 * `debord` écarte le point vers l'extérieur le long de la diagonale (unités, mesurées sur chaque axe).
 */
export function pointArete(coin: Coin, y: number, debord = 0): V3 {
  const [sx, sz] = SIGNES_COIN[coin];
  const h = demiCoteA(y) + debord;
  return [sx * h, y, sz * h];
}
/** Coin extérieur HAUT du gradin de l'assise i sur une arête (le nez de la marche). */
export function nezGradin(coin: Coin, i: number): V3 {
  const [sx, sz] = SIGNES_COIN[coin];
  const h = demiCoteAssise(i);
  return [sx * h, yAssise(i) + 1, sz * h];
}
/**
 * Point d'une FACE lisse : `y` = hauteur ; `u` = position le long de la face, de −1 à +1 (0 = milieu ;
 * faces N et S : u croît vers l'est ; faces E et O : u croît vers le sud) ; `debord` = écart vers
 * l'extérieur (négatif : vers l'intérieur).
 */
export function pointFace(face: Face, y: number, u = 0, debord = 0): V3 {
  const [dx, dz] = DIR_FACE[face];
  const h = demiCoteA(y);
  return dx !== 0 ? [dx * (h + debord), y, u * h] : [u * h, y, dz * (h + debord)];
}
/** Centre d'une face lisse à la hauteur y (par défaut à mi-hauteur de la pyramide). */
export const centreFace = (face: Face, y: number = GABARIT.hauteur / 2, debord = 0): V3 => pointFace(face, y, 0, debord);
/** Normale unitaire sortante d'une face lisse. */
export function normaleFace(face: Face): V3 {
  const [dx, dz] = DIR_FACE[face];
  const l = Math.hypot(GABARIT.pente, 1);
  return [(dx * GABARIT.pente) / l, 1 / l, (dz * GABARIT.pente) / l];
}
/** Centre du DESSUS d'un bloc du pourtour de l'assise i : face choisie, k-ième bloc depuis l'extrémité négative. */
export function blocDuPourtour(face: Face, i: number, k: number): V3 {
  const [dx, dz] = DIR_FACE[face];
  const h = demiCoteAssise(i);
  const n = blocsParCote(i);
  const pas = (2 * h) / n;
  const le = -h + (borne(k, 0, n - 1) + 0.5) * pas;
  const prof = h - 0.5;
  return dx !== 0 ? [dx * prof, yAssise(i) + 1, le] : [le, yAssise(i) + 1, dz * prof];
}

/**
 * Un bloc du CŒUR visible dans la vue écorchée (gradins un bloc en retrait du parement) : k-ième bloc du bord
 * de l'assise i sur la face choisie. Renvoie le centre du cube et le centre de sa face tournée vers l'extérieur
 * (pour y accrocher le cadre de visée du compte des blocs).
 */
export function blocEcorche(face: Face, i: number, k: number): { centre: V3; devant: V3; dessus: V3 } {
  const [dx, dz] = DIR_FACE[face];
  const h = demiCoteAssise(i) - 1;
  const n = Math.max(1, blocsParCote(i) - 2);
  const pas = (2 * h) / n;
  const le = -h + (borne(k, 0, n - 1) + 0.5) * pas;
  const y = yAssise(i);
  const P = (d: number, yy: number): V3 => (dx !== 0 ? [dx * d, yy, le] : [le, yy, dz * d]);
  return { centre: P(h - 0.5, y + 0.5), devant: P(h, y + 0.5), dessus: P(h - 0.4, y + 1) };
}

// ——— Loi de montée de l'accéléré ———
/**
 * Hauteur relative (0 → 1) de la pyramide au temps t (0 → 1 sur les vingt ans), à CADENCE CONSTANTE
 * (même volume posé par unité de temps) : 1 − (1 − t)^(1/3). La base monte lentement, le haut file.
 * Repères : t = 0,25 (an 5) → 9 % ; 0,5 (an 10) → 21 % ; 0,75 (an 15) → 37 % ; 0,875 (an 17,5) → 50 % ;
 * 0,95 (an 19) → 63 % ; 1 (an 20) → sommet.
 */
export function loiMontee(t: number): number {
  const u = borne(t, 0, 1);
  return 1 - Math.cbrt(1 - u);
}
/** Inverse de loiMontee : temps (0 → 1) où la pyramide atteint la hauteur relative h. */
export function tempsDeHauteur(h: number): number {
  const v = 1 - borne(h, 0, 1);
  return 1 - v * v * v;
}
/**
 * Nombre d'assises posées au temps t (0 → 1), FRACTIONNAIRE (la partie décimale pilote le « pop » de
 * l'assise en cours) : à passer tel quel à <Pyramide assises={…}> et à <ContourPointille depuis={…}>.
 * `depart` = nombre d'assises déjà posées à t = 0 (le storyboard part d'une assise sur le rocher : 1).
 */
export function assisesAuTemps(t: number, depart = 0): number {
  return depart + (GABARIT.assises - depart) * loiMontee(t);
}
