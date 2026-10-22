import * as THREE from 'three';
import { getInputProps, random } from 'remotion';

// Textures pixel 16×16 dessinées en code (style blocs, textures maison).
// Toutes les tuiles sont rangées dans un atlas avec une marge répétée autour de chaque tuile,
// pour que le filtrage à distance (mipmaps) ne fasse pas baver une tuile sur sa voisine.

export const TILE = 16;
const PAD = 8;
const CELL = TILE + PAD * 2; // 32 px
const COLS = 8;
// 8 lignes depuis la vidéo « pyramide » (4 auparavant) : une puissance de deux, pour que les coordonnées de texture
// restent des fractions exactes. Les 32 premières cases n'ont pas bougé ; mais sur un atlas plus haut, la carte
// graphique arrondit autrement quelques texels (mesuré sur la vidéo 1 : 0,05 % de pixels isolés au pire, invisible).
// Pour re-rendre une ancienne vidéo AU BIT PRÈS : --props='{"atlasLignes":4}' (les tuiles du désert n'existent alors plus).
const ROWS = typeof window !== 'undefined' && (getInputProps() as { atlasLignes?: number }).atlasLignes === 4 ? 4 : 8;
export const ATLAS_W = CELL * COLS;
export const ATLAS_H = CELL * ROWS;
/** Nombre de colonnes / lignes de tuiles dans l'atlas (utilisé par les shaders pour reconnaître une tuile). */
export const ATLAS_COLS = COLS;
export const ATLAS_ROWS = ROWS;

type RGB = [number, number, number];
export const hex = (h: string): RGB => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
/** Valeur pseudo-aléatoire stable dans [0, 1). */
export const rnd = (seed: string, x: number, y: number, salt = 0) => random(`${seed}:${x}:${y}:${salt}`);
const pick = (list: string[], t: number) => hex(list[Math.min(list.length - 1, Math.floor(t * list.length))]);

export type Painter = (x: number, y: number) => RGB;

// ——— Tuiles ———
const T = {
  grassTop: 0, grassSide: 1, dirt: 2, stone: 3, sand: 4, bark: 5, logTop: 6, spruce: 7,
  mud: 8, branches: 9, water: 10, gravel: 11, aspen: 12, damTop: 13, reeds: 14, coarse: 15,
  snow: 16, birchBark: 17,
  // ajouts (barrage varié, hiver)
  sticksA: 18, sticksB: 19, wetMud: 20, stones: 21, logEnd: 22, damTop2: 23, ice: 24, snowSide: 25,
  spruceSnowTop: 26, spruceSnowSide: 27, mudTop2: 28,
  // ajouts (désert, vidéo « pyramide ») : les 3 dernières cases de l'atlas
  calcaire: 29, calcaireClair: 30, sableMouille: 31,
  // ajouts (désert, lignes 5 et 6 de l'atlas) : variantes de pierre de taille, roche du plateau, sable du désert
  calcaireB: 32, calcaireC: 33, calcaireD: 34, calcaireClairB: 35, calcaireClairC: 36, calcaireMoyen: 37, calcaireMoyenB: 38,
  roche: 39, rocheB: 40, rocheFissure: 41, rocheStrate: 42, rocheStrateB: 43,
  eclats: 44, eclatsB: 45, sableFin: 46, sableFinB: 47, sableCailloux: 48, piste: 49, pisteB: 50,
  cailloutis: 51, cailloutisB: 52,
  // cases 53 à 63 : libres
} as const;
export type TileName = keyof typeof T;
export const TILES = T;

const GRASS = ['#4c7f2c', '#568d31', '#609a36', '#477628', '#6aa63d', '#5a9233'];
const DIRT = ['#5e4029', '#6b4a2f', '#765335', '#86603c', '#5a3c26'];
const MUD = ['#3d2e1f', '#473624', '#524029', '#3a2b1c', '#5c4830'];
const BARK = ['#4a321c', '#5a3d22', '#6b4a2a', '#3f2a17'];
const SPRUCE = ['#1d3a24', '#24452a', '#2d5434', '#355f3a', '#1a3220'];
const ASPEN = ['#b88f1f', '#c9a227', '#d8b53a', '#e2c457', '#a87f1a'];
const STONE = ['#6f6f6f', '#7d7d7d', '#888888', '#666666', '#959595'];
const WATER = ['#2a5680', '#2d5f8a', '#336894', '#3a6f9a'];

/** Brindilles : segments clairs posés sur une base sombre (texture du barrage). */
function sticksPainter(seed: string, base: string[], sticks: string[], count: number): Painter {
  const grid: (RGB | null)[] = new Array(TILE * TILE).fill(null);
  for (let i = 0; i < count; i++) {
    const len = 5 + Math.floor(rnd(seed, i, 0) * 9);
    const ang = rnd(seed, i, 1) * Math.PI;
    let x = rnd(seed, i, 2) * TILE, y = rnd(seed, i, 3) * TILE;
    const col = pick(sticks, rnd(seed, i, 4));
    const hi: RGB = [Math.min(255, col[0] + 28), Math.min(255, col[1] + 22), Math.min(255, col[2] + 14)];
    for (let s = 0; s < len; s++) {
      const gx = ((Math.round(x) % TILE) + TILE) % TILE, gy = ((Math.round(y) % TILE) + TILE) % TILE;
      grid[gy * TILE + gx] = s % 4 === 1 ? hi : col;
      x += Math.cos(ang); y += Math.sin(ang);
    }
  }
  return (x, y) => grid[y * TILE + x] ?? pick(base, rnd(seed + 'b', x, y));
}

// ——— Outils des tuiles « barrage varié » et « hiver » ———
type Px = (RGB | null)[];
const wrap = (v: number) => ((Math.round(v) % TILE) + TILE) % TILE;
const shade = (c: RGB, k: number): RGB => [Math.max(0, Math.min(255, c[0] * k)), Math.max(0, Math.min(255, c[1] * k)), Math.max(0, Math.min(255, c[2] * k))];
const setPx = (g: Px, x: number, y: number, c: RGB, onlyEmpty = false) => {
  const i = wrap(y) * TILE + wrap(x);
  if (onlyEmpty && g[i]) return;
  g[i] = c;
};
/** Marque « ombre » dans une grille de bâtons (le fond y sera assombri). */
const OMBRE: RGB = [-1, -1, -1];

/**
 * Bâtons épais (2 px) avec volume : arête claire au-dessus, flanc sombre, ombre portée sur le fond,
 * bouts coupés clairs (bois rongé). La tuile se répète sans couture (coordonnées repliées).
 */
function thickSticks(seed: string, count: number, cols: string[], opts: { end?: string; minLen?: number; maxLen?: number; angle?: number; spread?: number } = {}): Px {
  const g: Px = new Array(TILE * TILE).fill(null);
  const shadow: boolean[] = new Array(TILE * TILE).fill(false);
  const minL = opts.minLen ?? 6, maxL = opts.maxLen ?? 13;
  for (let i = 0; i < count; i++) {
    const len = minL + Math.floor(rnd(seed, i, 0) * (maxL - minL + 1));
    const ang = opts.angle !== undefined ? opts.angle + (rnd(seed, i, 1) - 0.5) * (opts.spread ?? 0.8) : rnd(seed, i, 1) * Math.PI;
    const dx = Math.cos(ang), dy = Math.sin(ang);
    // normale « vers le bas de l'image » (l'ombre tombe dessous)
    let nx = -dy, ny = dx;
    if (ny < 0) { nx = -nx; ny = -ny; }
    let x = rnd(seed, i, 2) * TILE, y = rnd(seed, i, 3) * TILE;
    const c = pick(cols, rnd(seed, i, 4));
    const hi = shade(c, 1.28), lo = shade(c, 0.72);
    const end = opts.end ? hex(opts.end) : shade(c, 1.45);
    for (let s = 0; s < len; s++) {
      const isEnd = s === 0 || s === len - 1;
      setPx(g, x, y, isEnd ? end : hi);
      setPx(g, x + nx, y + ny, isEnd ? shade(end, 0.85) : s % 5 === 2 ? shade(c, 0.9) : c);
      setPx(g, x + nx * 2, y + ny * 2, lo, true);
      shadow[wrap(y + ny * 3) * TILE + wrap(x + nx * 3)] = true;
      x += dx; y += dy;
    }
  }
  return g.map((v, i) => v ?? (shadow[i] ? OMBRE : null));
}
/** Compose des bâtons sur un fond (null = fond, OMBRE = fond assombri). */
function overBase(px: Px, base: Painter): Painter {
  return (x, y) => {
    const v = px[y * TILE + x];
    if (!v) return base(x, y);
    if (v[0] < 0) return shade(base(x, y), 0.62);
    return v;
  };
}
const MUD_DARK = ['#2c2116', '#33271a', '#3a2c1d', '#281e14'];
const WET_MUD: Painter = (x, y) => {
  const n = rnd('wm', x, y);
  const blob = rnd('wmb', x >> 2, y >> 2) > 0.62;
  if (n > 0.965) return hex('#8d7c66'); // reflet humide
  if (blob) return pick(['#211810', '#261c12', '#2a1f14'], rnd('wm2', x, y));
  return pick(MUD, n);
};
/** Galets ronds ombrés posés dans la boue. */
function cobbles(seed: string, base: Painter): Painter {
  const g: Px = new Array(TILE * TILE).fill(null);
  const STONES = ['#7b766d', '#8a8378', '#6c675f', '#948b7c', '#76695a'];
  for (let i = 0; i < 6; i++) {
    const cx = rnd(seed, i, 0) * TILE, cy = rnd(seed, i, 1) * TILE;
    const r = 2.2 + rnd(seed, i, 2) * 2.2;
    const c = pick(STONES, rnd(seed, i, 3));
    for (let dy = -5; dy <= 5; dy++)
      for (let dx = -5; dx <= 5; dx++) {
        const d = Math.hypot(dx * 0.9, dy * 1.1) / r;
        if (d > 1) continue;
        // éclairé en haut à gauche
        const l = 1.18 - 0.42 * ((dx + dy) / (2 * r) + 0.5) - (d > 0.82 ? 0.18 : 0) + (rnd(seed + 'g', dx + 9, dy + 9, i) - 0.5) * 0.12;
        setPx(g, cx + dx, cy + dy, shade(c, l));
      }
  }
  return (x, y) => g[y * TILE + x] ?? shade(base(x, y), 0.8);
}
/** Fissures blanches de la tuile de glace. */
const ICE_CRACKS: Px = (() => {
  const g: Px = new Array(TILE * TILE).fill(null);
  for (let i = 0; i < 3; i++) {
    let x = rnd('icx', i, 0) * TILE, y = rnd('icy', i, 0) * TILE;
    let a = rnd('ica', i, 0) * Math.PI * 2;
    for (let s = 0; s < 12; s++) {
      setPx(g, x, y, hex(s % 3 === 0 ? '#f4fbff' : '#e3f1fa'));
      a += (rnd('icd', i, s) - 0.5) * 1.1;
      x += Math.cos(a); y += Math.sin(a);
    }
  }
  return g;
})();

// ——— Outils des tuiles « désert » (vidéo « pyramide ») ———
// Règle de ces tuiles : jamais de bruit pur pixel par pixel (effet « moquette »). Une pierre de taille a des lits
// horizontaux, quelques piqûres et un JOINT discret sur son pourtour (chaque cube = une pierre) ; la roche nue et le
// sable n'ont pas de joint et leurs bords sont neutres, pour que le quadrillage des blocs disparaisse au sol.
const CALCAIRE = ['#b9a078', '#c5ac84', '#cfb790', '#d8c19c', '#e0cba8'];
const CALCAIRE_CLAIR = ['#d3c8ad', '#dcd2b9', '#e4dbc4', '#eae2ce', '#f0e9d8'];
const CALCAIRE_MOYEN = ['#c3b08a', '#cdbb96', '#d6c5a2', '#decfad', '#e5d8b9'];
const ROCHE = ['#a78d5e', '#b29869', '#bca374', '#c5ad7f', '#ceb78a'];
const SABLE_FIN = ['#d0b780', '#d9c18b', '#e0ca97', '#e7d3a3'];
const PISTE = ['#d2c19c', '#dacaa6', '#e1d2b0', '#e7dabb'];
const SABLE_MOUILLE = ['#8a6a38', '#96743e', '#a17e45', '#ab884c', '#b49153'].map(hex);

/** Bruit lissé qui se replie sur la tuile : `mailles` cellules par côté (2 = grandes taches, 4 = taches moyennes). */
function bruitTuile(seed: string, x: number, y: number, mailles: number): number {
  const s = TILE / mailles;
  const gx = x / s, gy = y / s;
  const x0 = Math.floor(gx), y0 = Math.floor(gy);
  const fx = gx - x0, fy = gy - y0;
  const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
  const h = (i: number, j: number) => rnd(seed, ((i % mailles) + mailles) % mailles, ((j % mailles) + mailles) % mailles);
  const a = h(x0, y0), b = h(x0 + 1, y0), c = h(x0, y0 + 1), d = h(x0 + 1, y0 + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
const ton = (pal: RGB[], t: number): RGB => pal[Math.max(0, Math.min(pal.length - 1, Math.floor(t * pal.length)))];
/** Distance au bord de la tuile (0 = pixel du pourtour). */
const auBord = (x: number, y: number) => Math.min(x, y, TILE - 1 - x, TILE - 1 - y);
const grille = (px: RGB[]): Painter => (x, y) => px[y * TILE + x];

type PierreOpts = {
  /** tons du plus sombre au plus clair */
  pal: string[];
  /** force des lits horizontaux de la roche (0 = pierre unie, 1 = normal) */
  strates?: number;
  /** traces d'outil en biais (parement brut), 0 → 1 */
  outil?: number;
  /** luminosité du joint sur le pourtour de la tuile (0,87 = discret ; 1 = pas de joint) */
  joint?: number;
  /** nombre de piqûres (petits trous ombrés) */
  piqures?: number;
  /** une fissure fine qui descend du haut */
  fissure?: boolean;
  /** un coin ébréché */
  eclat?: boolean;
};
/**
 * Pierre de taille : UNE pierre par tuile. Lits horizontaux légèrement ondulés, taches larges, grain allongé,
 * piqûres, et un joint sur les quatre bords (un pixel assombri, d'intensité un peu différente sur chaque côté :
 * deux pierres voisines donnent un joint de deux pixels, discret de près, fondu dans la moyenne de loin).
 * Le joint est sur les quatre côtés : la tuile peut être tournée (dessus) ou retournée (côtés) sans le casser.
 */
function pierreDeTaille(seed: string, o: PierreOpts): Painter {
  const pal = o.pal.map(hex);
  const strates = o.strates ?? 1;
  const px: RGB[] = new Array(TILE * TILE);
  // lits : bandes de 2 à 4 px de haut, chacune avec son ton
  const lit: number[] = [];
  for (let i = 0; lit.length < TILE; i++) {
    const h = 2 + Math.floor(rnd(seed + 'lh', i, 0) * 3);
    const t = rnd(seed + 'lt', i, 0);
    for (let k = 0; k < h && lit.length < TILE; k++) lit.push(t);
  }
  const decal = Math.floor(rnd(seed + 'ud', 0, 0) * 6);
  for (let y = 0; y < TILE; y++)
    for (let x = 0; x < TILE; x++) {
      const ond = Math.round((bruitTuile(seed + 'o', x, 0, 2) - 0.5) * 2.4);
      const yy = (((y + ond) % TILE) + TILE) % TILE;
      const v =
        0.5 +
        (lit[yy] - 0.5) * 0.4 * strates +
        (bruitTuile(seed + 't', x, y, 2) - 0.5) * 0.5 +
        (rnd(seed + 'g', x >> 1, y) - 0.5) * 0.2 +
        (rnd(seed + 'h', x, y) - 0.5) * 0.14;
      let c = ton(pal, v);
      // traces d'outil : petits traits en biais, un pixel sombre suivi d'un pixel clair
      if (o.outil) {
        const k = (x + 2 * y + decal) % 6;
        if (k === 0 && rnd(seed + 'u', x, y >> 1) < o.outil) c = shade(c, 0.925);
        else if (k === 1 && rnd(seed + 'u', x - 1, y >> 1) < o.outil * 0.6) c = shade(c, 1.03);
      }
      px[y * TILE + x] = c;
    }
  // piqûres : un pixel creux, parfois souligné d'un pixel clair en biais (jamais deux côte à côte : ça ferait des yeux)
  const trous: [number, number][] = [];
  for (let i = 0; i < (o.piqures ?? 0) * 3 && trous.length < (o.piqures ?? 0); i++) {
    const x = 2 + Math.floor(rnd(seed + 'px', i, 0) * 12), y = 2 + Math.floor(rnd(seed + 'py', i, 0) * 11);
    if (trous.some(([a, b]) => Math.abs(a - x) < 5 && Math.abs(b - y) < 3)) continue;
    trous.push([x, y]);
    px[y * TILE + x] = shade(px[y * TILE + x], 0.84);
    if (rnd(seed + 'pw', i, 0) > 0.5) px[(y + 1) * TILE + x + 1] = shade(px[(y + 1) * TILE + x + 1], 1.05);
  }
  // fissure fine : part du haut, serpente jusqu'au milieu
  if (o.fissure) {
    let x = 4 + Math.floor(rnd(seed + 'fx', 0, 0) * 8);
    const len = 6 + Math.floor(rnd(seed + 'fl', 0, 0) * 5);
    for (let y = 1; y < 1 + len; y++) {
      px[y * TILE + x] = shade(px[y * TILE + x], 0.8);
      const r = rnd(seed + 'fd', y, 0);
      if (r > 0.6 && x < 13) x++;
      else if (r < 0.25 && x > 2) x--;
    }
  }
  // coin ébréché : un petit triangle creux bordé d'une arête claire
  if (o.eclat) {
    const cx = rnd(seed + 'ec', 0, 0) > 0.5 ? 1 : 0, cy = rnd(seed + 'ec', 1, 0) > 0.5 ? 1 : 0;
    const n = 3 + Math.floor(rnd(seed + 'ec', 2, 0) * 2);
    for (let dy = 0; dy <= n; dy++)
      for (let dx = 0; dx + dy <= n; dx++) {
        const x = cx ? TILE - 1 - dx : dx, y = cy ? TILE - 1 - dy : dy;
        px[y * TILE + x] = dx + dy === n ? shade(px[y * TILE + x], 1.05) : shade(px[y * TILE + x], o.outil ? 0.92 : 0.86);
      }
  }
  // joint : pourtour assombri (force propre à chaque côté), arête intérieure un peu plus claire
  const j = o.joint ?? 0.87;
  if (j < 1) {
    // haut / bas (joints de lit) plus marqués que gauche / droite (joints montants) : sur un mur on lit des ASSISES,
    // pas un carrelage ; sur un dessus (tuile tournée au hasard) les joints sont simplement inégaux
    const cote = [0, 1, 2, 3].map((i) => j + (i < 2 ? -0.025 : 0.035) + (rnd(seed + 'jc', i, 0) - 0.5) * 0.05);
    for (let y = 0; y < TILE; y++)
      for (let x = 0; x < TILE; x++) {
        const d = auBord(x, y);
        if (d > 1) continue;
        const i = y * TILE + x;
        if (d === 1) {
          if (rnd(seed + 'ja', x, y) < 0.65) px[i] = shade(px[i], 1.03);
          continue;
        }
        let f = 1;
        let n = 0;
        if (y === 0) { f = Math.min(f, cote[0]); n++; }
        if (y === TILE - 1) { f = Math.min(f, cote[1]); n++; }
        if (x === 0) { f = Math.min(f, cote[2]); n++; }
        if (x === TILE - 1) { f = Math.min(f, cote[3]); n++; }
        if (n > 1) f -= 0.04; // les angles s'usent : un peu plus creux
        px[i] = shade(px[i], f + (rnd(seed + 'jp', x, y) - 0.5) * 0.05);
      }
  }
  return grille(px);
}

/**
 * Roche nue vue de dessus (sol du plateau) : taches larges, grain doux, quelques cailloux, pas de joint.
 * Le contraste s'éteint vers les bords de la tuile : tournée au hasard, elle se raccorde à ses voisines.
 */
function rocheNue(seed: string, palette: string[], o: { cailloux?: number; fissure?: boolean }): Painter {
  const pal = palette.map(hex);
  const px: RGB[] = new Array(TILE * TILE);
  for (let y = 0; y < TILE; y++)
    for (let x = 0; x < TILE; x++) {
      const d = auBord(x, y);
      const bord = d === 0 ? 0.3 : d === 1 ? 0.65 : 1;
      const v =
        0.5 +
        ((bruitTuile(seed + 'a', x, y, 2) - 0.5) * 0.55 + (bruitTuile(seed + 'b', x, y, 4) - 0.5) * 0.4) * bord +
        (rnd(seed + 'g', x >> 1, y >> 1) - 0.5) * 0.14 +
        (rnd(seed + 'h', x, y) - 0.5) * 0.14;
      px[y * TILE + x] = ton(pal, v);
    }
  for (let i = 0; i < (o.cailloux ?? 0); i++) {
    const x = 3 + Math.floor(rnd(seed + 'cx', i, 0) * 10), y = 3 + Math.floor(rnd(seed + 'cy', i, 0) * 10);
    px[y * TILE + x] = shade(pal[pal.length - 1], 1.05);
    px[(y + 1) * TILE + x] = shade(pal[0], 0.84);
    if (rnd(seed + 'cw', i, 0) > 0.5) {
      px[y * TILE + x + 1] = pal[pal.length - 1];
      px[(y + 1) * TILE + x + 1] = shade(pal[0], 0.9);
    }
  }
  if (o.fissure) {
    let x = 3 + Math.floor(rnd(seed + 'fx', 0, 0) * 4), y = 3 + Math.floor(rnd(seed + 'fy', 0, 0) * 3);
    for (let s = 0; s < 11 && x < 13 && y < 13; s++) {
      px[y * TILE + x] = shade(pal[0], 0.8);
      const r = rnd(seed + 'fd', s, 0);
      if (r > 0.45) x++;
      if (r < 0.7) y++;
    }
  }
  return grille(px);
}

/**
 * Roche en place vue de côté : lits horizontaux pleine largeur, soulignés d'un trait sombre, qui se
 * prolongent d'un bloc à l'autre (les rangées sont identiques sur les deux bords : le miroir aléatoire des
 * côtés ne les décale pas). Aucun joint vertical : une paroi rocheuse ne se lit pas comme un mur.
 */
function rocheStrate(seed: string, palette: string[]): Painter {
  const pal = palette.map(hex);
  const px: RGB[] = new Array(TILE * TILE);
  // Trois bancs par bloc, aux MÊMES hauteurs dans toutes les variantes (sinon les lits se décalent d'un bloc à
  // l'autre et on lit des briques) : un ressaut marqué (ombre + arête claire) à la ligne 10, un lit discret à la ligne 4.
  const RESSAUT = 10, LIT = 4;
  const tonBanc = [0, 1, 2].map((i) => 0.25 + rnd(seed + 'lt', i, 0) * 0.5);
  for (let y = 0; y < TILE; y++)
    for (let x = 0; x < TILE; x++) {
      // ondulation nulle sur les deux bords (x = 0 et x = 15) : les bancs se prolongent d'un bloc à l'autre
      const ond = Math.round(Math.sin((Math.PI * x) / (TILE - 1)) * (bruitTuile(seed + 'o', x, 0, 2) - 0.5) * 2.4);
      const yy = Math.max(0, Math.min(TILE - 1, y + ond));
      const banc = yy < LIT ? 0 : yy < RESSAUT ? 1 : 2;
      const d = Math.min(x, TILE - 1 - x);
      const bord = d === 0 ? 0.35 : d === 1 ? 0.7 : 1;
      const v =
        0.5 +
        ((tonBanc[banc] - 0.5) * 0.55 + (bruitTuile(seed + 'b', x, y, 2) - 0.5) * 0.4) * bord +
        (rnd(seed + 'g', x >> 1, y >> 1) - 0.5) * 0.14 +
        (rnd(seed + 'h', x, y) - 0.5) * 0.1;
      let c = ton(pal, v);
      if (yy === RESSAUT) c = shade(c, 0.8);
      else if (yy === RESSAUT + 1) c = shade(c, 0.93);
      else if (yy === RESSAUT - 1) c = shade(c, 1.05);
      else if (yy === LIT && rnd(seed + 't', x >> 1, 0) > 0.25) c = shade(c, 0.91);
      px[y * TILE + x] = c;
    }
  // une seule petite fente verticale, dans le banc du milieu (davantage, et on lirait des briques)
  {
    const x = 3 + Math.floor(rnd(seed + 'vx', 0, 0) * 10);
    for (let k = 0; k < 2; k++) px[(LIT + 2 + k) * TILE + x] = shade(px[(LIT + 2 + k) * TILE + x], 0.9);
  }
  return grille(px);
}

/** Éclats de taille : petits tessons anguleux de calcaire clair, ombrés, posés sur la roche (sans toucher les bords). */
function eclatsDeTaille(seed: string, nombre: number): Painter {
  const fond = rocheNue(seed + 'f', ROCHE, {});
  const clair = CALCAIRE_CLAIR.map(hex);
  const px: RGB[] = new Array(TILE * TILE);
  for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) px[y * TILE + x] = shade(fond(x, y), 0.96);
  const FORMES: [number, number][][] = [
    [[0, 0], [1, 0], [0, 1]],
    [[0, 0], [1, 0], [1, 1]],
    [[1, 0], [0, 1], [1, 1]],
    [[0, 0], [0, 1]],
    [[0, 0], [1, 0]],
    [[0, 0]],
    [[0, 0]],
    [[0, 0], [1, 1]],
  ];
  const pris = new Uint8Array(TILE * TILE);
  const poses: [number, number][] = [];
  for (let i = 0; i < nombre * 4 && poses.length < nombre; i++) {
    const forme = FORMES[Math.floor(rnd(seed + 'ef', i, 0) * FORMES.length)];
    const ox = 1 + Math.floor(rnd(seed + 'ex', i, 0) * 12), oy = 1 + Math.floor(rnd(seed + 'ey', i, 0) * 12);
    if (poses.some(([a, b]) => Math.abs(a - ox) < 3 && Math.abs(b - oy) < 3)) continue;
    poses.push([ox, oy]);
    const c = ton(clair, 0.2 + rnd(seed + 'ec', i, 0) * 0.8);
    for (const [dx, dy] of forme) {
      const k = (oy + dy) * TILE + ox + dx;
      px[k] = dy === 0 ? c : shade(c, 0.93);
      pris[k] = 1;
    }
    for (const [dx, dy] of forme) {
      const x = ox + dx + 1, y = oy + dy + 1;
      const k = y * TILE + x;
      if (x < TILE - 1 && y < TILE - 1 && !pris[k]) px[k] = shade(fond(x, y), 0.76);
    }
  }
  return grille(px);
}

/** Cailloutis de calcaire : petits galets beiges et gris ombrés, serrés, sur un fond de roche assombrie (bords neutres). */
function cailloutis(seed: string, nombre: number): Painter {
  const fond = rocheNue(seed + 'f', ROCHE, {});
  const px: RGB[] = new Array(TILE * TILE);
  for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) px[y * TILE + x] = shade(fond(x, y), 0.86);
  const TONS = ['#b3a58c', '#c4b69b', '#a3957c', '#d0c4aa', '#978a76', '#bcae93'].map(hex);
  const pris = new Uint8Array(TILE * TILE);
  for (let i = 0; i < nombre; i++) {
    const ox = Math.floor(rnd(seed + 'x', i, 0) * 15), oy = Math.floor(rnd(seed + 'y', i, 0) * 15);
    if (pris[oy * TILE + ox]) continue;
    const c = TONS[Math.floor(rnd(seed + 'c', i, 0) * TONS.length)];
    const large = ox < 14 && rnd(seed + 'w', i, 0) > 0.6;
    px[oy * TILE + ox] = shade(c, 1.06);
    pris[oy * TILE + ox] = 1;
    if (large) { px[oy * TILE + ox + 1] = shade(c, 0.95); pris[oy * TILE + ox + 1] = 1; }
    if (!pris[(oy + 1) * TILE + ox]) px[(oy + 1) * TILE + ox] = shade(fond(ox, oy + 1), 0.66);
    if (large && !pris[(oy + 1) * TILE + ox + 1]) px[(oy + 1) * TILE + ox + 1] = shade(fond(ox + 1, oy + 1), 0.66);
  }
  return grille(px);
}

/** Sable doux : taches moyennes + grain allongé (pas de bruit pur), bords neutres ; options cailloux / rides / tassé. */
function sableDoux(seed: string, palette: string[], o: { cailloux?: number; rides?: boolean; tasse?: boolean }): Painter {
  const pal = palette.map(hex);
  const px: RGB[] = new Array(TILE * TILE);
  for (let y = 0; y < TILE; y++)
    for (let x = 0; x < TILE; x++) {
      const d = auBord(x, y);
      const bord = d === 0 ? 0.35 : d === 1 ? 0.7 : 1;
      const ride = o.rides ? Math.sin(((x + y * 0.5) / TILE) * Math.PI * 4 + bruitTuile(seed + 'r', x, y, 2) * 3) * 0.16 : 0;
      const v =
        0.5 +
        ((bruitTuile(seed + 'a', x, y, 4) - 0.5) * (o.tasse ? 0.4 : 0.6) + ride) * bord +
        (rnd(seed + 'g', x >> 1, y) - 0.5) * (o.tasse ? 0.16 : 0.26) +
        (rnd(seed + 'h', x, y) - 0.5) * 0.1;
      let c = ton(pal, v);
      const r = rnd(seed + 's', x, y);
      if (r > 0.985) c = shade(pal[pal.length - 1], 1.05); // grain qui brille
      else if (r < (o.tasse ? 0.03 : 0.02)) c = shade(pal[0], 0.88); // grain sombre
      px[y * TILE + x] = c;
    }
  for (let i = 0; i < (o.cailloux ?? 0); i++) {
    const x = 2 + Math.floor(rnd(seed + 'cx', i, 0) * 11), y = 2 + Math.floor(rnd(seed + 'cy', i, 0) * 11);
    const gris = hex(o.tasse ? '#f0e6cc' : '#b9ad96');
    px[y * TILE + x] = shade(gris, 1.06);
    px[y * TILE + x + 1] = gris;
    px[(y + 1) * TILE + x + 1] = shade(pal[0], 0.8);
    px[(y + 1) * TILE + x] = o.tasse ? shade(pal[0], 0.86) : shade(gris, 0.86);
  }
  return grille(px);
}

const PAINTERS: Record<TileName, Painter> = {
  grassTop: (x, y) => pick(GRASS, rnd('gt', x, y)),
  dirt: (x, y) => (rnd('dp', x, y) > 0.94 ? hex('#8e7a62') : pick(DIRT, rnd('d', x, y))),
  grassSide: (x, y) => {
    const edge = 3 + (rnd('gse', x, 0) > 0.55 ? 1 : 0) + (rnd('gse2', x, 0) > 0.85 ? 1 : 0);
    if (y < edge) return pick(GRASS, rnd('gs', x, y));
    return PAINTERS.dirt(x, y);
  },
  stone: (x, y) => (rnd('sc', x, y) > 0.9 ? hex('#5a5a5a') : pick(STONE, rnd('s', x, y))),
  sand: (x, y) => pick(['#d8c48e', '#cfba84', '#e0cd99', '#c7b17a'], rnd('sa', x, y)),
  // ——— désert (vidéo « pyramide ») : outils pierreDeTaille / rocheNue / rocheStrate / eclatsDeTaille / sableDoux ———
  /** calcaire de Gizeh, pierre de taille du cœur de la pyramide : beige chaud, lits horizontaux, joint discret au bord */
  calcaire: pierreDeTaille('cal', { pal: CALCAIRE, strates: 1, joint: 0.87, piqures: 3 }),
  calcaireB: pierreDeTaille('calB', { pal: CALCAIRE, strates: 0.7, joint: 0.86, piqures: 2, fissure: true }),
  calcaireC: pierreDeTaille('calC', { pal: CALCAIRE, strates: 1.2, joint: 0.88, piqures: 4, eclat: true }),
  calcaireD: pierreDeTaille('calD', { pal: CALCAIRE, strates: 0.5, joint: 0.85, piqures: 6 }),
  /** calcaire fin (parement encore brut, non ravalé) : blanc cassé, traces d'outil en biais, joint plus fin */
  calcaireClair: pierreDeTaille('clair', { pal: CALCAIRE_CLAIR, strates: 0.35, outil: 0.6, joint: 0.9, piqures: 1 }),
  calcaireClairB: pierreDeTaille('clairB', { pal: CALCAIRE_CLAIR, strates: 0.5, outil: 0.45, joint: 0.89, piqures: 2, eclat: true }),
  calcaireClairC: pierreDeTaille('clairC', { pal: CALCAIRE_CLAIR, strates: 0.25, outil: 0.75, joint: 0.91, piqures: 1 }),
  /** calcaire « un ton plus clair » qui reste dans les beiges (un bloc du cœur mis en valeur, sans le blanc du parement) */
  calcaireMoyen: pierreDeTaille('moy', { pal: CALCAIRE_MOYEN, strates: 0.8, joint: 0.88, piqures: 2 }),
  calcaireMoyenB: pierreDeTaille('moyB', { pal: CALCAIRE_MOYEN, strates: 0.6, joint: 0.87, piqures: 3, eclat: true }),
  /** roche nue du plateau (dessus) : patinée, sans joint, bords neutres (les blocs voisins se fondent) */
  roche: rocheNue('ro', ROCHE, { cailloux: 2 }),
  rocheB: rocheNue('roB', ROCHE, { cailloux: 4 }),
  rocheFissure: rocheNue('roF', ROCHE, { cailloux: 1, fissure: true }),
  /** roche en place vue de côté (falaise, front de taille) : lits horizontaux continus d'un bloc à l'autre, sans joint vertical */
  rocheStrate: rocheStrate('rs', ROCHE),
  rocheStrateB: rocheStrate('rsB', ROCHE),
  /** roche jonchée d'éclats de calcaire clair (déchets de taille) */
  eclats: eclatsDeTaille('ecl', 7),
  eclatsB: eclatsDeTaille('ecl2', 11),
  /** sable du désert en plaques : doré pâle, grain doux (moins « moquette » que `sand`) */
  sableFin: sableDoux('sf', SABLE_FIN, {}),
  sableFinB: sableDoux('sfB', SABLE_FIN, { rides: true }),
  sableCailloux: sableDoux('sc', SABLE_FIN, { cailloux: 3 }),
  /** sol damé clair (piste de halage) : crème, tassé, petits cailloux aplatis */
  piste: sableDoux('pi', PISTE, { cailloux: 2, tasse: true }),
  pisteB: sableDoux('piB', PISTE, { cailloux: 4, tasse: true }),
  /** cailloutis de calcaire (le « gravier » du plateau : bien plus clair que `gravel`, qui ferait des trous noirs) */
  cailloutis: cailloutis('ca', 26),
  cailloutisB: cailloutis('caB', 18),
  /** sable humide : nettement plus foncé et plus saturé que le sable sec, taches gorgées d'eau, rares reflets */
  sableMouille: (x, y) => {
    if (rnd('sm_r', x, y) > 0.975) return hex('#cdb88c'); // reflet humide
    const d = auBord(x, y);
    const tache = (bruitTuile('sm_t', x, y, 4) - 0.5) * (d === 0 ? 0.25 : 0.6) + (rnd('sm_g', x >> 1, y) - 0.5) * 0.34 + (rnd('sm', x, y) - 0.5) * 0.2;
    return ton(SABLE_MOUILLE, 0.5 + tache);
  },
  gravel: (x, y) => pick(['#77716a', '#8a837a', '#5f5a55', '#9a9389', '#6b5f55'], rnd('gr', x, y)),
  coarse: (x, y) => (rnd('co', x, y) > 0.8 ? pick(STONE, rnd('co2', x, y)) : PAINTERS.dirt(x, y)),
  bark: (x, y) => {
    const col = rnd('bk', x, 0); // rainures verticales
    const v = col * 0.7 + rnd('bk2', x, y) * 0.3;
    return pick(BARK, v);
  },
  birchBark: (x, y) => (rnd('bb', x, y) > 0.86 ? hex('#2b2620') : pick(['#e6e0d2', '#d9d2c2', '#efe9dc', '#cfc7b6'], rnd('bb2', x, y))),
  logTop: (x, y) => {
    const dx = x - 7.5, dy = y - 7.5;
    const r = Math.max(Math.abs(dx), Math.abs(dy));
    if (r > 6.6) return pick(BARK, rnd('lt', x, y));
    const ring = Math.floor(r + rnd('ltr', x, y) * 0.6) % 2;
    return ring ? hex('#b8915a') : hex('#a27c48');
  },
  spruce: (x, y) => {
    const t = rnd('sp', x, y);
    if (t > 0.93) return hex('#0f2414'); // petits trous sombres
    return pick(SPRUCE, rnd('sp2', x, y));
  },
  aspen: (x, y) => {
    const t = rnd('as', x, y);
    if (t > 0.92) return hex('#6e5a12');
    return pick(ASPEN, rnd('as2', x, y));
  },
  mud: (x, y) => (rnd('mw', x, y) > 0.95 ? hex('#6e5a40') : pick(MUD, rnd('m', x, y))),
  branches: sticksPainter('br', ['#2f2418', '#3a2c1d', '#33271a'], ['#8a6a44', '#9c7a50', '#7a5c3a', '#a88658', '#6e5233'], 11),
  damTop: sticksPainter('dt', ['#3d2e1f', '#47362a', '#524029'], ['#8a6a44', '#9c7a50', '#b08e5e', '#7a5c3a'], 9),
  water: (x, y) => {
    const band = (y + Math.floor(rnd('wb', 0, y) * 3)) % 5 === 0 && rnd('wl', x, y) > 0.4;
    return band ? hex('#4a80aa') : pick(WATER, rnd('w', x, y));
  },
  reeds: (x, y) => (rnd('re', x, 0) > 0.55 && y > 2 + rnd('re2', x, 0) * 6 ? pick(['#6b7d2c', '#7d8f34', '#8f9c45'], rnd('re3', x, y)) : pick(GRASS, rnd('re4', x, y))),
  snow: (x, y) => {
    // neige : congères douces (bosses 2×2 un peu plus claires, creux bleutés) + rares paillettes
    const lump = rnd('snl', x >> 1, y >> 1);
    if (rnd('sns', x, y) > 0.985) return hex('#ffffff');
    if (lump < 0.18) return pick(['#d6dfeb', '#cfd9e7'], rnd('sn3', x, y));
    if (lump > 0.8) return pick(['#f7f9fb', '#f2f5f8'], rnd('sn4', x, y));
    return pick(['#eef2f6', '#e6ecf2', '#e9eef4'], rnd('sn', x, y));
  },
  // ——— barrage varié ———
  /** bois rongé pâle (bâtons écorcés par les castors) sur de la boue */
  sticksA: overBase(thickSticks('sa', 4, ['#9c7a50', '#a88658', '#8f6e46'], { end: '#d9bf8e', minLen: 7, maxLen: 12 }), (x, y) => pick(MUD, rnd('sab', x, y))),
  /** enchevêtrement de branches sombres (écorce), quelques feuilles mortes */
  sticksB: overBase(thickSticks('sb', 7, ['#5a3d22', '#6b4a2a', '#4a321c', '#76552f'], { end: '#a8865a', minLen: 6, maxLen: 14, angle: 0.5, spread: 1.6 }), (x, y) =>
    rnd('sbl', x, y) > 0.94 ? pick(['#6b5a1c', '#7a4f1c'], rnd('sbl2', x, y)) : pick(MUD_DARK, rnd('sbb', x, y))),
  /** boue humide et luisante */
  wetMud: WET_MUD,
  /** galets dans la boue */
  stones: cobbles('st', (x, y) => pick(MUD, rnd('stb', x, y))),
  /** bout de bûche (section ronde) pris dans les branchages */
  logEnd: (x, y) => {
    const dx = x - 7.5, dy = y - 7.5;
    const r = Math.hypot(dx, dy);
    if (r > 6.9) return PAINTERS.sticksB(x, y);
    if (r > 5.6) return pick(BARK, rnd('le', x, y));
    if (r < 1.2) return hex('#7a5a34');
    const ring = Math.floor(r * 1.15 + rnd('ler', x, y) * 0.5) % 2;
    const light = 1.08 - 0.16 * ((dx + dy) / 14 + 0.5);
    return shade(ring ? hex('#c09a62') : hex('#a98450'), light);
  },
  /** crête : boue avec quelques bâtons couchés et des feuilles */
  damTop2: overBase(thickSticks('d2', 3, ['#7a5c3a', '#8a6a44', '#6e5233'], { end: '#c8aa78', minLen: 8, maxLen: 14, angle: 0.15, spread: 0.6 }), (x, y) =>
    rnd('d2l', x, y) > 0.95 ? pick(['#5f6b24', '#7a6a22', '#8a5a1c'], rnd('d2l2', x, y)) : pick(MUD, rnd('d2b', x, y))),
  /** dessus de boue : gravillons et creux humides */
  mudTop2: (x, y) => {
    const n = rnd('m2', x, y);
    if (n > 0.93) return pick(['#77716a', '#8a837a', '#5f5a55'], rnd('m2g', x, y));
    if (rnd('m2w', x >> 2, y >> 1) > 0.72) return pick(['#2a1f14', '#2f2317'], rnd('m2d', x, y));
    return pick(MUD, rnd('m2b', x, y));
  },
  // ——— hiver ———
  /** glace : bleu pâle, fissures blanches, bulles */
  ice: (x, y) => {
    const c = ICE_CRACKS[y * TILE + x];
    if (c) return c;
    if (rnd('icb', x, y) > 0.975) return hex('#f6fbff');
    const streak = Math.floor((x + y * 0.5 + rnd('ics', 0, y) * 2) / 3) % 3 === 0;
    return streak ? pick(['#a9cbe2', '#b2d2e7'], rnd('ic2', x, y)) : pick(['#c3dcec', '#bcd7ea', '#cbe2f0'], rnd('ic3', x, y));
  },
  /** côté d'herbe enneigée : neige sur le haut, quelques coulures, puis l'herbe et la terre */
  snowSide: (x, y) => {
    const edge = 3 + (rnd('sse', x, 0) > 0.5 ? 1 : 0) + (rnd('sse2', x, 0) > 0.85 ? 1 : 0);
    if (y < edge) return PAINTERS.snow(x, y);
    if (y === edge && rnd('ssd', x, 0) > 0.6) return hex('#dfe6ee');
    if (y < edge + 2) return shade(pick(GRASS, rnd('ssg', x, y)), 0.8);
    return PAINTERS.dirt(x, y);
  },
  /** dessus d'épinette enneigée */
  spruceSnowTop: (x, y) => {
    const n = rnd('sst', x >> 1, y >> 1) * 0.6 + rnd('sst2', x, y) * 0.4;
    return n > 0.3 ? PAINTERS.snow(x, y) : PAINTERS.spruce(x, y);
  },
  /** côté d'épinette enneigée : paquets de neige accrochés aux branches */
  spruceSnowSide: (x, y) => {
    const tier = y % 6;
    const clump = rnd('sss', x >> 1, Math.floor(y / 6)) > 0.35;
    if ((y < 2 && rnd('sss0', x, 0) > 0.2) || (tier === 0 && clump) || (tier === 1 && clump && rnd('sss1', x, y) > 0.5)) return PAINTERS.snow(x, y);
    return PAINTERS.spruce(x, y);
  },
};

const ORDER: TileName[] = Object.keys(T) as TileName[];

/** Les 256 pixels [r, v, b] d'une tuile, ligne par ligne (couleur d'une poussière, d'un éclat, aperçu hors rendu). */
export function tuilePixels(name: TileName): [number, number, number][] {
  const paint = PAINTERS[name];
  const out: RGB[] = [];
  for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) out.push(paint(x, y));
  return out;
}
/** Couleur moyenne '#rrggbb' d'une tuile (moyenne en lumière linéaire) : pour un objet uni assorti à un bloc. */
export function tuileCouleur(name: TileName): string {
  const lin = (c: number) => Math.pow(c / 255, 2.2);
  const acc = [0, 0, 0];
  for (const p of tuilePixels(name)) for (let i = 0; i < 3; i++) acc[i] += lin(p[i]);
  return '#' + acc.map((v) => Math.round(Math.pow(v / (TILE * TILE), 1 / 2.2) * 255).toString(16).padStart(2, '0')).join('');
}

let atlasCache: THREE.CanvasTexture | null = null;

/** Atlas partagé (créé une seule fois par onglet de rendu). */
export function getAtlas(): THREE.CanvasTexture {
  if (atlasCache) return atlasCache;
  const canvas = document.createElement('canvas');
  canvas.width = ATLAS_W;
  canvas.height = ATLAS_H;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(ATLAS_W, ATLAS_H);
  for (const name of ORDER) {
    const idx = T[name];
    const cx = (idx % COLS) * CELL, cy = Math.floor(idx / COLS) * CELL;
    const paint = PAINTERS[name];
    const tile: RGB[] = [];
    for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) tile.push(paint(x, y));
    for (let y = 0; y < CELL; y++) {
      for (let x = 0; x < CELL; x++) {
        const tx = (((x - PAD) % TILE) + TILE) % TILE, ty = (((y - PAD) % TILE) + TILE) % TILE;
        const c = tile[ty * TILE + tx];
        const o = ((cy + y) * ATLAS_W + cx + x) * 4;
        img.data[o] = c[0]; img.data[o + 1] = c[1]; img.data[o + 2] = c[2]; img.data[o + 3] = 255;
      }
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = 8;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.flipY = false;
  atlasCache = tex;
  return tex;
}

/** Coordonnées UV (u0, v0, u1, v1) de la zone utile d'une tuile dans l'atlas (flipY = false : v vers le bas). */
export function tileUV(name: TileName): [number, number, number, number] {
  const idx = T[name];
  const cx = (idx % COLS) * CELL + PAD, cy = Math.floor(idx / COLS) * CELL + PAD;
  return [cx / ATLAS_W, cy / ATLAS_H, (cx + TILE) / ATLAS_W, (cy + TILE) / ATLAS_H];
}

/** Petite texture pixel autonome (pour les personnages) : painter(x, y) → couleur, ou null = transparent. */
export function pixelTexture(w: number, h: number, paint: (x: number, y: number) => string | null): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(w, h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const c = paint(x, y);
      const o = (y * w + x) * 4;
      if (c) {
        const [r, g, b] = hex(c);
        img.data[o] = r; img.data[o + 1] = g; img.data[o + 2] = b; img.data[o + 3] = 255;
      }
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
