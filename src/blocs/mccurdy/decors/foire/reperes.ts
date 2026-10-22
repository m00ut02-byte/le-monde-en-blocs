import type { Cam, V3 } from '../../../kit/camera';
import type { Look } from '../../../kit/Stage';

// Looks et repères des décors « foire » de la vidéo 7 (foire, atelier, légiste, cimetière).
// Axes du contrat : sol y = 0, +X = est, +Z = sud, un personnage regarde +Z à lacet 0. Chaque lieu est centré sur l'origine.

const cam = (pos: V3, target: V3, fov: number, bokeh?: number): Cam => ({ pos, target, fov, ...(bokeh ? { bokeh } : {}) });

/** Fête foraine de nuit (tente, musée, entrée du train fantôme) : ciel violet, lumière d'ampoules chaude. */
export const LOOK_FOIRE: Look = {
  sunDir: [0.25, 0.75, 0.62],
  sunColor: '#ffd2a0',
  sunIntensity: 0.95,
  skyLight: '#7a5a9a',
  groundLight: '#3a2416',
  hemiIntensity: 0.55,
  horizon: '#3a2560',
  zenith: '#0e0a26',
  fog: '#2a1a3a',
  fogNear: 16,
  fogFar: 70,
  exposure: 1.05,
  bloom: 0.75,
  vignette: 0.42,
  saturation: 0.16,
  contrast: 0.08,
  etoiles: 0.6,
};

/** Atelier de peinture de décors (S10) : une ampoule chaude, un jour bleuté par la gauche. */
export const LOOK_ATELIER: Look = {
  ...LOOK_FOIRE,
  sunDir: [-0.55, 0.6, 0.58],
  sunColor: '#ffe2bc',
  sunIntensity: 1.25,
  skyLight: '#9ab0d0',
  groundLight: '#5a4030',
  hemiIntensity: 0.6,
  horizon: '#5a6a80',
  zenith: '#2a3448',
  fog: '#3a3530',
  bloom: 0.55,
  etoiles: 0,
};

/** Salle du légiste (S11) : blanc-vert froid, lampe suspendue. */
export const LOOK_LEGISTE: Look = {
  sunDir: [0.35, 0.8, 0.5],
  sunColor: '#e8fff4',
  sunIntensity: 0.9,
  skyLight: '#cfeee0',
  groundLight: '#5a6a60',
  hemiIntensity: 0.55,
  horizon: '#b8d0c4',
  zenith: '#7a9a8c',
  fog: '#9ab4a8',
  fogNear: 14,
  fogFar: 60,
  exposure: 0.86,
  bloom: 0.4,
  vignette: 0.48,
  saturation: 0.02,
  contrast: 0.1,
};

/** Cimetière de Guthrie (S12) : jour pâle et couvert, ombres douces. */
export const LOOK_CIMETIERE: Look = {
  sunDir: [-0.45, 0.72, 0.52],
  sunColor: '#fff4e0',
  sunIntensity: 1.6,
  skyLight: '#c8d4e0',
  groundLight: '#6a6650',
  hemiIntensity: 0.75,
  horizon: '#e4e6e2',
  zenith: '#9fb2c4',
  fog: '#d8dcda',
  fogNear: 14,
  fogFar: 70,
  exposure: 1.0,
  bloom: 0.22,
  vignette: 0.34,
  saturation: -0.06,
  contrast: 0.1,
};

/** Repères des décors « foire ». */
export const REPERES_FOIRE = {
  /** place d'Elmer (pieds) et lacet conseillé, par lieu de `Foire` */
  tente: { elmer: [0, 0.6, -1.9] as V3, lacet: 0, estrade: 0.6, foule: { z: [1.3, 2.4] as [number, number] } },
  musee: { elmer: [0, 0.3, -2.1] as V3, lacet: 0, vitrine: { avant: -1.6, sol: 0.3 } },
  entree: { elmer: [-1.55, 0, -0.7] as V3, lacet: 12, bouche: [0.5, 1.2, -1.3] as V3 },
  atelier: { elmer: [0, 0.02, -1.1] as V3, lacet: 0, seau: [0.85, 0, -0.45] as V3, mondo: [-1.25, 1.75, -0.7] as V3 },
  legiste: {
    /** table le long de X, dessus à y = 0,92 ; Elmer couché sur le dos, TÊTE vers −X */
    table: { centre: [0, 0.92, -0.6] as V3, longueur: 2.1, largeur: 0.7 },
    elmer: { tete: [-0.82, 1.05, -0.6] as V3, bouche: [-0.82, 1.17, -0.6] as V3, corps: [0.1, 0.92, -0.6] as V3 },
    /** le légiste debout derrière la table, face à +Z */
    legiste: [-0.55, 0, -1.35] as V3,
    /** point de la pièce levée pour le gros plan (cf. caméra s11Piece) */
    piece: [-0.6, 1.5, -0.45] as V3,
  },
  cimetiere: {
    /** fosse de 1,2 × 2,4 (x de −0,6 à 0,6, z de −1,2 à 1,2), fond à y = −1,8 ; long axe Z */
    fosse: { demiX: 0.6, demiZ: 1.2, fond: -1.8 },
    /** bas du cercueil : en haut (descente 0) et au fond (descente 1) */
    cercueil: { haut: [0, 0.1, 0] as V3, bas: [0, -1.78, 0] as V3 },
    stele: [0, 0, -1.75] as V3,
    betonniere: [1.45, 0, -0.45] as V3,
    /** milieu de la surface du béton une fois plein (pour la truelle) */
    surface: [0, -0.02, 0.2] as V3,
    /** place conseillée d'un fossoyeur (s'il y en a un) */
    fossoyeur: [-1.3, 0, 0.9] as V3,
  },
  cameras: {
    /** S09 tente : la foule de dos en bas, l'estrade et la bannière « LE BANDIT » */
    s09Tente: cam([0, 3.0, 6.2], [0, 1.55, -1.9], 46),
    /** S09 musée : la vitrine centrale, l'écriteau « MUSÉE DU CRIME » en haut */
    s09Musee: cam([0.35, 1.75, 4.2], [0, 1.65, -2.1], 48),
    /** S09 entrée : la tête de monstre et l'enseigne « TRAIN FANTÔME », Elmer à gauche de la bouche */
    s09Entree: cam([0.1, 2.0, 7.4], [-0.2, 2.75, -1.4], 52),
    /** S10 atelier : Elmer au centre, place de Mondo en haut à gauche, seau de fluo à droite */
    s10: cam([0.5, 1.6, 3.6], [0, 1.25, -1.1], 46),
    /** S11 : de trois quarts, le visage d'Elmer au premier plan, le légiste derrière la table */
    s11: cam([0.15, 2.0, 1.6], [-0.6, 1.2, -0.8], 50, 0.5),
    /** S11 gros plan : la pièce « 1924 » à REPERES_FOIRE.legiste.piece (diamètre 0,03), fond flou */
    s11Piece: cam([-0.6, 1.51, -0.29], [-0.6, 1.5, -0.45], 24, 3),
    /** S12 : la fosse vue du sud, stèle au fond, bétonnière à droite */
    s12: cam([1.3, 2.8, 4.4], [0.3, -0.1, -0.6], 50),
    /** S12 fin : plus près du béton pour le coup de truelle */
    s12Truelle: cam([0.7, 1.35, 2.3], [0, -0.05, -0.2], 46),
  },
};
