import type { Cam, V3 } from '../../../kit/camera';
import { dist } from '../../../kit/camera';
import { GOLDEN_HOUR, Look } from '../../../kit/Stage';
import { soleil } from '../../../kit/saisons';
import { CHENAL, fondChenal, hauteurSol, ROCHER, MUSA } from './relief';
import { surfaceFlot } from './flot';

// Repères, caméras conseillées et looks du détroit (échelle B : 1 unité = 10 m ; +X est, +Z sud, mer à y = 0).

export const LOOK_DETROIT_SOLEIL: Look = {
  ...GOLDEN_HOUR,
  sunDir: soleil(-50, 30),
  sunColor: '#fff0d6',
  sunIntensity: 3.3,
  skyLight: '#a6c6f0',
  groundLight: '#7d6c4c',
  hemiIntensity: 0.55,
  horizon: '#cfe2f1',
  zenith: '#3b7ad0',
  fog: '#cadcec',
  fogNear: 1500,
  fogFar: 4600,
  exposure: 0.9,
  bloom: 0.24,
  vignette: 0.34,
  saturation: 0.14,
  contrast: 0.1,
  brumeCiel: 0.035,
  eau: {
    peu: '#3cc7bd',
    profond: '#0b3a70',
    profondeur: 5,
    alphaPeu: 0.72,
    alphaProfond: 0.97,
    reflet: 0.42,
    refletTeinte: '#a8d0ee',
    refletNeutre: 0.4,
    lisiere: '#61705a',
    rive: 0.2,
    ecume: '#f4f8f6',
    ecumeForce: 0.75,
    ecumeLargeur: 2.4,
    vagues: 0.8,
    scintille: 1.2,
    vitesse: 0.8,
    pixel: 1,
  },
};

export const LOOK_DETROIT_ANCIEN: Look = {
  ...LOOK_DETROIT_SOLEIL,
  sunDir: soleil(62, 27),
  sunColor: '#ffc690',
  sunIntensity: 3.1,
  skyLight: '#c9a9a0',
  groundLight: '#7a5236',
  hemiIntensity: 0.6,
  horizon: '#f0b47e',
  zenith: '#7f7fa8',
  fog: '#e6b088',
  fogNear: 1000,
  fogFar: 3800,
  exposure: 0.92,
  bloom: 0.32,
  vignette: 0.4,
  saturation: 0.1,
  contrast: 0.12,
  brumeCiel: 0.06,
  eau: { ...LOOK_DETROIT_SOLEIL.eau, peu: '#3aa39c', profond: '#123e5a', refletTeinte: '#e8c0a0', lisiere: '#6a4a36', scintille: 1.0 },
};

/** Le look recalé pour une caméra : brume reculée en grand recul, rapprochée en plan serré. */
export function lookDetroit(nom: 'soleil' | 'ancien', cam: Cam): Look {
  const L = nom === 'soleil' ? LOOK_DETROIT_SOLEIL : LOOK_DETROIT_ANCIEN;
  const d = dist(cam.pos, cam.target);
  const k = Math.min(1.2, Math.max(0.4, d / 1300));
  return { ...L, fogNear: L.fogNear * k, fogFar: Math.min(4600, L.fogFar * Math.max(0.7, k)) };
}

// ——— Le mur ———
export const MUR = { x: 0, n: 47, cote: 30, zNord: -700, haut: 26 };
/** centre de la base du bloc i (0 = côté espagnol, n − 1 = dernier, côté marocain) */
export const baseBloc = (i: number): V3 => {
  const z = MUR.zNord + MUR.cote / 2 + i * MUR.cote;
  return [MUR.x, Math.max(-32, Math.min(MUR.haut - 12, hauteurSol(MUR.x, z, 'aujourdhui'))), z];
};
const dernier = baseBloc(MUR.n - 1);
const solPlage = (x: number, z: number) => hauteurSol(x, z, 'aujourdhui');
/** où le dernier bloc retiré est reposé (sur la plage marocaine) */
export const BLOC_RETIRE: V3 = [52, solPlage(52, 772), 772];

// ——— Le rocher de Mondo au bord de la cascade ———
const xR = 236, zR = 214;
const solR = hauteurSol(xR, zR, 'ancien');
export const ROCHER_MONDO = { pied: [xR, solR, zR] as V3, sommet: [xR, solR + 18, zR] as V3 };

// ——— Repère d'échelle (tour de 330 m) sur la rive sud du chenal ———
const xT = 330, zT = 250;
export const TOUR_ECHELLE: V3 = [xT, hauteurSol(xT, zT, 'ancien'), zT];

const cam = (pos: V3, target: V3, fov = 40, extra: Partial<Cam> = {}): Cam => ({ pos, target, fov, ...extra });
const yD = MUR.haut;

export const REPERES_DETROIT = {
  echelle: '1 unité = 10 m',
  mer: 0,
  goulet: { x: 0, zNord: -700, zSud: 700, largeur: 1400 },
  rocherGibraltar: { sommet: [ROCHER.x - 8, ROCHER.haut, -1000] as V3 },
  djebelMusa: MUSA,
  mur: {
    ...MUR,
    baseBloc,
    /** dessus du dernier bloc posé (pour la main de Mondo) */
    dessusDernier: [dernier[0], yD, dernier[2]] as V3,
    dernier,
    retire: BLOC_RETIRE,
    /** Mondo à côté du dernier bloc, debout sur la plage marocaine (échelle conseillée ×14 : Mondo ≈ 21 de haut) */
    mondo: { at: [-34, solPlage(-34, 742), 742] as V3, yaw: 70, echelle: 14 },
  },
  digue: { x0: CHENAL.xSeuil0, x1: CHENAL.xSeuil1, demi: 200, yBase: -20, yDessus: 8, breche: 150 },
  chenal: { ...CHENAL, fond: fondChenal, surface: surfaceFlot },
  /** Mondo sur un rocher au bord de la cascade (rive sud) : sommet = où poser ses pieds ; échelle conseillée ×8 */
  rocherMondo: { ...ROCHER_MONDO, echelle: 8, yaw: -60 },
  tourEchelle: TOUR_ECHELLE,
  hauteurSol,
  cameras: {
    /** S01 : le détroit en 3/4 vu du Maroc, l'Espagne et le Rocher au fond, le mur se pose de loin vers nous */
    s01: cam([-520, 560, 880], [230, 0, -300], 44),
    /** S01 fin : rapproché sur le dernier bloc et la plage (Mondo à gauche du bloc) */
    s01Fin: cam([-150, 62, 925], [12, 18, 712], 40),
    /** S09 : la digue de roche vue de la pente (est), l'océan plein derrière, le bassin en contrebas */
    s09: cam([330, 92, 300], [-10, -6, 0], 40),
    /** S09 serré : la brèche du milieu */
    s09Pres: cam([150, 30, 120], [10, -2, 0], 40),
    /** S10 : la cascade vue du bassin, en contre-plongée : l'océan tombe vers nous dans la brume */
    s10: cam([860, -95, 330], [240, -70, -10], 42),
    /** S10 de profil depuis la rive sud, avec la tour de 330 m pour l'échelle */
    s10Profil: cam([470, 10, 470], [290, -60, 60], 44),
    /** S10 Mondo : le rocher au bord du flot, la cascade qui plonge derrière */
    s10Mondo: cam([xR + 95, solR + 40, zR + 120], [xR - 40, solR - 10, zR - 70], 40),
    /** S10 plongée : du seuil, on regarde le flot dévaler la pente */
    s10Plongee: cam([-90, 55, 150], [420, -130, -10], 46),
    /** S13 : comme S01 aujourd'hui, le courant file tranquillement */
    s13: cam([-520, 560, 880], [230, 0, -300], 44),
    /** S13 serré : Mondo retire le dernier bloc */
    s13Pres: cam([-150, 62, 925], [12, 18, 712], 40),
  },
  /** demi-taille d'ombres conseillée par caméra (passer à <Stage shadowSize>) */
  ombres: { s01: 1100, s01Fin: 160, s09: 380, s09Pres: 180, s10: 900, s10Profil: 700, s10Mondo: 220, s10Plongee: 700, s13: 1100, s13Pres: 160 } as Record<string, number>,
  look: lookDetroit,
};
