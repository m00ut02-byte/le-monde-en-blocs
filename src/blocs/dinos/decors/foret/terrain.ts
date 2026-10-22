import * as THREE from 'three';
import { B, Grid } from '../../../kit/voxel';
import { fbm, hash2, vnoise } from '../../../kit/noise';
import type { V3 } from '../../../kit/camera';
import { fusionner, mailler, Pose } from './mailleur';
import { M } from './textures';
import { araucaria, conifere, Cube, cycas, fougereArbo, geometrieCubes, preles, troncMoussu } from './plantes';

// Terrain et semis de la forêt du Crétacé. Tout est construit UNE fois par onglet (getTerrainForet).
// Repère : 1 unité = 1 m, +Y en haut, +X = est, +Z = sud ; le sol de la clairière est à y = 0.
// Zone détaillée (cellules de 25 cm) : x de −48 à 48, z de −48 à 36. Au-delà : dalles basses (y = −0,13) et forêt en pavés.

export const ZONE = { x0: -48, z0: -48, x1: 48, z1: 36 };
const C = 0.25, Y0 = -2;
const NX = (ZONE.x1 - ZONE.x0) / C, NZ = (ZONE.z1 - ZONE.z0) / C, NY = 16;

export const Y_EAU = -0.4;
export const CAMP = { centre: [0, 0, 0] as V3, feu: [1.5, 0, 1.5] as V3, cycas: [-3, 0, 2] as V3, araucaria: [5, 0, -3] as V3, cachette: [-5, 0, 3.6] as V3, fougereCachette: [-6.1, 0, 4.4] as V3 };
/** cap (radians, 0 = +Z) de l'araucaria vers la clairière : côté de la plateforme */
export const CAP_PLATEFORME = Math.atan2(CAMP.centre[0] - CAMP.araucaria[0], CAMP.centre[2] - CAMP.araucaria[2]);
export const zSentier = (x: number) => 14 + 0.45 * Math.sin(x / 11);
export const TREX = [-4, 0, -10.5] as V3;

const sm = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const q = (h: number) => Math.round(h / C) * C;
/** décalage de la ligne de rive (plus calme devant le camp) */
const rive = (x: number) => (vnoise(x / 6, 0.5, 1401) - 0.5) * 0.7 * (Math.abs(x) < 7 ? 0.25 : 1);

/** hauteur du dessus du sol en (x, z) (multiple de 25 cm ; 0 dans la clairière, sur le sentier et sur la berge haute) */
export function hauteurSol(x: number, z: number): number {
  const zr = z - rive(x), zf = z + rive(x + 100) * 1.4;
  // rivière : profil côté camp (descend vers le nord) et côté d'en face (remonte), on garde le plus haut
  const hc = zr >= -12.4 ? 0 : zr >= -14 ? -0.25 : zr >= -14.8 ? -0.5 : zr >= -15.6 ? -1 : -1.5;
  const hf = zf <= -30.8 ? 0 : zf <= -30.2 ? -0.25 : zf <= -29.6 ? -0.5 : zf <= -29 ? -1 : -1.5;
  const riv = Math.max(hc, hf);
  if (riv < 0) return riv;
  // sol plat partout hors de la rivière (les buttes en gradins de 25 cm se lisaient comme des marches)
  return 0;
}

const distCentre = (x: number, z: number) => Math.hypot(x - 0.5, z - 1);
const surBerge = (x: number, z: number) => z - rive(x) < -11 && z + rive(x + 100) * 1.4 > -31.8;

function matiereSol(x: number, z: number, h: number): number {
  if (h < -0.3) return M.boueNoyee;
  if (surBerge(x, z)) return M.boue;
  const dz = Math.abs(z - zSentier(x));
  if (dz < 1.45 + 0.35 * vnoise(x / 2, 3, 1405)) return M.sentier;
  if (dz < 2.2 + 0.3 * vnoise(x / 2, 5, 1406)) return M.litiere;
  const n = vnoise(x / 4.5, z / 4.5, 1402), n2 = vnoise(x / 1.8, z / 1.8, 1403);
  // pas une pelouse : litière brune et terre sombre dominent, mousse en plaques irrégulières
  const m = n * 0.7 + n2 * 0.3;
  if (distCentre(x, z) < 8.5) return m < 0.46 ? M.litiere : m < 0.6 ? M.terre : m < 0.66 ? M.mousseRase : M.mousse;
  return m < 0.5 ? M.litiere : m < 0.6 ? M.terre : M.mousse;
}

export type TerrainForet = {
  sol: THREE.BufferGeometry;
  boue: THREE.BufferGeometry;
  /** végétation sculptée de la zone détaillée (atlas, ondule) */
  vegetation: THREE.BufferGeometry;
  /** fougères basses des bords du sentier (écrasables) */
  bordSentier: THREE.BufferGeometry;
  /** frondes couchées sur le sentier (apparaissent quand on écrase) */
  ecrasees: THREE.BufferGeometry;
  /** pavés : prêles, coussins de mousse, cailloux, fougères lointaines */
  couvert: THREE.BufferGeometry;
  /** dalles basses hors zone + forêt lointaine en pavés */
  lointain: THREE.BufferGeometry;
  /** volcans et collines (sans brume : teinte de lointain par look) */
  volcans: THREE.BufferGeometry;
  eau: Grid;
  eauPos: V3;
};

let terrain: TerrainForet | null = null;

export function getTerrainForet(): TerrainForet {
  if (terrain) return terrain;
  // ——— sol ———
  const H = new Float32Array((NX + 2) * (NZ + 2));
  const hAt = (i: number, k: number) => H[i + 1 + (k + 1) * (NX + 2)];
  for (let k = -1; k <= NZ; k++)
    for (let i = -1; i <= NX; i++) H[i + 1 + (k + 1) * (NX + 2)] = hauteurSol(ZONE.x0 + (i + 0.5) * C, ZONE.z0 + (k + 0.5) * C);
  const g = new Grid(NX, NY, NZ);
  for (let k = 0; k < NZ; k++)
    for (let i = 0; i < NX; i++) {
      const h = hAt(i, k);
      const jt = Math.round((h - Y0) / C) - 1;
      const bas = Math.max(0, Math.min(jt, Math.round((Math.min(hAt(i - 1, k), hAt(i + 1, k), hAt(i, k - 1), hAt(i, k + 1)) - Y0) / C) - 2));
      const id = matiereSol(ZONE.x0 + (i + 0.5) * C, ZONE.z0 + (k + 0.5) * C, h);
      for (let j = bas; j <= jt; j++) g.set(i, j, k, j === jt ? id : id === M.boue || id === M.boueNoyee ? id : M.terre);
    }
  const teinteSol = (x: number, _y: number, z: number, id: number, face: number) => {
    const wx = ZONE.x0 + x * C, wz = ZONE.z0 + z * C;
    const l = 0.9 + 0.14 * vnoise(wx / 9, wz / 9, 1410);
    if (face !== 0) return l * 0.8;
    if (id === M.boue) return l * (0.95 - 0.12 * sm(-12, -13.6, wz - rive(wx)));
    return l;
  };
  const optsSol = { cellule: C, texels: 4 as const, origine: [ZONE.x0, Y0, ZONE.z0] as V3, teinte: teinteSol };
  const sol = mailler(g, { ...optsSol, ids: [M.mousse, M.mousseRase, M.terre, M.litiere, M.sentier] });
  const boue = mailler(g, { ...optsSol, ids: [M.boue, M.boueNoyee] });

  // ——— végétation de la zone ———
  const poses: Pose[] = [];
  const couvert: Cube[] = [];
  const r = (a: number, b: number, s: number) => hash2(a, b, s);
  const dSeg = (px: number, pz: number, ax: number, az: number, bx: number, bz: number) => {
    const vx = bx - ax, vz = bz - az, t = Math.max(0, Math.min(1, ((px - ax) * vx + (pz - az) * vz) / (vx * vx + vz * vz)));
    return Math.hypot(px - ax - vx * t, pz - az - vz * t);
  };
  /** couloirs à garder dégagés de tout ce qui est haut (lignes de vue des caméras, passages) */
  const degage = (x: number, z: number) =>
    dSeg(x, z, -0.5, 13, 5, -3) < 2.2 || // de la caméra `arbre` vers l'araucaria
    dSeg(x, z, 4, -3, 1, 13.5) < 2.4 || // de la plateforme vers le sentier
    (x > -1.8 && x < 3.4 && z < -6 && z > -11.5) || // passage du camp à la rivière
    dSeg(x, z, 2.2, 11.5, -1, -6) < 1.6; // caméra `recul`
  const protege = (x: number, z: number, rr: number) =>
    Math.hypot(x - CAMP.centre[0], z - CAMP.centre[2]) < 1.8 + rr ||
    Math.hypot(x - CAMP.feu[0], z - CAMP.feu[2]) < 1.4 + rr ||
    Math.hypot(x - CAMP.cycas[0], z - CAMP.cycas[2]) < 0.9 + rr ||
    Math.hypot(x - CAMP.araucaria[0], z - CAMP.araucaria[2]) < 1.3 + rr ||
    Math.hypot(x - CAMP.cachette[0], z - CAMP.cachette[2]) < 0.9 + rr ||
    dSeg(x, z, CAMP.araucaria[0], CAMP.araucaria[2], 2.4, -1.4) < 1.0 + rr; // pied de l'échelle
  const surSentier = (x: number, z: number, m = 0) => Math.abs(z - zSentier(x)) < 2.6 + m;
  const auBord = (x: number, z: number) => z - rive(x) < -10.6 && z + rive(x + 100) * 1.4 > -32;
  const sol0 = (x: number, z: number) => hauteurSol(x, z);

  const VAR_FA = [[2.4, 2.6], [3.2, 2.9], [4.2, 3.1], [5.2, 3.3], [3.8, 2.7], [6.0, 3.4]];
  const VAR_AR = [[22, 1], [27, 2], [31, 3], [35, 4], [25, 5]];
  const VAR_CO = [[11, 1], [15, 2], [19, 3], [23, 4]];
  const poseArbre = (geo: THREE.BufferGeometry, x: number, z: number, s: number, ech = 1) =>
    poses.push({ geo, at: [x, sol0(x, z) - 0.06, z], lacet: r(x * 7, z * 3, s) * Math.PI * 2, ech, lum: 0.88 + 0.2 * r(x, z, s + 1) });

  // les fougères arborescentes qui encadrent la clairière (frondes au-dessus des plans) et la haie derrière laquelle
  // le T-rex se dresse (entre le camp et la rivière)
  const anneau: [number, number, number][] = [];
  for (let k = 0; k < 26; k++) {
    const a = (k / 26) * Math.PI * 2 + r(k, 1, 1501) * 0.2, R = 8.3 + r(k, 2, 1501) * 2.6;
    anneau.push([0.5 + Math.cos(a) * R, 1 + Math.sin(a) * R, k]);
  }
  for (let k = 0; k < 9; k++) anneau.push([-9 + k * 1.6 + (r(k, 5, 1502) - 0.5), -8.6 - r(k, 6, 1502) * 1.4, 100 + k]);
  anneau.push([CAMP.fougereCachette[0], CAMP.fougereCachette[2], 999]);
  for (const [x, z, k] of anneau) {
    if (k !== 999 && (degage(x, z) || protege(x, z, 0.6) || surSentier(x, z) || auBord(x, z))) continue;
    const v = k === 999 ? [2.3, 3.3] : VAR_FA[k % VAR_FA.length];
    poses.push({ geo: fougereArbo(k === 999 ? 77 : 10 + (k % 6), v[0], v[1]), at: [x, -0.06, z], lacet: k === 999 ? 0.4 : r(k, 7, 1503) * 6.28, ech: k === 999 ? 1 : 0.9 + r(k, 8, 1503) * 0.25, lum: 0.9 + 0.15 * r(k, 9, 1503) });
  }

  // forêt dense : grille tirée au sort (pas de 2,6 m)
  const P = 2.6;
  for (let gz = ZONE.z0 + 1; gz < ZONE.z1 - 1; gz += P)
    for (let gx = ZONE.x0 + 1; gx < ZONE.x1 - 1; gx += P) {
      const x = gx + r(gx, gz, 1510) * P * 0.9, z = gz + r(gz, gx, 1511) * P * 0.9;
      const dc = distCentre(x, z);
      if (dc < 8 || surSentier(x, z, 0.4) || auBord(x, z) || protege(x, z, 1) || degage(x, z)) continue;
      const t = r(x * 3, z * 5, 1512);
      const loin = dc > 26 ? 'loin' : 'pres';
      if (t < 0.075 && dc > 11) {
        const [hA, gA] = VAR_AR[Math.floor(r(x, z, 1513) * VAR_AR.length)];
        poseArbre(araucaria(gA, hA, { detail: loin }), x, z, 1514, 0.9 + r(x, z, 1515) * 0.25);
      } else if (t < 0.18 && dc > 10) {
        const [hC, gC] = VAR_CO[Math.floor(r(x, z, 1516) * VAR_CO.length)];
        poseArbre(conifere(gC, hC, loin), x, z, 1517, 0.9 + r(x, z, 1518) * 0.3);
      } else if (t < 0.5) {
        const v = VAR_FA[Math.floor(r(x, z, 1519) * VAR_FA.length)];
        poseArbre(fougereArbo(10 + Math.floor(r(x, z, 1520) * 6), v[0], v[1]), x, z, 1521, 0.85 + r(x, z, 1522) * 0.3);
      } else if (t < 0.62) {
        poseArbre(cycas(3 + Math.floor(r(x, z, 1523) * 3), [1.1, 1.5, 2.0][Math.floor(r(x, z, 1524) * 3)]), x, z, 1525);
      } else if (t < 0.66 && dc < 30) {
        poses.push({ geo: troncMoussu(Math.floor(r(x, z, 1526) * 2), 4.5, 0.65), at: [x, -0.03, z], lacet: r(x, z, 1527) * 6.28 });
      }
    }

  // sous-bois : fougères basses sculptées près de la clairière, prêles, coussins de mousse, cailloux
  for (let gz = -24; gz < 24; gz += 0.9)
    for (let gx = -24; gx < 24; gx += 0.9) {
      const x = gx + r(gx, gz, 1530) * 0.8, z = gz + r(gz, gx, 1531) * 0.8;
      const dc = distCentre(x, z);
      if (surSentier(x, z, 0.2) || protege(x, z, 0.1)) continue;
      const t = r(x * 11, z * 13, 1532);
      const y0 = sol0(x, z);
      if (auBord(x, z)) {
        // prêles au bord de l'eau, sur la boue haute seulement
        if (y0 > -0.3 && t < 0.08 && Math.abs(x) > 2.5) preles(couvert, x, y0, z, 0.9 + r(x, z, 1533) * 0.6, Math.floor(x * 100 + z));
        continue;
      }
      const dense = dc < 7.5 ? 0.35 : 1;
      if (t < 0.16 * dense) {
        const e = dc < 7.5 ? 0.55 + r(x, z, 1534) * 0.3 : 0.7 + r(x, z, 1534) * 0.5;
        poses.push({ geo: fougereArbo(20 + Math.floor(r(x, z, 1535) * 4), 0, [0.6, 0.8, 1.0, 1.2][Math.floor(r(x, z, 1536) * 4)]), at: [x, y0 - 0.02, z], lacet: r(x, z, 1537) * 6.28, ech: e });
      } else if (t < 0.24 * dense + 0.04) {
        preles(couvert, x, y0, z, (dc < 7.5 ? 0.45 : 0.7) + r(x, z, 1538) * 0.6, Math.floor(x * 100 + z * 7));
      } else if (t < 0.4) {
        // coussin de mousse
        const s = 0.14 + r(x, z, 1539) * 0.2, hh = 0.035 + r(x, z, 1540) * 0.04;
        const hautC = r(x, z, 1542) > 0.5 ? '#4f6c2c' : '#486428';
        couvert.push({ c: [x, y0 + hh / 2, z], s: [s, hh, s * 0.85], col: '#3e5622', haut: hautC });
        couvert.push({ c: [x + 0.01, y0 + hh * 1.4, z - 0.01], s: [s * 0.6, hh * 0.85, s * 0.5], col: '#425c24', haut: hautC });
      } else if (t < 0.44) {
        const s = 0.12 + r(x, z, 1543) * 0.22;
        couvert.push({ c: [x, y0 + s * 0.3, z], s: [s, s * 0.6, s * 0.8], col: '#6c6a60', haut: '#5a7432' });
      } else if (t < 0.47 && dc > 3) {
        // brindilles / pommes d'araucaria tombées
        couvert.push({ c: [x, y0 + 0.015, z], s: [0.22 + r(x, z, 1544) * 0.2, 0.026, 0.026], col: '#5a4632' });
      }
    }

  // premier plan du plan rasant (S09) : prêles, fougères basses, coussins de mousse devant la caméra `solRasant`
  for (const [x, z, k] of [[-1.55, 3.9, 0], [-2.5, 2.7, 1], [-0.55, 2.4, 2], [-2.2, 4.6, 3]] as const) preles(couvert, x, 0, z, 0.55 + k * 0.12, 4000 + k);
  for (const [x, z, k] of [[-0.9, 3.0, 0], [-2.85, 3.5, 1], [-1.9, 1.5, 2], [-0.4, 4.4, 3]] as const)
    poses.push({ geo: fougereArbo(40 + k, 0, 0.8), at: [x, -0.02, z], lacet: k * 1.7, ech: 0.7 + k * 0.08 });
  for (const [x, z, s] of [[-1.25, 4.6, 0.3], [-1.85, 3.3, 0.24], [-0.7, 3.6, 0.2], [-2.6, 4.1, 0.28]] as const) {
    couvert.push({ c: [x, 0.022, z], s: [s, 0.044, s * 0.8], col: '#3e5622', haut: '#4f6c2c' });
    couvert.push({ c: [x + 0.01, 0.061, z], s: [s * 0.55, 0.036, s * 0.45], col: '#425c24', haut: '#55722f' });
  }

  // pied de la cachette : fougères basses autour (il s'accroupit au milieu)
  for (let k = 0; k < 4; k++) {
    const a = 1 + k * 1.3, R = 0.95 + r(k, 1, 1550) * 0.3;
    poses.push({ geo: fougereArbo(24 + k, 0, 0.9), at: [CAMP.cachette[0] + Math.cos(a) * R, -0.02, CAMP.cachette[2] + Math.sin(a) * R], lacet: a, ech: 0.85 });
  }
  const vegetation = fusionner(poses);

  // ——— bords du sentier ———
  const bords: Pose[] = [];
  const ecr: Cube[] = [];
  for (let x = -46; x < 46; x += 1.55)
    for (const cote of [-1, 1]) {
      const xx = x + r(x, cote, 1560) * 0.9, z = zSentier(xx) + cote * (1.9 + r(xx, cote, 1561) * 0.7);
      if (degage(xx, z) && cote < 0 && Math.abs(xx - 1) < 2) continue;
      bords.push({ geo: fougereArbo(30 + Math.floor(r(xx, cote, 1562) * 3), 0, 1.1), at: [xx, -0.02, z], lacet: r(xx, z, 1563) * 6.28, ech: 0.85 + r(xx, z, 1564) * 0.3 });
      // frondes couchées sur la terre piétinée
      for (let k = 0; k < 2; k++) {
        const fx = xx + (r(xx, k, 1565) - 0.5) * 1.2, fz = zSentier(fx) + cote * (0.7 + r(xx, k, 1566) * 0.6);
        ecr.push({ c: [fx, 0.025, fz], s: [0.7 + r(fx, k, 1567) * 0.4, 0.035, 0.16], col: k ? '#3e6a2c' : '#5a6a30', haut: k ? '#4a7a32' : '#6a7a36' });
      }
    }
  const bordSentier = fusionner(bords);
  const ecrasees = geometrieCubes(ecr);

  // fougères lointaines (pavés) dans la zone, hors du rayon sculpté
  for (let gz = ZONE.z0; gz < ZONE.z1; gz += 1.7)
    for (let gx = ZONE.x0; gx < ZONE.x1; gx += 1.7) {
      const x = gx + r(gx, gz, 1570) * 1.6, z = gz + r(gz, gx, 1571) * 1.6;
      if (Math.abs(x) < 24 && Math.abs(z) < 24) continue;
      if (surSentier(x, z, 0.3) || auBord(x, z) || r(x, z, 1572) > 0.5) continue;
      const y0 = sol0(x, z), e = 0.5 + r(x, z, 1573) * 0.5;
      const col = r(x, z, 1574) > 0.5 ? '#3e6e30' : '#4a7a36';
      for (let k = 0; k < 5; k++) {
        const a = k * 1.26 + r(x, z, 1575) * 3;
        couvert.push({ c: [x + Math.cos(a) * e * 0.5, y0 + e * 0.35, z + Math.sin(a) * e * 0.5], s: [0.15 + Math.abs(Math.cos(a)) * e * 0.8, 0.08, 0.15 + Math.abs(Math.sin(a)) * e * 0.8], col, haut: '#5a8a3e', souple: 0.3 });
      }
    }
  const couvertGeo = geometrieCubes(couvert);

  // ——— lointain : dalles hors zone, forêt en pavés, volcans ———
  const loin: Cube[] = [];
  const BIG = 1600, yS = -0.13, epa = 1;
  const dalle = (x0: number, x1: number, z0: number, z1: number, y: number, col: string) => loin.push({ c: [(x0 + x1) / 2, y - epa / 2, (z0 + z1) / 2], s: [x1 - x0, epa, z1 - z0], col });
  const SOL_LOIN = '#3c4626';
  dalle(-BIG, BIG, 35.9, BIG, yS, SOL_LOIN); // sud
  dalle(-BIG, BIG, -BIG, -47.9, yS, SOL_LOIN); // nord
  for (const s of [-1, 1]) {
    const a = s < 0 ? -BIG : 47.9, b = s < 0 ? -47.9 : BIG;
    dalle(a, b, -47.9, -31.5, yS, SOL_LOIN); // rive d'en face
    dalle(a, b, -11.6, 35.9, yS, SOL_LOIN); // rive du camp
    dalle(a, b, -31.6, -11.5, -1.6, '#2e2a1e'); // lit de la rivière
  }
  const arbreLoin = (x: number, z: number, s: number, f: number) => {
    const t = r(x, z, s);
    const y = yS;
    const vert = ['#2c4628', '#30502c', '#284026', '#345430'][Math.floor(r(z, x, s + 1) * 4)];
    if (t < 0.32) {
      // araucaria : fût nu, étages plats, dôme
      const Hh = (24 + r(x, z, s + 2) * 18) * f;
      loin.push({ c: [x, y + Hh * 0.3, z], s: [0.7 * f, Hh * 0.6, 0.7 * f], col: '#5a3a26' });
      for (let e = 0; e < 5; e++) {
        const u = e / 4, w = (3 + 5 * Math.sin(Math.PI * (0.25 + 0.75 * u))) * f * (0.8 + r(x + e, z, s + 3) * 0.4);
        loin.push({ c: [x + (r(x, e, s) - 0.5) * 0.8, y + Hh * (0.5 + 0.12 * e), z + (r(z, e, s) - 0.5) * 0.8], s: [w, 1.1 * f, w * (0.7 + r(e, x, s) * 0.4)], col: vert, haut: '#3e6034', souple: 0.3 });
      }
    } else if (t < 0.8) {
      // conifère : pile de pavés qui s'amenuisent
      const Hh = (14 + r(x, z, s + 4) * 14) * f, R0 = (2.4 + r(x, z, s + 5) * 1.6) * f;
      const coul = ['#284232', '#2c4636', '#24402e'][Math.floor(r(x, z, s + 6) * 3)];
      for (let e = 0; e < 5; e++) {
        const u = e / 5, w = R0 * 2 * (1 - u * 0.8);
        loin.push({ c: [x, y + Hh * (0.25 + 0.15 * e), z], s: [w, Hh * 0.17, w], col: coul, haut: '#365240', souple: 0.2 });
      }
    } else {
      // fougère arborescente : parasol
      const Hh = (4 + r(x, z, s + 7) * 3) * f, w = (4 + r(x, z, s + 8) * 2) * f;
      loin.push({ c: [x, y + Hh / 2, z], s: [0.35 * f, Hh, 0.35 * f], col: '#3e2c1e' });
      loin.push({ c: [x, y + Hh, z], s: [w, 0.7 * f, w * 0.8], col: '#3e7a32', haut: '#4e8a3a', souple: 0.4 });
      loin.push({ c: [x, y + Hh - 0.5 * f, z], s: [w * 1.15, 0.45 * f, w * 0.95], col: '#2e5a26', souple: 0.4 });
    }
  };
  const dansRiviere = (z: number) => z > -32.5 && z < -10.5;
  for (const [R0, R1, pas, f] of [[0, 160, 6.5, 1], [160, 480, 13, 1.35]] as const)
    for (let gz = -R1; gz < R1; gz += pas)
      for (let gx = -R1; gx < R1; gx += pas) {
        const x = gx + r(gx, gz, 1580) * pas, z = gz + r(gz, gx, 1581) * pas;
        const d = Math.hypot(x, z);
        if (d < R0 || d > R1) continue;
        if (x > ZONE.x0 - 1 && x < ZONE.x1 + 1 && z > ZONE.z0 - 1 && z < ZONE.z1 + 1) continue;
        if (dansRiviere(z) || (Math.abs(z - zSentier(x)) < 3 && d < 120)) continue;
        arbreLoin(x, z, 1582, f);
      }
  const lointain = geometrieCubes(loin);

  // volcans et collines en gradins (teinte bleutée appliquée par la matière, sans brume)
  const vol: Cube[] = [];
  const volcan = (x: number, z: number, Hh: number, R: number, cratere: boolean, gr: number) => {
    const n = 14;
    for (let e = 0; e < n; e++) {
      const u = e / n, w = R * 2 * Math.pow(1 - u, 1.25) + (cratere ? R * 0.18 : 4);
      const l = 0.74 + 0.26 * u;
      const c = new THREE.Color().setRGB(l, l, l).getHexString();
      vol.push({ c: [x + (hash2(e, gr, 1590) - 0.5) * R * 0.08, (Hh / n) * (e + 0.5), z + (hash2(gr, e, 1591) - 0.5) * R * 0.08], s: [w, Hh / n, w * 0.9], col: `#${c}`, haut: `#${c}` });
    }
    if (cratere) for (let k = 0; k < 6; k++) vol.push({ c: [x + k * 7, Hh + 14 + k * 16, z - k * 3], s: 18 + k * 9, col: '#e6e6e6' });
  };
  volcan(-260, -760, 230, 260, true, 1);
  volcan(330, -820, 170, 230, false, 2);
  volcan(60, -980, 120, 300, false, 3);
  volcan(-640, -420, 140, 260, false, 4);
  volcan(700, -380, 110, 240, false, 5);
  volcan(-560, 640, 120, 260, false, 6);
  volcan(520, 700, 150, 260, false, 7);
  const volcans = geometrieCubes(vol);

  // ——— eau : une couche de blocs d'eau du kit, surface à y = −0,4, glissée sous les berges ———
  const eau = new Grid(800, 1, 20);
  eau.fill(0, 0, 0, 799, 0, 19, B.water);
  const eauPos: V3 = [-400, Y_EAU - 0.875, -31.55];

  terrain = { sol, boue, vegetation, bordSentier, ecrasees, couvert: couvertGeo, lointain, volcans, eau, eauPos };
  return terrain;
}
