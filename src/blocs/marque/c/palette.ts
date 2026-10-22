// Palette de la marque « Le Monde en Blocs » (piste C).
// 1 couleur forte (le bleu de la planète) + 1 accent (le jaune du soleil bas des vidéos) + neutres.

export const MARQUE = {
  /** couleur de marque : bleu océan de la mascotte */
  bleu: '#2B6FF2',
  bleuClair: '#62A8FF',
  bleuSombre: '#1B47B8',
  /** accent : jaune soleil (fond de l'avatar, bouton, mots forts) — même famille que le jaune des titres */
  jaune: '#FFC42E',
  jauneClair: '#FFD84A',
  jauneSombre: '#F2A100',
  /** orange d'aube (fin de vidéo) */
  orange: '#FF8A3C',
  /** neutres */
  nuit: '#0E1836', // encre bleu nuit (contours, fonds sombres, écran de fin)
  nuitClair: '#1C2B5C',
  creme: '#FFF4DC',
  blanc: '#FFFFFF',
  /** couleurs internes à la mascotte (jamais utilisées seules) */
  vert: '#2E9E3A',
  vertClair: '#5AC955',
  vertSombre: '#1F7A2E',
  lune: '#FFFDF2',
  joue: '#FF8FA3',
  langue: '#FF7B6B',
} as const;

/** Un jeu de tons pour peindre la planète (du plus clair au plus sombre). */
export type Tons = {
  /** mer : plaque du visage, 1er anneau, 2e anneau / ombre, ombre profonde, fond d'ombre */
  mer: [string, string, string, string, string];
  /** terre : intérieur clair, liseré de silhouette, ombre, ombre profonde */
  terre: [string, string, string, string];
  /** glace : lumière, ombre */
  glace: [string, string];
  lune: { fond: string; cratere: string; bord: string };
  visage: { blanc: string; encre: string; paupiere: string; sourcil: string; langue: string; joue: string; reflet: string };
  /** variation de luminosité par bloc hors du visage (0 = aplat) */
  grain: number;
};

/** Les couleurs exactes de la marque : version à plat (icône, filigrane, logotype). */
export const TONS_PLAT: Tons = {
  mer: [MARQUE.bleu, '#2767EA', '#1F5AD6', MARQUE.bleuSombre, '#173C9E'],
  terre: [MARQUE.vertClair, MARQUE.vert, MARQUE.vertSombre, '#17612A'],
  glace: [MARQUE.creme, '#E4D9BF'],
  lune: { fond: MARQUE.lune, cratere: '#D8CFB4', bord: MARQUE.nuit },
  visage: { blanc: '#FFFFFF', encre: '#0B1535', paupiere: '#1B50C4', sourcil: '#0A2468', langue: MARQUE.langue, joue: MARQUE.joue, reflet: '#FFFFFF' },
  grain: 0,
};

/**
 * Les pigments de la version 3D : ce ne sont PAS les couleurs de la marque mais les teintes à peindre sur les
 * pavés pour que, une fois éclairées et passées dans l'étalonnage « film » du plateau, elles RESSORTENT aux
 * couleurs de la marque (contrôlé à la pipette sur logo.png : la mer éclairée doit tomber entre #2B6FF2 et #3379F6).
 */
export const PIGMENTS: Tons = {
  mer: ['#205CE8', '#1D54DC', '#1949C8', '#153EAE', '#113392'],
  terre: ['#30AC34', '#218A33', '#1A7430', '#145E28'],
  glace: ['#FFF6E0', '#E2D8C2'],
  lune: { fond: '#FFFDF2', cratere: '#BEB9CE', bord: '#6E7596' },
  visage: { blanc: '#F4EEDD', encre: '#050A1E', paupiere: '#1746C0', sourcil: '#0A2468', langue: '#FF7B6B', joue: '#FF8FA3', reflet: '#F4EEDD' },
  grain: 0.03,
};
