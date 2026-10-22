import * as THREE from 'three';
import { TileName, tileUV } from './textures';
import { fbm, hash2, vnoise } from './noise';

// Monde en blocs : grille 3D d'identifiants + « mesher » qui ne garde que les faces visibles
// et calcule l'ombrage dans les recoins (occlusion ambiante par sommet, comme le « smooth lighting »).
// Trois maillages : opaque, eau (transparente, avec profondeur et distance à la rive par sommet),
// glace (translucide).

export type BlockDef = {
  name: string;
  top: TileName;
  side: TileName;
  bottom: TileName;
  /** false = bloc transparent (eau ou glace : maillages séparés) */
  opaque: boolean;
  /** couche d'un bloc non opaque : 'water' (par défaut) ou 'ice' (maillage de glace) */
  layer?: 'water' | 'ice';
  /**
   * Variantes de tuiles choisies par position (déterministe) pour casser la répétition.
   * Une tuile répétée dans la liste est plus fréquente. Désactivable : buildMeshes(g, { varier: false }).
   */
  variants?: { top?: TileName[]; side?: TileName[]; bottom?: TileName[] };
};

export const B = {
  air: 0, grass: 1, dirt: 2, stone: 3, sand: 4, log: 5, spruce: 6, mud: 7, branches: 8,
  water: 9, gravel: 10, aspen: 11, dam: 12, reeds: 13, coarse: 14, birch: 15, snow: 16,
  // ajouts : hiver
  /** glace translucide bleutée (maillage dédié) */
  ice: 17,
  /** herbe enneigée (dessus neige, côté herbe + liseré de neige) */
  snowGrass: 18,
  /** épinette enneigée */
  spruceSnow: 19,
  // ajouts : barrage varié
  /** boue humide et luisante */
  wetMud: 20,
  /** galets dans la boue */
  stones: 21,
  /** bout de bûche (section ronde sur les côtés) */
  logEnd: 22,
  /** bois rongé pâle (bâtons écorcés) */
  sticks: 23,
  /** enchevêtrement de branches sombres */
  brush: 24,
  // ajouts : désert (vidéo « pyramide »)
  /** calcaire beige (cœur de la pyramide, roche du plateau de Gizeh) */
  calcaire: 25,
  /** calcaire fin clair (parement brut, bloc mis en valeur) */
  calcaireClair: 26,
  /** sable humide foncé */
  sableMouille: 27,
  /** roche nue du plateau : dessus patiné sans joint, côtés en lits continus (falaise, front de taille) */
  roche: 28,
  /** roche jonchée d'éclats de calcaire clair */
  eclats: 29,
  /** sable du désert en plaques (doré pâle, grain doux) */
  sableDesert: 30,
  /** calcaire beige « un ton plus clair » (bloc du cœur mis en valeur, sans le blanc du parement) */
  calcaireMoyen: 31,
  /** sol damé clair (piste de halage) */
  piste: 32,
  /** cailloutis de calcaire (gravier clair du plateau) */
  cailloutis: 33,
} as const;

export const BLOCKS: Record<number, BlockDef> = {
  [B.grass]: { name: 'grass', top: 'grassTop', side: 'grassSide', bottom: 'dirt', opaque: true },
  [B.dirt]: { name: 'dirt', top: 'dirt', side: 'dirt', bottom: 'dirt', opaque: true },
  [B.stone]: { name: 'stone', top: 'stone', side: 'stone', bottom: 'stone', opaque: true },
  [B.sand]: { name: 'sand', top: 'sand', side: 'sand', bottom: 'sand', opaque: true },
  [B.log]: { name: 'log', top: 'logTop', side: 'bark', bottom: 'logTop', opaque: true },
  [B.spruce]: { name: 'spruce', top: 'spruce', side: 'spruce', bottom: 'spruce', opaque: true },
  [B.mud]: {
    name: 'mud', top: 'mud', side: 'mud', bottom: 'mud', opaque: true,
    variants: { top: ['mud', 'mud', 'mudTop2', 'wetMud'], side: ['mud', 'mud', 'wetMud'] },
  },
  [B.branches]: {
    name: 'branches', top: 'branches', side: 'branches', bottom: 'branches', opaque: true,
    variants: { top: ['branches', 'sticksB', 'sticksB', 'sticksA'], side: ['branches', 'sticksB', 'sticksB', 'sticksA', 'branches', 'sticksB', 'mud', 'logEnd'] },
  },
  [B.water]: { name: 'water', top: 'water', side: 'water', bottom: 'water', opaque: false, layer: 'water' },
  [B.gravel]: { name: 'gravel', top: 'gravel', side: 'gravel', bottom: 'gravel', opaque: true },
  [B.aspen]: { name: 'aspen', top: 'aspen', side: 'aspen', bottom: 'aspen', opaque: true },
  [B.dam]: {
    name: 'dam', top: 'damTop', side: 'branches', bottom: 'mud', opaque: true,
    variants: {
      top: ['damTop', 'damTop2', 'damTop2', 'mudTop2', 'damTop', 'sticksB', 'wetMud'],
      side: ['branches', 'sticksB', 'sticksB', 'sticksA', 'mud', 'sticksB', 'branches', 'wetMud', 'sticksB', 'logEnd', 'stones', 'sticksA'],
    },
  },
  [B.reeds]: { name: 'reeds', top: 'grassTop', side: 'reeds', bottom: 'dirt', opaque: true },
  [B.coarse]: { name: 'coarse', top: 'coarse', side: 'coarse', bottom: 'coarse', opaque: true },
  [B.birch]: { name: 'birch', top: 'logTop', side: 'birchBark', bottom: 'logTop', opaque: true },
  [B.snow]: { name: 'snow', top: 'snow', side: 'snow', bottom: 'snow', opaque: true },
  [B.ice]: { name: 'ice', top: 'ice', side: 'ice', bottom: 'ice', opaque: false, layer: 'ice' },
  [B.snowGrass]: { name: 'snowGrass', top: 'snow', side: 'snowSide', bottom: 'dirt', opaque: true },
  [B.spruceSnow]: { name: 'spruceSnow', top: 'spruceSnowTop', side: 'spruceSnowSide', bottom: 'spruce', opaque: true },
  [B.wetMud]: { name: 'wetMud', top: 'wetMud', side: 'wetMud', bottom: 'mud', opaque: true, variants: { top: ['wetMud', 'wetMud', 'mudTop2'], side: ['wetMud', 'mud'] } },
  [B.stones]: { name: 'stones', top: 'stones', side: 'stones', bottom: 'mud', opaque: true },
  [B.logEnd]: { name: 'logEnd', top: 'damTop2', side: 'logEnd', bottom: 'mud', opaque: true },
  [B.sticks]: { name: 'sticks', top: 'sticksA', side: 'sticksA', bottom: 'mud', opaque: true, variants: { side: ['sticksA', 'sticksA', 'sticksB'] } },
  // désert : chaque pierre de taille tire une variante de tuile (lits, fissure, coin ébréché) selon sa position
  [B.calcaire]: {
    name: 'calcaire', top: 'calcaire', side: 'calcaire', bottom: 'calcaire', opaque: true,
    variants: { top: ['calcaire', 'calcaireB', 'calcaireC', 'calcaireD', 'calcaire', 'calcaireD'], side: ['calcaire', 'calcaireB', 'calcaireC', 'calcaireD', 'calcaire', 'calcaireC'] },
  },
  [B.calcaireClair]: {
    name: 'calcaireClair', top: 'calcaireClair', side: 'calcaireClair', bottom: 'calcaireClair', opaque: true,
    variants: { top: ['calcaireClair', 'calcaireClairB', 'calcaireClairC', 'calcaireClair'], side: ['calcaireClair', 'calcaireClairB', 'calcaireClairC', 'calcaireClair'] },
  },
  [B.sableMouille]: { name: 'sableMouille', top: 'sableMouille', side: 'sableMouille', bottom: 'sand', opaque: true },
  [B.roche]: {
    name: 'roche', top: 'roche', side: 'rocheStrate', bottom: 'roche', opaque: true,
    variants: { top: ['roche', 'rocheB', 'roche', 'rocheFissure', 'rocheB'], side: ['rocheStrate', 'rocheStrateB', 'rocheStrate'] },
  },
  [B.eclats]: {
    name: 'eclats', top: 'eclats', side: 'rocheStrate', bottom: 'roche', opaque: true,
    variants: { top: ['eclats', 'eclatsB', 'eclats'], side: ['rocheStrate', 'rocheStrateB'] },
  },
  [B.sableDesert]: {
    name: 'sableDesert', top: 'sableFin', side: 'sableFin', bottom: 'sableFin', opaque: true,
    variants: { top: ['sableFin', 'sableFinB', 'sableFin', 'sableCailloux', 'sableFinB'], side: ['sableFin', 'sableFinB'] },
  },
  [B.calcaireMoyen]: {
    name: 'calcaireMoyen', top: 'calcaireMoyen', side: 'calcaireMoyen', bottom: 'calcaireMoyen', opaque: true,
    variants: { top: ['calcaireMoyen', 'calcaireMoyenB'], side: ['calcaireMoyen', 'calcaireMoyenB'] },
  },
  [B.cailloutis]: {
    name: 'cailloutis', top: 'cailloutis', side: 'rocheStrate', bottom: 'roche', opaque: true,
    variants: { top: ['cailloutis', 'cailloutisB'], side: ['rocheStrate', 'rocheStrateB'] },
  },
  [B.piste]: { name: 'piste', top: 'piste', side: 'piste', bottom: 'sableFin', opaque: true, variants: { top: ['piste', 'pisteB', 'piste'] } },
  [B.brush]: { name: 'brush', top: 'sticksB', side: 'sticksB', bottom: 'mud', opaque: true, variants: { top: ['sticksB', 'branches'], side: ['sticksB', 'sticksB', 'branches'] } },
};

/** Familles de blocs du barrage, pour melangeBarrage. */
export const BARRAGE_SURFACE = [B.dam, B.dam, B.dam, B.mud, B.wetMud, B.brush, B.sticks, B.dam, B.logEnd, B.stones] as const;
export const BARRAGE_INTERIEUR = [B.mud, B.branches, B.brush, B.mud, B.wetMud] as const;

/**
 * Bloc de barrage varié pour la position (x, y, z) : mélange déterministe de branchages, boue
 * humide, bois rongé, bouts de bûches et galets, par petites taches (pas de « moquette »).
 * `surface` = bloc visible (crête, talus) ; sinon intérieur (boue + branches).
 */
export function melangeBarrage(x: number, y: number, z: number, surface = true): number {
  const list = surface ? BARRAGE_SURFACE : BARRAGE_INTERIEUR;
  // taches de 2-3 blocs + un peu de hasard par bloc
  const patch = hash2(Math.floor(x / 3) * 7 + y, Math.floor(z / 2) * 5 - y, 911);
  const t = (patch * 0.6 + hash2(x * 13 + y * 7, z * 11 - y * 3, 912) * 0.4 + hash2(x, z + y * 101, 913) * 0.999) % 1;
  return list[Math.min(list.length - 1, Math.floor(t * list.length))];
}

// ——— Désert (vidéo « pyramide ») : contre l'effet moquette, sans nouvelle tuile ———

/**
 * Luminosité propre à chaque pierre de taille (pour l'option `tint` de VoxelWorld / buildMeshes, ou pour multiplier
 * la couleur d'un maillage fait main). Chaque pierre a sa nuance, PAR TACHES : des « lots » de 3 à 6 pierres venus
 * du même banc, de grandes plages de patine, un écart propre à chaque pierre, et une pierre sur dix franchement
 * plus sombre ou plus claire. Résultat entre 0,78 et 1,10 au plus (moyenne 0,95 ; presque toutes entre 0,87 et 1,03).
 * (x, y, z) = coordonnées entières du bloc (négatives admises). `relief` règle la part « pierre par pierre » :
 * 1 = plans proches et moyens ; 0,4 pour un maillage vu de très loin (blocs de 2 ou 3 pixels : évite le fourmillement).
 */
export function tintCalcaire(x: number, y: number, z: number, relief = 1): number {
  const lot = vnoise(x / 4.5 + y * 0.37, z / 4.5 - y * 0.23, 941);
  const patine = vnoise(x / 17 + 3.1, z / 17 + y / 8, 942);
  const pierre = hash2(x * 7 + y * 131, z * 11 - y * 3, 943);
  const accent = hash2(x * 3 - y * 17, z * 5 + y * 29, 944);
  let t = 0.95 + (lot - 0.5) * 0.1 + (patine - 0.5) * 0.07 + (pierre - 0.5) * 0.07 * relief;
  if (accent > 0.93) t -= 0.065 * relief;
  else if (accent < 0.05) t += 0.04 * relief;
  return t;
}

/**
 * Nuance de COULEUR propre à chaque pierre (option `nuance` de VoxelWorld / buildMeshes) : certaines pierres tirent
 * vers le rosé, d'autres vers le gris, par lots. Multiplicateur [r, v, b] proche de 1, sans effet sur la luminosité
 * (elle reste l'affaire de tintCalcaire). `force` = 1 par défaut (écart de ±4 %).
 */
export function nuanceCalcaire(x: number, y: number, z: number, force = 1): [number, number, number] {
  const lot = vnoise(x / 6 - y * 0.29, z / 6 + y * 0.41, 951);
  const pierre = hash2(x * 5 + y * 37, z * 13 - y * 7, 952);
  const k = ((lot - 0.5) * 1.5 + (pierre - 0.5) * 0.7) * 0.04 * force;
  return [1 + k, 1 + k * 0.15, 1 - k * 1.25];
}

const estPierre = (id: number) => id === B.calcaire || id === B.calcaireClair || id === B.calcaireMoyen;
const estSolDesert = (id: number) =>
  id === B.roche || id === B.eclats || id === B.cailloutis || id === B.sableDesert || id === B.sand || id === B.piste || id === B.gravel || id === B.sableMouille;

/**
 * Teinte « désert » complète à passer telle quelle à <VoxelWorld tint={tintDesert} /> (référence stable) :
 *  - pierres de taille (calcaire, calcaireClair, calcaireMoyen) : tintCalcaire, une nuance par pierre (plus douce sur le parement clair) ;
 *  - sols (roche, éclats, sable, piste, gravier) : grandes plages douces de 10 à 40 blocs, SANS écart bloc par bloc
 *    (le quadrillage ne doit pas se lire au sol) ;
 *  - tout le reste : la teinte par défaut du kit.
 */
export function tintDesert(x: number, y: number, z: number, id: number): number {
  if (id === B.calcaireClair) return 0.97 + (tintCalcaire(x, y, z) - 0.95) * 0.7;
  if (estPierre(id)) return tintCalcaire(x, y, z);
  if (estSolDesert(id)) return 0.9 + 0.11 * vnoise(x / 9, z / 9, 961) + 0.09 * vnoise(x / 37 + 1.7, z / 37 - 0.4, 962);
  return 0.9 + 0.16 * vnoise(x / 7, z / 7, 3);
}

const BLANC: [number, number, number] = [1, 1, 1];
/** Nuance de couleur « désert » à passer à <VoxelWorld nuance={nuanceDesert} /> : les pierres seulement. */
export function nuanceDesert(x: number, y: number, z: number, id: number): [number, number, number] {
  if (id === B.calcaireClair) return nuanceCalcaire(x, y, z, 0.45);
  if (estPierre(id)) return nuanceCalcaire(x, y, z);
  return BLANC;
}

/**
 * Sol du plateau de Gizeh pour la position (x, y, z), sur le modèle de melangeBarrage : mélange déterministe de
 * roche nue (≈ 46 %), de sable en PLAQUES allongées par le vent (≈ 33 %, larges de 15 à 25 blocs, longues de 40 à 100),
 * d'éclats de calcaire par traînées (≈ 16 %) et d'un peu de cailloutis clair en lisière des plaques et en nids (≈ 5 %). Ne donne que la matière : le relief reste plat (aucune dune).
 * `surface` = bloc visible du dessus ; sinon roche. `sable` = quantité de sable (0 = roche nue, 1 = normal, 2 = très ensablé).
 */
export function melangePlateau(x: number, y: number, z: number, surface = true, sable = 1): number {
  if (!surface) return B.roche;
  const dy = y * 13;
  // plaques : bruit étiré le long du vent dominant (nord-nord-ouest → sud-sud-est)
  const a = x * 0.93 + z * 0.37 + dy, b = z * 0.93 - x * 0.37 - dy;
  const s = fbm(a / 22, b / 52, 971, 3);
  const seuil = 0.585 - 0.07 * (sable - 1);
  if (sable > 0) {
    if (s > seuil) return B.sableDesert;
    // lisière : le sable s'amincit en mouchetis (pas de bord net), le cailloutis s'y accumule
    const bord = (s - (seuil - 0.045)) / 0.045;
    if (bord > 0) {
      const h = hash2(x * 3 + dy, z * 5, 972);
      if (h < bord * bord * 0.8) return B.sableDesert;
      if (h > 0.97 - bord * 0.3) return B.cailloutis;
    }
  }
  // nids de cailloutis sur la roche nue
  const nid = vnoise(x / 3.4 + 9.3, z / 3.4 + dy, 974) * 0.7 + vnoise(x / 11 + 2.2, z / 11 - dy, 978) * 0.3;
  if (nid > 0.74 && hash2(x, z * 7 + dy, 975) > 0.3) return B.cailloutis;
  // éclats de taille : traînées (plus denses au cœur de la traînée)
  const e = fbm(x / 13 + 40.5, z / 13 - 7.2 + dy, 976, 2);
  if (e > 0.58 && hash2(x * 11, z * 3 + dy, 977) < (e - 0.58) * 7 + 0.3) return B.eclats;
  return B.roche;
}

export class Grid {
  readonly d: Uint8Array;
  constructor(readonly sx: number, readonly sy: number, readonly sz: number) {
    this.d = new Uint8Array(sx * sy * sz);
  }
  inside(x: number, y: number, z: number) {
    return x >= 0 && y >= 0 && z >= 0 && x < this.sx && y < this.sy && z < this.sz;
  }
  get(x: number, y: number, z: number): number {
    if (!this.inside(x, y, z)) return 0;
    return this.d[x + this.sx * (z + this.sz * y)];
  }
  set(x: number, y: number, z: number, v: number) {
    if (!this.inside(x, y, z)) return;
    this.d[x + this.sx * (z + this.sz * y)] = v;
  }
  /** Remplit une boîte (bornes incluses). */
  fill(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, v: number) {
    for (let y = Math.max(0, y0); y <= Math.min(this.sy - 1, y1); y++)
      for (let z = Math.max(0, z0); z <= Math.min(this.sz - 1, z1); z++)
        for (let x = Math.max(0, x0); x <= Math.min(this.sx - 1, x1); x++) this.d[x + this.sx * (z + this.sz * y)] = v;
  }
  /** Hauteur du plus haut bloc non vide de la colonne (−1 si vide). */
  top(x: number, z: number, ignoreWater = false): number {
    for (let y = this.sy - 1; y >= 0; y--) {
      const v = this.get(x, y, z);
      if (v && !(ignoreWater && v === B.water)) return y;
    }
    return -1;
  }
}

// Faces : normale, axes u/v (u × v = normale), origine relative au bloc, type de tuile.
type Face = { n: [number, number, number]; u: [number, number, number]; v: [number, number, number]; o: [number, number, number]; kind: 'top' | 'side' | 'bottom' };
const FACES: Face[] = [
  { n: [0, 1, 0], u: [0, 0, 1], v: [1, 0, 0], o: [0, 1, 0], kind: 'top' },
  { n: [0, -1, 0], u: [1, 0, 0], v: [0, 0, 1], o: [0, 0, 0], kind: 'bottom' },
  { n: [1, 0, 0], u: [0, 0, -1], v: [0, 1, 0], o: [1, 0, 1], kind: 'side' },
  { n: [-1, 0, 0], u: [0, 0, 1], v: [0, 1, 0], o: [0, 0, 0], kind: 'side' },
  { n: [0, 0, 1], u: [1, 0, 0], v: [0, 1, 0], o: [0, 0, 1], kind: 'side' },
  { n: [0, 0, -1], u: [-1, 0, 0], v: [0, 1, 0], o: [1, 0, 0], kind: 'side' },
];
// Signes (su, sv) des 4 coins c0..c3 (c0 = o, c1 = o+u, c2 = o+u+v, c3 = o+v)
const CORNERS: [number, number][] = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
/** Luminosité selon le nombre de voisins qui bouchent le coin (0 = très bouché). */
export const AO_CURVE = [0.38, 0.6, 0.8, 1.0];

export type MeshOptions = {
  /** Abaisse la surface de l'eau (Minecraft : 0,125). */
  waterDrop?: number;
  /** Teinte multiplicative par bloc (variation douce par position, pour casser la répétition). */
  tint?: (x: number, y: number, z: number, id: number) => number;
  /**
   * Nuance de couleur par bloc : multiplicateur [r, v, b] proche de 1, appliqué en plus de `tint`
   * (ex. nuanceDesert : chaque pierre un peu plus rosée ou plus grise). Absent = gris neutre, comme avant.
   */
  nuance?: (x: number, y: number, z: number, id: number) => readonly [number, number, number];
  /**
   * Variété des textures (défaut : true) : variantes de tuiles par position (BlockDef.variants),
   * rotation aléatoire des dessus, miroir aléatoire des côtés. false = rendu « brut » d'avant.
   */
  varier?: boolean;
};

/** Distance à la rive au-delà de laquelle on ne compte plus (blocs). */
export const EAU_RIVE_MAX = 16;

// Couche par identifiant : 0 = vide, 1 = opaque, 2 = eau, 3 = glace
function layerOf(id: number): number {
  if (!id) return 0;
  const def = BLOCKS[id];
  if (!def) return 0;
  if (def.opaque) return 1;
  return def.layer === 'ice' ? 3 : 2;
}

/**
 * Construit les géométries (opaque + eau + glace) d'une grille. Coordonnées : 1 bloc = 1 unité,
 * coin (0,0,0) de la grille à l'origine.
 *  - solid : attributs position, normal, uv, color (occlusion × teinte), ciel (1 = bloc à l'air libre au-dessus)
 *  - water : idem + eau (vec2 : profondeur de la colonne d'eau en blocs, distance à la rive en blocs)
 *  - ice   : position, normal, uv, color
 */
export function buildMeshes(g: Grid, opts: MeshOptions = {}) {
  const solid = new Buffers0('ciel', 1);
  const water = new Buffers0('eau', 2);
  const ice = new Buffers0();
  const LAY = new Uint8Array(256);
  for (let i = 0; i < 256; i++) LAY[i] = layerOf(i);
  const opaqueAt = (x: number, y: number, z: number) => LAY[g.get(x, y, z)] === 1;
  const drop = opts.waterDrop ?? 0.125;
  const varier = opts.varier ?? true;

  // ——— eau : surfaces, profondeur et distance à la rive ———
  const SX = g.sx, SZ = g.sz;
  const key = (x: number, y: number, z: number) => x + SX * (z + SZ * y);
  /** distance à la rive des cellules de surface (eau sans eau au-dessus) */
  const rive = new Map<number, number>();
  const prof = new Map<number, number>();
  const isWater = (x: number, y: number, z: number) => LAY[g.get(x, y, z)] === 2;
  const depthAt = (x: number, y: number, z: number) => {
    const k = key(x, y, z);
    let d = prof.get(k);
    if (d === undefined) {
      d = 0;
      for (let yy = y; yy >= 0 && isWater(x, yy, z); yy--) d++;
      prof.set(k, d);
    }
    return d;
  };
  {
    const queue: number[] = [];
    const d = g.d;
    for (let y = 0; y < g.sy; y++)
      for (let z = 0; z < SZ; z++)
        for (let x = 0; x < SX; x++) {
          const i = x + SX * (z + SZ * y);
          if (LAY[d[i]] !== 2) continue;
          if (y + 1 < g.sy && LAY[d[i + SX * SZ]] === 2) continue; // pas une surface
          const shore = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dz]) => {
            const l = LAY[g.get(x + dx, y, z + dz)];
            return l === 1 || l === 3;
          });
          rive.set(i, shore ? 1 : EAU_RIVE_MAX);
          if (shore) queue.push(x, y, z);
        }
    for (let q = 0; q < queue.length; q += 3) {
      const x = queue[q], y = queue[q + 1], z = queue[q + 2];
      const dist = rive.get(key(x, y, z))!;
      if (dist >= EAU_RIVE_MAX - 1) continue;
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx, nz = z + dz;
        if (nx < 0 || nz < 0 || nx >= SX || nz >= SZ) continue;
        const k = key(nx, y, nz);
        const cur = rive.get(k);
        if (cur !== undefined && cur > dist + 1) {
          rive.set(k, dist + 1);
          queue.push(nx, y, nz);
        }
      }
    }
  }
  /** (profondeur, rive) d'une colonne au niveau y ; terre = (0, 0) */
  const waterCell = (x: number, y: number, z: number): [number, number] => {
    if (!isWater(x, y, z)) return [0, 0];
    const r = rive.get(key(x, y, z));
    return [depthAt(x, y, z), r ?? EAU_RIVE_MAX];
  };

  for (let y = 0; y < g.sy; y++) {
    for (let z = 0; z < g.sz; z++) {
      for (let x = 0; x < g.sx; x++) {
        const id = g.d[x + g.sx * (z + g.sz * y)];
        if (!id) continue;
        const def = BLOCKS[id];
        if (!def) continue;
        const lay = LAY[id];
        const isW = lay === 2;
        const isIce = lay === 3;
        const tint = opts.tint ? opts.tint(x, y, z, id) : 1;
        const nu = opts.nuance ? opts.nuance(x, y, z, id) : null;
        const ciel = lay === 1 && g.get(x, y + 1, z) === 0 ? 1 : 0;
        for (let fi = 0; fi < 6; fi++) {
          const f = FACES[fi];
          const nx = x + f.n[0], ny = y + f.n[1], nz = z + f.n[2];
          const nb = g.get(nx, ny, nz);
          if (isW) {
            // eau : seulement les faces qui donnent sur l'air
            if (nb !== 0) continue;
          } else if (isIce) {
            // glace : faces qui donnent sur l'air ou l'eau
            const l = LAY[nb];
            if (l === 1 || l === 3) continue;
          } else if (LAY[nb] === 1) continue;
          const buf = isW ? water : isIce ? ice : solid;
          let tile = f.kind === 'top' ? def.top : f.kind === 'bottom' ? def.bottom : def.side;
          // variété : variante de tuile, rotation (dessus/dessous) ou miroir (côtés)
          let rot = 0;
          let mirror = false;
          if (varier && !isW) {
            const list = def.variants?.[f.kind];
            if (list && list.length) tile = list[Math.floor(hash2(x * 7 + y * 131, z * 11 - y * 3, 501 + fi) * list.length)];
            const h = hash2(x * 3 + y * 17, z * 5 + y * 29, 777 + (f.kind === 'side' ? fi : 0));
            if (f.kind === 'side') mirror = h > 0.5;
            else rot = Math.floor(h * 4);
          }
          const [u0, v0, u1, v1] = tileUV(tile);
          const base = buf.vertexCount;
          const ao: number[] = [];
          const own = isW ? waterCell(x, y, z) : null;
          for (let c = 0; c < 4; c++) {
            const [su, sv] = CORNERS[c];
            // position du coin
            const cu = su > 0 ? 1 : 0, cv = sv > 0 ? 1 : 0;
            const px = x + f.o[0] + f.u[0] * cu + f.v[0] * cv;
            let py = y + f.o[1] + f.u[1] * cu + f.v[1] * cv;
            const pz = z + f.o[2] + f.u[2] * cu + f.v[2] * cv;
            if (isW && py > y + 0.5) py -= drop;
            // occlusion : voisins dans la couche devant la face
            let a = 3;
            if (!isW && !isIce) {
              const s1 = opaqueAt(nx + f.u[0] * su, ny + f.u[1] * su, nz + f.u[2] * su) ? 1 : 0;
              const s2 = opaqueAt(nx + f.v[0] * sv, ny + f.v[1] * sv, nz + f.v[2] * sv) ? 1 : 0;
              const cr = opaqueAt(nx + f.u[0] * su + f.v[0] * sv, ny + f.u[1] * su + f.v[1] * sv, nz + f.u[2] * su + f.v[2] * sv) ? 1 : 0;
              a = s1 && s2 ? 0 : 3 - (s1 + s2 + cr);
            }
            ao.push(a);
            const b = AO_CURVE[a] * tint;
            // coordonnées dans la tuile (a = horizontale, b = verticale), tournées / retournées
            let ta = cu, tb = cv;
            if (mirror) ta = 1 - ta;
            for (let r = 0; r < rot; r++) [ta, tb] = [tb, 1 - ta];
            let ex0 = 0, ex1 = 0;
            if (isW) {
              if (f.kind === 'top') {
                // moyenne des 4 colonnes autour du coin (la terre compte pour 0) : dégradé continu vers la rive
                const cx0 = px - 1, cz0 = pz - 1;
                let sd = 0, sr = 0;
                for (const [ddx, ddz] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
                  const [dd, rr] = waterCell(cx0 + ddx, y, cz0 + ddz);
                  sd += dd;
                  sr += rr;
                }
                ex0 = sd / 4;
                ex1 = sr / 4;
              } else {
                ex0 = own![0];
                ex1 = own![1];
              }
            }
            if (nu) buf.pushVertex(px, py, pz, f.n[0], f.n[1], f.n[2], ta ? u1 : u0, tb ? v0 : v1, b * nu[0], isW ? ex0 : ciel, ex1, b * nu[1], b * nu[2]);
            else buf.pushVertex(px, py, pz, f.n[0], f.n[1], f.n[2], ta ? u1 : u0, tb ? v0 : v1, b, isW ? ex0 : ciel, ex1);
          }
          // diagonale choisie pour éviter les artefacts d'occlusion
          if (ao[0] + ao[2] > ao[1] + ao[3]) buf.pushTris(base, base + 1, base + 3, base + 1, base + 2, base + 3);
          else buf.pushTris(base, base + 1, base + 2, base, base + 2, base + 3);
        }
      }
    }
  }
  return { solid: solid.toGeometry(), water: water.toGeometry(), ice: ice.toGeometry() };
}

class Buffers0 {
  private pos: number[] = [];
  private nor: number[] = [];
  private uv: number[] = [];
  private col: number[] = [];
  private idx: number[] = [];
  private ex: number[] = [];
  vertexCount = 0;
  /** exName / exSize : attribut supplémentaire (ex. 'eau', 2) */
  constructor(private exName?: string, private exSize = 0) {}
  /** c = rouge (ou gris si cg / cb sont absents) */
  pushVertex(x: number, y: number, z: number, nx: number, ny: number, nz: number, u: number, v: number, c: number, e0 = 0, e1 = 0, cg = c, cb = c) {
    this.pos.push(x, y, z);
    this.nor.push(nx, ny, nz);
    this.uv.push(u, v);
    this.col.push(c, cg, cb);
    if (this.exSize === 1) this.ex.push(e0);
    else if (this.exSize === 2) this.ex.push(e0, e1);
    this.vertexCount++;
  }
  pushTris(...i: number[]) {
    this.idx.push(...i);
  }
  toGeometry(): THREE.BufferGeometry {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    if (this.exName && this.exSize) geo.setAttribute(this.exName, new THREE.Float32BufferAttribute(this.ex, this.exSize));
    geo.setIndex(this.vertexCount > 65535 ? new THREE.Uint32BufferAttribute(this.idx, 1) : new THREE.Uint16BufferAttribute(this.idx, 1));
    geo.computeBoundingSphere();
    return geo;
  }
}
