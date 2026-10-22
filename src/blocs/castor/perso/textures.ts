import * as THREE from 'three';
import { pixelTexture, rnd } from '../../kit/textures';

// Textures pixel du castor (dessinées en code, mises en cache : une texture par clé).
// Densité commune : 1 pixel ≈ 0,0375 bloc (taille 1), comme un « mob » en blocs.

const cache = new Map<string, THREE.CanvasTexture>();
const memo = (key: string, make: () => THREE.CanvasTexture): THREE.CanvasTexture => {
  let t = cache.get(key);
  if (!t) {
    t = make();
    cache.set(key, t);
  }
  return t;
};
const pick = (list: string[], t: number) => list[Math.min(list.length - 1, Math.floor(t * list.length))];

export const PAL = {
  fur: ['#7b4a27', '#73441f', '#83502b', '#6c4020', '#8a5630'],
  furDark: ['#5a361a', '#603a1c', '#52311a'],
  furHi: '#9a6438',
  belly: ['#b88758', '#c39262', '#ad7c4e', '#c99c6c'],
  muzzle: ['#e6c9a0', '#ecd2ab', '#dfc096'],
  lid: '#5a3519',
  brow: '#1c0f08',
  line: '#170c06',
  sclera: '#f4eee2',
  pupil: '#1a100c',
  glint: '#ffffff',
  blush: '#c8735a',
  nose: '#26170f',
  noseHi: '#6a4a3e',
  mouthIn: '#7a2a22',
  teeth: ['#f6a845', '#e8892a', '#c96f1c'],
  tail: ['#544538', '#5b4b3d', '#4c3e33'],
  tailLine: '#2a201a',
  tailHi: '#6e5c4c',
  paw: ['#3e2818', '#46301d', '#36231a'],
  claw: '#d9c7a8',
  ear: '#4a2c16',
  earIn: '#2e1a0e',
  bark: ['#4a321c', '#5a3d22', '#6b4a2a', '#3f2a17'],
  wood: ['#d9b47a', '#c9a46a', '#a57f4a'],
};

// ——— Variante « geronimo » (vidéo 3) : le vieux castor. Pelage grisonnant un ton plus clair, poils blancs,
// museau blanchi. Sans variante (ou 'normal'), les textures et leurs clés de cache sont celles d'origine.
export type Variante = 'normal' | 'geronimo';
const vk = (v?: Variante) => (v === 'geronimo' ? ':geronimo' : '');
const POIL_BLANC = ['#d9d3c8', '#cfc8bc', '#e4dfd6'];
const vieuxCache = new Map<string, string>();
/** Grisonne et éclaircit une couleur de pelage (les bruns deviennent gris-beige, les crèmes blanchissent). */
export function vieillir(c: string): string {
  let o = vieuxCache.get(c);
  if (!o) {
    const r = parseInt(c.slice(1, 3), 16), g = parseInt(c.slice(3, 5), 16), b = parseInt(c.slice(5, 7), 16);
    const l = 0.3 * r + 0.59 * g + 0.11 * b;
    const k = 0.62, clair = l > 125 ? 1.1 : 1.2;
    const m = (v: number, gris: number) => Math.max(0, Math.min(255, Math.round((v * (1 - k) + gris * k) * clair)));
    o = '#' + [m(r, l * 1.04), m(g, l), m(b, l * 0.97)].map((v) => v.toString(16).padStart(2, '0')).join('');
    vieuxCache.set(c, o);
  }
  return o;
}
type Peint = (x: number, y: number) => string | null;
/** Applique la variante à une fonction de dessin : poils blancs épars dans le pelage sombre (poivre et sel). */
const selon = (v: Variante | undefined, key: string, fn: Peint, poils = 0.94): Peint =>
  v !== 'geronimo'
    ? fn
    : (x, y) => {
        const c = fn(x, y);
        if (!c) return c;
        const sombre = parseInt(c.slice(1, 3), 16) < 150;
        if (sombre && rnd(key + 'vieux', x, y) > poils) return pick(POIL_BLANC, rnd(key + 'vb', x, y));
        return vieillir(c);
      };

/** Fourrure brune : variations pixel + mèches sombres ; ventre clair sur les `belly` rangées du bas. */
export function furTex(key: string, w: number, h: number, opts: { belly?: number; chest?: boolean; light?: boolean } = {}, v?: Variante) {
  return memo(`fur:${key}:${w}x${h}:${opts.belly ?? 0}:${opts.chest ? 1 : 0}:${opts.light ? 1 : 0}${vk(v)}`, () =>
    pixelTexture(w, h, selon(v, key, (x, y) => {
      const r = rnd(key, x, y);
      const fromBottom = h - 1 - y;
      const edge = (opts.belly ?? 0) - 0.5 + rnd(key + 'e', x, 0) * 1.2;
      if (opts.light || fromBottom < edge) return pick(PAL.belly, rnd(key + 'b', x, y));
      if (opts.chest) {
        const cx = Math.abs(x - (w - 1) / 2) / (w / 2);
        if (cx < 0.55 && y > h * 0.25) return pick(PAL.belly, rnd(key + 'c', x, y));
      }
      // mèches verticales sombres (continuité d'un pixel à l'autre)
      if (rnd(key + 's', x, Math.floor(y / 3)) > 0.86) return pick(PAL.furDark, r);
      if (r > 0.95) return PAL.furHi;
      return pick(PAL.fur, rnd(key + 'f', x, y));
    })),
  );
}

/** Joues : fourrure avec la partie basse plus claire (côtés de la tête). */
export function cheekTex(key: string, w: number, h: number, v?: Variante) {
  return memo(`cheek:${key}${vk(v)}`, () =>
    pixelTexture(w, h, selon(v, key, (x, y) => {
      if (y >= h - 4 + (rnd(key, x, 0) > 0.6 ? 1 : 0)) return pick(PAL.belly, rnd(key + 'b', x, y));
      if (rnd(key + 's', x, Math.floor(y / 3)) > 0.87) return pick(PAL.furDark, rnd(key, x, y));
      return pick(PAL.fur, rnd(key + 'f', x, y));
    })),
  );
}

export type Expr =
  | 'neutre' | 'effort' | 'serre' | 'content' | 'fier' | 'clin' | 'surpris' | 'perplexe' | 'dort'
  // ajoutées pour la vidéo 3 (castors parachutés)
  | 'affole' // yeux ronds agrandis, pupilles minuscules, sourcils en accent circonflexe
  | 'chaud' // surchauffe : paupières tombantes, sourcils tristes, joues écarlates
  | 'sonne' // un peu sonné : pupilles désaccordées, sourcils dépareillés
  | 'blase' // paupières mi-closes sous des sourcils bas et plats
  | 'resigne' // totalement résigné : il ne reste qu'une fente, sourcils tombants
  | 'toise' // blasé, un sourcil levé (« quoi ? »)
  | 'serein'; // calme et fier : paupières légères, sourcils en arc, joues roses
export type Bouche = 'neutre' | 'sourire' | 'serre' | 'ouvert' | 'grandSourire' | 'moue' | 'pince' | 'langue' | 'cri';

/** État des paupières : 0 ouvert, 1 mi-clos, 2 fermé. */
export type Paupiere = 0 | 1 | 2;

// Visage : face avant de la tête, 16 × 12 pixels. Le museau (boîte en relief) couvre x 4..11, rangées 8..11.
export const FACE_W = 16;
export const FACE_H = 12;
const EYE_L = 2; // œil gauche à l'écran (côté −X du perso)
const EYE_R = 10;
const EYE_Y = 4;

type Px = Map<number, string>;
const put = (m: Px, x: number, y: number, c: string) => m.set(y * FACE_W + x, c);

type Oeil = 'ouvert' | 'mi' | 'ferme' | 'heureux' | 'serre' | 'plisse' | 'fier' | 'grand' | 'dort' | 'affole' | 'sonne' | 'lourd';
function drawEye(m: Px, ex: number, kind: Oeil, gx: number, gy: number, mirror: boolean, LID: string = PAL.lid) {
  const area = (fn: (x: number, y: number) => void) => {
    for (let y = EYE_Y; y < EYE_Y + 4; y++) for (let x = ex; x < ex + 4; x++) fn(x, y);
  };
  // grosse pupille 3 px de large sur toute la hauteur visible, une bande de blanc du côté opposé au regard,
  // reflet à l'intérieur de la pupille (jamais collé au blanc).
  const pupil = (top: number) => {
    const px = gx < 0 ? ex : gx > 0 ? ex + 1 : mirror ? ex : ex + 1;
    for (let y = top; y < EYE_Y + 4; y++) for (let x = px; x < px + 3; x++) put(m, x, y, PAL.pupil);
    put(m, px + 1, Math.min(EYE_Y + 3, top + (top === EYE_Y ? 1 : 0)), PAL.glint);
  };
  switch (kind) {
    case 'ouvert':
      area((x, y) => put(m, x, y, gy < 0 && y === EYE_Y ? LID : PAL.sclera));
      pupil(gy < 0 ? EYE_Y + 1 : EYE_Y);
      break;
    case 'grand':
      area((x, y) => put(m, x, y, PAL.sclera));
      for (const [x, y] of [[1, 1], [2, 1], [1, 2], [2, 2]]) put(m, ex + x + (gx > 0 ? 1 : gx < 0 ? -1 : 0), EYE_Y + y - (gy > 0 ? 1 : 0), PAL.pupil);
      break;
    case 'mi':
    case 'fier':
    case 'plisse': {
      const lidRows = kind === 'fier' ? 1 : 2;
      area((x, y) => put(m, x, y, y < EYE_Y + lidRows ? LID : PAL.sclera));
      for (let x = ex; x < ex + 4; x++) put(m, x, EYE_Y + lidRows - 1, PAL.line);
      pupil(EYE_Y + lidRows);
      break;
    }
    case 'affole': {
      // œil rond agrandi d'une rangée vers le haut, pupille 2 × 2 perdue dans le blanc (elle tressaute avec gx, gy)
      for (let y = EYE_Y - 1; y < EYE_Y + 4; y++) for (let x = ex; x < ex + 4; x++) put(m, x, y, PAL.sclera);
      const px = ex + 1 + (gx > 0 ? 1 : gx < 0 ? -1 : 0), py = EYE_Y + 1 - (gy > 0 ? 1 : 0) + (gy < 0 ? 1 : 0);
      for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) put(m, px + dx, py + dy, PAL.pupil);
      break;
    }
    case 'sonne': {
      // pupilles désaccordées : l'une en haut, l'autre en bas
      area((x, y) => put(m, x, y, PAL.sclera));
      const px = mirror ? ex + 2 : ex, py = mirror ? EYE_Y + 2 : EYE_Y;
      for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) put(m, px + dx, py + dy, PAL.pupil);
      break;
    }
    case 'lourd':
      // paupière presque fermée : trois rangées de paupière, une fente où l'on devine la pupille
      area((x, y) => put(m, x, y, y < EYE_Y + 3 ? LID : PAL.sclera));
      for (let x = ex; x < ex + 4; x++) put(m, x, EYE_Y + 2, PAL.line);
      put(m, ex + 1, EYE_Y + 3, PAL.pupil);
      put(m, ex + 2, EYE_Y + 3, PAL.pupil);
      break;
    case 'ferme':
      for (let x = ex; x < ex + 4; x++) put(m, x, EYE_Y + 2, PAL.line);
      put(m, mirror ? ex + 3 : ex, EYE_Y + 3, PAL.line);
      break;
    case 'dort':
      // paupières closes et détendues : petit « U » bas
      put(m, ex, EYE_Y + 2, PAL.line);
      put(m, ex + 1, EYE_Y + 3, PAL.line);
      put(m, ex + 2, EYE_Y + 3, PAL.line);
      put(m, ex + 3, EYE_Y + 2, PAL.line);
      break;
    case 'heureux':
      put(m, ex, EYE_Y + 2, PAL.line);
      put(m, ex + 1, EYE_Y + 1, PAL.line);
      put(m, ex + 2, EYE_Y + 1, PAL.line);
      put(m, ex + 3, EYE_Y + 2, PAL.line);
      break;
    case 'serre':
      // « > <  » : yeux plissés très fort
      if (!mirror) {
        put(m, ex, EYE_Y, PAL.line);
        put(m, ex + 1, EYE_Y + 1, PAL.line);
        put(m, ex + 2, EYE_Y + 1, PAL.line);
        put(m, ex + 3, EYE_Y + 2, PAL.line);
        put(m, ex, EYE_Y + 3, PAL.line);
        put(m, ex + 1, EYE_Y + 2, PAL.line);
      } else {
        put(m, ex + 3, EYE_Y, PAL.line);
        put(m, ex + 2, EYE_Y + 1, PAL.line);
        put(m, ex + 1, EYE_Y + 1, PAL.line);
        put(m, ex, EYE_Y + 2, PAL.line);
        put(m, ex + 3, EYE_Y + 3, PAL.line);
        put(m, ex + 2, EYE_Y + 2, PAL.line);
      }
      break;
  }
}

export type Sourcil = 'plat' | 'haut' | 'fache' | 'arc' | 'bas' | 'triste' | 'tresHaut';
/** Sourcil d'une expression, pour un œil ('g' = côté −X du perso, à gauche de l'écran vu de face). */
export function sourcilDe(expr: Expr, side: 'g' | 'd'): Sourcil {
  switch (expr) {
    case 'effort':
    case 'serre':
      return 'fache';
    case 'content':
      return 'arc';
    case 'surpris':
      return 'haut';
    case 'fier':
      return side === 'g' ? 'haut' : 'plat';
    case 'clin':
      return side === 'd' ? 'bas' : 'haut';
    case 'perplexe':
      return side === 'g' ? 'haut' : 'bas';
    case 'affole':
      return 'tresHaut';
    case 'chaud':
    case 'resigne':
      return 'triste';
    case 'sonne':
      return side === 'g' ? 'haut' : 'bas';
    case 'blase':
      return 'bas';
    case 'toise':
      return side === 'g' ? 'haut' : 'bas';
    case 'serein':
      return 'arc';
    default:
      return 'plat';
  }
}
function drawBrow(m: Px, ex: number, kind: Sourcil, mirror: boolean) {
  // mirror = œil de droite à l'écran ; « intérieur » = vers le centre du visage
  const inner = (i: number) => (mirror ? ex + i : ex + 3 - i); // i = 0 → pixel le plus intérieur
  switch (kind) {
    case 'plat':
      for (let i = 0; i < 4; i++) put(m, ex + i, 2, PAL.brow);
      break;
    case 'haut':
      for (let i = 0; i < 4; i++) put(m, ex + i, 1, PAL.brow);
      break;
    case 'bas':
      for (let i = 0; i < 4; i++) put(m, ex + i, 3, PAL.brow);
      break;
    case 'fache':
      put(m, inner(0), 3, PAL.brow);
      put(m, inner(1), 3, PAL.brow);
      put(m, inner(2), 2, PAL.brow);
      put(m, inner(3), 2, PAL.brow);
      break;
    case 'arc':
      put(m, ex, 2, PAL.brow);
      put(m, ex + 1, 1, PAL.brow);
      put(m, ex + 2, 1, PAL.brow);
      put(m, ex + 3, 2, PAL.brow);
      break;
    case 'triste':
      // l'intérieur remonte, l'extérieur tombe
      put(m, inner(0), 2, PAL.brow);
      put(m, inner(1), 2, PAL.brow);
      put(m, inner(2), 3, PAL.brow);
      put(m, inner(3), 3, PAL.brow);
      break;
    case 'tresHaut':
      // accent circonflexe très haut sur le front (peur)
      put(m, inner(0), 0, PAL.brow);
      put(m, inner(1), 0, PAL.brow);
      put(m, inner(2), 1, PAL.brow);
      put(m, inner(3), 1, PAL.brow);
      break;
  }
}

/**
 * Visage (face avant de la tête).
 * gx : −1 regarde vers −X du perso (gauche de l'écran vu de face), +1 vers +X ; gy : +1 en haut, −1 en bas.
 */
export function faceTex(expr: Expr, paupiere: Paupiere, gx: number, gy: number, v?: Variante) {
  return memo(`face:${expr}:${paupiere}:${gx}:${gy}${vk(v)}`, () => {
    const m: Px = new Map();
    const vieux = v === 'geronimo';
    // le visage est vu de face : +X du perso est à DROITE de l'écran (u croissant)
    const eyeKind0 = (side: 'g' | 'd'): Oeil => {
      if (paupiere === 2) return 'ferme';
      switch (expr) {
        case 'affole':
          return 'affole';
        case 'sonne':
          return paupiere === 1 ? 'mi' : 'sonne';
        case 'chaud':
        case 'blase':
        case 'toise':
          return paupiere === 1 ? 'lourd' : 'mi';
        case 'resigne':
          return 'lourd';
        case 'serein':
          return paupiere === 1 ? 'plisse' : 'fier';
        case 'content':
          return 'heureux';
        case 'serre':
          return 'serre';
        case 'effort':
          return 'plisse';
        case 'fier':
          return paupiere === 1 ? 'plisse' : 'fier';
        case 'clin':
          return side === 'd' ? 'heureux' : 'fier';
        case 'surpris':
          return 'grand';
        case 'dort':
          return 'dort';
        case 'perplexe':
          // un œil grand ouvert (sourcil levé), l'autre mi-clos (sourcil bas) : « hein ? »
          return side === 'g' ? 'ouvert' : 'mi';
        default:
          return paupiere === 1 ? 'mi' : 'ouvert';
      }
    };
    // le vieux castor a les paupières un peu lourdes : l'œil grand ouvert garde une rangée de paupière
    const eyeKind = (side: 'g' | 'd'): Oeil => {
      const k = eyeKind0(side);
      return vieux && k === 'ouvert' ? 'fier' : k;
    };
    const LID = vieux ? '#75695f' : PAL.lid;
    drawEye(m, EYE_L, eyeKind('g'), gx, gy, false, LID);
    drawEye(m, EYE_R, eyeKind('d'), gx, gy, true, LID);
    // les sourcils du vieux castor sont en relief (blancs, broussailleux) : voir Castor.tsx
    if (!vieux) {
      drawBrow(m, EYE_L, sourcilDe(expr, 'g'), false);
      drawBrow(m, EYE_R, sourcilDe(expr, 'd'), true);
    }
    if (expr === 'content' || expr === 'fier' || expr === 'clin' || expr === 'serein') {
      for (const x of [1, 2, 13, 14]) put(m, x, 8, PAL.blush);
    }
    if (expr === 'chaud') {
      // coup de chaud : les joues écarlates
      for (const x of [0, 1, 2, 3, 12, 13, 14, 15]) for (const y of [8, 9]) put(m, x, y, (x + y) % 2 ? '#d9604a' : '#e2705a');
    }
    if (vieux) {
      // poches sous les yeux
      for (const ex of [EYE_L, EYE_R]) for (let x = ex; x < ex + 4; x++) if (!m.has(8 * FACE_W + x)) put(m, x, 8, x === ex || x === ex + 3 ? '#a2978b' : '#8d8177');
    }
    return pixelTexture(FACE_W, FACE_H, (x, y) => {
      const c = m.get(y * FACE_W + x);
      if (c) return c;
      if (vieux) {
        // museau et joues blanchis, front gris semé de poils blancs
        if (y >= 8) return x < 4 || x > 11 ? pick(['#cfc6b8', '#c6bcad', '#d6cec1'], rnd('vmz', x, y)) : pick(['#f1ece3', '#e8e2d8', '#f6f2ea'], rnd('vmz', x, y));
        if (rnd('vfront', x, y) > 0.9) return pick(POIL_BLANC, rnd('vfb', x, y));
        return vieillir(pick(['#8a5530', '#83502b', '#8f5a33'], rnd('face', x, y)));
      }
      // joues claires sous les yeux, front plus foncé
      if (y >= 8 && (x < 4 || x > 11)) return pick(PAL.belly, rnd('joue', x, y));
      if (y >= 8) return pick(PAL.muzzle, rnd('mz', x, y));
      // fourrure du visage volontairement calme (pas de mèches sombres qui brouilleraient les traits)
      if (y === 0 && rnd('front', x, y) > 0.6) return '#6c4020';
      return pick(['#8a5530', '#83502b', '#8f5a33'], rnd('face', x, y));
    });
  });
}

/** Avant du museau, 8 × 4 : truffe + bouche. */
export function museauTex(bouche: Bouche, v?: Variante) {
  return memo(`museau:${bouche}${vk(v)}`, () => {
    const rose = new Set<number>();
    const dark = new Set<number>();
    const red = new Set<number>();
    const d = (x: number, y: number) => dark.add(y * 8 + x);
    // truffe
    for (let x = 2; x <= 5; x++) d(x, 0);
    d(3, 1);
    d(4, 1);
    switch (bouche) {
      case 'neutre':
        d(3, 3);
        d(4, 3);
        break;
      case 'sourire':
        d(1, 2);
        d(6, 2);
        for (let x = 2; x <= 5; x++) d(x, 3);
        break;
      case 'serre':
        for (let x = 1; x <= 6; x++) d(x, 3);
        break;
      case 'grandSourire':
        // grand sourire fier : coins relevés jusqu'aux joues, bouche entrouverte au-dessus des dents
        d(0, 1);
        d(7, 1);
        d(1, 2);
        d(6, 2);
        for (let x = 2; x <= 5; x++) red.add(2 * 8 + x);
        for (let x = 2; x <= 5; x++) d(x, 3);
        break;
      case 'moue':
        // moue de travers (perplexe)
        d(2, 3);
        d(3, 3);
        d(4, 2);
        d(5, 2);
        break;
      case 'pince':
        // bouche pincée, coins qui tombent (blasé)
        for (let x = 2; x <= 5; x++) d(x, 2);
        d(1, 3);
        d(6, 3);
        break;
      case 'cri':
        // grande bouche ouverte d'un bord à l'autre
        // (plus large en bas qu'en haut, coins tombants : un cri, pas un rire)
        for (let x = 2; x <= 5; x++) red.add(2 * 8 + x);
        for (let x = 1; x <= 6; x++) red.add(3 * 8 + x);
        d(1, 2);
        d(6, 2);
        d(0, 3);
        d(7, 3);
        break;
      case 'langue':
        // bouche ouverte, la langue sort (la langue qui pend est un pavé en relief : voir Castor.tsx)
        for (let x = 2; x <= 5; x++) for (const y of [2, 3]) red.add(y * 8 + x);
        d(1, 2);
        d(6, 2);
        for (let x = 4; x <= 5; x++) rose.add(3 * 8 + x);
        break;
      case 'ouvert':
        d(2, 2);
        d(5, 2);
        d(2, 3);
        d(5, 3);
        red.add(3 * 8 + 3);
        red.add(3 * 8 + 4);
        red.add(2 * 8 + 3);
        red.add(2 * 8 + 4);
        break;
    }
    return pixelTexture(8, 4, (x, y) => {
      const k = y * 8 + x;
      if (y === 0 && x === 3) return PAL.noseHi;
      if (rose.has(k)) return LANGUE[0];
      if (red.has(k)) return PAL.mouthIn;
      if (dark.has(k)) return y <= 1 ? PAL.nose : PAL.line;
      if (v === 'geronimo') return (x === 0 || x === 7) && y === 1 ? '#bdb3a6' : pick(['#f4f0e8', '#ebe5db', '#f8f5ee'], rnd('muz', x, y));
      if ((x === 0 || x === 7) && y === 1) return '#a07a56';
      return pick(PAL.muzzle, rnd('muz', x, y));
    });
  });
}

/** Langue : rose, plus sombre au bord. */
export const LANGUE = ['#f08a94', '#d96a78', '#f6a3aa'];
export const museauCote = (v?: Variante) =>
  v === 'geronimo'
    ? memo('museauCote:geronimo', () => pixelTexture(4, 4, (x, y) => (x === 1 && y === 1 ? '#bdb3a6' : pick(['#f4f0e8', '#ebe5db', '#f8f5ee'], rnd('muzc', x, y)))))
    : memo('museauCote', () => pixelTexture(4, 4, (x, y) => (x === 1 && y === 1 ? '#a07a56' : pick(PAL.muzzle, rnd('muzc', x, y)))));

/** Dent orange (2 × 4) : reflet à gauche, ombre en bas. */
export const dentTex = () =>
  memo('dent', () => pixelTexture(2, 4, (x, y) => (y === 3 ? PAL.teeth[2] : x === 0 && y < 2 ? PAL.teeth[0] : PAL.teeth[1])));

/** Queue plate écailleuse : quadrillage en losanges sombres. */
export const queueTex = (w: number, h: number) =>
  memo(`queue:${w}x${h}`, () =>
    pixelTexture(w, h, (x, y) => {
      const a = (x + y) % 3 === 0, b = (((x - y) % 3) + 3) % 3 === 0;
      if (a || b) return a && b ? '#1a1411' : PAL.tailLine;
      if (rnd('qh', x, y) > 0.8) return PAL.tailHi;
      return pick(PAL.tail, rnd('q', x, y));
    }),
  );
export const queueBordTex = () => memo('queueBord', () => pixelTexture(8, 2, (x, y) => (rnd('qb', x, y) > 0.5 ? PAL.tailLine : PAL.tail[1])));

export const oreilleTex = (dedans: boolean, v?: Variante) =>
  memo(`oreille:${dedans}${vk(v)}`, () => pixelTexture(3, 2, selon(v, 'oreille', (x, y) => (dedans && x === 1 && y === 1 ? PAL.earIn : PAL.ear), 2)));

/** Patte : fourrure foncée, dessous avec griffes claires. */
export const patteTex = (w: number, h: number, v?: Variante) =>
  memo(`patte:${w}x${h}${vk(v)}`, () => pixelTexture(w, h, selon(v, 'patte', (x, y) => (rnd('pt', x, Math.floor(y / 2)) > 0.8 ? PAL.furDark[0] : pick(PAL.paw, rnd('pt2', x, y))), 0.9)));
export const piedTex = (w: number, h: number) =>
  memo(`pied:${w}x${h}`, () => pixelTexture(w, h, (x, y) => (y === h - 1 && x % 2 === 0 ? PAL.claw : pick(PAL.paw, rnd('pd', x, y)))));
export const piedDessusTex = (w: number, h: number) =>
  memo(`piedDessus:${w}x${h}`, () => pixelTexture(w, h, (x, y) => (y >= h - 1 && x % 2 === 0 ? PAL.claw : x % 2 === 1 && y > 1 ? PAL.paw[2] : pick(PAL.paw, rnd('pdd', x, y)))));

/** Écorce de la bûche : rainures dans le sens de la longueur (u = longueur). */
export const ecorceTex = () =>
  memo('ecorce', () =>
    pixelTexture(16, 5, (x, y) => {
      const groove = rnd('ec', 0, y) * 0.7 + rnd('ec2', Math.floor(x / 3), y) * 0.3;
      if (rnd('ecn', x, y) > 0.94) return '#2c1d10';
      return pick(PAL.bark, groove);
    }),
  );
/** Bout de la bûche : cernes concentriques et écorce autour. */
export const boutTex = () =>
  memo('bout', () =>
    pixelTexture(6, 6, (x, y) => {
      const r = Math.max(Math.abs(x - 2.5), Math.abs(y - 2.5));
      if (r > 2) return pick(PAL.bark, rnd('bt', x, y));
      if (r > 1) return PAL.wood[0];
      if (r > 0.6) return PAL.wood[2];
      return x === 2 && y === 3 ? '#6b4a2a' : PAL.wood[1];
    }),
  );

/** Petite étincelle en croix (fond transparent). */
export const etincelleTex = () =>
  memo('etincelle', () =>
    pixelTexture(7, 7, (x, y) => {
      const dx = Math.abs(x - 3), dy = Math.abs(y - 3);
      if (dx === 0 && dy === 0) return '#ffffff';
      if ((dx === 0 && dy <= 3) || (dy === 0 && dx <= 3)) return dx + dy <= 1 ? '#ffffff' : '#fff1b0';
      if (dx === 1 && dy === 1) return '#ffe680';
      return null;
    }),
  );

/**
 * Incisive « durcie au fer » (4 × 9 px) avec un reflet en diagonale qui balaie les deux dents.
 * cote : 0 = dent de gauche à l'écran (−X du perso), 1 = dent de droite ; k : position du reflet
 * (en pixels sur la largeur totale des deux dents, −4 … 12 ; null = pas de reflet).
 * emissif : texture d'émission (noire sauf le reflet) pour que la bande brille dans le halo.
 */
export function dentFerTex(cote: 0 | 1, k: number | null, emissif = false) {
  return memo(`dentFer:${cote}:${k}:${emissif ? 1 : 0}`, () =>
    pixelTexture(4, 9, (x, y) => {
      const gx = cote * 4 + x;
      const d = k === null ? 99 : Math.abs(gx - (k - (8 - y) * 0.5));
      if (emissif) return d < 0.8 ? '#fff4c8' : d < 1.6 ? '#7a5a20' : '#000000';
      if (d < 0.8) return '#fff4c8';
      if (d < 1.6) return '#ffd27a';
      // orange profond, bord clair à gauche, liseré sombre en bas et dans l'interstice
      if (y === 8) return PAL.teeth[2];
      if ((cote === 0 && x === 3) || (cote === 1 && x === 0)) return '#b9621a';
      if (x === (cote === 0 ? 0 : 1) && y < 5) return PAL.teeth[0];
      return y < 2 ? '#f09a38' : PAL.teeth[1];
    }),
  );
}
