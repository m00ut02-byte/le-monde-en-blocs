import * as THREE from 'three';
import { B, buildMeshes, Grid, melangeBarrage } from '../../../kit/voxel';
import { fbm, hash2, vnoise } from '../../../kit/noise';
import type { V3 } from '../../../kit/camera';
import { chicot, clamp, Cube, epinette, geometrieCubes, GrillePlancher, lerp, pin, rocher, sm, teinteNature, touffe, tremble } from './outils';
import { axeVallee, demiLargeur, limiteForet, plancher, relief } from './relief';

// TERRAIN FIN de la vallée de l'Idaho (zone détaillée en cubes d'une unité), construit une seule fois par onglet.
// Coordonnées MONDE : centre de la prairie d'atterrissage à l'origine, dessus de la prairie à y = 0,
// +X = est, +Z = sud. La vallée court du nord (amont, elle remonte) au sud (aval).
//   - PRAIRIE : fond plat, herbe vive ; l'ellipse d'atterrissage (±24 en x, ±40 en z) est parfaitement plane et libre ;
//   - RUISSEAU : il descend du nord, longe la prairie à l'est, la contourne par le sud en la traversant vers l'ouest,
//     saute un petit seuil (z = 58) et file dans une ravine peu profonde ; l'eau est à fleur de prairie en amont
//     du seuil, un bloc plus bas en aval ;
//   - BARRAGE NEUF : en travers de la ravine (z ≈ 92), en 6 tronçons qui apparaissent un par un ; sa RETENUE
//     remonte l'eau de la ravine au niveau de la prairie (maillage d'eau à part, qu'on glisse vers le haut) ;
//   - versants boisés (conifères, masse de canopée à l'intérieur, arbres un par un en lisière), barres rocheuses.

/** Emprise de la zone détaillée (monde) et taille de la grille. */
export const ZONE = { x0: -120, z0: -232, sx: 240, sz: 384, sy: 128 };
/** y monde = y grille − YOFF ; le dessus de la prairie (y monde 0) est le dessus du bloc d'indice YOFF − 1. */
export const YOFF = 12;
/** Ellipse d'atterrissage (plane, sans arbre ni rocher). */
export const PRAIRIE = { cx: 0, cz: 0, rx: 24, rz: 40 };

// ——— ruisseau ———
/** Points de passage (x, z), du nord au sud (z croissant). */
const PTS: [number, number][] = [
  [-10, -232], [8, -190], [-6, -150], [14, -115], [34, -80], [40, -45], [31, -10], [37, 20], [27, 46], [2, 64], [-22, 76], [-30, 100], [-14, 128], [4, 152],
];
/** x du ruisseau pour un z (méandres ; prolongé au nord et au sud hors de la zone). */
export function ruisseauX(z: number): number {
  if (z <= PTS[0][1]) return PTS[0][0] + axeVallee(z) - axeVallee(PTS[0][1]);
  for (let i = 1; i < PTS.length; i++) {
    if (z <= PTS[i][1]) {
      const [x0, z0] = PTS[i - 1], [x1, z1] = PTS[i];
      const t = (z - z0) / (z1 - z0);
      return lerp(x0, x1, t * t * (3 - 2 * t));
    }
  }
  return PTS[PTS.length - 1][0];
}
/** z du seuil (petite chute d'un bloc) et z du barrage. */
export const Z_SEUIL = 58;
export const Z_BARRAGE = 92;
const D: [number, number] = [ruisseauX(Z_BARRAGE), Z_BARRAGE];
const pente = (ruisseauX(Z_BARRAGE + 0.5) - ruisseauX(Z_BARRAGE - 0.5)) / 1;
const nT = Math.hypot(pente, 1);
/** sens du courant au barrage (unitaire) et travers du barrage (unitaire, vers l'est) */
const T: [number, number] = [pente / nT, 1 / nT];
const N: [number, number] = [T[1], -T[0]];
/** demi-longueur du barrage, nombre de tronçons, ordre d'apparition (des deux berges vers le milieu) */
const DEMI = 10.5;
const NT = 6;
const ORDRE = [0, 5, 1, 4, 2, 3];
const Y_BASE = -3;
const Y_CRETE = 1;

const MARQUE = 250; // bloc fantôme : jamais dessiné, mais pas vide

export type TerrainVallee = {
  grille: GrillePlancher;
  /** dessus du sol (y monde) par colonne, sans les arbres */
  sol: Int16Array;
  /** tronçons du barrage : grille locale, coin (monde) de la grille, rang d'apparition 0…5 */
  troncons: { grille: Grid; pos: V3; rang: number }[];
  /** maillage de l'eau de la retenue, au niveau plein (à glisser vers le bas : voir Vallee.tsx) */
  retenue: THREE.BufferGeometry;
  /** fleurs et touffes d'herbe (cubes colorés) */
  semis: THREE.BufferGeometry;
  stats: { ms: number };
};

let cache: TerrainVallee | null = null;
const dansZone = (x: number, z: number) => x >= ZONE.x0 && z >= ZONE.z0 && x < ZONE.x0 + ZONE.sx && z < ZONE.z0 + ZONE.sz;

/** Hauteur du dessus du sol (y monde) au point (x, z) : cubes dans la zone détaillée, relief continu ailleurs. */
export function hauteurSol(x: number, z: number): number {
  if (!dansZone(x, z)) return Math.round(relief(x, z));
  const t = getTerrainVallee();
  return t.sol[Math.floor(x - ZONE.x0) + ZONE.sx * Math.floor(z - ZONE.z0)];
}

/** Profil du barrage : y (monde) du dessus du barrage dans la colonne (x, z), ou null hors du barrage ; c = position en travers. */
function barrageEn(x: number, z: number): { top: number; c: number; a: number } | null {
  const px = x + 0.5 - D[0], pz = z + 0.5 - D[1];
  const a = px * T[0] + pz * T[1], c = px * N[0] + pz * N[1];
  if (Math.abs(c) > DEMI || a < -3.4 || a > 5.2) return null;
  const bosse = Math.abs(c) > 2.5 && vnoise(c / 2.2, 0, 141) > 0.68 ? 1 : 0;
  const crete = Y_CRETE + bosse;
  let top: number;
  if (Math.abs(a) <= 1.3) top = crete;
  else if (a > 1.3) top = Math.round(crete - (a - 1.3) * 1.0 + (vnoise(x / 2.3, z / 2.3, 142) - 0.5) * 1.6);
  else top = Math.round(crete - (-1.3 - a) * 1.5);
  return { top, c, a };
}

export function getTerrainVallee(): TerrainVallee {
  if (cache) return cache;
  const t0 = typeof performance !== 'undefined' ? performance.now() : 0;
  const { sx: SX, sz: SZ, sy: SY } = ZONE;
  const g = new GrillePlancher(SX, SY, SZ);
  const I = (x: number, z: number) => x + SX * z;

  // 1) distance au ruisseau (et z du point du ruisseau le plus proche), par estampage du tracé
  const dC = new Float32Array(SX * SZ).fill(99);
  const zC = new Float32Array(SX * SZ);
  for (let zs = ZONE.z0 - 4; zs < ZONE.z0 + SZ + 4; zs += 0.25) {
    const xs = ruisseauX(zs);
    const gx = Math.floor(xs - ZONE.x0), gz = Math.floor(zs - ZONE.z0);
    for (let dz = -15; dz <= 15; dz++)
      for (let dx = -15; dx <= 15; dx++) {
        const x = gx + dx, z = gz + dz;
        if (x < 0 || z < 0 || x >= SX || z >= SZ) continue;
        const d = Math.hypot(x + 0.5 + ZONE.x0 - xs, z + 0.5 + ZONE.z0 - zs);
        if (d < dC[I(x, z)]) {
          dC[I(x, z)] = d;
          zC[I(x, z)] = zs;
        }
      }
  }

  // 2) colonnes
  const sol = new Int16Array(SX * SZ);
  const surf = new Uint8Array(SX * SZ);
  const eau = new Int16Array(SX * SZ).fill(-99); // y monde du dessus du dernier bloc d'eau
  const fond = new Uint8Array(SX * SZ); // 1 = fond de vallée
  const ravine = new Uint8Array(SX * SZ);
  for (let gz = 0; gz < SZ; gz++)
    for (let gx = 0; gx < SX; gx++) {
      const x = gx + 0.5 + ZONE.x0, z = gz + 0.5 + ZONE.z0;
      const i = I(gx, gz);
      const d = Math.abs(x - axeVallee(z)), w = demiLargeur(z);
      const e = d - w;
      const base = Math.round(plancher(z));
      const dc = dC[i], zc = zC[i];
      const aval = zc >= Z_SEUIL;
      const herbeux = vnoise(gx / 6, gz / 6, 13);
      if (e <= 0) {
        fond[i] = 1;
        // ravine en aval du seuil (cuvette plus large juste en amont du barrage : la future retenue)
        const cuv = zc < Z_BARRAGE - 2 ? lerp(5.5, 12, sm(Z_SEUIL, Z_SEUIL + 14, zc) * (1 - sm(Z_BARRAGE - 12, Z_BARRAGE - 2, zc) * 0.45)) : 5.5;
        const lr = cuv + (vnoise(gx / 5, gz / 5, 52) - 0.5) * 3;
        const niv = aval ? -1 : Math.round(plancher(zc));
        const demiLit = 2.1 + 1.1 * vnoise(zc / 9, 0, 53) + (zc > -60 && zc < 40 ? 0.7 * vnoise(zc / 21, 3, 54) : 0);
        if (dc < demiLit) {
          // lit du ruisseau : 2 blocs d'eau, fond de gravier et de boue
          sol[i] = niv - 2;
          surf[i] = herbeux > 0.45 ? B.gravel : B.mud;
          eau[i] = niv;
          if (aval) ravine[i] = 1;
          continue;
        }
        if (aval && dc < lr) {
          ravine[i] = 1;
          sol[i] = -1;
          const n = vnoise(gx / 4, gz / 4, 55);
          surf[i] = dc < demiLit + 1.6 ? (n > 0.55 ? B.gravel : n > 0.3 ? B.sand : B.mud) : n > 0.8 ? B.mud : B.grass;
          continue;
        }
        // prairie : plane dans l'ellipse d'atterrissage, petites terrasses d'un bloc ailleurs
        const el = Math.hypot((x - PRAIRIE.cx) / (PRAIRIE.rx + 5), (z - PRAIRIE.cz) / (PRAIRIE.rz + 6));
        let h = base;
        if (el > 1 && dc > demiLit + 4 && !(aval && dc < lr + 3)) {
          const b = vnoise(gx / 17, gz / 17, 51) + 0.25 * sm(-14, 0, e);
          h += b > 0.86 ? 2 : b > 0.64 ? 1 : 0;
        }
        sol[i] = h;
        // berges claires (sable, gravier) : le ruisseau se lit de loin comme un ruban bordé de clair
        if (dc < demiLit + 1.7) surf[i] = herbeux > 0.5 ? B.sand : herbeux > 0.25 ? B.gravel : B.grass;
        else {
          const n = vnoise(gx / 4, gz / 4, 36), m = vnoise(gx / 11, gz / 11, 37);
          surf[i] = m > 0.86 && n > 0.78 ? B.coarse : B.grass;
        }
        continue;
      }
      // versant
      const r = relief(x, z);
      const h = Math.max(base, Math.round(r + (vnoise(gx / 9, gz / 9, 12) - 0.5) * 1.8));
      const raide = Math.abs(relief(x + 2, z) - relief(x - 2, z)) + Math.abs(relief(x, z + 2) - relief(x, z - 2));
      const alt = r - plancher(z);
      sol[i] = h;
      surf[i] = raide > 6.2 || alt > limiteForet(x, z) + 12 ? (vnoise(gx / 5, gz / 5 + h * 0.4, 38) > 0.7 ? B.gravel : B.stone) : herbeux > 0.84 ? B.coarse : B.grass;
    }
  const hAt = (x: number, z: number) => sol[I(clamp(x, 0, SX - 1), clamp(z, 0, SZ - 1))];
  for (let gz = 0; gz < SZ; gz++)
    for (let gx = 0; gx < SX; gx++) {
      const i = I(gx, gz);
      const top = sol[i] + YOFF - 1; // indice du bloc de surface
      const bas = Math.max(0, Math.min(top, hAt(gx - 1, gz) + YOFF - 1, hAt(gx + 1, gz) + YOFF - 1, hAt(gx, gz - 1) + YOFF - 1, hAt(gx, gz + 1) + YOFF - 1) - 1);
      g.plancher[i] = bas;
      const roc = surf[i] === B.stone || surf[i] === B.roche;
      const herbe = surf[i] === B.grass;
      for (let y = bas; y < top; y++) g.set(gx, y, gz, roc || y < top - 3 ? B.stone : herbe && y >= top - 2 ? B.reeds : surf[i] === B.mud || surf[i] === B.gravel ? B.mud : B.dirt);
      // talus herbeux : un bloc dont les côtés sont verts (pas de bande de terre à chaque marche)
      g.set(gx, top, gz, herbe && bas < top - 0 && Math.min(hAt(gx - 1, gz), hAt(gx + 1, gz), hAt(gx, gz - 1), hAt(gx, gz + 1)) < sol[i] ? B.reeds : surf[i]);
      if (eau[i] > -99) g.fill(gx, top + 1, gz, gx, eau[i] + YOFF - 1, gz, B.water);
    }

  // 3) rochers : blocs erratiques en marge de la prairie, éboulis au pied des versants
  const libre = (gx: number, gz: number, marge = 1.25) => {
    const x = gx + 0.5 + ZONE.x0, z = gz + 0.5 + ZONE.z0;
    return Math.hypot((x - PRAIRIE.cx) / (PRAIRIE.rx * marge), (z - PRAIRIE.cz) / (PRAIRIE.rz * marge)) > 1;
  };
  for (let n = 0; n < 420; n++) {
    const gx = 4 + Math.floor(hash2(n, 1, 171) * (SX - 8)), gz = 4 + Math.floor(hash2(n, 2, 171) * (SZ - 8));
    const i = I(gx, gz);
    if (eau[i] > -99 || dC[i] < 4.5 || !libre(gx, gz)) continue;
    const x = gx + 0.5 + ZONE.x0, z = gz + 0.5 + ZONE.z0;
    const e = Math.abs(x - axeVallee(z)) - demiLargeur(z);
    if (e > 60 || (e < -12 && hash2(n, 3, 171) > 0.22)) continue;
    rocher(g, gx, sol[i] + YOFF, gz, 1.1 + hash2(n, 4, 171) * (e > 0 ? 2.4 : 1.5), n, hash2(n, 5, 171) > 0.6);
  }

  // 4) forêt : masse de canopée à l'intérieur des bois, arbres un par un en lisière (méthode de castor/monde.ts)
  const F = new Uint8Array(SX * SZ);
  for (let gz = 0; gz < SZ; gz++)
    for (let gx = 0; gx < SX; gx++) {
      const i = I(gx, gz);
      if (eau[i] > -99 || ravine[i] || surf[i] === B.stone || surf[i] === B.roche) continue;
      const x = gx + 0.5 + ZONE.x0, z = gz + 0.5 + ZONE.z0;
      const e = Math.abs(x - axeVallee(z)) - demiLargeur(z);
      if (g.get(gx, sol[i] + YOFF, gz) !== B.air) continue;
      if (e > 0) {
        if (e < 2 + 9 * vnoise(gx / 19, gz / 19, 61)) continue;
        if (relief(x, z) - plancher(z) > limiteForet(x, z)) continue;
        if (fbm(gx / 40, gz / 40, 63, 3) < 0.27) continue; // clairières
        F[i] = 1;
      } else if (!libre(gx, gz, 1.75) || dC[i] < 9 || Math.hypot(x - D[0], z - D[1]) < 24) continue;
      else if (fbm(gx / 34, gz / 34, 62, 3) > 0.66 - 0.2 * sm(-22, -4, e)) F[i] = 1; // bosquets du fond de vallée, surtout vers les bords
    }
  const Dst = new Uint8Array(SX * SZ);
  for (let i = 0; i < SX * SZ; i++) Dst[i] = F[i] ? 255 : 0;
  const at = (x: number, z: number) => (x < 0 || z < 0 || x >= SX || z >= SZ ? 255 : Dst[I(x, z)]);
  for (let z = 0; z < SZ; z++)
    for (let x = 0; x < SX; x++) {
      const i = I(x, z);
      if (Dst[i]) Dst[i] = Math.min(Dst[i], at(x - 1, z) + 1, at(x, z - 1) + 1, at(x - 1, z - 1) + 1, at(x + 1, z - 1) + 1);
    }
  for (let z = SZ - 1; z >= 0; z--)
    for (let x = SX - 1; x >= 0; x--) {
      const i = I(x, z);
      if (Dst[i]) Dst[i] = Math.min(Dst[i], at(x + 1, z) + 1, at(x, z + 1) + 1, at(x + 1, z + 1) + 1, at(x - 1, z + 1) + 1);
    }
  const EDGE = 6;
  for (let z = 0; z < SZ; z++)
    for (let x = 0; x < SX; x++) {
      const dd = Dst[I(x, z)];
      if (dd < EDGE) continue;
      const h = sol[I(x, z)] + YOFF;
      const taper = Math.min(0, (dd - EDGE - 3) * 1.5);
      const ct = h + 8 + Math.round((vnoise(x / 3, z / 3, 52) - 0.5) * 5 + (vnoise(x / 9, z / 9, 53) - 0.5) * 4 + taper);
      g.fill(x, h, z, x, ct, z, B.spruce);
    }
  // flèches qui dépassent de la canopée
  for (let cz = 0; cz < SZ / 4; cz++)
    for (let cx = 0; cx < SX / 4; cx++) {
      const x = cx * 4 + Math.floor(hash2(cx, cz, 111) * 4), z = cz * 4 + Math.floor(hash2(cx, cz, 112) * 4);
      if (x >= SX || z >= SZ || Dst[I(x, z)] < EDGE + 1 || hash2(cx, cz, 113) > 0.62) continue;
      const y = g.top(x, z) + 1;
      const hgt = 3 + Math.floor(hash2(cx, cz, 114) * 4);
      for (let k = 0; k < hgt; k++) {
        g.set(x, y + k, z, B.spruce);
        if (k < hgt - 1) for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (g.get(x + dx, y + k, z + dz) === B.air) g.set(x + dx, y + k, z + dz, B.spruce);
      }
      g.set(x, y + hgt, z, B.spruce);
    }
  // lisières, arbres isolés, trembles près de l'eau
  const CELL = 4;
  for (let cz = 0; cz < SZ / CELL; cz++)
    for (let cx = 0; cx < SX / CELL; cx++) {
      const x = cx * CELL + Math.floor(hash2(cx, cz, 101) * CELL), z = cz * CELL + Math.floor(hash2(cx, cz, 102) * CELL);
      if (x < 3 || z < 3 || x >= SX - 3 || z >= SZ - 3) continue;
      const i = I(x, z);
      if (eau[i] > -99 || ravine[i] || surf[i] === B.stone || surf[i] === B.roche || !libre(x, z, 1.45)) continue;
      if (Math.hypot(x + ZONE.x0 - D[0], z + ZONE.z0 - D[1]) < 21) continue; // abords du barrage dégagés (caméra de S11)
      if (g.get(x, sol[i] + YOFF, z) !== B.air) continue;
      const dd = Dst[i];
      const pres = dC[i] > 5 && dC[i] < 15; // rive : trembles et saules
      let dens = dd >= 1 && dd < EDGE ? 0.82 : fond[i] ? (pres ? 0.1 : 0.035) : 0.14;
      if (fond[i] && !libre(x, z, 1.9)) dens *= 0.35;
      if (hash2(cx, cz, 103) > dens) continue;
      const r = hash2(cx, cz, 104), r2 = hash2(cx, cz, 105);
      const y0 = sol[i] + YOFF;
      if (fond[i] && pres && r < 0.7) tremble(g, x, y0, z, r2);
      else if (r < 0.52) epinette(g, x, y0, z, r2);
      else if (r < 0.78) epinette(g, x, y0, z, r2, true);
      else if (r < 0.88) pin(g, x, y0, z, r2);
      else if (r < 0.95) epinette(g, x, y0, z, r2 * 0.6);
      else if (fond[i]) tremble(g, x, y0, z, r2);
      else chicot(g, x, y0, z, 3 + Math.floor(r2 * 6));
    }

  // 5) hautes herbes (blocs de roseaux) : ravine, berges, quelques touffes en marge de la prairie
  for (let gz = 1; gz < SZ - 1; gz++)
    for (let gx = 1; gx < SX - 1; gx++) {
      const i = I(gx, gz);
      if (!fond[i] || eau[i] > -99 || surf[i] !== B.grass || !libre(gx, gz, 1.3)) continue;
      const y = sol[i] + YOFF;
      if (g.get(gx, y, gz) !== B.air) continue;
      const hsh = hash2(gx, gz, 91);
      const p = ravine[i] ? 0.07 : dC[i] < 6 ? 0.22 : vnoise(gx / 7, gz / 7, 92) > 0.7 ? 0.1 : 0;
      if (hsh < p) g.set(gx, y, gz, B.reeds);
    }

  // 6) barrage : un petit maillage par tronçon
  const bx0 = Math.floor(D[0] - DEMI - 8), bz0 = Math.floor(D[1] - DEMI - 6);
  const BS = Math.ceil(2 * DEMI + 16), BH = Y_CRETE + 2 - Y_BASE + 1;
  const troncons = ORDRE.map((_, n) => ({ grille: new Grid(BS, BH, BS), pos: [bx0, Y_BASE - 1, bz0] as V3, rang: ORDRE.indexOf(n) }));
  const barrage = new Map<number, number>(); // colonne → dessus (y monde)
  for (let z = bz0; z < bz0 + BS; z++)
    for (let x = bx0; x < bx0 + BS; x++) {
      const b = barrageEn(x, z);
      if (!b || !dansZone(x, z)) continue;
      const i = I(x - ZONE.x0, z - ZONE.z0);
      const top = Math.min(b.top, Y_CRETE + 1);
      if (top <= sol[i]) continue;
      // les bouts s'enfoncent dans les berges : pas de barrage posé sur la prairie loin de la ravine
      if (!ravine[i] && Math.abs(b.c) < DEMI - 3.5) continue;
      barrage.set(i, top);
      const n = clamp(Math.floor(((b.c + DEMI) / (2 * DEMI)) * NT), 0, NT - 1);
      const gt = troncons[n].grille;
      for (let y = sol[i]; y < top; y++) {
        // y = dessous (monde) du bloc ; bloc d'indice local y − (Y_BASE − 1)
        const id = melangeBarrage(x, y, z, y === top - 1 || Math.abs(b.a) > 1);
        gt.set(x - bx0, y - (Y_BASE - 1), z - bz0, y === top - 1 && Math.abs(b.a) <= 1.3 && hash2(x, z, 143) > 0.45 ? B.mud : id);
      }
      // quelques bâtons qui dépassent de la crête
      if (Math.abs(b.a) <= 1.3 && hash2(x, z, 144) > 0.9 && Math.abs(b.c) > 1.5) gt.set(x - bx0, top - (Y_BASE - 1), z - bz0, B.sticks);
    }

  // 7) retenue : eau au niveau de la prairie, de la ravine jusqu'au barrage (maillage à part)
  const px0 = Math.floor(D[0]) - 46, pz0 = Z_SEUIL - 16, PSX = 96, PSZ = Z_BARRAGE + 10 - pz0, PSY = YOFF + 3;
  const pg = new Grid(PSX, PSY, PSZ);
  const L = YOFF - 1; // couche de la retenue (bloc monde [−1, 0])
  for (let z = 0; z < PSZ; z++)
    for (let x = 0; x < PSX; x++) {
      const wx = x + px0 - ZONE.x0, wz = z + pz0 - ZONE.z0;
      if (wx < 0 || wz < 0 || wx >= SX || wz >= SZ) continue;
      const i = I(wx, wz);
      for (let y = 0; y < PSY; y++) {
        const v = g.get(wx, y, wz);
        pg.set(x, y, z, v === B.water ? MARQUE : v);
      }
      const bt = barrage.get(i);
      if (bt !== undefined) for (let y = sol[i] + YOFF; y < bt + YOFF; y++) if (y < PSY) pg.set(x, y, z, B.dam);
    }
  {
    const sxw = Math.floor(D[0] - T[0] * 4) - px0, szw = Math.floor(D[1] - T[1] * 4) - pz0;
    const file = [sxw, szw];
    const vu = new Uint8Array(PSX * PSZ);
    vu[sxw + PSX * szw] = 1;
    for (let q = 0; q < file.length; q += 2) {
      const x = file[q], z = file[q + 1];
      // la colonne devient de l'eau jusqu'à la couche L (l'eau du ruisseau dessous redevient de la vraie eau : profondeur)
      for (let y = L; y >= 0; y--) {
        const v = pg.get(x, y, z);
        if (v === B.air || v === MARQUE) pg.set(x, y, z, B.water);
        else break;
      }
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx, nz = z + dz;
        if (nx < 1 || nz < 1 || nx >= PSX - 1 || nz >= PSZ - 1 || vu[nx + PSX * nz]) continue;
        const v = pg.get(nx, L, nz);
        if (v !== B.air) continue; // sol, barrage, ou eau du ruisseau amont (déjà à ce niveau)
        const wi = I(nx + px0 - ZONE.x0, nz + pz0 - ZONE.z0);
        if (!ravine[wi]) continue;
        vu[nx + PSX * nz] = 1;
        file.push(nx, nz);
      }
    }
  }
  const retenue = buildMeshes(pg, { tint: teinteNature }).water;
  retenue.translate(px0, -YOFF, pz0);

  // 8) semis : fleurs par nappes, touffes d'herbe (cubes hors grille) sur le fond de vallée
  const cubes: Cube[] = [];
  const FLEURS = ['#f4d43a', '#f4d43a', '#f6f2e4', '#f6f2e4', '#a877dc', '#e8759a'];
  for (let gz = 110; gz < SZ - 2; gz++)
    for (let gx = 2; gx < SX - 2; gx++) {
      const i = I(gx, gz);
      if (!fond[i] || eau[i] > -99 || surf[i] !== B.grass) continue;
      if (g.get(gx, sol[i] + YOFF, gz) !== B.air) continue;
      const x = gx + ZONE.x0, z = gz + ZONE.z0, y = sol[i];
      const h1 = hash2(gx, gz, 181), h2 = hash2(gx, gz, 182), h3 = hash2(gx, gz, 183);
      const nappe = vnoise(gx / 10, gz / 10, 184);
      if (nappe > 0.5 && h1 > 0.66) {
        // fleur : une tige fine et une tête colorée (visible aussi de profil) ; une couleur dominante par nappe
        const teinte = FLEURS[Math.floor(vnoise(gx / 23, gz / 23, 185) * 3.99 + h3 * 2) % FLEURS.length];
        for (let k = 0; k < (h1 > 0.88 ? 2 : 1); k++) {
          const fx = x + 0.15 + (k ? h3 : h2) * 0.7, fz = z + 0.15 + (k ? h2 : h3) * 0.7, fh = 0.2 + (k ? h2 : h3) * 0.22;
          cubes.push({ c: [fx, y + fh / 2, fz], s: [0.06, fh, 0.06], col: '#4f8a2c' });
          cubes.push({ c: [fx, y + fh + 0.07, fz], s: [0.17, 0.14, 0.17], col: teinte });
        }
      } else if (h1 < 0.13) {
        touffe(cubes, x + 0.2 + h3 * 0.6, y, z + 0.2 + h2 * 0.6, 0.3 + h2 * 0.4, h3 > 0.5 ? '#5d9a34' : '#6fae3c', h3 > 0.7 ? '#b9c85a' : '#7dbb44', gx * 7 + gz);
      }
    }
  const semis = geometrieCubes(cubes);

  const t1 = typeof performance !== 'undefined' ? performance.now() : 0;
  cache = { grille: g, sol, troncons, retenue, semis, stats: { ms: t1 - t0 } };
  return cache;
}

/** Repères géométriques du barrage neuf et du ruisseau (pour Vallee.tsx). */
export const GEO = {
  barrage: { centre: D, courant: T, travers: N, demi: DEMI, yBase: Y_BASE, yCrete: Y_CRETE, troncons: NT },
  /** y de la surface de l'eau : en amont du seuil, en aval (ravine), et de la retenue pleine */
  eauAmont: -0.125,
  eauAval: -1.125,
};
