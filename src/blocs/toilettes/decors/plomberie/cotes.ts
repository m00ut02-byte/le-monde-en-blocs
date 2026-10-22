import type { Cam, V3 } from '../../../kit/camera';
import { orbiteMaison } from '../../../maison/decors/index';
import type { P2, Trace } from './geo';

// Cotes de la plomberie (1 u = 1 m, repères de la vidéo 14). Vue depuis +X (maison ouverte) : +Z à GAUCHE de l'écran.
// Disposition choisie pour que tout se lise sans se cacher : lavabo existant contre la cloison (z ≈ −0,27),
// WC tourné vers la cloison (vers +Z), dos à la douche, colonne de chute juste derrière son réservoir (z = −1,72),
// au plus près de la coupe. Sous la dalle, les tuyaux sont dessinés sur la face coupée (x ≈ 4,05, devant le béton).

export const SOL = 0.22;
/** plan de coupe dessiné des tuyaux sous la dalle (devant la face du béton, x = 4,01) */
export const X_SOUS = 4.05;

export const WC = {
  /** porcelaine : x de 3,0 à 3,4 ; cuvette z ∈ [−1,5 ; −1,02] */
  x0: 3.0,
  x1: 3.4,
  pied: { z0: -1.44, z1: -1.1, y1: 0.46 },
  cuvette: { z0: -1.5, z1: -1.02, y0: 0.46, y1: 0.66 },
  reservoir: { z0: -1.62, z1: -1.46, y0: 0.72, y1: 1.1 },
  /** sortie de la cuvette (début du siphon) */
  sortie: [-1.26, 0.52] as P2,
};

export const COLONNE = { z: -1.72, x: 3.58, R: 0.075, yBouchon: 0.64 };
/** dessus des tuiles au droit de la colonne (toit à 40°) et chapeau 0,4 au-dessus */
export const Y_TOIT_COLONNE = 5.5 - Math.abs(COLONNE.z) * ((5.5 - 2.6) / 3.5);
export const Y_CHAPEAU = Y_TOIT_COLONNE + 0.4;

/** Siphon du WC (plan x = 3,5) : droit au départ, en S quand `siphon` = 1. */
export const SIPHON_WC = {
  x: 3.5,
  R: 0.055,
  droit: [[-1.26, 0.52], [-1.26, 0.33], [-1.34, 0.33], [-1.42, 0.33], [-1.5, 0.33], [-1.56, 0.33], [-1.66, 0.33]] as P2[],
  enS: [[-1.26, 0.52], [-1.26, 0.28], [-1.4, 0.28], [-1.4, 0.56], [-1.53, 0.56], [-1.53, 0.36], [-1.66, 0.36]] as P2[],
};
/** niveau du bouchon d'eau du siphon en S (dessous intérieur de la crête) */
export const NIVEAU_SIPHON_WC = 0.56 - 0.055 + 0.008;

/** Siphon du lavabo (existant : vasque x 2,4…2,96, z −0,48…−0,06, bonde à z −0,27, y 0,84), plan x = 3,02. */
export const SIPHON_LAVABO: Trace = {
  x: 3.02,
  R: 0.04,
  prof: 0.045,
  pas: 0.015,
  rayon: 0.04,
  pts: [[-0.29, 0.86], [-0.29, 0.54], [-0.19, 0.54], [-0.19, 0.7], [-0.1, 0.7], [-0.1, 0.12]],
};
export const NIVEAU_LAVABO = 0.7 - 0.04 + 0.008;
export const NIVEAU_LAVABO_VIDE = 0.54 - 0.028 + 0.03;

/** Colonne dans la maison (x = 3,58) : du bouchon (ou du chapeau) jusqu'à la dalle. */
export const colonneInterieure = (yHaut: number): Trace => ({ x: COLONNE.x, R: COLONNE.R, pas: 0.05, pts: [[COLONNE.z, yHaut], [COLONNE.z, 0.12]] });
/** Sous la dalle (dessiné sur la face coupée) : la colonne descend à −0,7 puis file vers +Z jusqu'à z = −0,3 (raccord du tuyau du jardin). */
export const COLONNE_SOUS: Trace = { x: X_SOUS, R: COLONNE.R, prof: 0.03, pas: 0.05, rayon: 0.22, pts: [[COLONNE.z, 0.34], [COLONNE.z, -0.7], [-0.3, -0.7]] };
/** Évacuation du lavabo sous la dalle : descend contre la cloison puis rejoint la colonne à y = −0,35. */
export const LAVABO_SOUS: Trace = { x: X_SOUS, R: 0.04, prof: 0.03, pas: 0.04, rayon: 0.1, pts: [[-0.1, 0.42], [-0.1, -0.35], [COLONNE.z + COLONNE.R, -0.35]] };

export const ROULEAU = { at: [3.3, SOL, -0.86] as V3, haut: 0.7 };
export const VERROU = { at: [3.45, 1.12, -0.08] as V3 };

/** Gros plan du réservoir (ReservoirCoupe, repère local) : intérieur z ∈ [−0,2 ; 0,2], y ∈ [0 ; 0,36], coupe à x = 0. */
export const RES = { zi: 0.2, yi: 0.36, ep: 0.03, prof: 0.16, plein: 0.3, bas: 0.035, pivot: [-0.15, 0.292] as P2, bras: 0.12 };

const cam = (cible: V3, az: number, el: number, d: number, fov: number): Cam => orbiteMaison(cible, az, el, d, fov);

export const CAMERAS_PLOMBERIE = {
  /** S03 / S15 : la salle de bain entière (WC, lavabo, colonne), le plafond en haut, la dalle et les tuyaux sous le sol en bas */
  salleDeBain: cam([3.2, 0.78, -0.95], 90, 8, 8, 40),
  /** S04 : gros plan autonome du réservoir en coupe (avec `ReservoirCoupe` seul, `at` = [0, 0, 0]) */
  reservoir: cam([-0.08, 0.06, 0], 90, 5, 1.9, 30),
  /** S05-S06 : WC, siphon et pied de colonne (le siphon au-dessus des sous-titres) */
  siphon: cam([3.3, 0.45, -1.3], 90, 7, 3.4, 40),
  /** S07 : lavabo à gauche, WC au milieu, colonne à droite ; Mondo penché sur le lavabo */
  lavabo: cam([3.0, 0.56, -0.86], 90, 7, 5.1, 40),
  /** S08 : toute la hauteur, des siphons au chapeau au-dessus du toit */
  colonne: cam([3.4, 1.24, -1.0], 90, 9, 11, 40),
} satisfies Record<string, Cam>;
