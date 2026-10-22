import React from 'react';
import { Cam, V3, camKeys } from '../../kit/camera';
import { GOLDEN_HOUR, Look } from '../../kit/Stage';
import { E } from '../../../anim/motion';
import { BUTTES_X, CoupeSolScene, H_BUTTE, PlongeeScene, PropsCoupeSol, TROUS_X, Z_FACE } from './soussol/coupe';
import { MacroSolScene, PropsMacroSol, plancherGalerie, solLitiere, solSommet } from './soussol/macro';
export { FeuilleMorte, PRISE_FEUILLE, LONGUEUR_FEUILLE } from './soussol/feuille';
export type { PropsFeuilleMorte } from './soussol/feuille';
export type { PropsCoupeSol } from './soussol/coupe';
export type { PropsMacroSol, VueMacro } from './soussol/macro';

// Sous-sol de la vidéo 12 (S05, S06, S07, S12). Deux échelles (voir CONTRAT.md) :
//   CoupeSol / PlongeeSol : ÉCHELLE PAYSAGE (1 u = 1 m), face coupée sur z = 12,5 tournée vers +Z
//   MacroSol / FeuilleMorte : ÉCHELLE MACRO (1 u = 1 cm)
// Usage :
//   <Stage width={1080} height={1920} cam={REPERES_SOUSSOL.cameras.s06Reseau(u)} look={LOOK_SOUSSOL} frame={f} {...REPERES_SOUSSOL.ombres.coupe}>
//     <CoupeSol f={f} reseau={r} flux={x} />
//   </Stage>

// ——— Looks ———
/** sous-sol : surface au soleil, coupe ocre en lumière douce de maquette (soleil devant-gauche, haut) */
export const LOOK_SOUSSOL: Look = {
  ...GOLDEN_HOUR,
  sunDir: [-0.5, 0.72, 0.55],
  sunColor: '#ffe2b8',
  sunIntensity: 2.5,
  skyLight: '#cfe0f5',
  groundLight: '#a0703f',
  hemiIntensity: 0.62,
  horizon: '#ecd3ae',
  zenith: '#6b9ad8',
  fog: '#e9d2ad',
  fogNear: 90,
  fogFar: 950,
  exposure: 0.9,
  bloom: 0.3,
  vignette: 0.4,
  saturation: 0.12,
  contrast: 0.1,
  brumeCiel: 0.06,
};
/** crépuscule (S12) : surface bleu-violet, coupe éclairée chaud (lampes ajoutées par CoupeSol) */
export const LOOK_CREPUSCULE_SOUSSOL: Look = {
  ...GOLDEN_HOUR,
  sunDir: [0.55, 0.14, -0.8],
  sunColor: '#ff9468',
  sunIntensity: 1.3,
  skyLight: '#7178c4',
  groundLight: '#4a3040',
  hemiIntensity: 0.75,
  horizon: '#e39a88',
  zenith: '#2f3576',
  fog: '#8d6f9c',
  fogNear: 60,
  fogFar: 750,
  exposure: 0.95,
  bloom: 0.42,
  vignette: 0.46,
  saturation: 0.1,
  contrast: 0.1,
  etoiles: 0.15,
  brumeCiel: 0.08,
};
// macro : brume repoussée très loin (1 u = 1 cm)
/** macro doré : soleil rasant de côté, contre-jour léger (S01 fin, S13) */
export const LOOK_MACRO_DORE: Look = {
  ...GOLDEN_HOUR,
  sunDir: [-0.82, 0.24, -0.42],
  sunColor: '#ffc47e',
  sunIntensity: 3.3,
  skyLight: '#a8c4f0',
  groundLight: '#8a5a34',
  hemiIntensity: 0.5,
  horizon: '#f3c58e',
  zenith: '#6d95d8',
  fog: '#f0c896',
  fogNear: 600,
  fogFar: 6000,
  exposure: 0.9,
  bloom: 0.4,
  vignette: 0.42,
  saturation: 0.14,
  contrast: 0.12,
};
/** macro sous terre (galerie, litière à l'abri) : lumière d'en haut, terre chaude, fond qui s'assombrit */
export const LOOK_MACRO_SOUSSOL: Look = {
  ...GOLDEN_HOUR,
  sunDir: [0.15, 0.95, 0.35],
  sunColor: '#fff0d6',
  sunIntensity: 2.6,
  skyLight: '#f0e2c8',
  groundLight: '#8a5a38',
  hemiIntensity: 0.85,
  horizon: '#a87a55',
  zenith: '#6a4a33',
  fog: '#8a6448',
  fogNear: 30,
  fogFar: 140,
  exposure: 1.12,
  bloom: 0.36,
  vignette: 0.5,
  saturation: 0.12,
  contrast: 0.12,
};
/** macro coucher (S13) : soleil très bas orange-rose */
export const LOOK_MACRO_COUCHER: Look = {
  ...LOOK_MACRO_DORE,
  sunDir: [-0.7, 0.11, -0.7],
  sunColor: '#ff9a5c',
  sunIntensity: 3.1,
  skyLight: '#9a9ae0',
  horizon: '#f59a6a',
  zenith: '#5a5aa8',
  fog: '#e9a07a',
  bloom: 0.45,
};
/** macro crépuscule (S12 fin) */
export const LOOK_MACRO_CREPUSCULE: Look = {
  ...LOOK_MACRO_DORE,
  sunDir: [0.6, 0.1, -0.8],
  sunColor: '#ff8a6a',
  sunIntensity: 1.5,
  skyLight: '#7078c0',
  groundLight: '#4a3040',
  hemiIntensity: 0.85,
  horizon: '#d08a8a',
  zenith: '#2c3070',
  fog: '#8d6f9c',
  etoiles: 0.1,
};

// ——— Composants ———
/** Bloc-diagramme du sous-sol (échelle paysage). */
export const CoupeSol: React.FC<PropsCoupeSol> = (p) => <CoupeSolScene {...p} />;

/** Transition S05 : la caméra (REPERES_SOUSSOL.cameras.s05(t)) traverse la surface puis la terre jusqu'au réseau. */
export const PlongeeSol: React.FC<{ f: number; t: number; reseau?: number; flux?: number }> = ({ f, t, reseau = 0.12, flux = 0.25 }) => (
  <PlongeeScene f={f} t={t} cam={camS05(t).pos} reseau={reseau} flux={flux} />
);

/** Décors macro (1 u = 1 cm) : 'litiere', 'galerie', 'sommet'. */
export const MacroSol: React.FC<PropsMacroSol> = (p) => <MacroSolScene {...p} />;

// ——— Chemins de file (macro) pour FileTermites ———
const sGal = Array.from({ length: 21 }, (_, i) => 0.03 + (i / 20) * 0.92);
export const CHEMINS_MACRO = {
  /** plancher de la galerie montante, du bas (s = 0,03) vers la sortie (s = 0,95) ; repère local : plancherGalerie(s) */
  galerie: sGal.map((s) => plancherGalerie(s).p) as V3[],
  /** litière : du fond du trou vers la feuille à tirer (puis retour en sens inverse) */
  litiere: [[0, -1.2, 0], [0, -0.35, 0.05], [0.25, solLitiere(0.25, 0.6) + 0.02, 0.6], [0.7, solLitiere(0.7, 1.4), 1.4], [1.2, solLitiere(1.2, 2.2), 2.2]] as V3[],
  /**
   * tirer la feuille (S06 fin) : termite posé à `termite`, cap `yaw` (degrés), action 'tireFeuille' ; il recule vers le trou.
   * La feuille se pose sur reperesTermite(props).prise avec lacet = yaw·π/180 − π/2 (elle s'étend devant lui, en biais vers le fond).
   */
  litiereFeuille: { termite: [0.55, solLitiere(0.55, -0.4) + 0.02, -0.4] as V3, yaw: 125 },
  /** sommet : sortie du trou puis marche jusqu'au bord du tas frais où l'on dépose (dernier point) */
  sommet: [[0, -1.0, 0], [0, -0.3, 0], [0.3, solSommet(0.3, 0.45) + 0.02, 0.45], [0.75, solSommet(0.75, 1.0), 1.0], [1.2, solSommet(1.2, 1.5), 1.5]] as V3[],
  /** sommet : retour vers le trou après le dépôt */
  sommetRetour: [[1.2, solSommet(1.2, 1.5), 1.5], [0.55, solSommet(0.55, 0.62), 0.62], [0.1, solSommet(0.1, 0.1) - 0.1, 0.1], [0, -1.0, 0]] as V3[],
};

// ——— Caméras ———
const S05_CLES: [number, Cam][] = [
  [0, { pos: [-12.6, 2.0, 22.4], target: [-17.0, 0.6, 15.8], fov: 40, bokeh: 0.6 }],
  [0.3, { pos: [-13.6, 1.75, 21.0], target: [-15.4, 0.05, 17.6], fov: 40, bokeh: 0.8 }],
  [0.46, { pos: [-14.6, 0.45, 20.0], target: [-15.0, -1.3, 14.0], fov: 42, bokeh: 0.4 }],
  // traversée franche de la surface (une image) : pas de « bouillie » de blocs collés à l'objectif
  [0.475, { pos: [-14.9, -0.75, 19.8], target: [-15.0, -1.5, 12.5], fov: 42, bokeh: 0 }],
  [1, { pos: [-15.0, -2.6, 19.6], target: [-15.0, -2.8, 12.5], fov: 42, bokeh: 0 }],
];
const camS05 = (t: number): Cam => camKeys(t * 1000, S05_CLES.map(([k, c]) => [k * 1000, c, E.inOut] as [number, Cam, typeof E.inOut]));
const S06_LARGE: Cam = { pos: [-33, 7.5, 33], target: [3, -0.9, 9], fov: 44 };
const S06_DEBUT: Cam = { pos: [-15.0, -2.6, 19.6], target: [-15.0, -2.8, 12.5], fov: 42 };
const S12_DEBUT: Cam = { pos: [-30, 7.5, 34], target: [4, -1.8, 9], fov: 44 };
const S12_FIN: Cam = { pos: [-12, 3.2, 25], target: [2, 0.2, 11], fov: 42 };

export const REPERES_SOUSSOL = {
  coupe: {
    zFace: Z_FACE,
    buttesX: BUTTES_X,
    trousX: TROUS_X,
    /** sommet de la butte i (0, 1, 2) sur la coupe, là où arrivent les boulettes */
    sommetButte: (i: number): V3 => [BUTTES_X[i], H_BUTTE, Z_FACE - 0.2],
    /** point de la face pour une étiquette : le réseau au milieu, à 2 m de profondeur */
    reseau: [-10, -2.2, Z_FACE + 0.1] as V3,
  },
  /** Mondo en S05 : debout sur la surface au pied de la première butte (il regarde ses pieds) */
  mondoS05: [-15.6, 0, 17.6] as V3,
  macro: {
    trouLitiere: [0, 0, 0] as V3,
    trouSommet: [0, 0, 0] as V3,
    /** repère du plancher de la galerie (point, « haut » local vers l'axe, « avant » vers la sortie), s de 0 à 1 */
    plancherGalerie,
    solLitiere,
    solSommet,
  },
  /** réglages conseillés (valeurs à animer sur le plan) */
  reglages: {
    s05: { reseau: 0.12, flux: 0.25 },
    s06: { reseau: [0.12, 1] as [number, number], flux: [0.25, 1] as [number, number] },
    s12: { reseau: [0.8, 1] as [number, number], flux: 1 },
  },
  cameras: {
    /** S05, t 0 → 1 : au pied de la butte (Mondo), regard vers les pieds, traversée de la surface vers t ≈ 0,5, descente le long des couches */
    s05: camS05,
    /** S06 réseau, u 0 → 1 : recul depuis la fin de S05 jusqu'au bloc-diagramme en biais (les 3 buttes) */
    s06Reseau: (u: number): Cam => camKeys(u * 1000, [[0, S06_DEBUT], [1000, S06_LARGE, E.inOut]]),
    s06Large: S06_LARGE,
    /** S06 litière (macro), u 0 → 1 : ras du sol, lente approche du trou */
    s06Litiere: (u: number): Cam => camKeys(u * 1000, [
      [0, { pos: [-1.3, 2.3, 4.1], target: [0.45, 0.25, -0.3], fov: 38, bokeh: 8 }],
      [1000, { pos: [-1.1, 2.0, 3.6], target: [0.3, 0.25, -0.2], fov: 38, bokeh: 9 }, E.inOut],
    ]),
    /** S07 galerie (macro), u 0 → 1 : face à la coupe, la caméra monte avec la file */
    s07Galerie: (u: number): Cam => camKeys(u * 1000, [
      [0, { pos: [1.0, -2.4, 7.6], target: [-0.6, -2.6, 0], fov: 34, bokeh: 2.5 }],
      [1000, { pos: [1.9, 2.0, 7.6], target: [0.9, 2.3, 0], fov: 34, bokeh: 2.5 }, E.inOut],
    ]),
    /** S07 sommet (macro), u 0 → 1 : au ras du sommet de la butte, la plaine floue derrière */
    s07Sommet: (u: number): Cam => camKeys(u * 1000, [
      [0, { pos: [3.4, 2.1, 6.6], target: [0.6, 0.3, 0.6], fov: 32, bokeh: 6 }],
      [1000, { pos: [2.6, 1.7, 5.4], target: [0.7, 0.3, 0.8], fov: 32, bokeh: 7 }, E.inOut],
    ]),
    /** S12, u 0 → 1 : bloc-diagramme au crépuscule, lente approche de la butte du milieu */
    s12: (u: number): Cam => camKeys(u * 1000, [[0, S12_DEBUT], [1000, S12_FIN, E.inOut]]),
  },
  ombres: {
    coupe: { shadowSize: 34, shadowCenter: [-2, 0, 6] as V3 },
    plongee: { shadowSize: 16, shadowCenter: [-16, 0, 15] as V3 },
    macro: { shadowSize: 9, shadowCenter: [0.5, 0, 0.5] as V3 },
    galerie: { shadowSize: 9, shadowCenter: [0, 0, 0] as V3 },
  },
  looks: {
    coupe: LOOK_SOUSSOL,
    crepuscule: LOOK_CREPUSCULE_SOUSSOL,
    macroDore: LOOK_MACRO_DORE,
    macroSousSol: LOOK_MACRO_SOUSSOL,
    macroCoucher: LOOK_MACRO_COUCHER,
    macroCrepuscule: LOOK_MACRO_CREPUSCULE,
  },
};
