import React from 'react';
import { MARQUE } from './palette';

// Le lettrage de la chaîne : des capitales dessinées à la main sur une grille de 7 pixels de haut, en
// traits de 2 pixels (des lettres « en blocs »). Il remplace Silkscreen pour tout ce qui porte la marque
// (logotype, filigrane, « À DEMAIN ! », bouton) : le M a un vrai V, le C s'ouvre de 3 pixels sans retour,
// le Œ existe. Les mêmes matrices servent au 2D (SVG, ci-dessous) et aux textures 3D (bouton de fin).

/** Matrices des lettres : 7 lignes de '#' / '.', toutes de la même largeur pour une lettre donnée. */
export const GLYPHES: Record<string, string[]> = {
  A: ['.####.', '######', '##..##', '##..##', '######', '##..##', '##..##'],
  B: ['#####.', '######', '##..##', '#####.', '##..##', '######', '#####.'],
  C: ['.#####', '######', '##....', '##....', '##....', '######', '.#####'],
  D: ['#####.', '######', '##..##', '##..##', '##..##', '######', '#####.'],
  E: ['#####', '#####', '##...', '####.', '##...', '#####', '#####'],
  F: ['#####', '#####', '##...', '####.', '##...', '##...', '##...'],
  G: ['.#####', '######', '##....', '##.###', '##..##', '######', '.#####'],
  H: ['##..##', '##..##', '##..##', '######', '##..##', '##..##', '##..##'],
  I: ['##', '##', '##', '##', '##', '##', '##'],
  J: ['...##', '...##', '...##', '...##', '##.##', '#####', '.###.'],
  K: ['##..##', '##.###', '#####.', '####..', '#####.', '##.###', '##..##'],
  L: ['##...', '##...', '##...', '##...', '##...', '#####', '#####'],
  M: ['##....##', '###..###', '########', '##.##.##', '##....##', '##....##', '##....##'],
  N: ['##...##', '###..##', '####.##', '##.####', '##..###', '##...##', '##...##'],
  O: ['.####.', '######', '##..##', '##..##', '##..##', '######', '.####.'],
  P: ['#####.', '######', '##..##', '######', '#####.', '##....', '##....'],
  Q: ['.####.', '######', '##..##', '##..##', '##.##.', '######', '.###.#'],
  R: ['#####.', '######', '##..##', '#####.', '####..', '##.##.', '##..##'],
  S: ['.#####', '######', '##....', '.####.', '....##', '######', '#####.'],
  T: ['######', '######', '..##..', '..##..', '..##..', '..##..', '..##..'],
  U: ['##..##', '##..##', '##..##', '##..##', '##..##', '######', '.####.'],
  V: ['##..##', '##..##', '##..##', '##..##', '######', '.####.', '..##..'],
  W: ['##....##', '##....##', '##....##', '##.##.##', '########', '###..###', '##....##'],
  X: ['##..##', '##..##', '.####.', '..##..', '.####.', '##..##', '##..##'],
  Y: ['##..##', '##..##', '######', '.####.', '..##..', '..##..', '..##..'],
  Z: ['######', '######', '...###', '..###.', '.###..', '######', '######'],
  Œ: ['.########', '#########', '##..##...', '##..####.', '##..##...', '#########', '.########'],
  '0': ['.####.', '######', '##..##', '##..##', '##..##', '######', '.####.'],
  '1': ['.##', '###', '###', '.##', '.##', '.##', '.##'],
  '2': ['#####.', '######', '....##', '.####.', '##....', '######', '######'],
  '3': ['#####.', '######', '....##', '.####.', '....##', '######', '#####.'],
  '4': ['##..##', '##..##', '##..##', '######', '######', '....##', '....##'],
  '5': ['######', '######', '##....', '#####.', '....##', '######', '#####.'],
  '6': ['.#####', '######', '##....', '#####.', '##..##', '######', '.####.'],
  '7': ['######', '######', '....##', '...##.', '..##..', '..##..', '..##..'],
  '8': ['.####.', '######', '##..##', '.####.', '##..##', '######', '.####.'],
  '9': ['.####.', '######', '##..##', '.#####', '....##', '######', '#####.'],
  '!': ['##', '##', '##', '##', '..', '##', '##'],
  '?': ['.####.', '######', '....##', '..###.', '..##..', '......', '..##..'],
  "'": ['##', '##', '#.', '..', '..', '..', '..'],
  '-': ['....', '....', '....', '####', '####', '....', '....'],
  '.': ['..', '..', '..', '..', '..', '##', '##'],
  ':': ['..', '##', '##', '..', '##', '##', '..'],
  ' ': ['...', '...', '...', '...', '...', '...', '...'],
};

/** Lettres accentuées : la lettre de base + un accent de 2 lignes posé au-dessus (1 ligne d'air). */
const ACCENTS: Record<string, { base: string; accent: string[] }> = {
  À: { base: 'A', accent: ['.##...', '..##..'] },
  É: { base: 'E', accent: ['...##', '..##.'] },
  È: { base: 'E', accent: ['.##..', '..##.'] },
  Ê: { base: 'E', accent: ['.###.', '##.##'] },
};

export const HAUT = 7;
/** Lignes ajoutées au-dessus des capitales quand le texte porte un accent. */
const DESSUS = 3;

export type Cellule = [x: number, y: number];

/** Les pixels pleins d'un texte (y = 0 en haut des capitales, négatif pour les accents) et sa largeur. */
export function composer(texte: string, espace = 1): { cellules: Cellule[]; largeur: number; accent: boolean; entre: Set<number> } {
  const cellules: Cellule[] = [];
  /** colonnes situées ENTRE deux lettres (jamais comblées) */
  const entre = new Set<number>();
  let x = 0, accent = false;
  for (const ch of texte) {
    const a = ACCENTS[ch];
    const g = GLYPHES[a ? a.base : ch] ?? GLYPHES['?'];
    for (let k = 0; k < espace; k++) entre.add(x + g[0].length + k);
    if (ch === ' ') for (let k = 0; k < g[0].length; k++) entre.add(x + k);
    g.forEach((ligne, j) => [...ligne].forEach((c, i) => c === '#' && cellules.push([x + i, j])));
    if (a) {
      accent = true;
      a.accent.forEach((ligne, j) => [...ligne].forEach((c, i) => c === '#' && cellules.push([x + i, j - DESSUS])));
    }
    x += g[0].length + espace;
  }
  return { cellules, largeur: Math.max(0, x - espace), accent, entre };
}

/** Largeur d'un texte en pixels de lettre. */
export const largeurTexte = (texte: string, espace = 1) => composer(texte, espace).largeur;

type Morceau = [texte: string, couleur?: string];

export type LettrageProps = {
  /** le texte, ou des morceaux [texte, couleur] pour colorer un mot */
  texte: string | Morceau[];
  /** taille d'un pixel de lettre, en pixels écran (hauteur de capitale = 7 × px) */
  px: number;
  couleur?: string;
  /** épaisseur du contour en pixels écran (0 = sans) */
  contour?: number;
  couleurContour?: string;
  /** profondeur de l'extrusion vers le bas-droite, en pixels écran (0 = sans) */
  relief?: number;
  couleurRelief?: string;
  /** liseré clair sur le dessus des blocs */
  reflet?: boolean;
  style?: React.CSSProperties;
};

/**
 * Un texte dans le lettrage de la chaîne (SVG, pixels nets). Le contour est une dilatation de la silhouette ;
 * l'extrusion ne se dessine que sur l'extérieur : les fentes d'un pixel (E, B, S, A) sont comblées de la
 * couleur du contour, jamais de celle du relief — à petite taille les lettres ne se bouchent pas.
 */
export const Lettrage: React.FC<LettrageProps> = ({ texte, px, couleur = MARQUE.creme, contour = 0, couleurContour = MARQUE.nuit, relief = 0, couleurRelief = MARQUE.bleuSombre, reflet = false, style }) => {
  const morceaux: Morceau[] = typeof texte === 'string' ? [[texte]] : texte;
  const tout = morceaux.map((m) => m[0]).join('');
  const { cellules, largeur, accent, entre } = composer(tout);
  // couleur de chaque cellule : on recompose morceau par morceau pour connaître les bornes en x
  const bornes: { x1: number; c: string }[] = [];
  let cumul = '';
  for (const [t, c] of morceaux) {
    cumul += t;
    bornes.push({ x1: composer(cumul).largeur + 1, c: c ?? couleur });
  }
  const couleurDe = (x: number) => (bornes.find((b) => x < b.x1) ?? bornes[bornes.length - 1]).c;
  const plein = new Set(cellules.map(([x, y]) => `${x},${y}`));
  const a = (x: number, y: number) => plein.has(`${x},${y}`);
  // fentes : cases vides prises entre deux pleins (au-dessus/au-dessous ou à gauche/à droite)
  const fentes: Cellule[] = [];
  if (contour > 0)
    for (let y = accent ? -DESSUS : 0; y < HAUT; y++)
      for (let x = 0; x < largeur; x++) if (!entre.has(x) && !a(x, y) && ((a(x, y - 1) && a(x, y + 1)) || (a(x - 1, y) && a(x + 1, y)))) fentes.push([x, y]);
  const haut = accent ? DESSUS : 0;
  const c = contour, d = relief;
  const W = largeur * px + 2 * c + d, H = (HAUT + haut) * px + 2 * c + d;
  const X = (x: number) => c + x * px, Y = (y: number) => c + (y + haut) * px;
  const pas = d > 0 ? Math.max(1, Math.ceil(d / Math.max(1, px * 0.5))) : 0;
  const decalages = Array.from({ length: pas }, (_, k) => (d * (k + 1)) / pas);
  return (
    <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} shapeRendering="crispEdges" style={{ display: 'block', overflow: 'visible', flexShrink: 0, ...style }}>
      {/* contour de l'extrusion puis du texte */}
      {c > 0
        ? [...decalages.slice().reverse(), 0].map((t) => cellules.map(([x, y]) => <rect key={`o${t}:${x},${y}`} x={X(x) + t - c} y={Y(y) + t - c} width={px + 2 * c} height={px + 2 * c} fill={couleurContour} />))
        : null}
      {/* corps de l'extrusion */}
      {decalages
        .slice()
        .reverse()
        .map((t) => cellules.map(([x, y]) => <rect key={`r${t}:${x},${y}`} x={X(x) + t} y={Y(y) + t} width={px} height={px} fill={couleurRelief} />))}
      {fentes.map(([x, y]) => (
        <rect key={`f${x},${y}`} x={X(x)} y={Y(y)} width={px} height={px} fill={couleurContour} />
      ))}
      {cellules.map(([x, y]) => (
        <rect key={`p${x},${y}`} x={X(x)} y={Y(y)} width={px + 0.02} height={px + 0.02} fill={couleurDe(x)} />
      ))}
      {reflet
        ? cellules
            .filter(([x, y]) => !a(x, y - 1))
            .map(([x, y]) => <rect key={`h${x},${y}`} x={X(x)} y={Y(y)} width={px} height={Math.max(1, Math.round(px * 0.2))} fill="rgba(255,255,255,0.5)" />)
        : null}
    </svg>
  );
};

/** Hauteur de capitale (px écran) d'un lettrage de pixel `px`. */
export const capitale = (px: number) => HAUT * px;
