// Petite police pixel maison (5 × 7, accents sur 2 rangs de plus) et chiffres compacts (3 × 5) :
// les numéros peints sur les blocs de granit, les pancartes « VENDU » et « À VENDRE ».
// Chaque glyphe est vérifié lettre par lettre : D a deux coins carrés à gauche (jamais lu « O »),
// U a le fond rond et les flancs droits, V se resserre sur trois rangs.

const G57: Record<string, string[]> = {
  '0': ['.###.', '#...#', '#..##', '#.#.#', '##..#', '#...#', '.###.'],
  '1': ['..#..', '.##..', '..#..', '..#..', '..#..', '..#..', '.###.'],
  '2': ['.###.', '#...#', '....#', '...#.', '..#..', '.#...', '#####'],
  '3': ['####.', '....#', '....#', '.###.', '....#', '....#', '####.'],
  '4': ['...#.', '..##.', '.#.#.', '#..#.', '#####', '...#.', '...#.'],
  '5': ['#####', '#....', '####.', '....#', '....#', '#...#', '.###.'],
  '6': ['.###.', '#....', '#....', '####.', '#...#', '#...#', '.###.'],
  '7': ['#####', '....#', '...#.', '..#..', '..#..', '..#..', '..#..'],
  '8': ['.###.', '#...#', '#...#', '.###.', '#...#', '#...#', '.###.'],
  '9': ['.###.', '#...#', '#...#', '.####', '....#', '....#', '.###.'],
  A: ['.###.', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'],
  D: ['####.', '#...#', '#...#', '#...#', '#...#', '#...#', '####.'],
  E: ['#####', '#....', '#....', '####.', '#....', '#....', '#####'],
  N: ['#...#', '##..#', '##..#', '#.#.#', '#..##', '#..##', '#...#'],
  R: ['####.', '#...#', '#...#', '####.', '#.#..', '#..#.', '#...#'],
  U: ['#...#', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'],
  V: ['#...#', '#...#', '#...#', '#...#', '.#.#.', '.#.#.', '..#..'],
  ' ': ['...', '...', '...', '...', '...', '...', '...'],
};
/** Accents : deux rangs posés au-dessus de la lettre de base. */
const ACCENTS: Record<string, { base: string; haut: string[] }> = {
  'À': { base: 'A', haut: ['.#...', '..#..'] },
};

const G35: Record<string, string[]> = {
  '0': ['###', '#.#', '#.#', '#.#', '###'],
  '1': ['.#.', '##.', '.#.', '.#.', '###'],
  '2': ['###', '..#', '###', '#..', '###'],
  '3': ['###', '..#', '###', '..#', '###'],
  '4': ['#.#', '#.#', '###', '..#', '..#'],
  '5': ['###', '#..', '###', '..#', '###'],
  '6': ['###', '#..', '###', '#.#', '###'],
  '7': ['###', '..#', '..#', '..#', '..#'],
  '8': ['###', '#.#', '###', '#.#', '###'],
  '9': ['###', '#.#', '###', '..#', '###'],
};

/** Une ligne de texte en grille de booléens (rangs de haut en bas). */
export type Grille = { w: number; h: number; plein: (x: number, y: number) => boolean };

/** Ligne en 5 × 7 (9 de haut si elle porte un accent). Caractères connus : chiffres, A D E N R U V À, espace. */
export function ligne57(texte: string): Grille {
  const accent = [...texte].some((c) => ACCENTS[c]);
  const h = accent ? 9 : 7;
  const rangs: string[] = Array.from({ length: h }, () => '');
  [...texte].forEach((c, i) => {
    const a = ACCENTS[c];
    const g = G57[a ? a.base : c];
    if (!g) throw new Error(`pixels.ts : caractère « ${c} » absent de la police`);
    const l = g[0].length;
    const haut = accent ? (a ? a.haut : ['.'.repeat(l), '.'.repeat(l)]) : [];
    const tout = [...haut, ...g];
    for (let y = 0; y < h; y++) rangs[y] += (i > 0 ? '.' : '') + tout[y];
  });
  return { w: rangs[0].length, h, plein: (x, y) => rangs[y]?.[x] === '#' };
}

/** Nombre en chiffres compacts 3 × 5. */
export function ligne35(texte: string): Grille {
  const rangs: string[] = ['', '', '', '', ''];
  [...texte].forEach((c, i) => {
    const g = G35[c];
    if (!g) throw new Error(`pixels.ts : chiffre « ${c} » absent`);
    for (let y = 0; y < 5; y++) rangs[y] += (i > 0 ? '.' : '') + g[y];
  });
  return { w: rangs[0].length, h: 5, plein: (x, y) => rangs[y]?.[x] === '#' };
}

/** Agrandit une grille d'un facteur entier. */
export const grossit = (g: Grille, k: number): Grille => ({ w: g.w * k, h: g.h * k, plein: (x, y) => g.plein(Math.floor(x / k), Math.floor(y / k)) });

/**
 * Le plus gros numéro qui tient dans une face de w × h pixels (marge comprise) : 5 × 7 agrandi si possible,
 * sinon 3 × 5.
 */
export function numeroPourFace(n: number | string, w: number, h: number, marge = 2): Grille {
  const s = String(n);
  const g = ligne57(s);
  for (let k = 4; k >= 1; k--) if (g.w * k <= w - 2 * marge && g.h * k <= h - 2 * marge) return grossit(g, k);
  return ligne35(s);
}
