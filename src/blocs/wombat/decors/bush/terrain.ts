import * as THREE from 'three';
import { fbm, hash2, vnoise } from '../../../kit/noise';
import type { V3 } from '../../../kit/camera';
import { clamp, Cube, geometrieCubes, GrillePlancher, sm } from '../../../parachute/decors/nature/outils';
import { fusionner, mailler, Pose, Teinte } from './mailleur';
import { M } from './textures';
import { eucalyptus, fougere, mimosa, troncCouche } from './arbres';
import { arche, bombee, BOMBEE_DIM, dalle, profilBombee, souche } from './pierres';

// LE TERRAIN DU BUSH : une clairière allongée d'ouest en est, parcourue par le sentier du wombat, entre deux
// lisières d'eucalyptus. +X = est, +Z = sud ; les caméras sont au sud et regardent vers le nord (plans rapprochés)
// ou à l'ouest et regardent vers l'est (grand recul). Tout est construit UNE fois (getTerrainBush) et mémorisé.

export const ZONE = { x0: -46, z0: -60, sx: 144, sz: 104, sy: 30 };
export const YOFF = 10;

// ——— Les éléments imposés (cotes du contrat) ———
/** pierre plate vedette : dessus à 0,35, 1,3 × 0,6 */
export const VEDETTE = { x: 0, z: 0, lx: 1.3, lz: 0.6, haut: 0.35 };
/** souche du sentier : dessus à 0,45, diamètre 0,6 */
export const SOUCHE = { x: 5.6, z: 1.15, rayon: 0.3, haut: 0.45 };
/** seconde pierre plate du sentier : dessus à 0,35, 0,9 × 0,6 */
export const PIERRE2 = { x: 8.8, z: 1.0, lx: 0.9, lz: 0.6, haut: 0.35 };
/** pierre bombée de S04 (centre au sol) */
export const BOMBEE = { x: 13.4, z: -1.6 };
/** terrier : milieu du seuil dans le plan de la face sud du talus ; le tunnel part vers −Z */
export const TERRIER = { x: -3.5, z: -2, profondeur: 4 };

/** axe du sentier (x, z), du terrier vers l'est */
export const SENTIER: [number, number][] = [
  [-3.5, -2.6], [-3.45, -0.6], [-2.5, 0.95], [-0.6, 1.6], [1.8, 1.75], [4.0, 1.8], [5.6, 1.8], [8.8, 1.7], [11.0, 1.55], [13.2, 0.9],
  [15.0, -0.8], [16.2, -3.2], [18.5, -5.2], [21.5, -5.0], [24.0, -2.8], [26.5, -0.4], [29.5, 0.4], [32.5, -1.0], [35.0, -4.0], [38.0, -6.3],
  [42.0, -6.4], [45.5, -4.2], [49.0, -2.0], [53.0, -2.0], [57.0, -4.6], [62.0, -8.0], [70.0, -9.0], [80.0, -7.0], [98.0, -9.0],
];

function distSegment(px: number, pz: number, a: [number, number], b: [number, number]): number {
  const vx = b[0] - a[0], vz = b[1] - a[1];
  const t = clamp(((px - a[0]) * vx + (pz - a[1]) * vz) / (vx * vx + vz * vz), 0, 1);
  return Math.hypot(px - a[0] - vx * t, pz - a[1] - vz * t);
}
/** distance (m) du point (x, z) à l'axe du sentier */
export function distSentier(x: number, z: number): number {
  let d = 1e9;
  for (let k = 0; k + 1 < SENTIER.length; k++) d = Math.min(d, distSegment(x, z, SENTIER[k], SENTIER[k + 1]));
  return d;
}
/** point de l'axe du sentier à la distance s (m) du point n° `depuis`, et direction du sentier à cet endroit */
export function surSentier(s: number, depuis = 0): { x: number; z: number; dx: number; dz: number } {
  let reste = s;
  for (let k = depuis; k + 1 < SENTIER.length; k++) {
    const a = SENTIER[k], b = SENTIER[k + 1];
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (reste <= L || k + 2 === SENTIER.length) {
      const t = reste / L;
      return { x: a[0] + (b[0] - a[0]) * t, z: a[1] + (b[1] - a[1]) * t, dx: (b[0] - a[0]) / L, dz: (b[1] - a[1]) / L };
    }
    reste -= L;
  }
  const a = SENTIER[SENTIER.length - 1];
  return { x: a[0], z: a[1], dx: 1, dz: 0 };
}

/**
 * Axe de la clairière : la bande que les soleils rasants (couchant plein ouest, levant plein est) doivent pouvoir
 * enfiler sans rencontrer d'arbre. Aucun arbre à moins de 6 m de cet axe ; le sol y est plat (y = 0).
 */
export const axeClairiere = (x: number) => (x > 0 ? 1.2 - 0.105 * x : 1.2 + 0.035 * x);
const DEMI_CLAIRIERE = 6;

/**
 * L'échappée du nord : une trouée sans arbre qui part du sentier vers le nord (un peu vers l'ouest : c'est la
 * direction de la lune). Les caméras de S01, S03 et S04, qui regardent le nord, y voient le ciel, la lune et la
 * pente blonde ; les eucalyptus proches (z de −5 à −10) restent : la lune passe SOUS leurs houppiers, entre les troncs.
 */
export const dansEchappee = (x: number, z: number, marge = 0) => z < -10.5 && x > -0.5 + 0.122 * z - marge && x < 16 + 0.122 * z + marge;

/** talus du terrier : hauteur (m) en plus du sol */
function talus(x: number, z: number): number {
  const prof = TERRIER.z - z;
  if (prof <= 0) return 0;
  const pres = Math.abs(x - TERRIER.x) < 1.6;
  const p = pres ? prof : prof + (vnoise(x / 1.7, 3.3, 1011) - 0.5) * 1.6;
  if (p <= 0) return 0;
  const bouts = sm(-1.4, -2.9, x) * sm(-11.5, -8.5, x);
  // près de la bouche : une face franche de 2 m ; ailleurs : des gradins (1, 2, 3) qui cassent le mur
  return bouts * (pres ? 2 : 1 + sm(0.8, 1.6, p)) * (1 - sm(6, 10, p));
}

/** hauteur du dessus du sol (m, entier) dans la zone détaillée */
export function hauteurSol(x: number, z: number): number {
  const ecart = Math.abs(z - axeClairiere(x));
  const m = sm(DEMI_CLAIRIERE, DEMI_CLAIRIERE + 22, ecart);
  let r = (fbm(x / 30 + 5, z / 30, 911, 3) - 0.47) * 9 * m;
  // le bush monte doucement vers le nord, descend un peu vers le sud (l'horizon reste ouvert derrière les caméras)
  if (z < 0) r += sm(14, 70, -z) * 5;
  else r = Math.min(r, 1) - sm(16, 44, z) * 2;
  return Math.round(Math.max(r, talus(x, z)));
}

// ——— Arbres ———
type Arbre = { x: number; z: number; graine: number; quart: number; taille: number };
/** eucalyptus détaillés, placés à la main autour de la clairière */
const ARBRES_PRES: Arbre[] = [
  // lisière nord, tout près du sentier (fond des plans rapprochés : troncs clairs, houppiers au-dessus du cadre)
  { x: -12.5, z: -6.5, graine: 6, quart: 2, taille: 0.95 },
  { x: -6.4, z: -6.2, graine: 1, quart: 0, taille: 1.0 },
  { x: -3.3, z: -8.0, graine: 7, quart: 1, taille: 1.1 },
  { x: 1.8, z: -7.0, graine: 2, quart: 1, taille: 1.05 },
  { x: 8.6, z: -9.0, graine: 3, quart: 2, taille: 0.95 },
  { x: 10.3, z: -6.2, graine: 4, quart: 3, taille: 0.85 },
  { x: 15.6, z: -8.4, graine: 5, quart: 0, taille: 1.1 },
  { x: 19.5, z: -10.5, graine: 2, quart: 2, taille: 1.0 },
  { x: 24.5, z: -11.0, graine: 6, quart: 0, taille: 0.9 },
  { x: 31.5, z: -11.5, graine: 3, quart: 1, taille: 1.1 },
  { x: 38.5, z: -14.0, graine: 5, quart: 3, taille: 1.0 },
  // lisière sud (flanc droit du grand recul)
  { x: -7.0, z: 12.0, graine: 4, quart: 1, taille: 1.0 },
  { x: 21.0, z: 7.6, graine: 7, quart: 0, taille: 0.95 },
  { x: 28.5, z: 5.6, graine: 2, quart: 3, taille: 1.05 },
  { x: 36.5, z: 4.2, graine: 1, quart: 2, taille: 0.9 },
  { x: 44.0, z: 3.6, graine: 6, quart: 1, taille: 1.1 },
];
/** fougères arborescentes [x, z, graine, hauteur du stipe, envergure] */
const FOUGERES_ARBO: [number, number, number, number, number][] = [
  [-5.6, -2.9, 1, 1.5, 1.7], [3.5, -3.9, 2, 1.1, 1.5], [9.6, -3.2, 3, 1.7, 1.8], [12.0, -4.4, 4, 1.0, 1.4], [-9.6, -3.4, 5, 1.2, 1.6],
  [17.5, -8.0, 1, 1.4, 1.7], [23.0, -8.6, 2, 1.0, 1.5], [4.6, -9.5, 3, 1.3, 1.6], [26.0, 5.6, 4, 1.2, 1.6],
];
/** mimosas [x, z, graine, taille] */
const MIMOSAS: [number, number, number, number][] = [
  [20.5, -7.6, 1, 2.1], [-10.2, -4.6, 2, 2.0], [16.6, -6.0, 3, 2.3], [12.4, -15.5, 1, 2.4], [22.5, 6.2, 2, 2.2], [-14.5, 6.5, 3, 2.3], [29.0, -8.6, 1, 2.0], [-2.0, -19.0, 2, 2.2], [6.0, -27.0, 3, 2.5],
];
/** troncs morts couchés [x, z, graine, quart, longueur] */
const COUCHES: [number, number, number, number, number][] = [
  [2.9, -2.35, 1, 0, 3.2], [-9.0, 3.6, 2, 1, 2.8], [19.2, 2.8, 3, 0, 3.4], [10.4, 4.6, 2, 0, 2.6],
];

/** piédestaux du sentier au-delà de la pierre bombée (pierres et souches), calculés une fois */
export type Piedestal = { nom: string; type: 'pierre' | 'souche'; x: number; z: number; haut: number; demi: number };
export const PIEDESTAUX_LOIN: Piedestal[] = Array.from({ length: 7 }, (_, n) => {
  const p = surSentier(3.0 + n * 3.5, 11);
  const cote = n % 2 ? 1 : -1;
  const ecart = 1.45 + hash2(n, 3, 1021) * 0.3;
  const type: 'pierre' | 'souche' = n % 3 === 1 ? 'souche' : 'pierre';
  const haut = type === 'souche' ? 0.4 + Math.round(hash2(n, 5, 1021) * 2) * 0.1 : 0.3 + Math.round(hash2(n, 5, 1021) * 2) * 0.1;
  return { nom: `p${n + 4}`, type, x: p.x - p.dz * ecart * cote, z: p.z + p.dx * ecart * cote, haut, demi: type === 'souche' ? 0.3 : 0.4 };
});

/** faces des parois du terrier (clé « x,y,z,face » en indices de grille) : assombries, quel que soit le bloc */
const parois = new Set<string>();

const teinteSol: Teinte = (x, y, z, id, face) => {
  if ((id === M.talus || id === M.terrier || id === M.sentier) && parois.has(`${x},${y},${z},${face}`)) return face === 0 ? 0.42 : 0.2;
  const l = 0.86 + 0.2 * vnoise(x / 9, z / 9, 1031) + 0.1 * vnoise(x / 31 + 2.2, z / 31, 1032);
  if (id === M.herbe || id === M.herbeRase || id === M.talus) {
    const k = vnoise(x / 15 + 7.7, z / 15, 1033) - 0.5;
    return [l * (1 + 0.08 * k), l * (1 - 0.02 * k), l * (1 - 0.22 * k)];
  }
  if (id === M.granit) return 0.82 + 0.26 * vnoise(x / 3, z / 3, 1034);
  return l;
};

export type TerrainBush = {
  sol: THREE.BufferGeometry;
  /** hauteur du sol par colonne (index x − x0 + sx × (z − z0)) */
  hauteurs: Int16Array;
  /** pierres, souches, arche du terrier, fougères, mimosas, troncs couchés */
  accessoires: THREE.BufferGeometry;
  arbresPres: THREE.BufferGeometry;
  arbresLoin: THREE.BufferGeometry;
  /** touffes d'herbe sèche, cailloux, lanières d'écorce (cubes colorés) */
  semis: THREE.BufferGeometry;
  /** collines boisées et plaine au-delà de la zone détaillée (cubes colorés) */
  lointain: THREE.BufferGeometry;
};

let cache: TerrainBush | null = null;

const PAILLES: [string, string][] = [['#c4ad6c', '#e8dba8'], ['#bca465', '#e0d09a'], ['#cfba7c', '#f0e4b6'], ['#b39a5c', '#d8c68e'], ['#c9b67c', '#ece0b0']];

/** touffe d'herbe sèche : gerbe de brins fins, les plus hauts au milieu ; `fin` = brins en deux tronçons (pointe plus mince, qui s'écarte) */
function touffeSeche(cubes: Cube[], x: number, y: number, z: number, h: number, graine: number, nb = 10, fin = false) {
  const [col, haut] = PAILLES[Math.floor(hash2(graine, 1, 1041) * PAILLES.length)];
  for (let k = 0; k < nb; k++) {
    const a = hash2(graine, k, 1042) * Math.PI * 2, d = hash2(graine, k, 1043) * 0.14;
    const hh = h * (1 - d * 3.2) * (0.55 + 0.45 * hash2(graine, k, 1044));
    const e = 0.016 + 0.014 * hash2(graine, k, 1045);
    const px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d;
    if (!fin) cubes.push({ c: [px, y + hh / 2, pz], s: [e, hh, e], col, haut });
    else {
      cubes.push({ c: [px, y + hh * 0.3, pz], s: [e, hh * 0.6, e], col });
      cubes.push({ c: [px + Math.cos(a) * e * 0.9, y + hh * 0.78, pz + Math.sin(a) * e * 0.9], s: [e * 0.6, hh * 0.44, e * 0.6], col: haut, haut });
    }
  }
  // un épi plus haut, plus clair
  if (hash2(graine, 9, 1046) > 0.6) cubes.push({ c: [x, y + h * 0.62, z], s: [0.014, h * 1.24, 0.014], col: '#d8c88c', haut: '#f6ebbc' });
}

export function getTerrainBush(): TerrainBush {
  if (cache) return cache;
  const { x0: X0, z0: Z0, sx: SX, sz: SZ, sy: SY } = ZONE;
  const g = new GrillePlancher(SX, SY, SZ);
  const hauteurs = new Int16Array(SX * SZ);
  const I = (gx: number, gz: number) => gx + SX * gz;
  for (let gz = 0; gz < SZ; gz++) for (let gx = 0; gx < SX; gx++) hauteurs[I(gx, gz)] = clamp(hauteurSol(gx + 0.5 + X0, gz + 0.5 + Z0), -YOFF + 2, SY - YOFF - 2);
  const hAt = (gx: number, gz: number) => hauteurs[I(clamp(gx, 0, SX - 1), clamp(gz, 0, SZ - 1))];
  const sol = (x: number, z: number) => hAt(Math.floor(x - X0), Math.floor(z - Z0));

  // arbres lointains de la zone détaillée : semis régulier bousculé, hors de la clairière
  const arbresLoin: Arbre[] = [];
  for (let qz = 0; qz < SZ / 7.5; qz++)
    for (let qx = 0; qx < SX / 7.5; qx++) {
      const x = X0 + (qx + 0.15 + hash2(qx, qz, 1051) * 0.7) * 7.5, z = Z0 + (qz + 0.15 + hash2(qx, qz, 1052) * 0.7) * 7.5;
      if (Math.abs(z - axeClairiere(x)) < DEMI_CLAIRIERE + 1.5 + hash2(qx, qz, 1053) * 3) continue;
      if (x > X0 + SX - 3 || z > Z0 + SZ - 3 || x < X0 + 3 || z < Z0 + 3) continue;
      // poche des caméras (au sud de la clairière, près de l'action) et abords des arbres détaillés
      if (x > -18 && x < 20 && z > 0 && z < 17) continue;
      if (ARBRES_PRES.some((a) => Math.hypot(a.x - x, a.z - z) < 4.5)) continue;
      if (dansEchappee(x, z, 2.5)) continue;
      if (hash2(qx, qz, 1054) > 0.8) continue;
      arbresLoin.push({ x, z, graine: 1 + Math.floor(hash2(qx, qz, 1055) * 6.99), quart: Math.floor(hash2(qx, qz, 1056) * 4), taille: hash2(qx, qz, 1057) > 0.5 ? 1 : 0.8 });
    }
  const troncs = [...ARBRES_PRES, ...arbresLoin];

  // ——— le sol ———
  for (let gz = 0; gz < SZ; gz++)
    for (let gx = 0; gx < SX; gx++) {
      const i = I(gx, gz);
      const x = gx + 0.5 + X0, z = gz + 0.5 + Z0;
      const top = hauteurs[i] + YOFF - 1;
      const bas = Math.max(0, Math.min(top, hAt(gx - 1, gz) + YOFF - 1, hAt(gx + 1, gz) + YOFF - 1, hAt(gx, gz - 1) + YOFF - 1, hAt(gx, gz + 1) + YOFF - 1) - 1);
      g.plancher[i] = bas;
      const dS = distSentier(x, z);
      const n1 = vnoise(x / 5.5, z / 5.5, 1061), n2 = hash2(gx, gz, 1062);
      const surTalus = talus(x, z) > 0.5;
      let surf: number;
      if (dS < 0.92 + (n2 - 0.5) * 0.3 && !surTalus) surf = M.sentier;
      else if (troncs.some((a) => Math.hypot(a.x - x, a.z - z) < 1.9 + n2 * 1.4)) surf = M.litiere;
      else if (dS < 2.2 && n2 > 0.55) surf = M.herbeRase;
      else if (n1 > 0.8) surf = M.terre;
      else if (n1 > 0.63 || n1 < 0.16) surf = M.herbeRase;
      else surf = M.herbe;
      for (let y = bas; y < top; y++) g.set(gx, y, gz, surTalus ? M.talus : M.terre);
      g.set(gx, top, gz, surTalus && surf !== M.litiere ? M.talus : surf);
    }
  // affleurements de granit (blocs d'un mètre), loin de l'action
  for (let n = 0; n < 60; n++) {
    const x = X0 + 4 + hash2(n, 1, 1071) * (SX - 8), z = Z0 + 4 + hash2(n, 2, 1071) * (SZ - 8);
    if (Math.abs(z - axeClairiere(x)) < 9 || (x > -18 && x < 20 && z > 0 && z < 17)) continue;
    const R = (dansEchappee(x, z) ? 0.8 : 1) + hash2(n, 3, 1071) * (dansEchappee(x, z) ? 0.7 : 1.6), y0 = sol(x, z) + YOFF;
    for (let dy = -1; dy <= 2; dy++)
      for (let dz = -3; dz <= 3; dz++)
        for (let dx = -3; dx <= 3; dx++)
          if (Math.hypot(dx / R, (dy + 0.4) / (R * 0.7), dz / (R * 0.85)) + (hash2(Math.floor(x) + dx * 7, Math.floor(z) + dz * 3 + dy * 13, 1072) - 0.5) * 0.4 < 1)
            g.set(Math.floor(x - X0) + dx, y0 + dy, Math.floor(z - Z0) + dz, M.granit);
  }
  // le tunnel du terrier : un boyau d'un bloc dans le talus, parois sombres
  {
    const gx = Math.floor(TERRIER.x - X0), y = YOFF;
    // le plancher « plein » du talus remonte au-dessus du boyau : on le redescend et on remplit les colonnes en vrai
    for (let k = 1; k <= TERRIER.profondeur + 1; k++)
      for (let dx = -1; dx <= 1; dx++) {
        const gz = Math.floor(TERRIER.z - Z0) - k, i = I(gx + dx, gz);
        for (let yy = y - 2; yy < g.plancher[i]; yy++) g.set(gx + dx, yy, gz, M.talus);
        g.plancher[i] = Math.min(g.plancher[i], y - 2);
      }
    for (let k = 1; k <= TERRIER.profondeur; k++) {
      const gz = Math.floor(TERRIER.z - Z0) - k;
      g.set(gx, y, gz, M.vide);
      // parois : les faces qui donnent sur le boyau sont assombries (0 dessus, 1 dessous, 2 = +X, 3 = −X, 4 = +Z)
      parois.add(`${gx - 1},${y},${gz},2`).add(`${gx + 1},${y},${gz},3`).add(`${gx},${y + 1},${gz},1`);
      if (k > 1) parois.add(`${gx},${y - 1},${gz},0`);
    }
    parois.add(`${gx},${y},${Math.floor(TERRIER.z - Z0) - TERRIER.profondeur - 1},4`);
    g.set(gx, y - 1, Math.floor(TERRIER.z - Z0) - 1, M.sentier);
  }
  const geoSol = mailler(g, { cellule: 1, texels: 16, origine: [X0, -YOFF, Z0], teinte: teinteSol });

  // ——— accessoires en petites cellules ———
  const acc: Pose[] = [
    { geo: dalle({ lx: VEDETTE.lx, lz: VEDETTE.lz, haut: VEDETTE.haut, graine: 1 }), at: [VEDETTE.x, 0, VEDETTE.z] },
    { geo: souche({ rayon: SOUCHE.rayon, haut: SOUCHE.haut, graine: 2, eclat: true }), at: [SOUCHE.x, 0, SOUCHE.z] },
    { geo: dalle({ lx: PIERRE2.lx, lz: PIERRE2.lz, haut: PIERRE2.haut, graine: 3 }), at: [PIERRE2.x, 0, PIERRE2.z] },
    { geo: bombee(1), at: [BOMBEE.x, 0, BOMBEE.z] },
    { geo: arche(1), at: [TERRIER.x, 0, TERRIER.z] },
    // petites pierres de compagnie autour des vedettes
    { geo: dalle({ lx: 0.45, lz: 0.35, haut: 0.2, graine: 11 }), at: [VEDETTE.x + 0.95, 0, VEDETTE.z - 0.25] },
    { geo: dalle({ lx: 0.3, lz: 0.25, haut: 0.1, graine: 12 }), at: [VEDETTE.x - 0.85, 0, VEDETTE.z - 0.3] },
    { geo: dalle({ lx: 0.5, lz: 0.4, haut: 0.25, graine: 13 }), at: [BOMBEE.x + 0.95, 0, BOMBEE.z - 0.8] },
    { geo: dalle({ lx: 0.35, lz: 0.3, haut: 0.15, graine: 14 }), at: [BOMBEE.x - 0.75, 0, BOMBEE.z - 0.65] },
    { geo: dalle({ lx: 0.4, lz: 0.3, haut: 0.15, graine: 15 }), at: [PIERRE2.x + 0.7, 0, PIERRE2.z - 0.45] },
    { geo: dalle({ lx: 0.5, lz: 0.4, haut: 0.2, graine: 18 }), at: [BOMBEE.x - 0.9, 0, 3.0] },
    { geo: dalle({ lx: 0.35, lz: 0.3, haut: 0.15, graine: 19 }), at: [6.9, 0, 3.6] },
    { geo: dalle({ lx: 0.9, lz: 0.7, haut: 0.45, c: 0.1, graine: 16 }), at: [-1.6, 0, -2.25] },
    { geo: dalle({ lx: 0.6, lz: 0.5, haut: 0.3, c: 0.1, graine: 17 }), at: [-5.2, 0, -1.7] },
  ];
  PIEDESTAUX_LOIN.forEach((p, n) => {
    acc.push({ geo: p.type === 'souche' ? souche({ rayon: p.demi, haut: p.haut, c: 0.1, graine: 20 + n, eclat: n % 2 === 0 }) : dalle({ lx: p.demi * 2 + 0.1, lz: p.demi * 1.6, haut: p.haut, c: 0.1, graine: 20 + n }), at: [p.x, 0, p.z], quart: n % 2 });
  });
  for (const [x, z, graine, stipe, env] of FOUGERES_ARBO) acc.push({ geo: fougere(graine, stipe, env), at: [x, sol(x, z), z], quart: graine });
  for (const [x, z, graine, taille] of MIMOSAS) acc.push({ geo: mimosa(graine, taille), at: [x, sol(x, z), z], quart: graine });
  for (const [x, z, graine, quart, L] of COUCHES) acc.push({ geo: troncCouche(graine, L), at: [x, sol(x, z), z], quart });
  // fougères au sol : au pied du talus, des pierres, des troncs couchés, et en sous-bois
  const libre = (x: number, z: number, r: number) =>
    Math.hypot(x - VEDETTE.x, z - VEDETTE.z) > 0.9 + r && Math.hypot(x - (VEDETTE.x - 0.8), z - (VEDETTE.z + 0.85)) > 0.75 + r &&
    Math.hypot(x - BOMBEE.x, z - BOMBEE.z) > 1.0 + r && Math.hypot(x - SOUCHE.x, z - SOUCHE.z) > 0.45 + r && Math.hypot(x - PIERRE2.x, z - PIERRE2.z) > 0.6 + r &&
    Math.hypot(x - TERRIER.x, z - (TERRIER.z + 0.6)) > 1.2 + r && PIEDESTAUX_LOIN.every((p) => Math.hypot(x - p.x, z - p.z) > p.demi + 0.25 + r);
  for (let n = 0; n < 150; n++) {
    const x = -22 + hash2(n, 1, 1081) * 66, z = -16 + hash2(n, 2, 1081) * 30;
    const dS = distSentier(x, z);
    if (dS < 1.6 || !libre(x, z, 0.5)) continue;
    const ecart = z - axeClairiere(x);
    // dans la clairière : seulement au nord du sentier, clairsemées ; en lisière : plus nombreuses
    if (Math.abs(ecart) < DEMI_CLAIRIERE && (ecart > -1.5 || hash2(n, 3, 1081) > 0.5)) continue;
    acc.push({ geo: fougere(1 + (n % 4), 0, 0.7 + hash2(n, 4, 1081) * 0.5), at: [x, sol(x, z), z], quart: n });
  }
  for (const [x, z] of [[-4.6, -1.6], [-2.3, -1.7], [1.2, -2.6], [4.4, -2.9], [1.3, -0.6], [14.6, -2.5], [12.4, -2.6], [-7.6, 4.4], [-9.9, 2.6], [9.6, 4.1], [18.0, 3.3], [6.5, -0.4], [12.2, 3.3], [15.0, 3.7], [4.2, 4.3], [7.6, 3.9]] as const)
    acc.push({ geo: fougere(1 + (Math.floor(x * 7 + 99) % 4), 0, 0.65), at: [x, sol(x, z), z], quart: Math.floor(Math.abs(x)) });
  const accessoires = fusionner(acc);

  const arbresPres = fusionner(ARBRES_PRES.map((a) => ({ geo: eucalyptus(a.graine, 'pres'), at: [a.x, sol(a.x, a.z) - 0.1, a.z] as V3, quart: a.quart, ech: a.taille, lum: 0.94 + 0.12 * hash2(a.graine, a.quart, 1091) })));
  const geoLoin = fusionner(arbresLoin.map((a, n) => ({ geo: eucalyptus(a.graine, 'loin'), at: [a.x, sol(a.x, a.z) - 0.2, a.z] as V3, quart: a.quart, ech: a.taille, lum: 0.86 + 0.24 * hash2(n, 7, 1092) })));

  // ——— semis : touffes d'herbe sèche, cailloux, lanières d'écorce tombées ———
  const cubes: Cube[] = [];
  for (let gz = 0; gz < SZ; gz++)
    for (let gx = 0; gx < SX; gx++) {
      const x0 = gx + X0, z0 = gz + Z0, y = hauteurs[I(gx, gz)];
      if (g.get(gx, y + YOFF, gz) !== 0) continue;
      const cx = x0 + 0.5, cz = z0 + 0.5;
      const dA = Math.hypot(cx - 6, (cz - 1) * 1.6);
      // dense autour de l'action (jusqu'à 26 m), clairsemé au-delà, rien passé 55 m ; brins fins jusqu'à 17 m
      const nb = dA < 26 ? 3 : dA < 40 ? 2 : dA < 58 ? 1 : 0;
      const fin = dA < 17;
      const surf = g.get(gx, y + YOFF - 1, gz);
      for (let k = 0; k < nb; k++) {
        const h1 = hash2(gx * 5 + k, gz * 3, 1101), h2 = hash2(gx, gz * 7 + k, 1102), h3 = hash2(gx + k * 11, gz, 1103);
        const x = x0 + 0.1 + h1 * 0.8, z = z0 + 0.1 + h2 * 0.8;
        const dS = distSentier(x, z);
        if (surf === M.sentier) {
          // sur le sentier : de rares cailloux
          if (h3 < 0.12) cubes.push({ c: [x, y + 0.03, z], s: [0.08 + h1 * 0.08, 0.06, 0.07 + h2 * 0.07], col: h1 > 0.5 ? '#9a9288' : '#b4a898', haut: '#c4bcae' });
          continue;
        }
        if (!libre(x, z, 0.12)) continue;
        if (surf === M.litiere) {
          // sous les arbres : lanières d'écorce, feuilles
          if (h3 < 0.5) cubes.push({ c: [x, y + 0.02, z], s: h1 > 0.5 ? [0.34 + h2 * 0.3, 0.035, 0.07] : [0.07, 0.035, 0.3 + h2 * 0.3], col: h3 < 0.25 ? '#8a5a38' : '#cdbf9f', haut: h3 < 0.25 ? '#a06c44' : '#e0d4b8' });
          else if (h3 > 0.86) touffeSeche(cubes, x, y, z, 0.2 + h1 * 0.2, gx * 131 + gz * 17 + k, 6, fin);
          continue;
        }
        const dense = surf === M.herbe ? 0.78 : surf === M.herbeRase ? 0.5 : 0.24;
        if (h3 > dense) {
          if (h3 > 0.97) cubes.push({ c: [x, y + 0.04, z], s: [0.1 + h1 * 0.1, 0.08, 0.09 + h2 * 0.08], col: '#8e8e8a', haut: '#a7a7a1' });
          continue;
        }
        // herbe plus haute loin du sentier, rase à son bord ; hautes herbes au pied gauche de la pierre bombée
        const pied = Math.hypot(x - (BOMBEE.x - 1.2), z - (BOMBEE.z + 0.15)) < 0.75;
        // (devant la pierre vedette, côté caméra de S01 : herbe basse, sinon le premier plan devient une palissade)
        const devant = z > 2.4 && x > -4 && x < 4;
        const hh = pied ? 0.5 + h1 * 0.25 : clamp(0.16 + (dS - 1) * 0.07, 0.14, devant ? 0.2 : 0.42) * (0.7 + h2 * 0.7);
        touffeSeche(cubes, x, y, z, hh, gx * 131 + gz * 17 + k, fin ? 10 : 6, fin);
      }
    }
  // frange d'herbe au bord du talus, au-dessus de l'entrée du terrier
  for (let n = 0; n < 16; n++) touffeSeche(cubes, TERRIER.x - 1.6 + n * 0.21, 2, TERRIER.z - 0.12 - hash2(n, 1, 1111) * 0.25, 0.3 + hash2(n, 2, 1111) * 0.2, 9000 + n, 8, true);
  const semis = geometrieCubes(cubes);

  cache = { sol: geoSol, hauteurs, accessoires, arbresPres, arbresLoin: geoLoin, semis, lointain: construireLointain() };
  return cache;
}

// ——— Au-delà de la zone détaillée : plaine et collines boisées en gros cubes colorés ———

/** hauteur du relief lointain (m) : plaine ondulée, collines au nord (jamais dans l'axe des soleils rasants) */
function hauteurLoin(x: number, z: number): number {
  const nord = sm(40, 260, -z - Math.abs(x - 20) * 0.35);
  const ride = fbm(x / 170 + 3.1, z / 170, 1121, 3);
  return 4 + nord * (10 + 46 * ride) + (fbm(x / 60, z / 60, 1122, 2) - 0.5) * 8 * (0.3 + nord);
}

const HOUPPIERS = ['#5f7860', '#6d8870', '#56705a', '#7a9278', '#66806a', '#4f6854'];

function construireLointain(): THREE.BufferGeometry {
  const P = 8;
  const cubes: Cube[] = [];
  const xa = ZONE.x0, xb = ZONE.x0 + ZONE.sx, za = ZONE.z0, zb = ZONE.z0 + ZONE.sz;
  for (let z = -560; z < 64; z += P)
    for (let x = -440; x < 520; x += P) {
      const cx = x + P / 2, cz = z + P / 2;
      if (cx > xa && cx < xb && cz > za && cz < zb) continue;
      // raccord : près de la zone détaillée, on suit sa hauteur
      const dBord = Math.max(xa - cx, cx - xb, za - cz, cz - zb);
      const k = sm(0, 60, dBord);
      const hPres = hauteurSol(clamp(cx, xa + 1, xb - 1), clamp(cz, za + 1, zb - 1));
      let h = Math.round(hPres * (1 - k) + hauteurLoin(cx, cz) * k);
      // dans l'axe de la lune, les collines restent sous son rayon
      if (dansEchappee(cx, cz, 6)) h = Math.min(h, Math.max(3, Math.round((8 - cz) * 0.268 * 0.32)));
      const dAxe = Math.abs(cz - axeClairiere(cx));
      // la plaine reste au niveau de la clairière dans son axe (pas de marche au bout du sentier)
      h = Math.round(h * sm(8, 60, dAxe));
      const bois = vnoise(cx / 70, cz / 70, 1131) * 0.6 + sm(40, 200, -cz) * 0.5;
      const sec = hash2(x, z, 1132);
      cubes.push({ c: [cx, h - 6, cz], s: [P, 12, P], col: '#a08a56', haut: bois > 0.55 ? (sec > 0.5 ? '#8f8a58' : '#99905c') : sec > 0.5 ? '#b9a45e' : '#c4ae68' });
      // le bois clair d'eucalyptus : par arbre, un tronc pâle et mince, et un houppier de 3 ou 4 petits cubes décalés
      if (dAxe < 9 + Math.abs(cx) * 0.03) continue; // la clairière file jusqu'à l'horizon (le soleil s'y lève et s'y couche)
      const nb = bois > 0.75 ? 4 : bois > 0.5 ? 3 : bois > 0.3 ? 1 : 0;
      // dans l'axe de la lune : rien qui dépasse son rayon (elle est à 15° au-dessus de l'horizon)
      const rayon = dansEchappee(cx, cz, 6) ? 1 + (8 - cz) * 0.268 - 4 : 1e9;
      for (let n = 0; n < nb; n++) {
        const a = hash2(x + n * 7, z, 1133), b = hash2(x, z + n * 5, 1134), cc = hash2(x + n, z + n, 1135);
        const tx = x + a * P, tz = z + b * P;
        // (dans cet axe, les arbres sont plus bas près de la clairière : une lande d'arbustes, puis le bois)
        const ht = Math.min(8 + cc * 8, rayon - h), L = 2.6 + a * 1.8;
        if (ht < 3) continue;
        const lum = dBord < 200;
        for (let q = 0; q < (lum ? 4 : 2); q++) {
          const u = hash2(x + n * 3 + q, z + q * 7, 1136), w = hash2(x + q, z + n * 3 + q * 5, 1137);
          const e = q === 0 ? L * 1.25 : L * (0.6 + u * 0.5);
          cubes.push({ c: [tx + (q ? (u - 0.5) * L * 1.7 : 0), h + ht - e * 0.4 - (q ? w * ht * 0.3 : 0), tz + (q ? (w - 0.5) * L * 1.7 : 0)], s: [e, e * 0.75, e], col: HOUPPIERS[Math.floor(((cc + q * 0.37) % 1) * HOUPPIERS.length)], haut: u > 0.5 ? '#8ea68a' : '#7f987e' });
        }
        if (lum && ht > 5) cubes.push({ c: [tx, h + (ht - L) / 2, tz], s: [0.45, ht - L, 0.45], col: '#c9bda4' });
      }
    }
  return geometrieCubes(cubes);
}

export { BOMBEE_DIM, profilBombee };
