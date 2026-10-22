// Cotes de la brique « site » (vidéo 18, pas de tir). 1 u = 1 m, +Y en haut, dessus de la dalle à y = 0,
// coupe au plan z = 0 (vue depuis +Z), l'est et l'océan vers +X. Toutes les valeurs viennent du CONTRAT (section « Cotes »).

export const COTES_SITE = {
  /** le bloc de terrain va loin vers l'ouest et le nord (bords perdus dans la brume) ; il s'arrête à y = −30 */
  ouest: -1500,
  nord: -1500,
  fond: -30,
  /** strates moyennes (bords ondulés dans le shader) */
  sable: -4,
  calcaire: -13,
  argile: -21,
  /** dalle de béton */
  dalle: { x0: -30, x1: 30, z0: -40, z1: 0, bas: -2 },
  /** tranchée couverte (fond −14), puis fossé ouvert en escalier de x = −85 (surface) à x = −55 (−14) */
  tranchee: { x0: -55, x1: 8, z0: -17, z1: -3, fond: -14, fosse: -85 },
  /** table de lancement (dalle épaisse) et son trou sous les tuyères */
  table: { x0: -8, x1: 8, z0: -18, z1: -2 },
  trou: { x0: -4, x1: 4, z0: -14, z1: -6 },
  /** 4 piliers carrés de 1,8 m (x = ±7, z = −15 / −5), du fond de la tranchée au dessous de la table */
  piliers: [[-7, -15], [7, -15], [-7, -5], [7, -5]] as [number, number][],
  pilier: 1.8,
  /** déflecteur : coin d'acier, sommet (4, −2,5), pied (−10, −14) */
  deflecteur: { xHaut: 4, yHaut: -2.5, xBas: -10 },
  /** écorché : bande retirée devant la tranchée (le contrat dit z ∈ [−2,5, 0] ; on ouvre jusqu'à −3 pour voir DANS la tranchée) */
  ecorche: { x0: -55, x1: 8, z0: -3 },
  /** cratère de S02 autour de l'axe de la fusée */
  cratere: { x: 0, z: -10, rayon: 8.5 },
  /** plage : de x = 55 (y = 0) à x = 70 (y = −4), puis fond marin à −7 ; mer à y = −1,5 (rivage vers x ≈ 60,6) */
  plage: { x0: 55, x1: 70, bas: -4, fondMer: -7, mer: -1.5 },
  /** emprises laissées vides (rien de haut) */
  libres: {
    tour: { x0: 9, x1: 17, z0: -14, z1: -6 },
    paratonnerres: [[-40, -50], [40, -50], [0, -85]] as [number, number][],
  },
} as const;

/** grille des colonnes animées (1 × 1 m) : x ∈ [−85, 9], z ∈ [−19, 0] */
export const GRILLE = { x0: -85, x1: 9, z0: -19, z1: 0 } as const;

export const clamp01 = (t: number) => Math.max(0, Math.min(1, t));
export const seg = (v: number, a: number, b: number) => clamp01((v - a) / (b - a));
export const smooth = (t: number) => t * t * (3 - 2 * t);
export const H = (a: number, b: number, s = 0) => {
  const v = Math.sin(a * 127.1 + b * 311.7 + s * 74.7) * 43758.5453;
  return v - Math.floor(v);
};

/** fond du fossé ouvert (escalier de 0,5 m) pour une colonne qui finit en x1 ∈ [−84, −55] */
export const fondFosse = (x1: number) => -Math.round(((x1 - COTES_SITE.tranchee.fosse) * 14 * 2) / 30) / 2;

/** dessus de la plage (escalier de 0,5 m de large) au centre x */
export const dessusPlage = (x: number) => {
  const P = COTES_SITE.plage;
  const t = (x - P.x0) / (P.x1 - P.x0);
  return -Math.round(Math.max(0, Math.min(1, t)) * -P.bas * 4) / 4;
};
