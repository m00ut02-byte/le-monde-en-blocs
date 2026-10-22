// Lettres en pixels dessinées pour la marque (aucune police externe) :
//   - GROS : capitales « en blocs » de 6 × 8, traits de 2 pixels → le logotype et le nom du filigrane.
//     Le C est un vrai « C » carré, ouvert sur 4 pixels à droite (jamais confondu avec O ou G).
//   - PETIT : capitales de 5 pixels de haut → le texte gravé sur le bouton de fin.

export type Police = Record<string, string[]>;

export const GROS: Police = {
  C: ['######', '######', '##....', '##....', '##....', '##....', '######', '######'],
  U: ['##..##', '##..##', '##..##', '##..##', '##..##', '##..##', '######', '######'],
  B: ['#####.', '######', '##..##', '#####.', '#####.', '##..##', '######', '#####.'],
  E: ['######', '######', '##....', '#####.', '#####.', '##....', '######', '######'],
  R: ['#####.', '######', '##..##', '######', '#####.', '##.##.', '##..##', '##..##'],
  I: ['######', '######', '..##..', '..##..', '..##..', '..##..', '######', '######'],
  X: ['##..##', '##..##', '.####.', '..##..', '..##..', '.####.', '##..##', '##..##'],
  A: ['.####.', '######', '##..##', '##..##', '######', '######', '##..##', '##..##'],
  // « À » : 3 rangées de plus au-dessus (l'accent dépasse de la ligne)
  'À': ['.##...', '..##..', '......', '.####.', '######', '##..##', '##..##', '######', '######', '##..##', '##..##'],
  D: ['#####.', '######', '##..##', '##..##', '##..##', '##..##', '######', '#####.'],
  M: ['##....##', '###..###', '########', '##.##.##', '##....##', '##....##', '##....##', '##....##'],
  N: ['##...##', '###..##', '####.##', '#######', '##.####', '##..###', '##...##', '##...##'],
  '!': ['##', '##', '##', '##', '##', '..', '##', '##'],
  ' ': ['....', '....', '....', '....', '....', '....', '....', '....'],
};

export const PETIT: Police = {
  A: ['.##.', '#..#', '####', '#..#', '#..#'],
  B: ['###.', '#..#', '###.', '#..#', '###.'],
  O: ['.##.', '#..#', '#..#', '#..#', '.##.'],
  N: ['#..#', '##.#', '#.##', '#..#', '#..#'],
  E: ['####', '#...', '###.', '#...', '####'],
  T: ['###', '.#.', '.#.', '.#.', '.#.'],
  I: ['###', '.#.', '.#.', '.#.', '###'],
  '-': ['...', '...', '###', '...', '...'],
};

/** largeur d'un texte en pixels de police (1 pixel d'espace entre les lettres) */
export const largeurTexte = (police: Police, texte: string) => texte.split('').reduce((a, c) => a + police[c][0].length + 1, -1);

/** hauteur des capitales d'une police (les lettres accentuées dépassent au-dessus) */
export const hauteurPolice = (police: Police) => Math.min(...Object.values(police).map((g) => g.length));

/** liste des pixels allumés d'un texte : [x, y] en pixels de police, origine en haut à gauche des capitales (y < 0 = accent) */
export function pixelsTexte(police: Police, texte: string): [number, number][] {
  const out: [number, number][] = [];
  const H = hauteurPolice(police);
  let cx = 0;
  for (const c of texte) {
    const g = police[c];
    const dy = H - g.length;
    g.forEach((ligne, y) => ligne.split('').forEach((p, x) => (p === '#' ? out.push([cx + x, y + dy]) : null)));
    cx += g[0].length + 1;
  }
  return out;
}

/** vrai si le pixel (x, y) appartient au texte posé en (x0, y0) */
export function dansTexte(police: Police, texte: string, x0: number, y0: number, x: number, y: number): boolean {
  const h = police[texte[0]].length;
  if (y < y0 || y >= y0 + h) return false;
  let cx = x0;
  for (const c of texte) {
    const g = police[c];
    const w = g[0].length;
    if (x >= cx && x < cx + w) return g[y - y0][x - cx] === '#';
    cx += w + 1;
  }
  return false;
}
