// Piste A — « Cube Curieux » : palette de la marque et « peaux » de la mascotte.
// 1 couleur de marque (violet tiré vers le bleu, teinte ≈ 255°) + 1 accent (jaune soleil, le même
// que les sous-titres des vidéos) + des neutres (crème, nuit, encre). Plus d'ambre : le coin détaché
// est un morceau VIOLET du cube, et c'est l'intérieur (les faces de coupe) qui est doré et lumineux.

export const MARQUE = {
  /** couleur de marque : violet bleuté (teinte 257°, la même à plat et en 3D — mesurée sur le rendu ; à distance du pourpre) */
  violet: '#7650DC',
  violetClair: '#A98BFF',
  violetSombre: '#3F2399',
  /** accent : jaune soleil (= jaune des sous-titres de la chaîne) */
  jaune: '#FFD43B',
  jauneClair: '#FFF3B0',
  /** neutres */
  creme: '#FFF6E0',
  nuit: '#22124F',
  encre: '#160B33',
};

/** Couleurs d'une mascotte (une « peau ») : sert aussi à comparer des variantes. */
export type Peau = {
  nom: string;
  /** tons du corps, tirés au hasard par carreaux de 2 × 2 pixels (écart volontairement très faible) */
  corps: string[];
  /** biseau clair (haut/gauche de chaque face) et sombre (bas/droite) : 1 texel, discret */
  clair: string;
  sombre: string;
  /** paupières */
  paupiere: string;
  /** blanc de l'œil, pupille, reflet */
  oeil: string;
  pupille: string;
  reflet: string;
  /** sourcils et bouche */
  trait: string;
  joue: string;
  langue: string;
  pieds: string;
  /** l'intérieur lumineux : parois du creux et faces de coupe du coin détaché */
  or: string[];
};

/** Peau retenue : violet bleuté, intérieur doré. */
export const PEAU_VIOLET: Peau = {
  nom: 'violet',
  // couleurs de TEXTURE : un peu plus bleues et plus claires que la couleur de marque, parce que la courbe de
  // tons « film » du plateau (ACES) fonce les violets et les tire vers le pourpre (≈ +6° de teinte en pleine
  // lumière). La matière de la mascotte ignore les reflets du ciel (voir sansReflets) : rendu mesuré
  // ≈ MARQUE.violet sur le plateau jaune comme sur l'image de fin ; ≈ 251° à l'ombre sous la lumière des vidéos.
  corps: ['#8468FF', '#866BFF', '#8265FD', '#8468FF'],
  clair: '#9580FF',
  sombre: '#7257F0',
  paupiere: '#6850E4',
  oeil: '#FFF6E0',
  pupille: '#160B33',
  reflet: '#FFFFFF',
  trait: '#160B33',
  joue: '#C294F8',
  langue: '#FF7A8A',
  pieds: '#5C3CC0',
  // idem : un or plus orangé en texture, qui ressort jaune soleil une fois éclairé
  or: ['#FFAA00', '#FFA400', '#FFB000'],
};

/** Peau des versions plates (icône, logotype, filigrane) : la couleur de marque exacte, en aplat. */
export const PEAU_PLATE: Peau = { ...PEAU_VIOLET, nom: 'plat', corps: [MARQUE.violet], clair: MARQUE.violetClair, pieds: MARQUE.violetSombre };

// ——— variantes de couleur explorées à la 1re itération (gardées pour mémoire, voir Explo.tsx) ———
export const PEAU_FRAMBOISE: Peau = {
  ...PEAU_VIOLET,
  nom: 'framboise',
  corps: ['#E8336D', '#EC3F76', '#DF2C65', '#F04B80'],
  clair: '#FF7FA6',
  sombre: '#B81E4E',
  paupiere: '#C92459',
  pupille: '#2A0A16',
  trait: '#2A0A16',
  joue: '#FF9A5C',
  langue: '#FFB0A0',
  pieds: '#7A1232',
};

export const PEAU_SUCRE: Peau = {
  ...PEAU_VIOLET,
  nom: 'sucre',
  corps: ['#FFF3DC', '#FFF7E6', '#FBEBD0', '#FFF9EC'],
  clair: '#FFFFFF',
  sombre: '#E6CFA8',
  paupiere: '#EBD6B2',
  oeil: '#FFFFFF',
  pupille: '#1A120C',
  trait: '#1A120C',
  joue: '#FF9A7A',
  langue: '#FF7A6A',
  pieds: '#3A2494',
};

export const PEAU_LAGON: Peau = {
  ...PEAU_VIOLET,
  nom: 'lagon',
  corps: ['#12B5A4', '#18BDAC', '#0FAA9A', '#22C6B4'],
  clair: '#6FE8D8',
  sombre: '#0A7F74',
  paupiere: '#0C9488',
  pupille: '#062A2A',
  trait: '#062A2A',
  joue: '#FFB08A',
  langue: '#FF7A6A',
  pieds: '#07564F',
};
