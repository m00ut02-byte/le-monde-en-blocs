import type { Cam, V3 } from '../../../kit/camera';

// Cotes de l'intérieur (vidéo 14), tirées du CONTRAT : 1 unité = 1 m, +Y en haut, la maison regarde vers +Z,
// la maison ouverte se voit depuis +X (l'avant, salon-cuisine, est à GAUCHE de l'écran ; la salle de bain à DROITE).

/** dessus de la dalle du rez-de-chaussée */
export const SOL = 0.2;
/** dessous du plafond (plancher du grenier : 2,8 → 3,0) */
export const PLAFOND = 2.8;
export const GRENIER = 3.0;
/** face intérieure du pignon droit retiré (plan de coupe de la maison ouverte) */
export const X_COUPE = 3.7;
export const X_FOND = -3.7;
/** faces intérieures des façades avant et arrière */
export const Z_AVANT = 2.7;
export const Z_ARRIERE = -2.7;
/** pente du toit : faîte à y ≈ 5,5 en z = 0, égout à y ≈ 2,6 en z = ±3,5 */
export const PENTE = (5.5 - 2.6) / 3.5;
/** dessus (approché) du toit en pente au-dessus d'un point z */
export const toitY = (z: number) => 5.5 - Math.abs(z) * PENTE;

export const POELE = { at: [2.0, SOL, 1.3] as V3, l: 0.56, p: 0.5, haut: 0.98, tuyau: [1.94, 1.3] as [number, number], tuyauHaut: 4.95, tuyauHautPlat: 3.62 };
export const FUITE: V3 = [2.6, PLAFOND, 0.9];
export const SEAU = { at: [2.6, SOL, 0.9] as V3, rayon: 0.17, hauteur: 0.32 };
export const CASSEROLE: V3 = [3.24, 0.98, 2.42];
export const PLAN_TRAVAIL = { x0: 1.25, x1: 3.66, z0: 2.13, haut: 0.98 };
export const DOUCHE = { x0: 2.45, x1: 3.62, z0: -2.68, z1: -1.78, rail: 2.1 };
export const FAUTEUIL = { at: [1.5, SOL, 0.42] as V3, yaw: 58, assise: 0.45 };
export const FENETRE_CUISINE = { x0: 1.8, x1: 3.0, y0: 1.0, y1: 2.2, zInt: Z_AVANT, zExt: 3.0 };
export const BOUCHES = { cuisine: [1.6, PLAFOND, 1.8] as V3, sdb: [2.2, PLAFOND, -1.6] as V3 };
/** hauteur des conduits et du caisson : au-dessus de la laine du grenier */
export const Y_CONDUIT = 3.75;
export const CAISSON: V3 = [2.85, 3.88, 0];
export const REJET: V3 = [2.85, toitY(-1.4) + 0.34, -1.4];
export const ENTREE_AIR: V3 = [2.4, 2.33, Z_AVANT];

const cam = (pos: V3, target: V3, fov: number, extra: Partial<Cam> = {}): Cam => ({ pos, target, fov, ...extra });

/**
 * Repères de l'intérieur. Caméras pensées pour 1080 × 1920 ; Mondo : `{ monde: { at, taille: 0.6 } }` (≈ 0,9 m).
 * La maison ouverte doit être posée avec `coupe` = 1 (sauf `fenetre`, gros plan autonome : `FenetreCuisine` seule).
 */
export const REPERES_INTERIEUR = {
  cameras: {
    /** S06 : salon, fuite, seau, Mondo ; le toit plat en haut, la terre coupée en bas */
    salon: cam([11.2, 2.5, 1.05], [2.5, 1.7, 1.0], 36),
    /** S10-S11 : poêle en bas, plafond, grenier et toit au-dessus (la chaleur qui file ou reste) */
    poele: cam([8.4, 3.0, 0.6], [2.0, 2.85, 0.95], 48),
    /** S12 : les deux pièces entières (douche à droite, casserole à gauche, habitant au milieu) */
    coupeInterieure: cam([15.2, 3.0, -0.05], [2.2, 1.95, -0.05], 50),
    /** S13-S14 : gros plan (avec `FenetreCuisine` seule) : fenêtre x ≈ 360-1090, y ≈ 450-1180 ; angle mur-dormant moisi en haut à gauche (x ≈ 340, y ≈ 460) */
    fenetre: cam([2.15, 1.6, 0.15], [2.66, 1.38, 2.7], 62),
    /** S14 : contre-plongée sur la coupe : bouches vues de dessous (y ≈ 1050, x ≈ 150 et 890), caisson (y ≈ 700), rejet (y ≈ 575) */
    vmc: cam([11.0, 0.6, -0.15], [2.4, 3.0, -0.05], 50),
  },
  /** places conseillées de Mondo (CENTRE du corps, `taille` 0,6) */
  mondo: {
    /** S06 : à côté du seau, côté avant (gauche de l'écran) ; sa lune prend l'anse `seau.anse` */
    s06: [3.02, 0.68, 1.62] as V3,
    /** S10 : à droite du poêle à l'écran, penché vers lui (vers +Z) */
    s10: [2.78, 0.68, 0.42] as V3,
    taille: 0.6,
  },
  /** point de fuite (dessous du plafond du salon) */
  fuite: FUITE,
  /** seau posé sous la fuite : `at` = centre du fond, `anse` = haut de l'anse relevée (prise de la lune de Mondo) */
  seau: { at: SEAU.at, anse: [SEAU.at[0], SEAU.at[1] + SEAU.hauteur + 0.16, SEAU.at[2]] as V3, rayon: SEAU.rayon, hauteur: SEAU.hauteur },
  poele: { at: POELE.at, porte: [POELE.at[0] + POELE.l / 2, 0.62, POELE.at[2]] as V3, tuyauHaut: POELE.tuyauHaut, tuyauHautPlat: POELE.tuyauHautPlat },
  casserole: CASSEROLE,
  douche: [3.0, 1.2, -2.22] as V3,
  /** habitant de S12 : assis dans le fauteuil (posé par `InterieurMaison` dès que `vapeur` > 0) */
  habitant: { at: [FAUTEUIL.at[0], SOL + FAUTEUIL.assise, FAUTEUIL.at[2]] as V3, yaw: FAUTEUIL.yaw },
  bouches: BOUCHES,
  caisson: CAISSON,
  rejet: REJET,
  entreeAir: ENTREE_AIR,
  fenetre: FENETRE_CUISINE,
  /** angle mur-dormant (haut de la fenêtre, côté x = 3) où naît la moisissure du gros plan */
  coinMoisi: [FENETRE_CUISINE.x1, FENETRE_CUISINE.y1, Z_AVANT] as V3,
};
