import type { Look } from '../../../kit/Stage';
import type { Cam, V3 } from '../../../kit/camera';
import { mixCam } from '../../../kit/camera';
import { E } from '../../../../anim/motion';
import { COUPE, GEOLOGUE } from './coupe';
import { JETEE } from './jetee';
import { FALAISE, niveauFalaise } from './falaise';
import { clamp, lerp, lisse } from './commun';

// Looks, caméras conseillées et repères des gros plans (S04 jetée, S08 coupe du fond marin, S11 falaise du bassin).

/** S04 : soleil méditerranéen franc, mer turquoise, ombres nettes de l'échelle sur le mur. */
export const LOOK_GROSPLANS_SOLEIL: Look = {
  sunDir: [0.62, 0.62, 0.48],
  sunColor: '#fff0d6',
  sunIntensity: 3.6,
  skyLight: '#a9cdf2',
  groundLight: '#c9b48e',
  hemiIntensity: 0.55,
  horizon: '#cfe4f4',
  zenith: '#3d7fd6',
  fog: '#cfe0ec',
  fogNear: 60,
  fogFar: 420,
  exposure: 0.86,
  bloom: 0.22,
  vignette: 0.36,
  saturation: 0.12,
  contrast: 0.1,
  eau: { peu: '#3fb8b2', profond: '#0f4f7c', profondeur: 3, alphaPeu: 0.6, alphaProfond: 0.92, refletTeinte: '#a6d4ea', ecume: '#f4f8f4', ecumeForce: 0.9, ecumeLargeur: 0.6, vagues: 0.8, scintille: 1.2 },
};
/** S08 : plein jour au-dessus, eau bleue qui s'assombrit vers le bas dans la coupe, sel blanc éclairé. */
export const LOOK_GROSPLANS_SOUSMER: Look = {
  sunDir: [0.38, 0.85, 0.62],
  sunColor: '#fff4e2',
  sunIntensity: 3.3,
  skyLight: '#a8c8ee',
  groundLight: '#7f8a90',
  hemiIntensity: 0.62,
  horizon: '#d2e4f2',
  zenith: '#3a78d0',
  fog: '#c8dcec',
  fogNear: 260,
  fogFar: 1600,
  exposure: 0.84,
  bloom: 0.3,
  vignette: 0.4,
  saturation: 0.12,
  contrast: 0.1,
  eau: { peu: '#2f9fc4', profond: '#0b3f6e', profondeur: 4, alphaPeu: 0.85, alphaProfond: 0.96, refletTeinte: '#a6d0ea', vagues: 0.9, scintille: 1.1, ecumeForce: 0 },
};
/** S11 : époque ancienne, ciel orangé poussiéreux, roche brune, eau de l'Atlantique vert-bleu chargée d'écume. */
export const LOOK_GROSPLANS_ANCIEN: Look = {
  sunDir: [0.72, 0.42, 0.55],
  sunColor: '#ffc88e',
  sunIntensity: 3.4,
  skyLight: '#d6b08e',
  groundLight: '#8a5e42',
  hemiIntensity: 0.55,
  horizon: '#f0b67a',
  zenith: '#6f84a8',
  fog: '#e2a978',
  fogNear: 80,
  fogFar: 700,
  exposure: 0.9,
  bloom: 0.3,
  vignette: 0.42,
  saturation: 0.1,
  contrast: 0.12,
  brumeCiel: 0.08,
  eau: { peu: '#5fb4a4', profond: '#2a6a72', profondeur: 3.5, alphaPeu: 0.75, alphaProfond: 0.95, refletTeinte: '#e8c09a', refletNeutre: 0.6, ecume: '#f2f4ee', ecumeForce: 1, ecumeLargeur: 1.4, vagues: 1.6, scintille: 1.3, vitesse: 1.6 },
};

const cam = (pos: V3, target: V3, fov: number, extra: Partial<Cam> = {}): Cam => ({ pos, target, fov, ...extra });

/** S04 : niveau conseillé (0 → −8 m, départ doux) ; la caméra descend avec l'eau en gardant l'échelle et la règle au centre. */
const niveauS04 = (u: number) => -8 * E.inOut(clamp(u, 0, 1));
const s04 = (u: number): Cam => {
  const k = E.inOut(clamp(u, 0, 1));
  return cam([lerp(7.2, 7.0, k), lerp(0.9, -4.6, k), lerp(9.6, 10.2, k)], [lerp(0.2, 0.5, k), lerp(-0.9, -6.4, k), 0], 46);
};
/** S08 : la coupe en large, légère avancée */
const s08Coupe = (u: number): Cam => {
  const k = E.out(clamp(u, 0, 1));
  return cam([lerp(65, 60, k), lerp(10.5, 9, k), lerp(94, 86, k)], [10, lerp(-24, -23.5, k), 4], 40);
};
/** S08 : le géologue sur le pont, devant la table à carottes (le derrick derrière lui) */
const s08Pont = (u: number): Cam => {
  const k = E.inOut(clamp(u, 0, 1));
  const g = GEOLOGUE.at;
  return cam([g[0] + lerp(-1.9, -1.5, k), g[1] + lerp(1.7, 1.55, k), g[2] + lerp(5.2, 4.4, k)], [g[0] + 0.5, g[1] + 1.15, g[2]], 38, { focus: 5, bokeh: 1.2 });
};
/** S08 : TEMPS conseillés (fractions du plan) : forage, carotte, départ du geste du géologue, bascule vers le pont */
export const TEMPS_S08 = { forage: [0.03, 0.42], carotte: [0.4, 0.78], bascule: [0.56, 0.74], geste: 0.72 };
const forageS08 = (u: number) => lisse(TEMPS_S08.forage[0], TEMPS_S08.forage[1], u);
const carotteS08 = (u: number) => lisse(TEMPS_S08.carotte[0], TEMPS_S08.carotte[1], u);
/** S08 enchaîné : large → envol vers le pont (distance interpolée en logarithme) → géologue */
const s08 = (u: number): Cam => {
  const [a, b] = TEMPS_S08.bascule;
  if (u <= a) return s08Coupe(u / a);
  if (u >= b) return s08Pont((u - b) / (1 - b));
  const t = E.inOut((u - a) / (b - a));
  const A = s08Coupe(1), Bc = s08Pont(0);
  const tgt: V3 = [lerp(A.target[0], Bc.target[0], t), lerp(A.target[1], Bc.target[1], E.out(t)), lerp(A.target[2], Bc.target[2], t)];
  const dA: V3 = [A.pos[0] - A.target[0], A.pos[1] - A.target[1], A.pos[2] - A.target[2]];
  const dB: V3 = [Bc.pos[0] - Bc.target[0], Bc.pos[1] - Bc.target[1], Bc.pos[2] - Bc.target[2]];
  const lA = Math.hypot(...dA), lB = Math.hypot(...dB);
  const l = Math.exp(lerp(Math.log(lA), Math.log(lB), t));
  const d: V3 = [lerp(dA[0] / lA, dB[0] / lB, t), lerp(dA[1] / lA, dB[1] / lB, t), lerp(dA[2] / lA, dB[2] / lB, t)];
  const n = Math.hypot(...d);
  const m = mixCam(A, Bc, t);
  return { ...m, pos: [tgt[0] + (d[0] / n) * l, tgt[1] + (d[1] / n) * l, tgt[2] + (d[2] / n) * l], target: tgt, bokeh: t > 0.8 ? Bc.bokeh : 0, focus: l };
};
/** S11 : la caméra monte avec l'eau, la ligne d'eau reste dans le tiers bas */
const s11 = (u: number): Cam => {
  const y = niveauFalaise(lisse(0, 1, u));
  return cam([28, y + 7, 50], [-3, y + 9.5, 0], 50);
};

export const REPERES_GROSPLANS = {
  jetee: JETEE,
  coupe: COUPE,
  falaise: FALAISE,
  /** géologue sur le pont du bateau-foreuse (monde) : <Humain at={geologue.at} yaw={geologue.yaw} … /> (CoupeFondMarin le pose seul avec `geologue`) */
  geologue: GEOLOGUE,
  /** haut et bas de la couche de sel sur la face avant (monde), pour la ligne « + DE 1 KM » de l'habillage */
  sel: { haut: [20, COUPE.vase, COUPE.face] as V3, bas: [20, COUPE.sel, COUPE.face] as V3 },
  /** pilotage conseillé : u = avancement 0…1 du plan */
  pilotage: { niveauS04, forageS08, carotteS08, niveauS11: (u: number) => lisse(0, 1, u) },
  cameras: { s04, s08, s08Coupe, s08Pont, s11 },
  /** réglages d'ombres du Stage par plan ({...REPERES_GROSPLANS.ombres.s04}) */
  ombres: {
    s04: { shadowSize: 16, shadowCenter: [0, -3, 2] as V3 },
    s08Coupe: { shadowSize: 60, shadowCenter: [4, 4, 0] as V3 },
    s08Pont: { shadowSize: 12, shadowCenter: [GEOLOGUE.at[0], GEOLOGUE.at[1], GEOLOGUE.at[2]] as V3 },
    s11: { shadowSize: 60, shadowCenter: [0, 12, 4] as V3 },
  },
};
