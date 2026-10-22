import * as THREE from 'three';
import { hash2, vnoise } from '../../../kit/noise';

// Textures pixel 16 × 16 du BUSH australien (herbe sèche blonde, terre ocre, granit gris, écorce d'eucalyptus qui
// pèle, feuillage gris-vert, fougères), rangées dans un atlas PROPRE au décor (même principe que kit/textures.ts :
// une marge répétée autour de chaque tuile). Le kit n'est pas modifié.

export const TUILE = 16;
const MARGE = 8;
const CASE = TUILE + MARGE * 2;
const COLONNES = 8;
const LIGNES = 4;

type RVB = [number, number, number];
const hx = (h: string): RVB => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const ch = (l: string[], t: number): RVB => hx(l[Math.min(l.length - 1, Math.max(0, Math.floor(t * l.length)))]);
const h = hash2;

const PAILLE = ['#cbb26e', '#d2ba76', '#c5ab66', '#d8c180', '#cdb570'];
const TERRE = ['#bd8c58', '#b68452', '#c3945e', '#b17f4e', '#c69a64'];
const SENTIER = ['#c9a070', '#c49a6a', '#cfa676', '#c69c6c'];
const GRANIT = ['#93938f', '#9a9a95', '#8c8c88', '#a1a19b', '#90928f'];
const CREME = ['#e6dcc6', '#e0d5bd', '#eae1cc', '#dccfb6', '#e3d8c1'];
const FEUILLE = ['#6a8872', '#72907a', '#62806c', '#7a9882'];
const FEUILLE_CLAIR = ['#86a294', '#8eaa9c', '#7e9a8c', '#96b2a2'];

const terre = (x: number, y: number): RVB => {
  const r = h(x, y, 22);
  if (r > 0.97) return hx('#c9a47a');
  if (r < 0.035) return hx('#8e5c34');
  return ch(TERRE, h(x >> 1, y >> 1, 21) * 0.7 + r * 0.3);
};
const paille = (x: number, y: number): RVB => {
  const r = h(x, y, 12);
  if (r > 0.965) return hx('#e4d294');
  if (r < 0.04) return hx('#b0945a');
  return ch(PAILLE, h(x, y >> 2, 11) * 0.7 + r * 0.3);
};
const granit = (x: number, y: number): RVB => {
  const r = h(x, y, 33);
  if (r > 0.96) return hx('#b2b2ac');
  if (r < 0.05) return hx('#767674');
  return ch(GRANIT, vnoise(x / 3.2, y / 3.2, 31) * 0.7 + r * 0.3);
};
const ecorce = (x: number, y: number): RVB => {
  if (vnoise(x / 4, y / 9, 43) > 0.78) return ch(['#dfc4a8', '#d9bca0'], h(x, y >> 1, 44));
  if (h(x, 0, 45) > 0.84 && h(x, y >> 2, 46) > 0.4) return hx('#c4bba8');
  return ch(CREME, h(x, y >> 3, 41) * 0.75 + h(x, y, 42) * 0.25);
};

const PEINTRES = {
  /** herbe sèche vue de dessus : paille blonde en brins */
  herbe: paille,
  /** herbe clairsemée : la terre ocre apparaît entre les brins */
  herbeB: (x: number, y: number): RVB => {
    const n = vnoise(x / 3.2, y / 3.2, 13);
    if (n > 0.66) return terre(x, y);
    const c = paille(x, y);
    return n > 0.56 ? [c[0] * 0.94, c[1] * 0.88, c[2] * 0.82] : c;
  },
  /** côté d'un bloc d'herbe : terre ocre, frange de paille qui retombe */
  herbeCote: (x: number, y: number): RVB => (y < 2 + Math.floor(h(x, 0, 14) * 4) ? paille(x, y) : terre(x, y)),
  terre,
  /** terre caillouteuse */
  terreB: (x: number, y: number): RVB => (h(x >> 1, y >> 1, 23) > 0.86 ? ch(['#9c948a', '#b0a89c', '#857d74'], h(x, y, 24)) : terre(x, y)),
  /** terre battue du sentier : plus claire et plus lisse */
  sentier: (x: number, y: number): RVB => {
    const r = h(x, y, 26);
    if (r > 0.97) return hx('#a89a8a');
    if (r < 0.04) return hx('#a06c40');
    return ch(SENTIER, h(x >> 1, y >> 1, 25) * 0.7 + r * 0.3);
  },
  /** litière : terre jonchée de feuilles grises, de lanières d'écorce */
  litiere: (x: number, y: number): RVB => {
    if (h(x >> 1, y, 31) > 0.83) return ch(['#8f9c7c', '#a3ac8a', '#7c8a6c'], h(x, y, 34));
    if (h(x, y >> 2, 32) > 0.9) return ch(['#6e4a30', '#855a3a'], h(x, y, 35));
    if (h(x, y, 36) > 0.965) return hx('#dccfb0');
    return terre(x, y);
  },
  granit,
  /** granit taché de lichen (dessus des pierres) */
  granitLichen: (x: number, y: number): RVB => (vnoise(x / 2.4, y / 2.4, 37) > 0.69 ? ch(['#b9b582', '#a8a878', '#c9b070', '#c4c49a'], h(x, y, 38)) : granit(x, y)),
  /** flanc de pierre : lits et fissures */
  granitCote: (x: number, y: number): RVB => {
    const c = granit(x, y);
    const fissure = (y === 5 && h(x >> 2, 1, 39) > 0.35) || (y === 11 && h(x >> 2, 2, 39) > 0.45);
    return fissure ? hx('#6c6c6a') : c;
  },
  /** écorce lisse d'eucalyptus : crème, plages saumon, coulures grises */
  ecorce,
  /** écorce qui pèle : lanières brunes pendantes */
  ecorceRuban: (x: number, y: number): RVB => {
    const col = x >> 1;
    if (h(col, 0, 47) > 0.72) {
      const y0 = Math.floor(h(col, 1, 47) * 8), y1 = y0 + 5 + Math.floor(h(col, 2, 47) * 7);
      if (y >= y0 && y <= y1) return ch(['#a47c58', '#b08a64', '#98704e'], h(x, y >> 2, 48));
    }
    return ecorce(x, y);
  },
  /** écorce rugueuse du pied (le « bas » fibreux) */
  ecorceBas: (x: number, y: number): RVB => (h(x, 0, 49) > 0.76 ? hx('#6a5a48') : ch(['#94806a', '#a08a72', '#88745e', '#ac9880'], h(x, y >> 2, 51) * 0.7 + h(x, y, 52) * 0.3)),
  /** lanière d'écorce brune */
  ruban: (x: number, y: number): RVB => ch(['#96683e', '#a6784c', '#8a5c36'], h(x >> 1, y >> 2, 53) * 0.8 + h(x, y, 54) * 0.2),
  /** bois clair coupé (dessus de souche ; les cernes sont peints par la teinte) */
  bois: (x: number, y: number): RVB => ch(['#d6b88a', '#cbab7c', '#dfc498', '#c9a676'], h(x, y, 55)),
  /** bois mort gris (tronc couché) */
  boisGris: (x: number, y: number): RVB => (h(x >> 3, y, 57) > 0.86 ? hx('#5e564e') : ch(['#9a9084', '#8a8076', '#a8a094', '#7c7268'], h(x >> 2, y, 56) * 0.7 + h(x, y, 58) * 0.3)),
  /** feuillage d'eucalyptus gris-vert : feuilles pendantes, trous d'ombre */
  feuille: (x: number, y: number): RVB => {
    const r = h(x, y, 62);
    if (r < 0.07) return hx('#4e6654');
    if (r > 0.95) return hx('#9ab49e');
    return ch(FEUILLE, h(x >> 1, y >> 2, 61) * 0.8 + r * 0.2);
  },
  /** pousses plus claires et bleutées, quelques pointes rousses */
  feuilleClair: (x: number, y: number): RVB => {
    const r = h(x, y, 64);
    if (r < 0.05) return hx('#648070');
    if (r > 0.975) return hx('#b49a80');
    return ch(FEUILLE_CLAIR, h(x >> 1, y >> 2, 63) * 0.8 + r * 0.2);
  },
  /** fronde de fougère : chevrons vert franc */
  fougere: (x: number, y: number): RVB => {
    const r = h(x, y, 66);
    if (r > 0.93) return hx('#6aa25a');
    return (x + y) % 4 < 2 ? ch(['#4c8446', '#467c40'], r) : ch(['#386a36', '#326030'], r);
  },
  /** stipe de fougère arborescente : brun fibreux */
  troncFougere: (x: number, y: number): RVB => ch(['#6a503a', '#765a42', '#5e4632', '#806448'], h(x, y >> 1, 71) * 0.6 + h(x, y, 72) * 0.4),
  /** feuillage d'acacia : olive */
  acacia: (x: number, y: number): RVB => ch(['#5a7040', '#66804a', '#4e6238', '#748e54'], h(x, y, 73)),
  /** mimosa en fleur : pompons jaunes */
  mimosa: (x: number, y: number): RVB => (h(x >> 1, y >> 1, 74) > 0.5 ? ch(['#f2cc3a', '#ffe066', '#e6b82a'], h(x, y, 75)) : ch(['#5a7040', '#66804a', '#4e6238'], h(x, y, 73))),
  /** intérieur du terrier : terre sombre */
  terrier: (x: number, y: number): RVB => ch(['#2e1c10', '#3a2416', '#24160c', '#332014'], h(x, y, 76)),
  /** flanc du talus : terre en lits, racines pâles, cailloux pris dedans */
  talus: (x: number, y: number): RVB => {
    const col = x >> 2;
    if (h(col, 0, 81) > 0.55) {
      const xr = col * 4 + 1 + Math.floor(vnoise(y / 3, col, 82) * 2.6);
      if (x === xr && y < 5 + h(col, 1, 81) * 11) return hx('#d2bb94');
    }
    if (h(x >> 1, y >> 1, 83) > 0.93) return ch(['#9c948a', '#857d74'], h(x, y, 84));
    const c = ch(['#a8875e', '#9f7e56', '#b08f66', '#98774f'], h(x >> 1, y >> 1, 85) * 0.7 + h(x, y, 86) * 0.3);
    const k = y % 6 === 5 ? 0.84 : 1 - y * 0.01;
    return [c[0] * k, c[1] * k, c[2] * k];
  },
};

export type Tuile = keyof typeof PEINTRES;
const ORDRE = Object.keys(PEINTRES) as Tuile[];

let atlas: THREE.CanvasTexture | null = null;
/** Atlas du bush (créé une fois par onglet de rendu). */
export function atlasBush(): THREE.CanvasTexture {
  if (atlas) return atlas;
  const W = CASE * COLONNES, H = CASE * LIGNES;
  const toile = document.createElement('canvas');
  toile.width = W;
  toile.height = H;
  const ctx = toile.getContext('2d')!;
  const img = ctx.createImageData(W, H);
  ORDRE.forEach((nom, idx) => {
    const cx = (idx % COLONNES) * CASE, cy = Math.floor(idx / COLONNES) * CASE;
    const peint = PEINTRES[nom];
    for (let y = 0; y < CASE; y++)
      for (let x = 0; x < CASE; x++) {
        const c = peint((((x - MARGE) % TUILE) + TUILE) % TUILE, (((y - MARGE) % TUILE) + TUILE) % TUILE);
        const o = ((cy + y) * W + cx + x) * 4;
        img.data[o] = c[0]; img.data[o + 1] = c[1]; img.data[o + 2] = c[2]; img.data[o + 3] = 255;
      }
  });
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(toile);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = 8;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.flipY = false;
  atlas = tex;
  return tex;
}

/** UV (u0, v0, u1, v1) de la zone utile d'une tuile (v vers le bas). */
export function uvTuile(nom: Tuile): [number, number, number, number] {
  const idx = ORDRE.indexOf(nom);
  const cx = (idx % COLONNES) * CASE + MARGE, cy = Math.floor(idx / COLONNES) * CASE + MARGE;
  const W = CASE * COLONNES, H = CASE * LIGNES;
  return [cx / W, cy / H, (cx + TUILE) / W, (cy + TUILE) / H];
}

// ——— Matières (blocs du décor) ———
export const M = {
  vide: 0, herbe: 1, terre: 2,
  /** roche virtuelle sous le plancher (GrillePlancher) : jamais maillée */
  plancher: 3,
  sentier: 4, litiere: 5, granit: 6, ecorce: 7, ecorceBas: 8, ruban: 9, souche: 10, boisMort: 11,
  feuille: 12, feuilleClair: 13, fougere: 14, troncFougere: 15, acacia: 16, mimosa: 17, terrier: 18, talus: 19,
  /** herbe clairsemée */
  herbeRase: 20,
  /** écorce très pelée (beaucoup de lanières) */
  ecorcePelee: 21,
} as const;

export type DefBloc = { haut: Tuile[]; cote: Tuile[]; bas: Tuile[] };
const un = (t: Tuile): DefBloc => ({ haut: [t], cote: [t], bas: [t] });
export const BLOCS: Record<number, DefBloc> = {
  [M.herbe]: { haut: ['herbe', 'herbe', 'herbeB'], cote: ['herbeCote'], bas: ['terre'] },
  [M.herbeRase]: { haut: ['herbeB', 'herbeB', 'litiere'], cote: ['herbeCote'], bas: ['terre'] },
  [M.terre]: { haut: ['terre', 'terreB'], cote: ['terre', 'terreB'], bas: ['terre'] },
  [M.plancher]: un('terre'),
  [M.sentier]: { haut: ['sentier'], cote: ['terre'], bas: ['terre'] },
  [M.litiere]: { haut: ['litiere'], cote: ['terre'], bas: ['terre'] },
  [M.granit]: { haut: ['granit', 'granitLichen', 'granit'], cote: ['granitCote', 'granit'], bas: ['granit'] },
  [M.ecorce]: { haut: ['bois'], cote: ['ecorce', 'ecorce', 'ecorce', 'ecorceRuban'], bas: ['bois'] },
  [M.ecorcePelee]: { haut: ['bois'], cote: ['ecorceRuban', 'ecorce'], bas: ['bois'] },
  [M.ecorceBas]: { haut: ['bois'], cote: ['ecorceBas'], bas: ['bois'] },
  [M.ruban]: un('ruban'),
  [M.souche]: { haut: ['bois'], cote: ['ecorceBas'], bas: ['bois'] },
  [M.boisMort]: { haut: ['boisGris'], cote: ['boisGris'], bas: ['boisGris'] },
  [M.feuille]: { haut: ['feuille'], cote: ['feuille'], bas: ['feuille'] },
  [M.feuilleClair]: un('feuilleClair'),
  [M.fougere]: un('fougere'),
  [M.troncFougere]: un('troncFougere'),
  [M.acacia]: un('acacia'),
  [M.mimosa]: { haut: ['mimosa'], cote: ['mimosa', 'acacia'], bas: ['acacia'] },
  [M.terrier]: un('terrier'),
  [M.talus]: { haut: ['herbe', 'herbeB'], cote: ['talus'], bas: ['terre'] },
};
