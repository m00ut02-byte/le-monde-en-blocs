import * as THREE from 'three';
import { B, Grid } from '../../../kit/voxel';
import { hash2, vnoise } from '../../../kit/noise';
import type { V3 } from '../../../kit/camera';
import { Boite, construireBoites, LotBoites, matBois, matUni, memo } from '../../../parachute/decors/interieurs/outils';
import { brancherBrume, geometriesPaves, Matiere, Pave } from '../../../pont/decors/londres/paves';

// CHICAGO 1860 VU DU LAC (S02) : tout ce qui ne bouge pas, construit UNE fois au niveau du module.
// Monde : 1 unité = 1 m, Y en haut, +X = est, +Z = sud (le lac est au sud du décor, la caméra est sur l'eau et
// regarde vers −Z). Rues au niveau y = 0 ; l'eau du lac est à y = −0,125 (abaissement du kit) : « au ras du lac ».

// ——— Sol en blocs (grille du kit : eau, boue, roseaux) ———
export const GX0 = -130, GZ0 = -120;
const SX = 200, SY = 6, SZ = 170;
/** la couche 4 de la grille a son dessus à y = 0 */
export const POS_GRILLE: V3 = [GX0, -5, GZ0];

/** ligne de rive (z du bord de l'eau) selon x */
export const rive = (x: number) => 0.6 + 4.2 * (vnoise(x * 0.075, 1.7, 21) - 0.5) + 1.2 * (vnoise(x * 0.31, 4.2, 22) - 0.5);
/** rivière (Chicago River) : chenal le long de Z qui débouche dans le lac */
export const RIVIERE = { x0: -6, x1: 2 };
const dansRiviere = (x: number) => x >= RIVIERE.x0 && x < RIVIERE.x1;
/** rue de bord de lac (le long de X) et rue en travers qui file droit dans l'eau */
export const RUE_BORD = { z0: -12, z1: -4 };
export const RUE_TRAVERS = { x0: 14, x1: 21 };
const RUES_X: [number, number][] = [[RUE_BORD.z0, RUE_BORD.z1], [-47, -41], [-86, -80]];
const RUES_Z: [number, number][] = [[RUE_TRAVERS.x0, RUE_TRAVERS.x1], [-52, -45], [40, 46], [-98, -91]];
const dansRue = (x: number, z: number) => RUES_X.some(([a, b]) => z >= a && z < b) || RUES_Z.some(([a, b]) => x >= a && x < b);

export const SOL = memo(() => {
  const g = new Grid(SX, SY, SZ);
  for (let gz = 0; gz < SZ; gz++)
    for (let gx = 0; gx < SX; gx++) {
      const x = gx + GX0 + 0.5, z = gz + GZ0 + 0.5;
      const sh = rive(x);
      const h = hash2(gx, gz, 301);
      if (dansRiviere(x) && z < sh + 3) {
        // chenal de 2 blocs d'eau
        g.fill(gx, 0, gz, gx, 2, gz, B.mud);
        g.fill(gx, 3, gz, gx, 4, gz, B.water);
        continue;
      }
      if (z >= sh) {
        // —— le lac ——
        const d = z - sh;
        const prof = d < 10 ? 1 : d < 26 ? 2 : 3;
        g.fill(gx, 0, gz, gx, 4 - prof, gz, h > 0.5 ? B.mud : B.sableMouille);
        g.fill(gx, 5 - prof, gz, gx, 4, gz, B.water);
        // la rue en travers continue dans l'eau : ornières noyées, bandes de boue au ras de la surface
        if (x >= RUE_TRAVERS.x0 && x < RUE_TRAVERS.x1 && d < 6.5) {
          const orniere = Math.abs(x - 16) < 0.6 || Math.abs(x - 19.3) < 0.6;
          if (!orniere && h > d * 0.12) g.set(gx, 4, gz, d < 2.5 ? B.mud : B.wetMud);
          continue;
        }
        // frange de marais : îlots de boue et d'herbe, roseaux
        const n = vnoise(x * 0.32, z * 0.32, 5);
        const loin = vnoise(x * 0.16, z * 0.16, 9);
        const devant = x > 18 && x < 62 && d > 9 && d < 40 && loin > 0.7;
        if ((d < 11 && n > 0.6 + d * 0.012) || devant || (d > 13 && d < 34 && loin > 0.8)) {
          g.set(gx, 4, gz, h > 0.93 ? B.grass : B.wetMud);
          if (n > 0.69 || loin > 0.86) g.set(gx, 5, gz, B.reeds);
        } else if (d < 9 && n > 0.54) g.set(gx, 4, gz, B.reeds);
        continue;
      }
      // —— la ville : boue, terre, flaques ——
      g.fill(gx, 0, gz, gx, 3, gz, B.dirt);
      let top: number = B.dirt;
      if (z > sh - 3.5) top = h > 0.4 ? B.wetMud : B.mud;
      else if (dansRue(x, z)) {
        const flaque = vnoise(x * 0.42, z * 0.42, 31);
        top = flaque > 0.7 ? B.water : h > 0.62 ? B.wetMud : B.mud;
      } else {
        const v = vnoise(x * 0.2, z * 0.2, 41);
        top = v > 0.66 ? B.grass : v < 0.3 ? B.coarse : h > 0.85 ? B.mud : B.dirt;
        if (vnoise(x * 0.5, z * 0.5, 43) > 0.8) top = B.water; // flaque dans une cour
      }
      if (top === B.water) g.set(gx, 3, gz, B.mud);
      g.set(gx, 4, gz, top);
    }
  return g;
});

// ——— Matières (brume basse de Londres branchée sur le bois aussi) ———
const sansReflet = <T extends THREE.MeshStandardMaterial>(m: T) => ((m.envMapIntensity = 0.08), m);
export const matBoisBrume = memo(() => brancherBrume(sansReflet(matBois().clone())));
export const matUniBrume = memo(() => brancherBrume(sansReflet(matUni().clone())));
export const matLueur = memo(() => brancherBrume(new THREE.MeshBasicMaterial({ vertexColors: true })));

// ——— Bâtiments ———
const BOIS = ['#8c7d69', '#9c7b55', '#b8a688', '#7b5a40', '#9a5a42', '#c4b89e', '#857462'];
const TOITS = ['#5d5246', '#6b5a48', '#4f4943', '#6e6253'];
const pick = <T,>(l: T[], r: number) => l[Math.min(l.length - 1, Math.floor(r * l.length))];

type Lots = { bois: Boite[]; lum: Boite[]; paves: Pave[]; fumees: V3[] };

/** maison de bois tournée vers +Z (façade sur z = zf), fausse façade de l'Ouest une fois sur deux */
function maisonBois(L: Lots, x0: number, x1: number, zf: number, prof: number, h: number, g: number) {
  const w = x1 - x0, cx = (x0 + x1) / 2, cz = zf - prof / 2;
  const r = (k: number) => hash2(g, k, 501);
  const c = pick(BOIS, r(1));
  L.bois.push({ at: [cx, h / 2, cz], size: [w, h, prof], c, fil: 0 });
  const a = (26 * Math.PI) / 180, R = (w / 2) * Math.tan(a);
  const toit = pick(TOITS, r(2));
  for (const s of [1, -1]) L.bois.push({ at: [cx + (s * w) / 4, h + R / 2 + 0.05, cz], size: [w / 2 / Math.cos(a) + 0.3, 0.18, prof + 0.5], c: toit, fil: 2, rot: [0, 0, (-s * 26)] });
  for (let k = 0; k < 2; k++) L.bois.push({ at: [cx, h + (k + 0.5) * (R / 3), cz], size: [w * (1 - (k + 1) / 3), R / 3, prof - 0.05], c, fil: 0 });
  if (r(3) > 0.4) {
    const ff = R + 0.7;
    L.bois.push({ at: [cx, h + ff / 2, zf + 0.06], size: [w + 0.2, ff, 0.24], c: pick(BOIS, r(4)), fil: 0 });
    L.bois.push({ at: [cx, h + ff + 0.1, zf + 0.12], size: [w + 0.6, 0.22, 0.5], c: '#ece4d2', grain: 'uni' });
    // enseigne peinte (planche claire, sans texte lisible à cette distance)
    if (r(5) > 0.5) L.bois.push({ at: [cx, h + 0.55, zf + 0.2], size: [w * 0.7, 0.7, 0.06], c: '#e2d6b8', grain: 'uni' });
  }
  const etages = h > 6 ? 2 : 1;
  const n = Math.max(1, Math.floor(w / 2.4));
  for (let e = 0; e < etages; e++)
    for (let i = 0; i < n; i++) {
      const x = x0 + ((i + 0.5) * w) / n;
      const y = e * 3 + (e === 0 ? 1.7 : 1.6);
      if (e === 0 && i === Math.floor(n / 2)) {
        L.bois.push({ at: [x, 1.05, zf + 0.04], size: [1.0, 2.1, 0.08], c: '#4a3426' });
        continue;
      }
      L.bois.push({ at: [x, y, zf + 0.02], size: [1.1, 1.5, 0.05], c: '#efe7d6', grain: 'uni' });
      const allumee = hash2(g, 20 + e * 9 + i, 502) > 0.8;
      (allumee ? L.lum : L.bois).push({ at: [x, y, zf + 0.05], size: [0.8, 1.2, 0.05], c: allumee ? '#ffcf8f' : '#2d3640', grain: 'uni', ecart: 0.03, pied: 1 });
    }
  if (r(6) > 0.45) {
    const xc = cx + (r(7) - 0.5) * w * 0.5;
    L.paves.push({ b: [xc - 0.3, xc + 0.3, h, h + R + 1.2, cz - prof * 0.3 - 0.3, cz - prof * 0.3 + 0.3], m: 'rouge' });
    L.fumees.push([xc, h + R + 1.2, cz - prof * 0.3]);
  }
}

/** immeuble de brique (3, 4 ou 6 étages de 3 m), corniche de pierre, chaînes d'angle */
function immeubleBrique(L: Lots, x0: number, x1: number, zf: number, prof: number, etages: number, m: Matiere, g: number, hotel = false) {
  const H = etages * 3, z0 = zf - prof;
  L.paves.push({ b: [x0, x1, 0, H, z0, zf], m, haut: 'uni', tHaut: '#4c4844' });
  const sail = hotel ? 0.45 : 0.3;
  L.paves.push({ b: [x0 - sail, x1 + sail, H, H + (hotel ? 0.9 : 0.55), z0 - sail, zf + sail], m: 'pierre', haut: 'uni', tHaut: '#57524c' });
  L.paves.push({ b: [x0 - 0.06, x0 + 0.6, 0, H, zf - 0.6, zf + 0.06], m: 'pierre' });
  L.paves.push({ b: [x1 - 0.6, x1 + 0.06, 0, H, zf - 0.6, zf + 0.06], m: 'pierre' });
  L.paves.push({ b: [x0, x1, 2.85, 3.05, zf, zf + 0.12], m: 'pierre' });
  // fenêtres allumées posées sur les fenêtres de la texture (cellule de 2 × 3, vitre de x + 0,62 à x + 1,38)
  for (let j = 1; j < etages; j++)
    for (let k = Math.ceil(x0 / 2); k * 2 + 2 <= x1; k++)
      if (hash2(k, j + g * 7, 503) > (hotel ? 0.72 : 0.82)) L.lum.push({ at: [k * 2 + 1, j * 3 + 1.56, zf + 0.02], size: [0.74, 1.3, 0.03], c: '#ffd496', grain: 'uni', ecart: 0.04, pied: 1 });
  if (hotel) {
    // fronton central, mât et drapeau (le drapeau est animé à part), enseigne claire
    const cx = (x0 + x1) / 2;
    L.paves.push({ b: [cx - 3, cx + 3, H + 0.9, H + 2.2, zf - 1, zf + 0.3], m: 'pierre', haut: 'uni', tHaut: '#57524c' });
    L.paves.push({ b: [cx - 0.08, cx + 0.08, H + 2.2, H + 7, zf - 0.5, zf - 0.34], m: 'uni', t: '#3a3632' });
    L.bois.push({ at: [cx, 3.6, zf + 0.15], size: [8, 0.9, 0.1], c: '#e6dcc4', grain: 'uni' });
    for (let i = 0; i < 12; i++) L.bois.push({ at: [cx - 3.3 + i * 0.6, 3.6, zf + 0.22], size: [0.36, 0.42, 0.04], c: '#3b2a22', grain: 'uni', pied: 1 });
  } else if (hash2(g, 1, 504) > 0.5) {
    L.paves.push({ b: [x1 - 2.2, x1 - 1.4, H, H + 1.6, z0 + 1, z0 + 1.8], m: 'rouge' });
    L.fumees.push([x1 - 1.8, H + 1.6, z0 + 1.4]);
  }
}

/** clocher d'église (bois blanc et flèche d'ardoise) */
function eglise(L: Lots, cx: number, zf: number, g: number) {
  L.bois.push({ at: [cx, 4.5, zf - 9], size: [10, 9, 18], c: '#d9d2c2', fil: 0 });
  L.paves.push({ b: [cx - 5.6, cx + 5.6, 9, 9.3, zf - 18.5, zf + 0.4], m: 'ardoise' });
  L.bois.push({ at: [cx, 9, zf + 1.4], size: [4, 18, 4], c: '#e4ddcd', fil: 1 });
  for (let k = 0; k < 4; k++) L.paves.push({ b: [cx - 1.7 + k * 0.42, cx + 1.7 - k * 0.42, 18 + k * 2.2, 20.2 + k * 2.2, zf - 0.3 + k * 0.42, zf + 3.1 - k * 0.42], m: 'ardoise' });
  L.paves.push({ b: [cx - 0.1, cx + 0.1, 26.8, 29, zf + 1.3, zf + 1.5], m: 'uni', t: '#c9b27a' });
  void g;
}

/** une rangée de maisons le long de X, façades sur z = zf, en évitant rues et rivière */
function rangee(L: Lots, zf: number, profMax: number, x0: number, x1: number, g: number, brique: number, hMin: number, hMax: number, exclus: [number, number][] = []) {
  const obstacles: [number, number][] = [...RUES_Z, [RIVIERE.x0, RIVIERE.x1], ...exclus].map(([a, b]) => [a - 1.1, b + 1.1]);
  let x = x0;
  let i = 0;
  while (x < x1) {
    const dans = obstacles.find(([a, b]) => x >= a && x < b);
    if (dans) {
      x = dans[1];
      continue;
    }
    const r = (k: number) => hash2(g * 13 + i, k, 505);
    const w = 5.5 + r(1) * 5;
    const suivant = Math.min(x1, ...obstacles.filter(([a]) => a > x).map(([a]) => a));
    const xa = x, xb = Math.min(suivant, x + w);
    i++;
    x = xb + 0.4 + r(2) * 1.6;
    if (xb - xa < 4) continue;
    const prof = Math.min(profMax, 7 + r(3) * 5);
    if (r(4) < brique) immeubleBrique(L, Math.round(xa), Math.round(xb), zf, prof, r(5) > 0.5 ? 4 : 3, r(6) > 0.5 ? 'rougeFen' : 'briqueFen', g * 31 + i);
    else maisonBois(L, xa, xb, zf, prof, hMin + r(7) * (hMax - hMin), g * 31 + i);
  }
}

/** trottoirs de planches (dessus à y = 0,25) le long d'une rue en X, du côté nord */
function trottoir(L: Lots, z0: number, z1: number, x0: number, x1: number) {
  for (let x = x0; x < x1; x += 4) {
    const xb = Math.min(x1, x + 4);
    if (dansRiviere(x) || dansRiviere(xb - 0.01) || RUES_Z.some(([a, b]) => xb > a && x < b)) continue;
    L.bois.push({ at: [(x + xb) / 2, 0.125, (z0 + z1) / 2], size: [xb - x - 0.04, 0.25, z1 - z0], c: hash2(x, z0, 506) > 0.5 ? '#9b8160' : '#8a7152', fil: 0 });
  }
}

export type Ville = {
  bois: LotBoites;
  lum: LotBoites;
  paves: Partial<Record<Matiere, THREE.BufferGeometry>>;
  fumees: V3[];
};

/** l'hôtel (silhouette de brique à 6 étages, au centre du plan) */
export const HOTEL_VUE = { x0: -26, x1: -12, zf: -24, prof: 13, etages: 6 };
/** le ponton (planches à y = 0,45 sur pieux) : la place conseillée de Mondo s'il est posé dans le décor */
export const PONTON = { x0: 34, x1: 36.6, z0: -1, z1: 16, y: 0.45 };

export const VILLE = memo((): Ville => {
  const L: Lots = { bois: [], lum: [], paves: [], fumees: [] };
  // 1re rangée : bois bas sur la rue du bord (façades sur z = −13,6, derrière le trottoir)
  trottoir(L, -13.6, -12, -130, 70);
  rangee(L, -13.6, 10, -128, 68, 1, 0.12, 4.2, 7.2);
  // 2e rangée : brique de 3-4 étages, l'hôtel au centre
  rangee(L, -24, 14, -128, HOTEL_VUE.x0 - 1.5, 2, 0.5, 5, 7.5);
  rangee(L, -24, 14, HOTEL_VUE.x1 + 1.5, 68, 3, 0.5, 5, 7.5);
  immeubleBrique(L, HOTEL_VUE.x0, HOTEL_VUE.x1, HOTEL_VUE.zf, HOTEL_VUE.prof, HOTEL_VUE.etages, 'rougeFen', 99, true);
  // au-delà de la 2e rue : rangées plus lointaines (dans la brume) et deux clochers
  trottoir(L, -48.6, -47, -130, 70);
  rangee(L, -48.6, 12, -128, 68, 5, 0.4, 4.5, 8, [[-66, -54]]);
  rangee(L, -62, 12, -128, 68, 6, 0.35, 4.5, 8, [[-66, -54]]);
  eglise(L, -60, -63, 1);
  eglise(L, -4, -89, 2);
  trottoir(L, -87.6, -86, -130, 70);
  rangee(L, -87.6, 14, -128, 68, 7, 0.4, 5, 8, [[-10, 2]]);
  rangee(L, -103, 14, -128, 68, 8, 0.3, 5, 8, [[-10, 2]]);
  // silhouettes au-delà de la grille (posées sur la prairie lointaine)
  for (let i = 0; i < 60; i++) {
    const r = (k: number) => hash2(i, k, 507);
    const x = -260 + r(1) * 330, z = -126 - r(2) * 160, w = 6 + r(3) * 10, h = 4 + r(4) * 9;
    L.paves.push({ b: [x, x + w, 0, h, z - 8, z], m: r(5) > 0.6 ? 'briqueFen' : 'uni', t: r(5) > 0.6 ? undefined : '#8d8270' });
  }
  for (let i = 0; i < 40; i++) {
    const r = (k: number) => hash2(i, k, 510);
    const x = -136 - r(1) * 140, z = -14 - r(2) * 100, w = 6 + r(3) * 9, h = 4 + r(4) * 8;
    L.paves.push({ b: [x - w, x, 0, h, z - 8, z], m: r(5) > 0.55 ? 'briqueFen' : 'uni', t: r(5) > 0.55 ? undefined : '#8a8070' });
  }
  // quais de planches de la rivière, pieux, ponton sur le lac
  for (const s of [RIVIERE.x0 - 1.2, RIVIERE.x1]) {
    for (let z = -118; z < 2; z += 3) L.bois.push({ at: [s + 0.6, 0.18, z + 1.5], size: [1.2, 0.36, 2.96], c: hash2(s, z, 508) > 0.5 ? '#7d6448' : '#6d573f', fil: 2 });
  }
  for (let z = PONTON.z0; z < PONTON.z1; z += 1.1) L.bois.push({ at: [(PONTON.x0 + PONTON.x1) / 2, PONTON.y - 0.09, z + 0.55], size: [PONTON.x1 - PONTON.x0, 0.18, 1.04], c: hash2(z, 3, 509) > 0.5 ? '#9a8060' : '#86704f', fil: 0 });
  for (let z = PONTON.z0 + 1; z <= PONTON.z1; z += 3.2)
    for (const x of [PONTON.x0 + 0.15, PONTON.x1 - 0.15]) L.bois.push({ at: [x, -0.2, z], size: [0.26, 1.6, 0.26], c: '#5a4532', fil: 1 });
  // cabanes sur pilotis au bord de l'eau, piles de bois, tonneaux : on lit la vie du port
  for (const [x, z, w] of [[-16, 0.5, 5], [-10.5, 1.5, 4], [7, -1, 4.5], [27, 0.2, 5], [44, 0.6, 4.5]] as const) {
    L.bois.push({ at: [x, 1.6, z], size: [w, 2.6, 3.6], c: '#7b6650', fil: 0 });
    L.bois.push({ at: [x, 3.05, z], size: [w + 0.5, 0.25, 4.2], c: '#5d5246', fil: 0 });
    for (const dx of [-w / 2 + 0.2, w / 2 - 0.2]) for (const dz of [-1.6, 1.6]) L.bois.push({ at: [x + dx, 0, z + dz], size: [0.22, 1.2, 0.22], c: '#4f3d2d', fil: 1 });
  }
  for (let i = 0; i < 9; i++) {
    const x = 23 + i * 0.7, z = -2.6;
    L.bois.push({ at: [x, 0.42, z], size: [0.6, 0.84, 0.6], c: i % 3 ? '#7a5636' : '#6b4b30', grain: 'bois', fil: 1 });
  }
  return { bois: construireBoites(L.bois), lum: construireBoites(L.lum), paves: geometriesPaves(L.paves), fumees: L.fumees };
});

// ——— Brume : voiles plats en travers de la vue, denses au ras de l'eau, effilochés en hauteur ———
export const texVoile = memo(() => {
  const W = 256, H = 64;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d')!;
  const img = g.createImageData(W, H);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const v = 1 - y / (H - 1); // 1 en haut de l'image (UV v = 1)… on inverse plus bas
      const haut = Math.pow(1 - v, 1.6);
      const n = 0.55 + 0.45 * vnoise((x / W) * 9, y / 18, 61) * (0.6 + 0.4 * vnoise((x / W) * 23, y / 9, 62));
      const bord = Math.min(1, x / 20, (W - 1 - x) / 20);
      const a = Math.max(0, Math.min(1, haut * n)) * (0.4 + 0.6 * bord);
      const i = (y * W + x) * 4;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = 255;
      img.data[i + 3] = Math.round(a * 255);
    }
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = THREE.RepeatWrapping;
  return t;
});
