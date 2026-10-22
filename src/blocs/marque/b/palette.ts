// Piste B — « Bloc-Notes » : palette de marque et schémas de couleurs de la mascotte.
// 1 couleur forte (bleu encre) + 1 accent (jaune crayon) + neutres (papier, encre nuit).
// Le bleu n'est pas que le décor : Mémo a le visage dessiné au stylo bleu, il emporte donc la couleur
// de marque avec lui (filigrane, narrateur dans les vidéos).

export const PAL_B = {
  /** couleur de marque : bleu encre (fond du logo) */
  marque: '#2B50F0',
  marqueSombre: '#16257A',
  marqueClair: '#5578FF',
  /** bleu stylo : nuance sombre de la marque, pour le visage de Mémo (9:1 sur le papier) */
  stylo: '#1C2DA8',
  /** accent : jaune crayon (crayon, bouton, mots forts) */
  accent: '#FFC62E',
  accentSombre: '#D98A0E',
  /** neutres */
  papier: '#FFEFC6',
  papierOmbre: '#E3D0A0',
  encre: '#141A3C', // encre nuit : contours, reliure, pieds
  blanc: '#FFFFFF',
  /** petites touches (jamais en aplat) */
  joue: '#FF7A66',
  marge: '#EE9AB8',
  gomme: '#FF8BA0',
  kraft: '#B98B55',
  metal: '#EEF2FA',
};

export type Schema = {
  id: string;
  /** toile de fond : couleur à l'horizon, en haut, et halo derrière la tête */
  fond: string;
  fondHaut: string;
  halo: string;
  /** teinte du sol éclairé */
  sol: string;
  /** papier : teintes tirées au hasard pixel par pixel */
  papier: string[];
  papierOmbre: string;
  /** lignes du carnet et marge d'écolier */
  ligne: string;
  marge: string;
  /** reliure du dessus */
  reliure: string[];
  reliureOmbre: string;
  anneau: string;
  /** crayon */
  crayon: string;
  crayonOmbre: string;
  /** mains (moufles de papier) et pieds */
  mains: string;
  mainsOmbre: string;
  pieds: string;
  /** visage : encre du stylo */
  encre: string;
  joue: string;
  langue: string;
};

/** Schéma retenu : bloc de papier crème, visage au stylo bleu, reliure encre nuit, crayon jaune, fond bleu encre. */
export const SCHEMA_ENCRE: Schema = {
  id: 'encre',
  fond: '#2A4CD6',
  fondHaut: '#16257A',
  halo: '#5578FF',
  sol: '#2458F2',
  papier: ['#FFEFC6', '#FFEFC6', '#FFF3D2', '#FBE8BA'],
  papierOmbre: PAL_B.papierOmbre,
  ligne: '#F1E6CB',
  marge: PAL_B.marge,
  reliure: ['#27328A', '#27328A', '#2E3A98', '#222B7A'],
  reliureOmbre: '#10164A',
  anneau: PAL_B.metal,
  crayon: PAL_B.accent,
  crayonOmbre: PAL_B.accentSombre,
  mains: PAL_B.papier,
  mainsOmbre: PAL_B.papierOmbre,
  pieds: '#222B7A',
  encre: '#18279A', // un rien plus sombre que le bleu stylo : rendu, il retombe sur #1C2DA8
  joue: PAL_B.joue,
  langue: '#FF6F6F',
};

/** Variante d'exploration (écartée) : bloc jaune « pense-bête », reliure vermillon, fond nuit. */
export const SCHEMA_PENSE_BETE: Schema = {
  ...SCHEMA_ENCRE,
  id: 'pensebete',
  fond: '#1B2260',
  fondHaut: '#12163F',
  halo: '#2C3690',
  sol: '#1B2260',
  papier: ['#FFD23F', '#FFD23F', '#FFDA5C', '#F7C52E'],
  papierOmbre: '#E3AE1C',
  ligne: '#F2BC2A',
  reliure: ['#F0502E', '#F0502E', '#F66444', '#DC4324'],
  reliureOmbre: '#B5341A',
  crayon: '#3E7BFF',
  crayonOmbre: '#2456D0',
  pieds: '#12163F',
  encre: '#1B1535',
  joue: '#FF8A4A',
};

/** Variante d'exploration (écartée) : papier crème, reliure encre sombre, fond vermillon. */
export const SCHEMA_VERMILLON: Schema = {
  ...SCHEMA_ENCRE,
  id: 'vermillon',
  fond: '#F2542D',
  fondHaut: '#D93D1C',
  halo: '#FF7A52',
  sol: '#F2542D',
};

export const SCHEMAS: Record<string, Schema> = { encre: SCHEMA_ENCRE, pensebete: SCHEMA_PENSE_BETE, vermillon: SCHEMA_VERMILLON };

const h2 = (n: number) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, '0');
const rgb = (h: string): [number, number, number] => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
/** Mélange de deux couleurs hex (t = 0 → a, t = 1 → b). */
export function melange(a: string, b: string, t: number): string {
  const A = rgb(a), B = rgb(b);
  return `#${h2(A[0] + (B[0] - A[0]) * t)}${h2(A[1] + (B[1] - A[1]) * t)}${h2(A[2] + (B[2] - A[2]) * t)}`;
}
