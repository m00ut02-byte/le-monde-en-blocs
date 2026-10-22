// Identité « DRING » (piste D) — palette de marque.
// 1 couleur forte (rouge réveil) + 1 accent (or des cloches = lumière dorée des vidéos) + neutres.

export const MARQUE = {
  /** nom de la chaîne (« Dring » dans un texte courant ; « DRiNG » réservé au logotype) */
  nom: 'DRING',
  identifiant: '@dring',
  /** identifiants de repli si @dring est déjà pris */
  replis: ['@dring.demain', '@dringdemain', '@chainedring'],
  devise: 'Chaque jour, une histoire qui réveille.',

  /** couleur de marque : rouge réveil */
  rouge: '#E8432A',
  rougeClair: '#F4623F',
  rougeSombre: '#B32C1B',
  /** accent : or des cloches */
  or: '#FFC233',
  orClair: '#FFE08A',
  orSombre: '#D9901A',
  /** neutres */
  nuit: '#103B48', // fond de marque (bleu pétrole nuit)
  nuitClair: '#1C5A6B',
  nuitSombre: '#0A222B',
  creme: '#FFF1D2', // cadran, textes clairs
  cremeSombre: '#E9CFA0',
  encre: '#1A120C', // yeux, contours (même encre que l'habillage des vidéos)
  joue: '#F59A7A',
};

/** Jeu de tons d'une matière peinte en pixels. */
export type Tons = { base: string[]; clair: string; sombre: string };

/**
 * Tons des MATIÈRES 3D. Ce ne sont pas les couleurs de marque : l'étalonnage « film » du kit (ACES)
 * écrase le vert et le bleu des couleurs saturées. Ces tons sont donc plus clairs et moins saturés,
 * réglés par prélèvement de pixels pour que le RENDU retombe sur les couleurs de MARQUE ci-dessus.
 */
export const TONS = {
  rouge: { base: ['#C43122', '#C12F20', '#C83424', '#BE2D1F'], clair: '#D84A32', sombre: '#8F2C1C' } as Tons,
  or: { base: ['#FF9C00', '#FC9800', '#FFA008', '#F99400'], clair: '#FFD060', sombre: '#C37809' } as Tons,
  creme: { base: ['#E8BD86', '#E6BA82', '#EAC08A'], clair: '#F2D2A4', sombre: '#968364' } as Tons,
  encre: { base: ['#2A1E19', '#251A15', '#30231C'], clair: '#4A382E', sombre: '#1A120C' } as Tons,
  rougeSombre: { base: ['#8F2C1C', '#8A2A1A', '#942E1E'], clair: '#A83420', sombre: '#6A1E12' } as Tons,
};

/** Habillage d'une mascotte. */
export type StyleDring = {
  corps: Tons;
  cloches: Tons;
  pieds: Tons;
  gants: Tons;
  /** fond du cadran et couleur des traits du visage */
  cadran: Tons;
  trait: string;
  reflet: string;
  joue: string;
  langue: string;
  /** lueur propre du cadran (0 = aucune) : le visage reste lisible même à l'ombre */
  lueur: number;
  /** petite lumière chaude devant le cadran (« veilleuse ») : éclaire le sol et le dessous des cloches */
  veilleuse: number;
};

export const STYLE_DRING: StyleDring = {
  corps: TONS.rouge,
  cloches: TONS.or,
  pieds: TONS.or,
  gants: TONS.creme,
  cadran: TONS.creme,
  trait: MARQUE.encre,
  reflet: '#FFFFFF',
  joue: '#B1564C',
  langue: '#C43122',
  lueur: 0.62,
  veilleuse: 0.4,
};

/**
 * Dring DANS une vidéo (look GOLDEN_HOUR du kit : exposition plus basse, soleil plus chaud) :
 * mêmes couleurs de marque à l'arrivée, donc des matières plus claires et un cadran qui luit davantage.
 */
export const STYLE_EXTERIEUR: StyleDring = {
  ...STYLE_DRING,
  corps: { base: ['#F0503A', '#EC4C36', '#F4553F', '#E84832'], clair: '#FF7A5A', sombre: '#B93A28' },
  cloches: { base: ['#FFC040', '#FDBC3A', '#FFC448', '#FAB834'], clair: '#FFE9A8', sombre: '#DE9A2A' },
  pieds: { base: ['#FFC040', '#FDBC3A', '#FFC448', '#FAB834'], clair: '#FFE9A8', sombre: '#DE9A2A' },
  cadran: { base: ['#F6DDB2', '#F4DAAE', '#F8E0B7'], clair: '#FFF0D6', sombre: '#B9A27A' },
  joue: '#E07A66',
  langue: '#F0503A',
  lueur: 0.35,
  veilleuse: 0.5,
};

/** Version à plat (icônes 2D, filigrane) : les couleurs de marque telles quelles. */
export const STYLE_PLAT: StyleDring = {
  ...STYLE_DRING,
  corps: { base: [MARQUE.rouge], clair: MARQUE.rougeClair, sombre: MARQUE.rougeSombre },
  cloches: { base: [MARQUE.or], clair: MARQUE.orClair, sombre: MARQUE.orSombre },
  cadran: { base: [MARQUE.creme], clair: '#FFFFFF', sombre: MARQUE.cremeSombre },
  joue: MARQUE.joue,
  langue: MARQUE.rouge,
};
