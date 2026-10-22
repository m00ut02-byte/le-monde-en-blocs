import { B, Grid } from '../kit/voxel';
import { fbm, hash2, vnoise } from '../kit/noise';
import type { V3 } from '../kit/camera';

// Monde du test « barrage de castors » : vallée boréale (Wood Buffalo) en blocs.
// Un long barrage EN ARC (branchages + boue) suit l'axe X ; il retient un lac (amont, +Z)
// nettement plus haut que l'aval (−Z), une zone humide traversée par un petit ruisseau.
// Forêt : épinettes sombres + taches dorées de trembles/bouleaux d'automne.
// Construit une seule fois par onglet (getMonde est mémorisé).

export const SX = 420;
export const SY = 60;
export const SZ = 420;

/** Centre du barrage en X (le héros s'y tient). */
export const CX = 210;
/** Étendue du barrage en X (les extrémités s'enfoncent dans les berges). */
export const DAM_X0 = 92;
export const DAM_X1 = 328;
/** Axe du barrage : z au centre et flèche de l'arc (les bouts remontent vers le lac). */
export const DAM_ZC = 168;
export const DAM_BEND = 20;
/** y du bloc de crête (dessus de la crête = CREST + 1). */
export const CREST = 26;
/** y du dernier bloc d'eau du lac (surface visible = LAKE_TOP + 1 − 0,125). */
export const LAKE_TOP = 24;
/** y du sol de la zone humide en aval (dessus = MARSH + 1). */
export const MARSH = 18;
/** Hutte : centre (x, z) et rayon. */
export const LODGE = { x: 224, z: 182, r: 5.2, h: 4.6 };

/**
 * Teinte par bloc à passer à <VoxelWorld tint={TINT} /> (référence stable) :
 * eau plus sombre et uniforme (lac lisible vu du ciel, pas de taches), herbe assourdie
 * (automne : moins « vert jeu vidéo »), légère variation douce ailleurs.
 */
export const TINT = (x: number, y: number, z: number, id: number): number => {
  const v = vnoise(x / 7, z / 7, 3);
  if (id === B.water) return 0.6 + 0.12 * v; // v2 : légères variations de profondeur vues du ciel
  if (id === B.grass || id === B.reeds) return (y <= MARSH + 1 ? 0.6 : 0.72) + 0.14 * v;
  if (id === B.sand && y <= MARSH + 1) return 0.62 + 0.1 * v; // carex secs
  if (id === B.aspen) return 0.86 + 0.16 * v;
  // v2 : bâtons clairs assombris (le motif « carrelage / léopard » camouflait les castors)
  if (id === B.dam || id === B.branches) return 0.7 + 0.12 * v;
  return 0.9 + 0.16 * v;
};

/** z de l'axe du barrage pour un x donné (arc : le centre bombe vers l'aval). */
export const damZ = (x: number) => {
  const u = (x - CX) / 118;
  return DAM_ZC + DAM_BEND * u * u;
};

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const sm = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** Méandre du ruisseau en aval (x du lit pour un z). */
const creekX = (z: number) => CX + 16 * Math.sin(z / 41) + 7 * Math.sin(z / 14 + 1.3);

/** Zone protégée autour du héros (crête plate, rien qui dépasse). */
const nearHero = (x: number) => Math.abs(x + 0.5 - (CX + 0.5)) < 6;

type Col = {
  /** y du bloc de surface */
  h: number;
  /** bloc de surface */
  surf: number;
  /** y du dernier bloc d'eau (−1 = pas d'eau) */
  water: number;
  /** sous la surface : 'mud' (fond d'eau) ou 'dirt' */
  under: number;
  lake: boolean;
  marsh: boolean;
};

function column(x: number, z: number): Col {
  const xc = x + 0.5, zc = z + 0.5;
  const sd = zc - damZ(xc); // > 0 : amont (lac)
  // terres hautes (forêt) : ondulations douces
  const hi = 29 + fbm(x / 70, z / 70, 11, 4) * 11 + (vnoise(x / 9, z / 9, 12) - 0.5) * 1.6;
  const grassy = vnoise(x / 6, z / 6, 13);

  if (sd > 0) {
    // ——— amont : lac + berges ———
    const lx = (xc - CX) / 108;
    const lz = Math.max(0, zc - 196) / 112;
    const nL = (fbm(x / 38, z / 38, 21, 3) - 0.5) * 0.55 * sm(8, 40, sd);
    let r = Math.hypot(lx, lz) + nL;
    // îlot boisé dans le lac
    const isl = Math.hypot(xc - 168, zc - 258) / 8 + (vnoise(x / 4, z / 4, 22) - 0.5) * 0.4;
    if (r < 1 && sd > 1.2) {
      if (isl < 1) {
        return { h: isl < 0.55 ? 27 : 25, surf: isl < 0.75 ? B.grass : B.sand, water: -1, under: B.dirt, lake: false, marsh: false };
      }
      const depth = 1 + Math.round(6 * sm(0, 0.45, 1 - r) + (vnoise(x / 7, z / 7, 23) - 0.5) * 2);
      const h = LAKE_TOP - Math.max(1, depth);
      // fond uniforme (vu du ciel, le lac doit rester une grande tache sombre) ; graviers près des rives
      const surf = depth <= 2 && vnoise(x / 5, z / 5, 24) > 0.55 ? B.gravel : B.mud;
      return { h, surf, water: LAKE_TOP, under: B.mud, lake: true, marsh: false };
    }
    if (r < 1) r = 1;
    const t = sm(1, 1.38, r);
    const h = Math.max(LAKE_TOP + 1, Math.round(lerp(LAKE_TOP + 1, hi, t)));
    const shore = r < 1.07 && h <= LAKE_TOP + 1;
    const surf = shore ? (grassy > 0.55 ? B.sand : grassy < 0.3 ? B.mud : B.gravel) : grassy > 0.86 ? B.coarse : B.grass;
    return { h, surf, water: -1, under: B.dirt, lake: false, marsh: false };
  }

  // ——— aval : vallée humide ———
  const cx = creekX(zc);
  const w = 30 + 80 * sm(0, 160, zc);
  const dv = Math.abs(xc - cx) + (fbm(x / 30, z / 30, 31, 3) - 0.5) * 24;
  const tv = sm(w, w + 26, dv);
  const h0 = Math.round(lerp(MARSH, hi, tv));
  if (tv < 0.08) {
    const creek = sd < -9 && Math.abs(xc - cx) < 1.6 + vnoise(zc / 6, 0, 35) * 1.5;
    const pool = fbm(x / 16, z / 16, 33, 3) > 0.6 || (sd > -17 && sd < -10 && vnoise(x / 5, z / 5, 34) > 0.5);
    if (creek) return { h: MARSH - 2, surf: grassy > 0.5 ? B.gravel : B.mud, water: MARSH, under: B.mud, lake: false, marsh: true };
    if (pool) return { h: MARSH - 1, surf: B.mud, water: MARSH, under: B.mud, lake: false, marsh: true };
    const n = vnoise(x / 4, z / 4, 36);
    // prairie humide d'automne : herbe assourdie, carex secs (sable terne), terre et boue
    const m = vnoise(x / 9, z / 9, 37);
    const surf = n > 0.74 ? B.mud : n < 0.2 ? B.coarse : m > 0.6 ? (n > 0.45 ? B.coarse : B.dirt) : B.grass;
    return { h: MARSH, surf, water: -1, under: B.dirt, lake: false, marsh: true };
  }
  return { h: h0, surf: h0 <= MARSH + 1 ? B.grass : grassy > 0.86 ? B.coarse : B.grass, water: -1, under: B.dirt, lake: false, marsh: tv < 0.3 };
}

/** Profil du barrage : y du dessus des blocs du barrage pour (x, sd), ou −1 si hors barrage. */
function damTop(x: number, sd: number): number {
  if (x < DAM_X0 || x > DAM_X1 || sd < -12 || sd > 6) return -1;
  const bump = nearHero(x) ? 0 : vnoise(x / 3.2, 0, 41) > 0.7 ? 1 : 0;
  const crest = CREST + bump;
  if (Math.abs(sd) <= 1.6) return crest;
  if (sd < -1.6) {
    const rough = nearHero(x) && sd > -4 ? 0 : (vnoise(x / 3.5, sd / 2.5, 42) - 0.5) * 2.4;
    return Math.round(crest - (-1.6 - sd) * 0.9 + rough);
  }
  return Math.round(crest - (sd - 1.6) * 1.5);
}

export type Monde = {
  grid: Grid;
  /** pieds du héros, sur la crête, au centre du barrage */
  hero: V3;
  /** extrémités visibles du barrage (dessus de la crête), pour la ligne de mesure */
  damEnds: [V3, V3];
  /** y de la surface de l'eau du lac */
  waterY: number;
  /** emplacements de la famille (plan D) : pieds (ou corps à fleur d'eau pour les nageurs) */
  family: V3[];
  /** bûche posée par le héros (au sol, juste devant lui) */
  logSpot: V3;
  /** centre visuel du barrage (cible de la caméra pour les plans larges) */
  damCenter: V3;
  /** temps de construction de la grille (ms) */
  stats: { buildMs: number };
};

/**
 * Grille dont le dessous de chaque colonne est « plein » (roche virtuelle sous le plancher) :
 * le mailleur n'y dessine plus les faces du dessous du terrain, invisibles (≈ 180 000 faces gagnées).
 */
class FloorGrid extends Grid {
  readonly floor: Uint8Array;
  constructor(sx: number, sy: number, sz: number) {
    super(sx, sy, sz);
    this.floor = new Uint8Array(sx * sz);
  }
  get(x: number, y: number, z: number): number {
    if (y < 0) return B.stone;
    if (x >= 0 && z >= 0 && x < this.sx && z < this.sz && y < this.floor[x + this.sx * z]) return B.stone;
    return super.get(x, y, z);
  }
}

let cache: Monde | null = null;

/** Monde mémorisé (construit une seule fois par onglet de rendu). */
export function getMonde(): Monde {
  if (cache) return cache;
  const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const g = new FloorGrid(SX, SY, SZ);

  // 1) colonnes de terrain
  const cols: Col[] = new Array(SX * SZ);
  for (let z = 0; z < SZ; z++) for (let x = 0; x < SX; x++) cols[x + SX * z] = column(x, z);
  const hAt = (x: number, z: number) => cols[clamp(x, 0, SX - 1) + SX * clamp(z, 0, SZ - 1)].h;

  for (let z = 0; z < SZ; z++) {
    for (let x = 0; x < SX; x++) {
      const c = cols[x + SX * z];
      // on ne remplit que ce qui peut se voir (jusqu'au plus bas voisin)
      const low = Math.max(0, Math.min(c.h, hAt(x - 1, z), hAt(x + 1, z), hAt(x, z - 1), hAt(x, z + 1)) - 1);
      g.floor[x + SX * z] = low;
      for (let y = low; y < c.h; y++) g.set(x, y, z, y < c.h - 3 ? B.stone : c.under);
      g.set(x, c.h, z, c.surf);
      if (c.water > c.h) g.fill(x, c.h + 1, z, x, c.water, z, B.water);
    }
  }

  // 2) barrage
  for (let z = 120; z < 200; z++) {
    for (let x = DAM_X0; x <= DAM_X1; x++) {
      const sd = z + 0.5 - damZ(x + 0.5);
      const top = damTop(x, sd);
      if (top < 0) continue;
      const c = cols[x + SX * z];
      if (top <= c.h) continue;
      const n = vnoise(x / 2.5, z / 2.5, 43);
      for (let y = Math.max(0, c.h - 1); y <= top; y++) {
        const isTop = y === top;
        let id: number = sd > 1.6 ? B.mud : n > 0.55 ? B.branches : B.mud;
        if (isTop) {
          // v2 : crête moitié boue humide unie, moitié bâtons (moins de damier sous le héros)
          if (Math.abs(sd) <= 1.6) id = n > 0.5 ? B.mud : B.dam;
          else if (sd > 1.6) id = top <= LAKE_TOP ? B.mud : B.dam;
          else id = n > 0.45 ? B.mud : n < 0.25 ? B.branches : B.dam; // v2 : talus plus boueux, moins de motif
        }
        g.set(x, y, z, id);
      }
    }
  }

  // 3) branchages et bûches qui dépassent du barrage
  for (let i = 0; i < 140; i++) {
    const x = Math.floor(DAM_X0 + 6 + hash2(i, 1, 71) * (DAM_X1 - DAM_X0 - 12));
    if (nearHero(x)) continue;
    const kind = hash2(i, 2, 71);
    const zAxis = damZ(x + 0.5);
    if (kind < 0.45) {
      // poteau de bûche planté (1 à 3 blocs) sur la crête ou le haut du talus
      const z = Math.floor(zAxis - 0.5 - hash2(i, 3, 71) * 4);
      const y = g.top(x, z) + 1;
      const hgt = 1 + Math.floor(hash2(i, 4, 71) * 2.6);
      g.fill(x, y, z, x, y + hgt - 1, z, B.log);
    } else {
      // branche couchée vers l'aval, qui dépasse du talus
      const z0 = Math.floor(zAxis - 1);
      const len = 3 + Math.floor(hash2(i, 5, 71) * 5);
      const y = CREST - Math.floor(hash2(i, 6, 71) * 2);
      for (let k = 0; k < len; k++) g.set(x, y, z0 - k, B.branches);
    }
  }
  // accessoires près du héros (premiers plans des gros plans) : un poteau et une branche
  g.fill(CX - 3, CREST + 1, 166, CX - 3, CREST + 2, 166, B.log);
  // (v2 : le poteau en CX + 5 a été retiré : il bouchait le milieu du plan D)
  for (let k = 0; k < 4; k++) g.set(CX + 3, CREST, 165 - k, B.branches);

  // 4) hutte : dôme de branchages dans le lac
  for (let z = Math.floor(LODGE.z - LODGE.r - 1); z <= LODGE.z + LODGE.r + 1; z++) {
    for (let x = Math.floor(LODGE.x - LODGE.r - 1); x <= LODGE.x + LODGE.r + 1; x++) {
      const d = Math.hypot(x + 0.5 - LODGE.x, z + 0.5 - LODGE.z) / LODGE.r + (vnoise(x / 2, z / 2, 81) - 0.5) * 0.25;
      if (d >= 1) continue;
      // bord affleurant (top = LAKE_TOP) : la hutte « touche » l'eau au lieu de sembler flotter
      const top = Math.max(LAKE_TOP, Math.round(LAKE_TOP + LODGE.h * Math.sqrt(1 - d * d) - 0.6));
      const c = cols[x + SX * z];
      for (let y = c.h; y <= top; y++) {
        const n = hash2(x * 7 + y, z, 82);
        g.set(x, y, z, y === top ? (n > 0.6 ? B.mud : B.dam) : n > 0.5 ? B.branches : B.mud);
      }
      // quelques branches qui pointent
      if (hash2(x, z, 83) > 0.86 && top > LAKE_TOP + 1) g.set(x, top + 1, z, B.branches);
    }
  }

  // 5) roseaux (rives du lac, zone humide) et chicots (arbres morts noyés)
  for (let z = 1; z < SZ - 1; z++) {
    for (let x = 1; x < SX - 1; x++) {
      const c = cols[x + SX * z];
      const hsh = hash2(x, z, 91);
      if (c.lake && c.h === LAKE_TOP - 1 && hsh > 0.45 && g.get(x, LAKE_TOP, z) === B.water) {
        g.set(x, LAKE_TOP, z, B.reeds);
        if (hsh > 0.7) g.set(x, LAKE_TOP + 1, z, B.reeds);
      } else if (c.marsh && c.water < 0 && c.surf === B.grass && vnoise(x / 5, z / 5, 92) > 0.55 && hsh > 0.55) {
        if (g.get(x, c.h + 1, z) === B.air) g.set(x, c.h + 1, z, B.reeds);
      } else if (c.marsh && c.water === MARSH && c.h === MARSH - 1 && hsh > 0.994 && !(x === 223 && z === 147)) {
        // (vidéo longue, v5 : pas de chicot en (223, 147) : il barrait tout le bord droit du plan de l'explorateur dans la mare)
        const hgt = 3 + Math.floor(hash2(x, z, 93) * 6);
        g.fill(x, MARSH, z, x, MARSH + hgt, z, B.log);
      }
    }
  }

  // 6) forêt : masse de canopée à l'intérieur des bois (peu de faces), arbres individuels en lisière
  const F = new Uint8Array(SX * SZ);
  for (let z = 0; z < SZ; z++) {
    for (let x = 0; x < SX; x++) {
      const c = cols[x + SX * z];
      if (c.lake || c.water >= 0 || c.marsh || c.h <= LAKE_TOP + 1) continue;
      const sd = z + 0.5 - damZ(x + 0.5);
      if (x > DAM_X0 - 10 && x < DAM_X1 + 10 && sd > -18 && sd < 10) continue;
      if (fbm(x / 55, z / 55, 51, 3) < 0.33) continue;
      if (g.get(x, c.h + 1, z) !== B.air) continue;
      F[x + SX * z] = 1;
    }
  }
  // distance (en blocs) à la lisière la plus proche
  const Dst = new Uint8Array(SX * SZ);
  for (let i = 0; i < SX * SZ; i++) Dst[i] = F[i] ? 255 : 0;
  const at = (x: number, z: number) => (x < 0 || z < 0 || x >= SX || z >= SZ ? 0 : Dst[x + SX * z]);
  for (let z = 0; z < SZ; z++)
    for (let x = 0; x < SX; x++) {
      const i = x + SX * z;
      if (Dst[i]) Dst[i] = Math.min(Dst[i], at(x - 1, z) + 1, at(x, z - 1) + 1, at(x - 1, z - 1) + 1, at(x + 1, z - 1) + 1);
    }
  for (let z = SZ - 1; z >= 0; z--)
    for (let x = SX - 1; x >= 0; x--) {
      const i = x + SX * z;
      if (Dst[i]) Dst[i] = Math.min(Dst[i], at(x + 1, z) + 1, at(x, z + 1) + 1, at(x + 1, z + 1) + 1, at(x - 1, z + 1) + 1);
    }
  const goldenAt = (x: number, z: number) => fbm(x / 40, z / 40, 61, 3) > 0.57;
  // masse : colonnes de feuillage pleines (le sol dessous est caché, aucune face inutile)
  const EDGE = 6;
  for (let z = 0; z < SZ; z++) {
    for (let x = 0; x < SX; x++) {
      const dd = Dst[x + SX * z];
      if (dd < EDGE) continue;
      const c = cols[x + SX * z];
      const taper = Math.min(0, (dd - EDGE - 3) * 1.5); // la masse s'abaisse vers la lisière (pas de « haie »)
      let ct: number;
      let id: number;
      if (goldenAt(x, z)) {
        ct = c.h + 6 + Math.round(3.4 * vnoise(x / 2.6, z / 2.6, 54) + taper);
        id = B.aspen;
      } else {
        ct = c.h + 8 + Math.round((vnoise(x / 3, z / 3, 52) - 0.5) * 4 + (vnoise(x / 9, z / 9, 53) - 0.5) * 3 + taper);
        id = fbm(x / 12, z / 12, 62, 2) > 0.66 ? B.aspen : B.spruce;
      }
      g.fill(x, c.h + 1, z, x, ct, z, id);
    }
  }
  // flèches d'épinettes qui dépassent de la canopée
  for (let cz = 0; cz < SZ / 5; cz++)
    for (let cx = 0; cx < SX / 5; cx++) {
      const x = cx * 5 + Math.floor(hash2(cx, cz, 111) * 5);
      const z = cz * 5 + Math.floor(hash2(cx, cz, 112) * 5);
      if (x >= SX || z >= SZ || Dst[x + SX * z] < EDGE + 1) continue;
      const golden = goldenAt(x, z);
      if (hash2(cx, cz, 113) > (golden ? 0.15 : 0.6)) continue;
      const y = g.top(x, z) + 1;
      const hgt = 3 + Math.floor(hash2(cx, cz, 114) * 3);
      // base en croix sur les 2/3 de la hauteur, pointe d'un bloc
      for (let k = 0; k < hgt; k++) {
        g.set(x, y + k, z, B.spruce);
        if (k < hgt - 1) for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (g.get(x + dx, y + k, z + dz) === B.air) g.set(x + dx, y + k, z + dz, B.spruce);
      }
      g.set(x, y + hgt, z, B.spruce);
    }
  // lisière (et quelques arbres isolés) : arbres individuels
  const CELL = 4;
  for (let cz = 0; cz < SZ / CELL; cz++) {
    for (let cx = 0; cx < SX / CELL; cx++) {
      const x = cx * CELL + Math.floor(hash2(cx, cz, 101) * CELL);
      const z = cz * CELL + Math.floor(hash2(cx, cz, 102) * CELL);
      if (x < 3 || z < 3 || x >= SX - 3 || z >= SZ - 3) continue;
      const c = cols[x + SX * z];
      if (c.lake || c.water >= 0) continue;
      const sd = z + 0.5 - damZ(x + 0.5);
      if (x > DAM_X0 - 8 && x < DAM_X1 + 8 && sd > -16 && sd < 8) continue; // dégage le barrage
      if (g.get(x, c.h + 1, z) !== B.air) continue;
      const dd = Dst[x + SX * z];
      const isl = Math.hypot(x - 168, z - 258) < 5;
      let dens = dd >= 1 && dd < EDGE ? 0.85 : isl ? 0.9 : c.marsh ? 0.04 : 0.1 * sm(0.23, 0.33, fbm(x / 55, z / 55, 51, 3));
      if (dd === 0 && c.h <= LAKE_TOP + 1 && !isl) dens *= 0.4;
      if (hash2(cx, cz, 103) > dens) continue;
      const r = hash2(cx, cz, 104);
      const type = goldenAt(x, z) ? (r < 0.7 ? 'aspen' : r < 0.85 ? 'birch' : 'spruce') : r < 0.84 ? 'spruce' : r < 0.94 ? 'aspen' : 'birch';
      const y0 = c.h + 1;
      if (type === 'spruce') spruce(g, x, y0, z, hash2(cx, cz, 105));
      else broadleaf(g, x, y0, z, hash2(cx, cz, 106), type === 'birch');
    }
  }

  const hero: V3 = [CX + 0.5, CREST + 1, damZ(CX + 0.5)];
  // extrémités : là où la crête rejoint la berge
  const endAt = (dir: 1 | -1): V3 => {
    let x = CX;
    while (x + dir >= DAM_X0 && x + dir <= DAM_X1) {
      const c = cols[x + dir + SX * Math.floor(damZ(x + dir + 0.5))];
      if (c.h >= CREST) break;
      x += dir;
    }
    return [x + 0.5, CREST + 1, damZ(x + 0.5)];
  };
  const damEnds: [V3, V3] = [endAt(-1), endAt(1)];
  const waterY = LAKE_TOP + 1 - 0.125;
  const topAt = (x: number, z: number) => g.top(Math.floor(x), Math.floor(z), true) + 1;
  const onCrest = (dx: number, dsd: number): V3 => [CX + dx, topAt(CX + dx, damZ(CX + dx) + dsd), damZ(CX + dx) + dsd];
  const family: V3[] = [
    // sur la crête : porte une branche (le plus proche de la caméra du plan D)
    onCrest(11, 0.3),
    // petit sur la crête, plus loin
    onCrest(13.6, -0.3),
    // sur le talus aval : tasse la boue
    onCrest(12, -3.6),
    // nage le long de la face amont
    [CX + 14.5, waterY - 0.35, damZ(CX + 14.5) + 4.5],
    // nage vers la hutte
    [LODGE.x - 4.5, waterY - 0.35, LODGE.z - 5.2],
    // sur la hutte
    [LODGE.x - 1.6, topAt(LODGE.x - 1.6, LODGE.z - 2.2), LODGE.z - 2.2],
  ];
  const logSpot: V3 = [hero[0] + 0.73, CREST + 1, hero[2] - 0.61]; // 0,95 bloc devant le héros (HERO_YAW.A = 130°)
  const damCenter: V3 = [CX, CREST, DAM_ZC + DAM_BEND * 0.45];
  const t1 = typeof performance !== 'undefined' ? performance.now() : Date.now();
  cache = { grid: g, hero, damEnds, waterY, family, logSpot, damCenter, stats: { buildMs: t1 - t0 } };
  return cache;
}

/** Épinette : tronc + étages de branches qui rétrécissent (silhouette en flèche). */
function spruce(g: Grid, x: number, y0: number, z: number, r: number) {
  const H = 9 + Math.floor(r * 8);
  const R = H > 13 ? 3 : 2;
  g.fill(x, y0, z, x, y0 + H - 2, z, B.log);
  for (let k = 2; k <= H; k++) {
    const t = (H - k) / (H - 2);
    const rr = Math.max(0, Math.round(t * (R + 0.6) - (k % 2 ? 0.9 : 0)));
    for (let dz = -rr; dz <= rr; dz++)
      for (let dx = -rr; dx <= rr; dx++) {
        if (Math.abs(dx) + Math.abs(dz) > rr + (rr >= 2 ? 1 : 0)) continue;
        if (g.get(x + dx, y0 + k, z + dz) === B.air) g.set(x + dx, y0 + k, z + dz, B.spruce);
      }
  }
  g.set(x, y0 + H + 1, z, B.spruce);
}

/** Tremble / bouleau : tronc clair + houppier doré arrondi. */
function broadleaf(g: Grid, x: number, y0: number, z: number, r: number, birch: boolean) {
  const T = (birch ? 6 : 5) + Math.floor(r * 4);
  const rx = birch ? 2.2 : 2.6 + r * 0.8;
  const ry = birch ? 3.2 : 2.6;
  g.fill(x, y0, z, x, y0 + T, z, B.birch);
  const cy = y0 + T;
  for (let dy = -Math.ceil(ry); dy <= Math.ceil(ry); dy++)
    for (let dz = -Math.ceil(rx); dz <= Math.ceil(rx); dz++)
      for (let dx = -Math.ceil(rx); dx <= Math.ceil(rx); dx++) {
        const d = (dx / rx) ** 2 + (dy / ry) ** 2 + (dz / rx) ** 2;
        if (d > 1 - (hash2(x + dx, z + dz, 107 + dy) - 0.5) * 0.5) continue;
        if (g.get(x + dx, cy + dy, z + dz) === B.air) g.set(x + dx, cy + dy, z + dz, B.aspen);
      }
}
