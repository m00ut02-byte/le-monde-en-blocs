import * as THREE from 'three';
import { pixelTexture, rnd } from '../../../kit/textures';

// Textures pixel du termite ouvrier (vidéo 12), dessinées en code et mises en cache par clé.
// Densité : 1 pixel ≈ 0,025 unité (échelle macro, 1 unité = 1 cm).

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

export const PAL_TERMITE = {
  // tête brun-orangé soutenue, corps crème pâle (ouvrier) : il se détache de la terre rousse
  tete: ['#c8642a', '#bf5c26', '#d06c30', '#b85824'],
  teteOmbre: '#94481c',
  teteClair: '#e48a48',
  thorax: ['#e8d2a8', '#e2caa0', '#eed9b2'],
  abdo: ['#f0e2c4', '#eadabb', '#f4e8ce'],
  bande: '#c9a878',
  ventre: ['#f6ecd6', '#f2e6cc', '#faf2e0'],
  patte: ['#ecd6ae', '#e4cca2', '#f0dcb6'],
  genou: '#c9a070',
  mandibule: '#a0482a',
  mandibulePointe: '#6a2a16',
  sclere: '#fdf6e8',
  pupille: '#1a0f0a',
  reflet: '#ffffff',
  trait: '#5a2a12',
  sourcil: '#5a2a12',
  joue: '#f27a5e',
  bouche: '#5a2010',
  langue: '#e8707a',
  antenne: ['#e0b878', '#d6ac6c'],
};

export type FormeOeilT = 'rond' | 'grand' | 'heureux' | 'plisse' | 'ferme';
export type BoucheT = 'neutre' | 'sourire' | 'grand' | 'O' | 'serre' | 'souffle';

/** Grain de chitine : tons tirés par blocs de 2 pixels, `reflet` = quelques pixels clairs en haut (brillance). */
export function chitineTex(cle: string, tons: string[], w: number, h: number, o: { reflet?: boolean; bandes?: number; ventre?: number } = {}) {
  return memo(`chit:${cle}:${w}x${h}:${o.reflet ? 1 : 0}:${o.bandes ?? 0}:${o.ventre ?? 0}`, () =>
    pixelTexture(w, h, (x, y) => {
      if (o.ventre && h - 1 - y < o.ventre) return pioche(PAL_TERMITE.ventre, rnd(cle + 'v', x, y));
      if (o.bandes && x % o.bandes === 0) return PAL_TERMITE.bande;
      if (o.reflet && y <= 1 && x >= 1 && x <= 3) return PAL_TERMITE.teteClair;
      return pioche(tons, rnd(cle, Math.floor(x / 2), Math.floor(y / 2)));
    }),
  );
}

/** Ventre de l'abdomen : bandes claires transversales. */
export function abdoDessusTex(w: number, h: number) {
  return memo(`abdoD:${w}x${h}`, () => pixelTexture(w, h, (x, y) => (y % 4 === 0 ? PAL_TERMITE.bande : x === 2 && y % 4 === 2 ? '#d48a56' : pioche(PAL_TERMITE.abdo, rnd('ad', Math.floor(x / 2), y)))));
}

/** Petit grain de terre rousse (boulette, grains). */
export const TERRE = ['#b5663a', '#a85c34', '#c27444', '#9a5230', '#cf8452'];
export function terreTex(cle = 'b', humide = false) {
  return memo(`terre:${cle}:${humide ? 1 : 0}`, () =>
    pixelTexture(6, 6, (x, y) => {
      const t = rnd('terre' + cle, x, y);
      if (t > 0.86) return '#e2a066';
      if (t < 0.14) return '#7c3e22';
      return pioche(humide ? ['#9a5230', '#8e4a2a', '#a85c34'] : TERRE, rnd('terre2' + cle, x, y));
    }),
  );
}

/**
 * Visage (face avant de la tête), 16 × 14 pixels : deux grands yeux pixel (sclère, pupille qui suit le regard, reflet),
 * paupière couleur chitine (`ouv` 0…3), petite bouche, joues roses. gx, gy : −1…1 (gx > 0 vers SON +X, à droite de l'écran vu de face).
 */
export function visageTex(forme: FormeOeilT, ouv: number, gx: number, gy: number, bouche: BoucheT, joues: boolean) {
  const o = Math.max(0, Math.min(3, Math.round(ouv)));
  return memo(`vis:${forme}:${o}:${gx}:${gy}:${bouche}:${joues ? 1 : 0}`, () =>
    pixelTexture(16, 14, (x, y) => {
      const P = PAL_TERMITE;
      // yeux : colonnes 2…6 et 9…13, lignes 3…7 (« grand » : 2…8)
      for (const x0 of [2, 9]) {
        const y0 = forme === 'grand' ? 2 : 3;
        const y1 = forme === 'grand' ? 8 : 7;
        if (x >= x0 && x <= x0 + 4 && y >= y0 && y <= y1) {
          const lx = x - x0, ly = y - y0, hy = y1 - y0;
          // coins arrondis
          if ((lx === 0 || lx === 4) && (ly === 0 || ly === hy)) return pioche(P.tete, rnd('vt', x, y));
          if (forme === 'heureux') {
            // œil fermé en accent « ^ »
            if ((ly === 2 && (lx === 1 || lx === 3)) || (ly === 1 && lx === 2) || (ly === 3 && (lx === 0 || lx === 4))) return P.trait;
            return pioche(P.tete, rnd('vt', x, y));
          }
          if (forme === 'ferme' || o === 0) return ly === Math.floor(hy / 2) + 1 ? P.trait : pioche(P.tete, rnd('vt', x, y));
          // paupière : couvre le haut selon o (3 = ouvert) ; plissé : le haut toujours couvert
          const couvert = forme === 'plisse' ? Math.max(2, 3 - o + 2) : 3 - o;
          if (ly < couvert) return P.teteOmbre;
          if (ly === couvert && couvert > 0) return P.trait;
          // pupille 2 × 3 (grand : 3 × 4) décalée par le regard
          const pw = forme === 'grand' ? 3 : 2, ph = forme === 'grand' ? 4 : 3;
          // au repos, les pupilles regardent un peu vers le nez (air attendrissant)
          const biais = x0 === 2 ? 0.25 : -0.25;
          const px0 = forme === 'grand' ? Math.max(0, Math.min(2, Math.round(1 + gx + biais))) : Math.max(0, Math.min(3, Math.round(1.5 + 1.5 * gx + biais)));
          const py0 = Math.max(couvert, Math.round((hy + 1 - ph) / 2 - gy));
          const dansP = lx >= px0 && lx < px0 + pw && ly >= py0 && ly < py0 + ph;
          if (dansP) return lx === px0 && ly === py0 ? P.reflet : P.pupille;
          return P.sclere;
        }
      }
      // joues
      if (joues && y === 9 && (x === 1 || x === 2 || x === 13 || x === 14)) return P.joue;
      // bouche, centrée colonnes 6…9, lignes 9…11
      const b = boucheAt(bouche, x, y);
      if (b) return b;
      // reflet de chitine sur le front
      if (y === 1 && (x === 4 || x === 5)) return P.teteClair;
      if (y === 13) return P.teteOmbre;
      return pioche(P.tete, rnd('vt', Math.floor(x / 2), Math.floor(y / 2)));
    }),
  );
}
function boucheAt(b: BoucheT, x: number, y: number): string | null {
  const P = PAL_TERMITE;
  switch (b) {
    case 'neutre':
      return y === 10 && x >= 7 && x <= 8 ? P.bouche : null;
    case 'sourire':
      return (y === 9 && (x === 6 || x === 9)) || (y === 10 && x >= 7 && x <= 8) ? P.bouche : null;
    case 'grand':
      if (y === 9 && x >= 6 && x <= 9) return P.bouche;
      if (y === 10 && x >= 6 && x <= 9) return x === 7 || x === 8 ? P.langue : P.bouche;
      if (y === 11 && x >= 7 && x <= 8) return P.bouche;
      return null;
    case 'O':
      return y >= 9 && y <= 11 && x >= 7 && x <= 8 ? (y === 10 ? '#3a1408' : P.bouche) : null;
    case 'serre':
      return y === 10 && x >= 6 && x <= 9 ? P.bouche : y === 9 && (x === 6 || x === 9) ? P.teteOmbre : null;
    case 'souffle':
      return (y === 10 && x >= 7 && x <= 9) || (y === 9 && x === 9) ? P.bouche : null;
  }
}
