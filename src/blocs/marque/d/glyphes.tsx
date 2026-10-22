import React from 'react';
import { MARQUE } from './palette';

// Lettrage pixel maison de la marque (gras, 7 pixels de haut) : logotype « DRiNG », bouton
// « ABONNE-TOI », « À DEMAIN ! », filigrane « @DRING ». '#' = couleur principale, 'o' = accent.
// Alphabet complet (capitales, chiffres, ponctuation courante) pour servir ailleurs.

const G: Record<string, string[]> = {
  A: ['.####.', '##..##', '##..##', '######', '##..##', '##..##', '##..##'],
  B: ['#####.', '##..##', '##..##', '#####.', '##..##', '##..##', '#####.'],
  C: ['.####.', '##..##', '##....', '##....', '##....', '##..##', '.####.'],
  // D : flanc droit chanfreiné et coins gauches carrés → ne se lit jamais « O »
  D: ['####..', '##.##.', '##..##', '##..##', '##..##', '##.##.', '####..'],
  E: ['######', '##....', '##....', '#####.', '##....', '##....', '######'],
  F: ['######', '##....', '##....', '#####.', '##....', '##....', '##....'],
  // G : ouverture de deux rangées → ne se referme ni en « O » ni en « 6 »
  G: ['.#####', '##....', '##....', '##.###', '##..##', '##..##', '.####.'],
  H: ['##..##', '##..##', '##..##', '######', '##..##', '##..##', '##..##'],
  I: ['##', '##', '##', '##', '##', '##', '##'],
  // « i » du logotype : le point est une cloche (accent or)
  i: ['oo', 'oo', '..', '##', '##', '##', '##'],
  J: ['....##', '....##', '....##', '....##', '##..##', '##..##', '.####.'],
  K: ['##..##', '##.##.', '####..', '###...', '####..', '##.##.', '##..##'],
  L: ['##....', '##....', '##....', '##....', '##....', '##....', '######'],
  M: ['##...##', '###.###', '#######', '##.#.##', '##...##', '##...##', '##...##'],
  N: ['##..##', '###.##', '######', '######', '##.###', '##..##', '##..##'],
  O: ['.####.', '##..##', '##..##', '##..##', '##..##', '##..##', '.####.'],
  P: ['#####.', '##..##', '##..##', '#####.', '##....', '##....', '##....'],
  Q: ['.####.', '##..##', '##..##', '##..##', '##.###', '.####.', '....##'],
  R: ['#####.', '##..##', '##..##', '#####.', '##.##.', '##..##', '##..##'],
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
  '2': ['.####.', '##..##', '....##', '...##.', '.##...', '##....', '######'],
  '3': ['#####.', '....##', '....##', '.####.', '....##', '....##', '#####.'],
  '4': ['##..##', '##..##', '##..##', '######', '....##', '....##', '....##'],
  '5': ['######', '##....', '#####.', '....##', '....##', '##..##', '.####.'],
  '6': ['.####.', '##....', '##....', '#####.', '##..##', '##..##', '.####.'],
  '7': ['######', '....##', '...##.', '..##..', '..##..', '..##..', '..##..'],
  '8': ['.####.', '##..##', '##..##', '.####.', '##..##', '##..##', '.####.'],
  '9': ['.####.', '##..##', '##..##', '.#####', '....##', '....##', '.####.'],
  '-': ['....', '....', '....', '####', '....', '....', '....'],
  '!': ['##', '##', '##', '##', '##', '..', '##'],
  '?': ['.####.', '##..##', '....##', '...##.', '..##..', '......', '..##..'],
  '.': ['..', '..', '..', '..', '..', '##', '##'],
  ':': ['..', '##', '##', '..', '##', '##', '..'],
  "'": ['##', '##', '#.', '..', '..', '..', '..'],
  '@': ['.#####.', '##...##', '##.####', '##.#.##', '##.####', '##.....', '.#####.'],
  ' ': ['...', '...', '...', '...', '...', '...', '...'],
};

export const HAUT_GLYPHE = 7;
/** Lettres accentuées : lettre de base + 3 rangées au-dessus (accent, puis une rangée vide). */
const ACCENTS: Record<string, { base: string; haut: string[] }> = {
  'À': { base: 'A', haut: ['.##...', '..##..', '......'] },
  'É': { base: 'E', haut: ['...##.', '..##..', '......'] },
  'È': { base: 'E', haut: ['.##...', '..##..', '......'] },
  'Ê': { base: 'E', haut: ['..##..', '.#..#.', '......'] },
};
const HAUT_ACCENT = 3;

/** Grille détaillée d'un mot : `g` (0 = vide, 1 = principale, 2 = accent) et la lettre de chaque colonne (−1 = espace). */
export function grilleDetail(texte: string, espace = 1): { g: number[][]; lettre: number[] } {
  const lettres = [...texte];
  const accentue = lettres.some((ch) => ACCENTS[ch]);
  const haut = accentue ? HAUT_ACCENT : 0;
  const rows: number[][] = Array.from({ length: HAUT_GLYPHE + haut }, () => []);
  const lettre: number[] = [];
  lettres.forEach((ch, i) => {
    const acc = ACCENTS[ch];
    const g = G[acc ? acc.base : ch] ?? G[ch.toUpperCase()] ?? G[' '];
    const larg = g[0].length;
    if (i > 0) for (let e = 0; e < espace; e++) lettre.push(-1);
    for (let c = 0; c < larg; c++) lettre.push(i);
    for (let y = 0; y < HAUT_GLYPHE + haut; y++) {
      if (i > 0) for (let e = 0; e < espace; e++) rows[y].push(0);
      const ligne = y < haut ? (acc ? acc.haut[y] : '.'.repeat(larg)) : g[y - haut];
      for (const c of ligne) rows[y].push(c === '#' ? 1 : c === 'o' ? 2 : 0);
    }
  });
  return { g: rows, lettre };
}

/** Grille d'un mot : 0 = vide, 1 = couleur principale, 2 = accent. 7 rangées, 10 s'il y a un accent. */
export const grilleMot = (texte: string, espace = 1): number[][] => grilleDetail(texte, espace).g;

/**
 * Mot en pixels (SVG net à toutes les tailles) : contour carré + extrusion « en escalier »
 * comme les titres des vidéos. `px` = taille d'un pixel à l'écran.
 * Sans contour, l'extrusion reste À L'EXTÉRIEUR des lettres : elle ne remplit jamais une
 * contre-forme (l'œil du D, du R, l'ouverture du G restent ouverts).
 */
export const MotPixel: React.FC<{
  texte: string;
  px: number;
  couleur?: string;
  accent?: string;
  contour?: string | null;
  relief?: string | null;
  /** nombre de marches de l'extrusion (en pixels du lettrage) */
  marches?: number;
  /** espace entre les lettres, en pixels du lettrage */
  espace?: number;
  style?: React.CSSProperties;
}> = ({ texte, px, espace = 1, couleur = MARQUE.creme, accent = MARQUE.or, contour = MARQUE.encre, relief = MARQUE.rougeSombre, marches = 1, style }) => {
  const { g, lettre } = grilleDetail(texte, espace);
  const w = g[0].length, h = g.length;
  const m = contour ? 1 : 0; // marge pour le contour
  const W = w + 2 * m + marches, H = h + 2 * m + marches;
  const plein = (x: number, y: number) => y >= 0 && y < h && x >= 0 && x < w && g[y][x] > 0;
  /** (x, y) est-il dans une contre-forme de sa lettre (de la matière plus à droite ou plus bas) ? */
  const dedans = (x: number, y: number) => {
    if (x < 0 || x >= w || y < 0 || y >= h) return false;
    const L = lettre[x];
    if (L < 0) return false;
    for (let i = x + 1; i < w && lettre[i] === L; i++) if (g[y][i]) return true;
    for (let j = y + 1; j < h; j++) if (g[j][x]) return true;
    return false;
  };
  const rects: React.ReactNode[] = [];
  const couche = (dx: number, dy: number, grossi: boolean, fill: string, cle: string, dehors = false) => {
    for (let y = -1; y <= h; y++)
      for (let x = -1; x <= w; x++) {
        let on = plein(x, y);
        if (!on && grossi) for (let j = -1; j <= 1 && !on; j++) for (let i = -1; i <= 1 && !on; i++) on = plein(x + i, y + j);
        if (on && dehors && dedans(x + dx, y + dy)) on = false;
        if (on) rects.push(<rect key={`${cle}${x},${y}`} x={x + m + dx} y={y + m + dy} width={1.02} height={1.02} fill={fill} />);
      }
  };
  // extrusion (de la plus lointaine à la plus proche), puis contour, puis lettres
  if (contour) for (let k = marches; k >= 1; k--) couche(k, k, true, contour, `o${k}`);
  if (relief) for (let k = marches; k >= 1; k--) couche(k, k, false, relief, `e${k}`, !contour);
  if (contour) couche(0, 0, true, contour, 'c');
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) if (g[y][x]) rects.push(<rect key={`f${x},${y}`} x={x + m} y={y + m} width={1.02} height={1.02} fill={g[y][x] === 2 ? accent : couleur} />);
  return (
    <svg width={W * px} height={H * px} viewBox={`0 0 ${W} ${H}`} shapeRendering="crispEdges" style={{ display: 'block', ...style }}>
      {rects}
    </svg>
  );
};
