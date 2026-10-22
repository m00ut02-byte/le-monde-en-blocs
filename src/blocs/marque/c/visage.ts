// Le visage de la mascotte : une grille de 20 × 20 pixels (la « plaque » avant de la planète, un disque de
// 20 pixels de diamètre : 83 % du diamètre du corps). Une seule source de vérité : la même grille sert à la
// texture 3D (corps.ts) et à la version 2D à plat (Mini.tsx : filigrane, logotype, icône).
// Volontairement très gros : 2 yeux de 5 × 6 pixels (blanc + grosse pupille) et une bouche, lisibles à 40 px.
//
// Neuf expressions : quatre « légères » (neutre, joie, curieux, clin d'œil, surpris) et quatre « graves »
// sans joues (sérieux, inquiet, triste, choqué) pour les sujets durs (catastrophes, géopolitique).
// Quatre bouches de parole (fermée, entrouverte, ouverte, « o ») remplacent la bouche de l'expression
// quand la mascotte parle : à caler sur le minutage des mots de la voix.

export const VW = 20;
export const VH = 20;

export type Expression = 'neutre' | 'joie' | 'curieux' | 'clin' | 'surpris' | 'serieux' | 'inquiet' | 'triste' | 'choque';
export const EXPRESSIONS: Expression[] = ['neutre', 'joie', 'curieux', 'clin', 'surpris', 'serieux', 'inquiet', 'triste', 'choque'];
/** 0 = ouvert, 1 = mi-clos, 2 = fermé. */
export type Paupiere = 0 | 1 | 2;
export type Cran = -1 | 0 | 1;
/** Bouche de parole : 0 = fermée, 1 = entrouverte (2 px), 2 = ouverte (4 px), 3 = « o ». */
export type Parole = 0 | 1 | 2 | 3;

export type EtatVisage = {
  expression: Expression;
  /** regard : −1 gauche de l'écran / haut, +1 droite de l'écran / bas */
  gx?: Cran;
  gy?: Cran;
  paupiere?: Paupiere;
  /** joues roses : seulement pour les moments de joie (jamais dans l'état de base ni sur le logo) */
  joues?: boolean;
  /** bouche de parole (remplace la bouche de l'expression) */
  parole?: Parole;
};

export const cleVisage = (e: EtatVisage) => `${e.expression}:${e.gx ?? 0}:${e.gy ?? 0}:${e.paupiere ?? 0}:${e.joues ? 1 : 0}:${e.parole ?? '-'}`;

/** Ce que vaut un pixel du visage : la couleur exacte est choisie par le jeu de tons (à plat ou 3D). */
export type Encre = 'blanc' | 'encre' | 'paupiere' | 'sourcil' | 'langue' | 'joue' | 'reflet';

const OEIL_G = 3; // œil à gauche de l'écran : colonnes 3..7
const OEIL_D = 12; // œil à droite de l'écran : colonnes 12..16
const OEIL_Y = 6; // lignes 6..11
const OL = 5; // largeur d'un œil
const OH = 6; // hauteur d'un œil

type Px = Map<number, Encre>;
const put = (m: Px, x: number, y: number, c: Encre) => {
  if (x >= 0 && x < VW && y >= 0 && y < VH) m.set(y * VW + x, c);
};
const rect = (m: Px, x0: number, y0: number, w: number, h: number, c: Encre) => {
  for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) put(m, x, y, c);
};

type ModeOeil = 'ouvert' | 'mi' | 'ferme' | 'arc' | 'grand' | 'choc';

function oeil(m: Px, ex: number, cote: -1 | 1, mode: ModeOeil, gx: Cran, gy: Cran) {
  if (mode === 'ferme') {
    rect(m, ex, OEIL_Y + 3, OL, 1, 'encre');
    return;
  }
  if (mode === 'arc') {
    // œil rieur « ∩ » (clin d'œil)
    rect(m, ex + 1, OEIL_Y + 2, 3, 1, 'encre');
    rect(m, ex, OEIL_Y + 3, 1, 2, 'encre');
    rect(m, ex + 4, OEIL_Y + 3, 1, 2, 'encre');
    return;
  }
  if (mode === 'grand') {
    // surprise : œil plus haut (5 × 7), pupille rétrécie au milieu
    rect(m, ex, OEIL_Y - 1, OL, OH + 1, 'blanc');
    rect(m, ex + 1 + gx, OEIL_Y + 1 + gy, 3, 3, 'encre');
    return;
  }
  if (mode === 'choc') {
    // choc : beaucoup de blanc (5 × 7), pupille réduite à 2 × 2
    rect(m, ex, OEIL_Y - 1, OL, OH + 1, 'blanc');
    rect(m, ex + (cote < 0 ? 2 : 1) + gx, OEIL_Y + 2 + gy, 2, 2, 'encre');
    return;
  }
  const paupiere = mode === 'mi' ? 2 : 0;
  rect(m, ex, OEIL_Y, OL, OH, 'blanc');
  if (paupiere) {
    rect(m, ex, OEIL_Y, OL, paupiere, 'paupiere');
    rect(m, ex, OEIL_Y + paupiere - 1, OL, 1, 'encre');
  }
  // grosse pupille 4 × 6 : au repos les deux pupilles convergent un peu (regard doux)
  const px = gx < 0 ? ex : gx > 0 ? ex + 1 : cote < 0 ? ex + 1 : ex;
  const haut = Math.max(OEIL_Y + paupiere, gy > 0 ? OEIL_Y + 1 : OEIL_Y);
  const bas = gy < 0 && !paupiere ? OEIL_Y + OH - 2 : OEIL_Y + OH - 1;
  rect(m, px, haut, 4, bas - haut + 1, 'encre');
  if (!paupiere) rect(m, px + 1, haut + 1, 1, 2, 'reflet');
}

type FormeSourcil = 'pose' | 'haut' | 'leve' | 'epais' | 'soucieux';

/** Sourcil au-dessus de l'œil `ex`. cote = −1 pour l'œil de gauche (son coin intérieur est à droite). */
function sourcil(m: Px, ex: number, cote: -1 | 1, forme: FormeSourcil) {
  // i = 0 au coin INTÉRIEUR (vers le nez), 4 au coin extérieur
  const col = (i: number) => (cote < 0 ? ex + OL - 1 - i : ex + i);
  switch (forme) {
    case 'pose': // posé juste au-dessus de l'œil
      rect(m, ex, 4, OL, 1, 'sourcil');
      break;
    case 'haut': // haut et plat (surprise)
      rect(m, ex, 3, OL, 1, 'sourcil');
      break;
    case 'leve': // levé en biais : 2 pixels de dénivelé, épais (curiosité) — il se lit encore à 40 px
      [5, 4, 4, 3, 3].forEach((y, i) => rect(m, col(i), y - 1, 1, 2, 'sourcil'));
      break;
    case 'epais': // épais, horizontal, collé à l'œil (sérieux)
      rect(m, ex, 4, OL, 2, 'sourcil');
      break;
    case 'soucieux': // accent circonflexe : le coin intérieur remonte de 2 pixels (inquiet, triste)
      [3, 3, 4, 4, 5].forEach((y, i) => put(m, col(i), y, 'sourcil'));
      [2, 3, 3, 4, 4].forEach((y, i) => put(m, col(i), y, 'sourcil'));
      break;
  }
}

type FormeBouche = 'sourire' | 'joie' | 'petite' | 'o' | 'plate' | 'inquiete' | 'triste' | 'beante' | 'entrouverte' | 'ouverte';

function bouche(m: Px, forme: FormeBouche) {
  switch (forme) {
    case 'sourire':
      put(m, 7, 13, 'encre');
      put(m, 12, 13, 'encre');
      rect(m, 8, 14, 4, 1, 'encre');
      break;
    case 'joie':
      rect(m, 6, 13, 8, 2, 'encre');
      rect(m, 7, 15, 6, 1, 'encre');
      rect(m, 8, 14, 4, 2, 'langue');
      break;
    case 'petite': // petite moue de côté (curiosité)
      rect(m, 10, 14, 3, 1, 'encre');
      put(m, 13, 13, 'encre');
      break;
    case 'o':
      rect(m, 9, 13, 2, 4, 'encre');
      rect(m, 8, 14, 4, 2, 'encre');
      break;
    case 'plate': // bouche plate de 4 pixels (sérieux, bouche de parole fermée)
      rect(m, 8, 14, 4, 1, 'encre');
      break;
    case 'inquiete': // petite, décalée d'un pixel, un coin qui tombe
      rect(m, 9, 14, 3, 1, 'encre');
      put(m, 8, 15, 'encre');
      break;
    case 'triste': // sourire à l'envers
      rect(m, 8, 14, 4, 1, 'encre');
      put(m, 7, 15, 'encre');
      put(m, 12, 15, 'encre');
      break;
    case 'beante': // bouche bée (choc)
      rect(m, 8, 13, 4, 4, 'encre');
      rect(m, 9, 15, 2, 2, 'langue');
      break;
    case 'entrouverte': // parole : 2 pixels de haut
      rect(m, 8, 14, 4, 2, 'encre');
      break;
    case 'ouverte': // parole : 4 pixels de haut, la langue au fond
      rect(m, 7, 13, 6, 4, 'encre');
      rect(m, 8, 15, 4, 2, 'langue');
      break;
  }
}

const PAROLES: FormeBouche[] = ['plate', 'entrouverte', 'ouverte', 'o'];

const cacheGrille = new Map<string, Px>();

/** Pixels du visage : index (y × 20 + x) → encre. Les pixels absents laissent voir la planète. */
export function pixelsVisage(etat: EtatVisage): Px {
  const cle = cleVisage(etat);
  const deja = cacheGrille.get(cle);
  if (deja) return deja;
  const { expression } = etat;
  const gx = etat.gx ?? 0, gy = etat.gy ?? 0, p = etat.paupiere ?? 0;
  const m: Px = new Map();
  const base: ModeOeil = p === 2 ? 'ferme' : p === 1 ? 'mi' : 'ouvert';
  const yeux = (droite: ModeOeil = base, gauche: ModeOeil = base) => {
    oeil(m, OEIL_G, -1, gauche, gx, gy);
    oeil(m, OEIL_D, 1, droite, gx, gy);
  };
  const sourcils = (droite: FormeSourcil, gauche: FormeSourcil = droite) => {
    sourcil(m, OEIL_G, -1, gauche);
    sourcil(m, OEIL_D, 1, droite);
  };
  const parle = etat.parole !== undefined;
  const dit = (forme: FormeBouche) => bouche(m, parle ? PAROLES[etat.parole!] : forme);

  if (etat.joues) {
    rect(m, 1, 13, 2, 2, 'joue');
    rect(m, 17, 13, 2, 2, 'joue');
  }

  switch (expression) {
    case 'neutre':
      yeux();
      dit('sourire');
      break;
    case 'joie':
      yeux();
      dit('joie');
      break;
    case 'curieux':
      // asymétrie nette : un œil plissé sous un sourcil posé, l'autre grand ouvert sous un sourcil levé en biais
      yeux(base, p === 2 ? 'ferme' : 'mi');
      sourcils('leve', 'epais');
      dit('petite');
      break;
    case 'clin':
      yeux('arc');
      dit('joie');
      break;
    case 'surpris': {
      const g: ModeOeil = p === 2 ? 'ferme' : 'grand';
      yeux(g, g);
      sourcils('haut');
      dit('o');
      break;
    }
    case 'serieux':
      yeux();
      sourcils('epais');
      dit('plate');
      break;
    case 'inquiet':
      yeux();
      sourcils('soucieux');
      dit('inquiete');
      break;
    case 'triste': {
      // paupière au cran 1 (au moins) : regard lourd
      const g: ModeOeil = p === 2 ? 'ferme' : 'mi';
      yeux(g, g);
      sourcils('soucieux');
      dit('triste');
      break;
    }
    case 'choque': {
      const g: ModeOeil = p === 2 ? 'ferme' : 'choc';
      yeux(g, g);
      dit('beante');
      break;
    }
  }
  cacheGrille.set(cle, m);
  return m;
}
