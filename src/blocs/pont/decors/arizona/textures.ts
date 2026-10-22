import * as THREE from 'three';
import { hash2, vnoise } from '../../../kit/noise';

// Textures pixel 16 × 16 du DÉSERT D'ARIZONA (sable et roche rouge-orangé, strates des mesas, asphalte, saguaro,
// palmier, gazon de la carte postale, écume de la vague), rangées dans un atlas PROPRE au décor (même principe que
// kit/textures.ts et que le bush de la vidéo 4 : une marge répétée autour de chaque tuile). Le kit n'est pas modifié.

export const TUILE = 16;
const MARGE = 8;
const CASE = TUILE + MARGE * 2;
const COLONNES = 8;
const LIGNES = 4;

export type RVB = [number, number, number];
const hx = (h: string): RVB => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const ch = (l: string[], t: number): RVB => hx(l[Math.min(l.length - 1, Math.max(0, Math.floor(t * l.length)))]);
const h = hash2;

const SABLE = ['#cb783c', '#c47036', '#d18042', '#be6a32', '#d58848'];
const ROCHE = ['#bc6a3e', '#b56338', '#c37244', '#af5e36'];
const DAME = ['#cf8a50', '#ca844a', '#d49056', '#c57e46'];
const FOND = ['#b47046', '#ac6840', '#bc784c', '#a4623c'];
const ASPHALTE = ['#5e5650', '#58504a', '#645c56', '#524a44'];

const sable = (x: number, y: number): RVB => {
  const r = h(x, y, 12);
  if (r > 0.972) return hx('#e2a060');
  if (r < 0.035) return hx('#a85a2c');
  return ch(SABLE, h(x >> 1, y >> 1, 11) * 0.65 + r * 0.35);
};
const roche = (x: number, y: number): RVB => {
  const r = h(x, y, 22);
  if (r > 0.965) return hx('#d08650');
  if (r < 0.045) return hx('#9a4e2c');
  return ch(ROCHE, vnoise(x / 3.2, y / 3.2, 21) * 0.7 + r * 0.3);
};
const dame = (x: number, y: number): RVB => {
  const r = h(x, y, 32);
  if (r > 0.97) return hx('#dca676');
  if (r < 0.04) return hx('#a86c40');
  return ch(DAME, h(x >> 1, y >> 1, 31) * 0.7 + r * 0.3);
};
const asphalte = (x: number, y: number): RVB => {
  const r = h(x, y, 42);
  if (r > 0.95) return hx('#766e66');
  if (r < 0.05) return hx('#463e3a');
  return ch(ASPHALTE, h(x >> 1, y >> 1, 41) * 0.6 + r * 0.4);
};
const eauBloc = (x: number, y: number): RVB => {
  if (h(x >> 2, y, 91) > 0.82) return hx('#7cc4f6');
  return ch(['#2b82dc', '#2577d0', '#318ce4', '#2a7fd8'], h(x >> 1, y, 92) * 0.7 + h(x, y, 93) * 0.3);
};

const PEINTRES = {
  /** sable rouge-orangé, grain doux */
  sable,
  /** sable ridé par le vent (rides claires et sombres le long de x) */
  sableRide: (x: number, y: number): RVB => {
    const c = sable(x, y);
    const k = (y + Math.floor(vnoise(x / 5, y / 9, 13) * 3)) % 5;
    return k === 0 ? [c[0] * 0.9, c[1] * 0.88, c[2] * 0.86] : k === 1 ? [Math.min(255, c[0] * 1.05), Math.min(255, c[1] * 1.06), c[2] * 1.06] : c;
  },
  /** sable caillouteux : petits galets sombres et éclats clairs */
  cailloux: (x: number, y: number): RVB => {
    const g = h(x >> 1, y >> 1, 14);
    if (g > 0.9) return ch(['#a8562e', '#b05e34', '#9c4e2a'], h(x, y, 15));
    if (g < 0.05) return hx('#dc9a62');
    return sable(x, y);
  },
  /** dalle de roche rouge (dessus), patinée, sans joint */
  roche,
  /** dalle fissurée */
  rocheFissure: (x: number, y: number): RVB => {
    const xr = 7 + Math.floor(vnoise(y / 3.1, 3, 23) * 4);
    if (x === xr || (y === 9 && x > xr && h(x, 2, 24) > 0.3)) return hx('#8a4426');
    return roche(x, y);
  },
  /** flanc de roche : lits horizontaux continus d'un bloc à l'autre (falaises des mesas) */
  strate: (x: number, y: number): RVB => {
    const c = ch(['#b65a3c', '#ae5236', '#bc6240', '#a84e32'], h(0, y >> 1, 25) * 0.7 + h(x >> 1, y, 26) * 0.3);
    if (y === 9) return h(x >> 2, y, 27) > 0.45 ? hx('#94422a') : c;
    if (y === 10) return [Math.min(255, c[0] * 1.05), c[1] * 1.05, c[2] * 1.04];
    return c;
  },
  /** flanc de roche avec un lit clair (grès crème) */
  strateClaire: (x: number, y: number): RVB => {
    if (y >= 6 && y <= 8) return ch(['#cf8e66', '#c88660', '#d4966e'], h(x >> 1, y, 28));
    const c = ch(['#b65a3c', '#ae5236', '#bc6240'], h(0, y >> 1, 29) * 0.7 + h(x >> 1, y, 30) * 0.3);
    return y === 9 ? hx('#94422a') : c;
  },
  /** paroi du canal : terre rouge taillée à la pelle, lits tassés, cailloux pris dedans */
  paroi: (x: number, y: number): RVB => {
    if (h(x >> 1, y >> 1, 33) > 0.92) return ch(['#d09c78', '#8a4631'], h(x, y, 34));
    const c = ch(['#aa5c3c', '#a25436', '#b26442', '#9a4e32'], h(x >> 2, y >> 1, 35) * 0.7 + h(x, y, 36) * 0.3);
    const k = y % 5 === 4 ? 0.82 : y < 2 ? 1.1 : 1;
    return [Math.min(255, c[0] * k), c[1] * k, c[2] * k];
  },
  /** fond du canal : terre humide plus sombre */
  fond: (x: number, y: number): RVB => {
    const r = h(x, y, 38);
    if (r > 0.97) return hx('#bc7a54');
    if (r < 0.04) return hx('#8a4a30');
    return ch(FOND, h(x >> 1, y >> 1, 37) * 0.7 + r * 0.3);
  },
  /** fond du canal marqué par les chenilles des pelleteuses */
  fondTraces: (x: number, y: number): RVB => {
    const r = h(x, y, 38);
    const c = ch(FOND, h(x >> 1, y >> 1, 37) * 0.7 + r * 0.3);
    return y >= 6 && y <= 8 ? (x % 4 === 0 ? [c[0] * 0.86, c[1] * 0.85, c[2] * 0.85] : [c[0] * 0.95, c[1] * 0.95, c[2] * 0.95]) : c;
  },
  /** fond du canal : flaque de boue luisante */
  fondBoue: (x: number, y: number): RVB => {
    const d = Math.hypot(x - 7.5 + (vnoise(y / 3, 1, 74) - 0.5) * 4, y - 7.5);
    if (d < 4.6) return d < 3 ? hx('#925436') : hx('#9e5e3c');
    return ch(FOND, h(x >> 1, y >> 1, 37) * 0.7 + h(x, y, 38) * 0.3);
  },
  /** sol damé du chantier et de la piste */
  dame,
  /** sol damé avec traces de pneus (le long de x de la texture) */
  dameTraces: (x: number, y: number): RVB => {
    const c = dame(x, y);
    return (y === 3 || y === 4 || y === 11 || y === 12) && h(x >> 1, y, 39) > 0.25 ? [c[0] * 0.86, c[1] * 0.84, c[2] * 0.82] : c;
  },
  asphalte,
  /** asphalte avec la ligne jaune de l'axe (le long de x de la texture) */
  asphalteLigne: (x: number, y: number): RVB => (y >= 6 && y <= 9 ? ch(['#e8bc3a', '#deb030', '#f0c646'], h(x, y, 43)) : asphalte(x, y)),
  /** accotement de gravier */
  gravier: (x: number, y: number): RVB => ch(['#b08c68', '#a27e5c', '#bc9a76', '#94704e', '#c4a480'], h(x, y, 44)),
  /** flanc de saguaro : côtes verticales, épines claires */
  cactus: (x: number, y: number): RVB => {
    if (x % 4 === 0) return y % 3 === 1 ? hx('#dfe4b8') : hx('#3c6a3a');
    return ch(['#5c9652', '#548c4a', '#64a25a'], h(x, y >> 2, 51) * 0.7 + h(x, y, 52) * 0.3);
  },
  /** dessus de saguaro */
  cactusHaut: (x: number, y: number): RVB => {
    const d = Math.max(Math.abs(x - 7.5), Math.abs(y - 7.5));
    return d < 2 ? hx('#e8e2a6') : (x + y) % 4 === 0 ? hx('#3c6a3a') : ch(['#68a65c', '#5c9652'], h(x, y, 53));
  },
  /** buisson sec : brindilles paille et olive, trous d'ombre */
  buisson: (x: number, y: number): RVB => {
    const r = h(x, y, 55);
    if (r < 0.07) return hx('#6a6238');
    if (r > 0.93) return hx('#c4b878');
    return ch(['#9c9458', '#928a50', '#a69e62', '#8a8448'], h(x, y >> 1, 54) * 0.7 + r * 0.3);
  },
  /** stipe de palmier : anneaux */
  stipe: (x: number, y: number): RVB => (y % 4 === 3 ? hx('#6c4e32') : ch(['#a07a4e', '#927044', '#ac8658'], h(x >> 1, y >> 2, 56) * 0.6 + h(x, y, 57) * 0.4)),
  /** palme : vert franc, nervures claires */
  palme: (x: number, y: number): RVB => {
    if (y === 7 || y === 8) return hx('#8cc864');
    if (x % 3 === 0) return hx('#2f7430');
    return ch(['#439440', '#3a8a38', '#4c9e48'], h(x, y, 58));
  },
  /** gazon arrosé de la rive aménagée */
  gazon: (x: number, y: number): RVB => {
    const r = h(x, y, 61);
    if (r > 0.95) return hx('#8ed066');
    if (r < 0.06) return hx('#3c8834');
    return ch(['#5cac48', '#54a442', '#64b450', '#58a846'], h(x >> 1, y, 62) * 0.6 + r * 0.4);
  },
  /** dalles claires de la promenade */
  dalle: (x: number, y: number): RVB => (x % 8 === 0 || y % 8 === 0 ? hx('#a8947a') : ch(['#dccbaa', '#d4c3a2', '#e2d2b2'], h(x >> 3, y >> 3, 63) * 0.6 + h(x, y, 64) * 0.4)),
  /** mur à colombages du « village anglais » */
  colombage: (x: number, y: number): RVB => {
    if (x < 2 || y < 2 || x === 8 || (x > 2 && x < 8 && x - 2 === 15 - y - 6) || (x > 8 && 15 - x === 15 - y - 6)) return hx('#5a3c26');
    return ch(['#eee2c6', '#e8dabc', '#f2e8ce'], h(x, y, 65));
  },
  /** toit de tuiles brun-rouge */
  tuiles: (x: number, y: number): RVB => (y % 4 === 3 ? hx('#6e2c20') : (x + (y >> 2) * 2) % 4 === 0 ? hx('#84382a') : ch(['#a44c36', '#983f2e', '#b05640'], h(x >> 2, y >> 2, 66))),
  /** granit gris du pont bouche-trou (joints en quinconce) */
  granit: (x: number, y: number): RVB => {
    const rang = y >> 3;
    if (y % 8 === 0 || (x + rang * 8) % 16 === 0) return hx('#77777a');
    return ch(['#aaaaa8', '#a0a09e', '#b4b4b2', '#a6a6a2'], h((x + rang * 8) >> 4, rang, 67) * 0.5 + h(x, y, 68) * 0.5);
  },
  /** blanc uni (la couleur vient des sommets) */
  blanc: (): RVB => [255, 255, 255],
  /** écume : blanc moucheté de bleu pâle */
  ecume: (x: number, y: number): RVB => (h(x >> 1, y >> 1, 94) > 0.8 ? hx('#bfe2fa') : h(x, y, 95) > 0.93 ? hx('#dceefc') : hx('#ffffff')),
  /** corps de la vague : bleu franc, filets clairs */
  eauBloc,
  /** vague coiffée d'écume (haut de la tuile blanc) */
  eauEcume: (x: number, y: number): RVB => (y < 3 + Math.floor(h(x >> 1, 0, 96) * 4) ? hx('#ffffff') : eauBloc(x, y)),
  /** laurier-rose en fleur (carte postale) */
  fleurs: (x: number, y: number): RVB => (h(x >> 1, y >> 1, 97) > 0.62 ? ch(['#f06a9a', '#ff8ab4', '#e85088'], h(x, y, 98)) : ch(['#3e8a3c', '#368034', '#489644'], h(x, y, 99))),
  /** déblais : terre retournée, mottes sombres */
  deblai: (x: number, y: number): RVB => {
    const g = h(x >> 1, y >> 1, 71);
    if (g > 0.8) return ch(['#8a4631', '#7c3e2a'], h(x, y, 72));
    if (g < 0.1) return hx('#c88058');
    return ch(['#a85a3c', '#a05236', '#b06242'], h(x, y, 73));
  },
};

export type Tuile = keyof typeof PEINTRES;
const ORDRE = Object.keys(PEINTRES) as Tuile[];

let atlas: THREE.CanvasTexture | null = null;
/** Atlas de l'Arizona (créé une fois par onglet de rendu). */
export function atlasArizona(): THREE.CanvasTexture {
  if (atlas) return atlas;
  const W = CASE * COLONNES, H = CASE * LIGNES;
  const toile = document.createElement('canvas');
  toile.width = W;
  toile.height = H;
  const ctx = toile.getContext('2d')!;
  const img = ctx.createImageData(W, H);
  ORDRE.forEach((nom, idx) => {
    const cx = (idx % COLONNES) * CASE, cy = Math.floor(idx / COLONNES) * CASE;
    const peint = PEINTRES[nom] as (x: number, y: number) => RVB;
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
