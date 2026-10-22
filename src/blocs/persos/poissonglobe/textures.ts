import * as THREE from 'three';
import { pixelTexture, rnd } from '../../kit/textures';
import type { Bouche, FormeOeil } from './poses';

// Textures pixel du poisson-globe (dessinées en code, mises en cache par clé). Densité : 1 pixel ≈ 0,025 unité.

export type Variante = 'male' | 'femelle';
const cache = new Map<string, THREE.CanvasTexture>();
const memo = (cle: string, faire: () => THREE.CanvasTexture): THREE.CanvasTexture => {
  let t = cache.get(cle);
  if (!t) {
    t = faire();
    cache.set(cle, t);
  }
  return t;
};
const pioche = (l: string[], t: number) => l[Math.min(l.length - 1, Math.floor(t * l.length))];

export const PAL_POISSON = {
  male: {
    dos: ['#a8784c', '#a07146', '#b08052', '#a47549'],
    flanc: ['#c99a68', '#c29362', '#d0a270', '#c69766'],
    tache: '#ffffff',
    nageoire: ['#ecd4a8', '#e2c99c'],
    rayon: '#c29f6c',
  },
  femelle: {
    dos: ['#d6aa6a', '#cfa364', '#dcb070', '#d2a767'],
    flanc: ['#e8c486', '#e2be80', '#eeca8c', '#e5c183'],
    tache: '#f8e6c0',
    nageoire: ['#f4e2bf', '#ecd9b4'],
    rayon: '#d2b68a',
  },
  ventre: ['#fff0d6', '#fbe9cc', '#fff4e0'],
  sclere: '#f6f2e6',
  iris: ['#c99a3a', '#b0822a'],
  pupille: '#130d0a',
  reflet: '#ffffff',
  contour: '#2a1f17',
  levres: ['#f0b496', '#e9a98a'],
  trait: '#2e1a12',
  gueule: '#7d3434',
  langue: '#e38a90',
  sourcil: '#3d2c22',
  rouge: '#ef7b78',
};

/**
 * Peau : dos plus sombre en haut (`dos` rangées), ventre blanc en bas (`ventre` rangées), points blancs du mâle
 * (petites taches de 1 à 2 pixels, semées régulièrement mais sans grille), `blanc` = face toute blanche (dessous).
 */
export function peauTex(v: Variante, cle: string, w: number, h: number, o: { ventre?: number; dos?: number; blanc?: boolean; taches?: boolean } = {}) {
  return memo(`peau:${v}:${cle}:${w}x${h}:${o.ventre ?? 0}:${o.dos ?? 0}:${o.blanc ? 1 : 0}:${o.taches === false ? 0 : 1}`, () => {
    const P = PAL_POISSON[v];
    return pixelTexture(w, h, (x, y) => {
      const duBas = h - 1 - y;
      if (o.blanc) return pioche(PAL_POISSON.ventre, rnd(cle + 'b', x, y));
      const lim = (o.ventre ?? 0) - 0.5 + rnd(cle + 'l', Math.floor(x / 2), 0) * 1.2;
      if (duBas < lim) return pioche(PAL_POISSON.ventre, rnd(cle + 'v', x, y));
      const haut = y < (o.dos ?? 0) - 0.5 + rnd(cle + 'h', Math.floor(x / 2), 1) * 1.2;
      // taches : blanches et denses chez le mâle, rares et pâles chez la femelle
      if (o.taches !== false) {
        // points semés pixel par pixel (jamais deux voisins), quel que soit le format de la texture
        const seuil = v === 'male' ? 0.86 : 0.96;
        const sp = (a: number, b: number) => rnd(cle + 'sp', a, b) > seuil;
        if (sp(x, y) && !sp(x - 1, y) && !sp(x, y - 1) && !sp(x - 1, y - 1) && !sp(x + 1, y - 1) && duBas >= lim + 1) return P.tache;
      }
      const l = haut ? P.dos : P.flanc;
      return pioche(l, rnd(cle + 'f', Math.floor(x / 2), Math.floor(y / 2)));
    });
  });
}

/** Nageoire translucide claire à rayons (lignes sombres verticales, pointe plus claire). */
export function nageoireTex(v: Variante, w = 6, h = 7) {
  return memo(`nag:${v}:${w}x${h}`, () => {
    const P = PAL_POISSON[v];
    return pixelTexture(w, h, (x, y) => (x % 2 === 1 && y < h - 1 ? P.rayon : pioche(P.nageoire, rnd('nag' + v, x, y))));
  });
}

export const OEIL = 10;
/** Distance au centre de l'œil (rond pixel de 10 × 10). */
const rond = (x: number, y: number) => Math.hypot(x - 4.5, y - 4.5);
/** Œil vu de face : rond pixel sans cadre, sclère claire, iris doré, grande pupille, reflets ; `gx`, `gy` en pixels (−2..2). */
export function oeilTex(forme: FormeOeil, gx: number, gy: number, v: Variante, droit: boolean) {
  return memo(`oeil2:${forme}:${gx}:${gy}:${v}:${droit ? 1 : 0}`, () => {
    const P = PAL_POISSON[v];
    const N = OEIL;
    return pixelTexture(N, N, (x, y) => {
      const r = rond(x, y);
      const peau = pioche(P.flanc, rnd('pe', x, y));
      if (r > 5.1) return peau;
      if (forme === 'heureux') {
        // œil fermé de joie : arc ∩ épais
        const arcY = x <= 1 || x >= N - 2 ? 6 : x <= 2 || x >= N - 3 ? 4 : 3;
        return y === arcY || y === arcY + 1 ? PAL_POISSON.trait : peau;
      }
      if (forme === 'plisse' && (y <= 2 || y >= N - 2)) return y === 3 - 1 || y === N - 2 ? PAL_POISSON.trait : P.dos[0];
      if (r > 4.3) return P.dos[1];
      const big = forme === 'brillant' ? 1 : 0;
      const cx = 4.5 + gx, cy = 4.5 - gy;
      const d = Math.hypot(x - cx, y - cy);
      if (forme === 'brillant' && ((x === 3 && y === 6) || (x === 6 && y === 3))) return PAL_POISSON.reflet;
      // reflets : grand en haut à gauche, petit en bas à droite (ne bougent pas avec le regard)
      if ((x === 3 || x === 4) && (y === 2 || y === 3) && d <= 3.2 + big) return PAL_POISSON.reflet;
      if (x === 6 && y === 6 && d <= 2.2 + big) return PAL_POISSON.reflet;
      if (d <= 1.9 + big * 0.6) return PAL_POISSON.pupille;
      if (d <= 3.2 + big * 0.5) return pioche(PAL_POISSON.iris, rnd('ir' + (droit ? 1 : 0), x, y));
      if (forme === 'brillant' && y === N - 3) return '#d8f0f4';
      return PAL_POISSON.sclere;
    });
  });
}

/** Œil vu de profil (flanc de la boîte de l'œil) : rond, pupille tournée vers l'avant. */
export function oeilCoteTex(forme: FormeOeil, v: Variante) {
  return memo(`oeilc2:${forme}:${v}`, () => {
    const P = PAL_POISSON[v];
    const N = OEIL;
    return pixelTexture(N, N, (x, y) => {
      const r = rond(x, y);
      const peau = pioche(P.flanc, rnd('pc', x, y));
      if (r > 5.1) return peau;
      if (forme === 'heureux') return y === 3 || y === 4 ? PAL_POISSON.trait : peau;
      if (forme === 'plisse' && (y <= 2 || y >= N - 2)) return y === 2 || y === N - 2 ? PAL_POISSON.trait : P.dos[0];
      if (r > 4.3) return P.dos[1];
      if ((x === 3 || x === 4) && (y === 2 || y === 3)) return PAL_POISSON.reflet;
      const d = Math.hypot(x - 4.5, y - 4.5);
      if (d <= 1.9) return PAL_POISSON.pupille;
      if (d <= 3.2) return PAL_POISSON.iris[0];
      return PAL_POISSON.sclere;
    });
  });
}

/** Bouche (face avant des lèvres, 8 × 5) par expression. */
export function boucheTex(b: Bouche) {
  return memo(`bouche:${b}`, () =>
    pixelTexture(8, 5, (x, y) => {
      const T = PAL_POISSON.trait, G = PAL_POISSON.gueule;
      const fond = pioche(PAL_POISSON.levres, rnd('lev', x, y));
      switch (b) {
        case 'neutre':
          return y === 2 && x >= 2 && x <= 5 ? T : fond;
        case 'o':
          if (x >= 3 && x <= 4 && y >= 1 && y <= 3) return G;
          return (x === 2 || x === 5) && y >= 1 && y <= 3 ? T : (y === 0 || y === 4) && x >= 3 && x <= 4 ? T : fond;
        case 'sourire':
          return (y === 3 && x >= 2 && x <= 5) || (y === 2 && (x === 1 || x === 6)) || (y === 1 && (x === 0 || x === 7)) ? T : fond;
        case 'joie':
          if (y === 1 && x >= 1 && x <= 6) return T;
          if (y === 2 && x >= 1 && x <= 6) return x >= 3 && x <= 4 ? G : G;
          if (y === 3 && x >= 2 && x <= 5) return x >= 3 && x <= 4 ? PAL_POISSON.langue : G;
          if (y === 4 && x >= 2 && x <= 5) return T;
          return fond;
        case 'gene':
          // petite ligne en zigzag, décentrée
          return (y === 2 && (x === 2 || x === 4 || x === 6)) || (y === 3 && (x === 3 || x === 5)) ? T : fond;
        case 'effort':
          // dents serrées : trait plein et petites barres
          if (y === 1 && x >= 1 && x <= 6) return T;
          if (y === 3 && x >= 1 && x <= 6) return T;
          if (y === 2) return x >= 1 && x <= 6 ? (x % 2 ? T : '#f4efe2') : fond;
          return fond;
        case 'moue':
          // lèvres pincées vers l'avant : petit rond serré, plissé
          return (x === 3 || x === 4) && y === 2 ? T : (x === 2 || x === 5) && (y === 1 || y === 3) ? T : fond;
      }
      return fond;
    }),
  );
}
