import * as THREE from 'three';
import { pixelTexture, rnd } from '../../kit/textures';
import type { BoxSkin } from '../../kit/rig';
import type { StyleDring, Tons } from './palette';

// Textures pixel de Dring (dessinées en code, une texture par clé, mises en cache).
// Densité unique : 1 pixel de texture = U bloc. Tout le personnage est mesuré en pixels.

/** Taille d'un pixel de texture, en blocs. */
export const U = 1 / 16;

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
const cleTons = (t: Tons) => `${t.base.join('')}${t.clair}${t.sombre}`;

/**
 * Matière peinte : petites variations de ton d'un pixel à l'autre.
 * `haut` : rangée du haut éclaircie (arête qui accroche la lumière) ; `bas` : rangée du bas assombrie.
 */
export function matiere(key: string, w: number, h: number, tons: Tons, haut = true, bas = haut): THREE.CanvasTexture {
  return memo(`m:${key}:${w}x${h}:${cleTons(tons)}:${haut ? 1 : 0}${bas ? 1 : 0}`, () =>
    pixelTexture(w, h, (x, y) => {
      if (haut && h >= 3 && y === 0 && rnd(key + 'h', x, 0) > 0.25) return tons.clair;
      if (bas && h >= 2 && y === h - 1) return tons.sombre;
      return pick(tons.base, rnd(key, x, y));
    }),
  );
}

/** Habille un pavé de w × h × d pixels : une texture par face, à la bonne densité. */
export function boite(key: string, w: number, h: number, d: number, tons: Tons, haut = true, bas = haut): BoxSkin {
  return {
    px: matiere(key + 'c', d, h, tons, haut, bas),
    nx: matiere(key + 'c2', d, h, tons, haut, bas),
    py: matiere(key + 'h', w, d, tons, false),
    ny: matiere(key + 'b', w, d, { ...tons, base: [tons.sombre] }, false),
    pz: matiere(key + 'f', w, h, tons, haut, bas),
    nz: matiere(key + 'd', w, h, tons, haut, bas),
  };
}

// ——————————————————————————————————————————————————————————————————————————
// Visage : cadran de 12 × 12 pixels aux coins rognés. Les expressions = un changement de texture.
// ——————————————————————————————————————————————————————————————————————————

export type Expression = 'neutre' | 'curieux' | 'clin' | 'surpris' | 'content' | 'inquiet';
/** Paupières : 0 ouvert, 1 mi-clos, 2 fermé. */
export type Paupieres = 0 | 1 | 2;
/** Bouche du narrateur : 0 = celle de l'expression, 1 = fermée, 2 = mi-ouverte, 3 = ouverte. */
export type Bouche = 0 | 1 | 2 | 3;

export const CADRAN = 12;
/** Le cadran est « rond » en pixels : 3 pixels rognés dans chaque coin. */
export const horsCadran = (x: number, y: number) => {
  const a = Math.min(x, CADRAN - 1 - x), b = Math.min(y, CADRAN - 1 - y);
  return a + b < 2;
};

type Dessin = Map<string, string>;
const k = (x: number, y: number) => `${x},${y}`;
const rect = (d: Dessin, x0: number, y0: number, w: number, h: number, c: string) => {
  for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) d.set(k(x, y), c);
};
const points = (d: Dessin, pts: [number, number][], c: string) => pts.forEach(([x, y]) => d.set(k(x, y), c));

/** Un œil plein (bloc sombre + reflet). x0 = colonne de gauche, bas = dernière rangée. */
function oeil(d: Dessin, s: StyleDring, x0: number, bas: number, haut: number, paup: Paupieres, reflets = 1) {
  if (paup === 2) {
    rect(d, x0, bas - 1, 3, 1, s.trait);
    return;
  }
  const h = paup === 1 ? Math.max(2, Math.ceil(haut / 2)) : haut;
  rect(d, x0, bas - h + 1, 3, h, s.trait);
  if (paup === 0) {
    d.set(k(x0, bas - h + 1), s.reflet);
    if (reflets > 1) d.set(k(x0 + 1, bas - h + 1), s.reflet);
  }
}

/** Œil fermé « heureux » : petit chevron plein. */
function oeilRieur(d: Dessin, s: StyleDring, x0: number, bas: number) {
  points(d, [[x0, bas - 2], [x0 + 1, bas - 2], [x0 + 2, bas - 2], [x0, bas - 1], [x0 + 2, bas - 1]], s.trait);
}

function dessinVisage(s: StyleDring, expr: Expression, paup: Paupieres, gx: number, gy: number, bouche: Bouche): Dessin {
  const d: Dessin = new Map();
  // joues (éteintes quand il est inquiet)
  if (expr !== 'inquiet') points(d, [[1, 8], [2, 8], [9, 8], [10, 8]], s.joue);
  const G = 2 + gx, D = 7 + gx; // colonnes de gauche des deux yeux
  const bas = 6 + gy;
  // la bouche de l'expression (remplacée plus bas si le narrateur parle)
  let bouchePropre: () => void = () => undefined;
  switch (expr) {
    case 'neutre':
      oeil(d, s, G, bas, 4, paup);
      oeil(d, s, D, bas, 4, paup);
      bouchePropre = () => points(d, [[4, 8], [5, 9], [6, 9], [7, 8]], s.trait); // sourire
      break;
    case 'curieux':
      // un grand œil et un plus petit, regard de côté, petite bouche ronde décalée
      oeil(d, s, G, bas, 5, paup, 2);
      oeil(d, s, D, bas, 3, paup);
      bouchePropre = () => rect(d, 6, 8, 2, 2, s.trait);
      break;
    case 'clin':
      oeil(d, s, G, bas, 4, paup);
      oeilRieur(d, s, D, bas);
      bouchePropre = () => {
        rect(d, 4, 8, 4, 1, s.trait); // grand sourire ouvert
        points(d, [[5, 9], [6, 9]], s.langue);
      };
      break;
    case 'surpris':
      oeil(d, s, G, bas, 5, paup, 2);
      oeil(d, s, D, bas, 5, paup, 2);
      bouchePropre = () => rect(d, 5, 8, 2, 3, s.trait); // bouche en O
      break;
    case 'content':
      oeilRieur(d, s, G, bas);
      oeilRieur(d, s, D, bas);
      bouchePropre = () => {
        rect(d, 4, 8, 4, 1, s.trait);
        points(d, [[5, 9], [6, 9]], s.langue);
      };
      break;
    case 'inquiet': {
      // sujets graves : petits yeux, sourcils qui remontent vers le milieu, bouche plate, pas de joues
      const h = paup === 2 ? 1 : 2;
      rect(d, G + 1, bas - h + 1, 2, h, s.trait);
      rect(d, D, bas - h + 1, 2, h, s.trait);
      points(d, [[G, 3 + gy], [G + 1, 3 + gy], [G + 2, 2 + gy], [D + 2, 3 + gy], [D + 1, 3 + gy], [D, 2 + gy]], s.trait);
      bouchePropre = () => rect(d, 4, 9, 3, 1, s.trait);
      break;
    }
  }
  if (bouche === 0) bouchePropre();
  else if (bouche === 1) rect(d, 5, 9, 2, 1, s.trait);
  else if (bouche === 2) rect(d, 5, 8, 2, 1, s.trait), points(d, [[4, 8], [7, 8]], s.trait);
  else {
    rect(d, 5, 8, 2, 2, s.trait);
    points(d, [[4, 8], [7, 8]], s.trait);
  }
  return d;
}

/** Une des trois plaques croisées du cadran : partie [x0, y0, w, h] du visage 12 × 12. */
export type Plaque = [x0: number, y0: number, w: number, h: number];
export const PLAQUES: Plaque[] = [
  [0, 2, 12, 8],
  [1, 1, 10, 10],
  [2, 0, 8, 12],
];

/** Texture d'une plaque du cadran pour une expression, des paupières, un regard (−1, 0, 1) et une bouche. */
export function visageTex(s: StyleDring, expr: Expression, paup: Paupieres = 0, gx = 0, gy = 0, bouche: Bouche = 0, plaque: Plaque = [0, 0, CADRAN, CADRAN]): THREE.CanvasTexture {
  const [x0, y0, w, h] = plaque;
  const key = `v:${cleTons(s.cadran)}${s.trait}${s.joue}:${expr}:${paup}:${gx}:${gy}:${bouche}:${plaque.join(',')}`;
  return memo(key, () => {
    const d = dessinVisage(s, expr, paup, gx, gy, bouche);
    return pixelTexture(w, h, (x, y) => d.get(k(x + x0, y + y0)) ?? pick(s.cadran.base, rnd('cadran', x + x0, y + y0)));
  });
}

/** Le même visage en données (pour le filigrane et les icônes 2D) : couleur par pixel, null = cadran. */
export function visagePixels(s: StyleDring, expr: Expression, paup: Paupieres = 0, gx = 0, gy = 0, bouche: Bouche = 0): (string | null)[][] {
  const d = dessinVisage(s, expr, paup, gx, gy, bouche);
  return Array.from({ length: CADRAN }, (_, y) => Array.from({ length: CADRAN }, (_, x) => d.get(k(x, y)) ?? null));
}

/**
 * Cloche (face verticale du dôme, w × h) : laiton avec un reflet clair de 2 px en haut à gauche
 * et un bord inférieur sombre qui marque l'ouverture.
 */
export function clocheTex(key: string, w: number, h: number, tons: Tons, reflet = true): THREE.CanvasTexture {
  return memo(`cl:${key}:${w}x${h}:${cleTons(tons)}:${reflet ? 1 : 0}`, () =>
    pixelTexture(w, h, (x, y) => {
      if (h >= 2 && y === h - 1) return tons.sombre;
      if (reflet && y === 0 && (x === 1 || x === 2)) return tons.clair;
      return pick(tons.base, rnd(key, x, y));
    }),
  );
}
