import * as THREE from 'three';
import { V3 } from '../../../kit/camera';

// Cotes de la maison et de son terrain (contrat, 1 unité = 1 m) + petits outils d'animation « pose avec rebond ».

export const DEG = Math.PI / 180;
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const clamp01 = (t: number) => (t < 0 ? 0 : t > 1 ? 1 : t);
/** progression de p entre a et b, bornée à [0, 1] */
export const seg = (p: number, a: number, b: number) => clamp01((p - a) / (b - a));
export const sortie = (t: number) => 1 - Math.pow(1 - clamp01(t), 3);
export const entree = (t: number) => Math.pow(clamp01(t), 2);
/** 0 → 1 avec dépassement et rebond amorti (arrive exactement à 1 pour t = 1) */
export const ressort = (t: number) => {
  const u = clamp01(t);
  return 1 - Math.exp(-5 * u) * Math.cos(2.5 * Math.PI * u) * (1 - u);
};

/**
 * Pose d'une pièce : chute (accélérée, un peu étirée) jusqu'à l'impact à `at`, puis écrasement 20 % et rebond amorti.
 * h : hauteur relative (1 = départ, 0 = posée) ; sq : échelle verticale ; v : âge depuis l'impact (0…1, −1 avant) ; vis.
 */
export function pose(p: number, at = 0.45) {
  if (p <= 0) return { h: 1, sq: 1, v: -1, vis: false };
  if (p < at) {
    const u = p / at;
    return { h: 1 - u * u, sq: 1 + 0.14 * u, v: -1, vis: true };
  }
  const v = (p - at) / (1 - at);
  const amort = Math.exp(-5 * v) * (1 - v);
  return { h: Math.abs(Math.sin(v * Math.PI * 2.2)) * amort * 0.14, sq: 1 - 0.2 * Math.cos(v * Math.PI * 3) * amort, v, vis: true };
}

const TAN40 = Math.tan(40 * DEG);

export const COTES = {
  terrain: { x0: -11, x1: 4, z0: -8, z1: 9, bas: -3, socle: -6.5, loin: -90 },
  /** limite du gel */
  yGel: -0.8,
  strates: { herbe: -0.1, terre: -1.2, humide: -3 },
  maison: { x0: -4, x1: 4, z0: -3, z1: 3, ep: 0.3 },
  /** tout ce qui est au-delà part avec la maison ouverte (prop coupe) */
  xCoupe: 3.7,
  semelle: { bas: -1, haut: 0.2, deborde: 0.1 },
  bande: { y: 0.2, ep: 0.05 },
  murs: { bas: 0.2, haut: 2.8, assise: 0.2, assises: 13 },
  plafond: { bas: 2.8, haut: 3.0 },
  toitPlat: { bas: 3.0, haut: 3.2, rebord: 0.14, debord: 0.2 },
  toit: { pente: 40, zEgout: 3.5, yEgout: 2.6, yFaite: 2.6 + 3.5 * TAN40, debordX: 0.3, ep: 0.12, long: 3.5 / Math.cos(40 * DEG) },
  porte: { x0: -0.45, x1: 0.45, haut: 2.3, trou: 2.4 },
  fenetres: [
    { nom: 'salon', mur: 0, a: -3.0, b: -1.8 },
    { nom: 'cuisine', mur: 0, a: 1.8, b: 3.0 },
    { nom: 'arriere', mur: 1, a: -2.2, b: -1.0 },
    { nom: 'gauche', mur: 2, a: 0.6, b: 1.8 },
  ],
  fenetreY: [1.0, 2.2] as [number, number],
  cloison: { z: 0, ep: 0.1, porte: [0.2, 1.0] as [number, number], hautPorte: 2.2 },
  gouttiere: { z: 3.6, y: 2.5, xDescente: 3.6 },
  tuyau: { x: 3.75, y: -0.4, z0: 3.6, z1: 8.2 },
  rigole: { x0: 1.0, x1: 3.95, z: 8.2 },
  seuil: { x0: -0.6, x1: 0.6, z0: 3.0, z1: 3.22 },
  paillasson: { x: 0, z: 3.45, l: 0.9, p: 0.46 },
} as const;

export const TAN_TOIT = TAN40;

/** Hauteur du dessus des tuiles au-dessus de z (toit en pente posé). */
export const yToitPente = (z: number) => COTES.toit.yEgout + (COTES.toit.zEgout - Math.abs(z)) * TAN40 + 0.1;

/** Repère d'un pan de toit pendant le pliage (e = 0 : à plat à y = 3,2 ; e = 1 : pente de 40°). côté +1 = avant (+Z). */
export function cadrePan(cote: 1 | -1, e: number) {
  const th = 40 * DEG * e;
  const s = Math.sin(th), c = Math.cos(th);
  const L = lerp(3.2, COTES.toit.long, clamp01(e));
  return {
    E: [0, lerp(3.2, COTES.toit.yEgout, e), cote * lerp(3.2, COTES.toit.zEgout, e)] as V3,
    /** vers le faîte */
    dir: [0, s, -cote * c] as V3,
    /** normale vers le ciel */
    nrm: [0, c, cote * s] as V3,
    L,
    th,
  };
}

const mX = new THREE.Vector3(), mY = new THREE.Vector3(), mZ = new THREE.Vector3();
/** Matrice d'un objet posé sur un pan : x le long du faîte, y = normale, z = vers l'égout ; s = distance depuis l'égout, h = hauteur. */
export function matricePan(out: THREE.Matrix4, cote: 1 | -1, e: number, x: number, s: number, h: number, inclin = 0, ech: V3 = [1, 1, 1]) {
  const P = cadrePan(cote, e);
  const th = P.th - inclin;
  const sn = Math.sin(th), cs = Math.cos(th);
  mX.set(cote, 0, 0).multiplyScalar(ech[0]);
  mY.set(0, cs, cote * sn).multiplyScalar(ech[1]);
  mZ.set(0, -sn, cote * cs).multiplyScalar(ech[2]);
  out.makeBasis(mX, mY, mZ);
  out.setPosition(x, P.E[1] + P.dir[1] * s + P.nrm[1] * h, P.E[2] + P.dir[2] * s + P.nrm[2] * h);
  return out;
}
