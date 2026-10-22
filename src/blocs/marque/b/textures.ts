import * as THREE from 'three';
import { pixelTexture, rnd } from '../../kit/textures';
import { melange, PAL_B, Schema } from './palette';
import { cleVisage, EtatVisage, MARGE_X, pixelsVisage, Ton, VH, VW } from './visage';

// Piste B — textures pixel de Mémo et du décor de marque (dessinées en code, une texture par clé).

const cache = new Map<string, THREE.CanvasTexture>();
const memo = (cle: string, fab: () => THREE.CanvasTexture): THREE.CanvasTexture => {
  let t = cache.get(cle);
  if (!t) {
    t = fab();
    cache.set(cle, t);
  }
  return t;
};
const pioche = (liste: string[], t: number) => liste[Math.min(liste.length - 1, Math.floor(t * liste.length))];

/** Couleur d'un pixel du visage selon son ton. */
export const couleurTon = (s: Schema, t: Ton) => (t === 'e' ? s.encre : t === 'b' ? PAL_B.blanc : t === 'j' ? s.joue : s.langue);

/**
 * Papier de la première page : grain léger, lignes de carnet bleu pâle (une rangée sur trois), marge
 * d'écolier rose (une colonne), et deux rangées un peu plus sombres en haut (ombre de la reliure).
 */
export const couleurPage = (s: Schema, cle: string, x: number, y: number, w = VW): string => {
  let c = pioche(s.papier, rnd(cle, x, y));
  if (y % 3 === 0 && y > 0 && x > MARGE_X && x < w - 1) c = s.ligne;
  if (x === MARGE_X) c = s.marge;
  if (y === 0) c = melange(c, s.reliureOmbre, 0.2);
  else if (y === 1) c = melange(c, s.reliureOmbre, 0.07);
  return c;
};

/** Face avant : la page avec le visage au stylo. */
export function texVisage(s: Schema, etat: EtatVisage) {
  return memo(`visage:${s.id}:${cleVisage(etat)}`, () => {
    const px = pixelsVisage(etat);
    return pixelTexture(VW, VH, (x, y) => {
      const t = px.get(y * VW + x);
      if (t) return couleurTon(s, t);
      return couleurPage(s, 'page', x, y);
    });
  });
}

/** Lueur de la face avant : seulement l'encre (le reste est noir = aucune lueur). */
export function texVisageLueur(s: Schema, etat: EtatVisage) {
  return memo(`visageL:${s.id}:${cleVisage(etat)}`, () => {
    const px = pixelsVisage(etat);
    return pixelTexture(VW, VH, (x, y) => (px.get(y * VW + x) === 'e' ? s.encre : '#000000'));
  });
}

// Petits chiffres 3 × 5 pour écrire le chiffre clé sur la page.
const CHIFFRES: Record<string, string[]> = {
  '0': ['###', '#.#', '#.#', '#.#', '###'],
  '1': ['.#.', '##.', '.#.', '.#.', '###'],
  '2': ['###', '..#', '###', '#..', '###'],
  '3': ['###', '..#', '###', '..#', '###'],
  '4': ['#.#', '#.#', '###', '..#', '..#'],
  '5': ['###', '#..', '###', '..#', '###'],
  '6': ['###', '#..', '###', '#.#', '###'],
  '7': ['###', '..#', '..#', '.#.', '.#.'],
  '8': ['###', '#.#', '###', '#.#', '###'],
  '9': ['###', '#.#', '###', '..#', '###'],
};

/** Pixels d'une page « chiffre clé » : le nombre écrit au stylo, souligné au crayon, et deux petits yeux qui le lisent. */
function pixelsChiffre(texte: string): Map<number, 'e' | 'c' | 'b'> {
  const px = new Map<number, 'e' | 'c' | 'b'>();
  const car = [...texte].filter((c) => CHIFFRES[c]).slice(0, 3);
  const larg = car.length * 4 - 1;
  const x0 = Math.round((VW + MARGE_X + 1 - larg) / 2);
  car.forEach((c, i) => CHIFFRES[c].forEach((ligne, y) => [...ligne].forEach((p, x) => p === '#' && px.set((2 + y) * VW + x0 + i * 4 + x, 'e'))));
  for (let x = x0 - 1; x <= x0 + larg; x++) px.set(8 * VW + x, 'c');
  for (const ox of [5, 10]) {
    for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) px.set((10 + j) * VW + ox + i, 'e');
    px.set(10 * VW + ox, 'b');
  }
  for (const x of [7, 8, 9]) px.set(13 * VW + x, 'e');
  return px;
}

/** Page « chiffre clé » (ex. « 800 ») : Mémo tourne sa page et montre le nombre de la vidéo. */
export function texPageChiffre(s: Schema, texte: string) {
  return memo(`chiffre:${s.id}:${texte}`, () => {
    const px = pixelsChiffre(texte);
    return pixelTexture(VW, VH, (x, y) => {
      const t = px.get(y * VW + x);
      if (t) return t === 'e' ? s.encre : t === 'c' ? s.crayon : PAL_B.blanc;
      return couleurPage(s, 'page2', x, y);
    });
  });
}
export function texPageChiffreLueur(s: Schema, texte: string) {
  return memo(`chiffreL:${s.id}:${texte}`, () => {
    const px = pixelsChiffre(texte);
    return pixelTexture(VW, VH, (x, y) => (px.get(y * VW + x) === 'e' ? s.encre : '#000000'));
  });
}

/** Page blanche lignée (dessus du bloc, dos de la feuille qui tourne). */
export function texPage(s: Schema, w: number, h: number) {
  return memo(`page:${s.id}:${w}x${h}`, () => pixelTexture(w, h, (x, y) => (y % 3 === 0 && y > 0 ? s.ligne : pioche(s.papier, rnd('dessus', x, y)))));
}

/** Côtés : la tranche du bloc (feuilles empilées). */
export function texTranche(s: Schema, w: number, h: number) {
  return memo(`tranche:${s.id}:${w}x${h}`, () =>
    pixelTexture(w, h, (x, y) => {
      // la tranche est peinte plus sombre que la page : le volume se lit sous n'importe quelle lumière
      const r = rnd('tranche', x, y);
      const clair = melange(s.papier[0], s.papierOmbre, 0.75), sombre = melange(s.papierOmbre, '#8A7448', 0.45);
      if (y % 2 === 1) return r > 0.2 ? sombre : melange(sombre, '#5A4A2A', 0.15);
      return r > 0.85 ? sombre : clair;
    }),
  );
}

/** Dos et dessous : carton kraft. */
export function texKraft(w: number, h: number) {
  return memo(`kraft:${w}x${h}`, () =>
    pixelTexture(w, h, (x, y) => {
      const r = rnd('kraft', x, Math.floor(y / 2));
      return r > 0.8 ? '#A87B48' : r < 0.15 ? '#C99A63' : PAL_B.kraft;
    }),
  );
}

/** Reliure : bandeau de carton encre nuit. */
export function texReliure(s: Schema, w: number, h: number) {
  return memo(`reliure:${s.id}:${w}x${h}`, () => pixelTexture(w, h, (x, y) => pioche(s.reliure, rnd('reliure', x, y))));
}

/** Dessus de la reliure : aplat avec un liseré clair côté avant. */
export function texReliureDessus(s: Schema, w: number, h: number) {
  return memo(`reliureD:${s.id}:${w}x${h}`, () =>
    pixelTexture(w, h, (x, y) => {
      if (y === h - 1) return melange(s.reliure[0], '#ffffff', 0.18);
      return pioche(s.reliure, rnd('reliureD', x, y));
    }),
  );
}

/** Corps du crayon : deux facettes (claire / sombre). */
export function texCrayon(s: Schema) {
  return memo(`crayon:${s.id}`, () => pixelTexture(2, 6, (x) => (x === 0 ? s.crayon : s.crayonOmbre)));
}

/** Côté du sol du studio, en blocs. */
export const SOL_COTE = 64;

/** Sol du studio : dalles d'un bloc, à peine différentes les unes des autres. */
export function texSol(fond: string, blocs = 8, px = 8) {
  return memo(`sol:${fond}:${blocs}:${px}`, () => {
    const t = pixelTexture(blocs * px, blocs * px, (x, y) => {
      const bx = Math.floor(x / px), by = Math.floor(y / px);
      const v = rnd('sol', bx, by);
      const g = rnd('solg', x, y);
      let c = melange(fond, v > 0.5 ? '#ffffff' : '#000000', Math.abs(v - 0.5) * 0.08);
      if (x % px === 0 || y % px === 0) c = melange(c, '#000000', 0.035);
      if (g > 0.9) c = melange(c, '#ffffff', 0.025);
      return c;
    });
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(SOL_COTE / blocs, SOL_COTE / blocs);
    return t;
  });
}

// ---------------------------------------------------------------------------------------------
// Petite police pixel grasse maison (6 × 7), pour le bouton en blocs et le logotype.
// ---------------------------------------------------------------------------------------------
export const GLYPHES: Record<string, string[]> = {
  'À': ['.##...', '..##..', '......', '.####.', '##..##', '##..##', '######', '##..##', '##..##', '##..##'],
  'É': ['...##.', '..##..', '......', '######', '##....', '##....', '#####.', '##....', '##....', '######'],
  A: ['.####.', '##..##', '##..##', '######', '##..##', '##..##', '##..##'],
  B: ['#####.', '##..##', '##..##', '#####.', '##..##', '##..##', '#####.'],
  C: ['.#####', '##....', '##....', '##....', '##....', '##....', '.#####'],
  D: ['#####.', '##..##', '##..##', '##..##', '##..##', '##..##', '#####.'],
  E: ['######', '##....', '##....', '#####.', '##....', '##....', '######'],
  F: ['######', '##....', '##....', '#####.', '##....', '##....', '##....'],
  G: ['.#####', '##....', '##....', '##.###', '##..##', '##..##', '.#####'],
  H: ['##..##', '##..##', '##..##', '######', '##..##', '##..##', '##..##'],
  I: ['##', '##', '##', '##', '##', '##', '##'],
  J: ['....##', '....##', '....##', '....##', '##..##', '##..##', '.####.'],
  K: ['##..##', '##.##.', '####..', '###...', '####..', '##.##.', '##..##'],
  L: ['##....', '##....', '##....', '##....', '##....', '##....', '######'],
  M: ['##...##', '###.###', '#######', '##.#.##', '##...##', '##...##', '##...##'],
  N: ['##..##', '###.##', '######', '##.###', '##..##', '##..##', '##..##'],
  O: ['.####.', '##..##', '##..##', '##..##', '##..##', '##..##', '.####.'],
  P: ['#####.', '##..##', '##..##', '#####.', '##....', '##....', '##....'],
  Q: ['.####.', '##..##', '##..##', '##..##', '##.###', '##..##', '.#####'],
  R: ['#####.', '##..##', '##..##', '#####.', '####..', '##.##.', '##..##'],
  S: ['.#####', '##....', '##....', '.####.', '....##', '....##', '#####.'],
  T: ['######', '..##..', '..##..', '..##..', '..##..', '..##..', '..##..'],
  U: ['##..##', '##..##', '##..##', '##..##', '##..##', '##..##', '.####.'],
  V: ['##..##', '##..##', '##..##', '##..##', '##..##', '.####.', '..##..'],
  W: ['##...##', '##...##', '##...##', '##.#.##', '#######', '###.###', '##...##'],
  X: ['##..##', '##..##', '.####.', '..##..', '.####.', '##..##', '##..##'],
  Y: ['##..##', '##..##', '.####.', '..##..', '..##..', '..##..', '..##..'],
  Z: ['######', '....##', '...##.', '..##..', '.##...', '##....', '######'],
  '0': ['.####.', '##..##', '##.###', '######', '###.##', '##..##', '.####.'],
  '1': ['..##..', '.###..', '..##..', '..##..', '..##..', '..##..', '######'],
  '2': ['.####.', '##..##', '....##', '...##.', '..##..', '.##...', '######'],
  '3': ['#####.', '....##', '....##', '.####.', '....##', '....##', '#####.'],
  '4': ['...###', '..####', '.##.##', '##..##', '######', '....##', '....##'],
  '5': ['######', '##....', '#####.', '....##', '....##', '##..##', '.####.'],
  '6': ['.####.', '##....', '##....', '#####.', '##..##', '##..##', '.####.'],
  '7': ['######', '....##', '...##.', '..##..', '..##..', '..##..', '..##..'],
  '8': ['.####.', '##..##', '##..##', '.####.', '##..##', '##..##', '.####.'],
  '9': ['.####.', '##..##', '##..##', '.#####', '....##', '....##', '.####.'],
  '-': ['....', '....', '....', '####', '....', '....', '....'],
  '!': ['##', '##', '##', '##', '##', '..', '##'],
  ',': ['..', '..', '..', '..', '..', '##', '#.'],
  '.': ['..', '..', '..', '..', '..', '##', '##'],
  "'": ['##', '##', '#.', '..', '..', '..', '..'],
  ' ': ['...', '...', '...', '...', '...', '...', '...'],
};

/** Pixels allumés d'un texte (origine en haut à gauche), et sa largeur. */
export function pixelsTexte(texte: string, espace = 1): { pts: [number, number, number][]; largeur: number; parLettre: { car: string; x: number; w: number }[] } {
  /** x, y, indice de la lettre */
  const pts: [number, number, number][] = [];
  const parLettre: { car: string; x: number; w: number }[] = [];
  let x0 = 0;
  for (const car of texte) {
    const g = GLYPHES[car] ?? GLYPHES[' '];
    const w = g[0].length;
    parLettre.push({ car, x: x0, w });
    const dy = 7 - g.length; // les glyphes hauts (accents) dépassent vers le haut
    for (let y = 0; y < g.length; y++) for (let x = 0; x < w; x++) if (g[y][x] === '#') pts.push([x0 + x, y + dy, parLettre.length - 1]);
    x0 += w + espace;
  }
  return { pts, largeur: x0 - espace, parLettre };
}

/**
 * Face avant d'UN bloc du bouton (16 × 14 px) : deux lettres à l'encre sur fond d'accent, liseré clair en
 * haut et à gauche, joint sombre en bas et à droite. `eclair` = bloc blanchi pendant le choc.
 */
export function texBlocBouton(lettres: string, fond: string, encre: string, joint: string, w = 16, h = 14, eclair = false) {
  return memo(`blocB:${lettres}:${fond}:${w}x${h}:${eclair ? 1 : 0}`, () => {
    const { pts, largeur } = pixelsTexte(lettres, 2);
    const ox = Math.floor((w - largeur) / 2), oy = Math.floor((h - 7) / 2);
    const on = new Set(pts.map(([x, y]) => (y + oy) * w + x + ox));
    const base = eclair ? melange(fond, '#FFF3B0', 0.8) : fond;
    return pixelTexture(w, h, (x, y) => {
      if (on.has(y * w + x)) return encre;
      if (y === h - 1 || x === w - 1) return eclair ? melange(joint, '#FFF3B0', 0.4) : joint;
      if (y === 0 || x === 0) return melange(base, '#ffffff', 0.4);
      return rnd(`blocB${lettres}`, x, y) > 0.85 ? melange(base, '#ffffff', 0.14) : base;
    });
  });
}

/** Dessus ou côté d'un bloc du bouton : aplat à grain, bordé d'un joint. */
export function texBlocAplat(cle: string, couleur: string, joint: string, w: number, h: number) {
  return memo(`blocA:${cle}:${couleur}:${w}x${h}`, () =>
    pixelTexture(w, h, (x, y) => {
      if (x === 0 || y === 0 || x === w - 1 || y === h - 1) return joint;
      const r = rnd(cle, x, y);
      return r > 0.82 ? melange(couleur, '#ffffff', 0.14) : r < 0.1 ? melange(couleur, '#000000', 0.06) : couleur;
    }),
  );
}

/** Aplat à grain pixel (dessus et côtés du bouton, socle). */
export function texAplat(cle: string, couleur: string, w: number, h: number, grain = 0.1) {
  return memo(`aplat:${cle}:${couleur}:${w}x${h}`, () =>
    pixelTexture(w, h, (x, y) => {
      const r = rnd(cle, x, y);
      return r > 0.82 ? melange(couleur, '#ffffff', grain) : r < 0.12 ? melange(couleur, '#000000', grain) : couleur;
    }),
  );
}
