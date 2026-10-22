import type { Cam, V3 } from '../../../kit/camera';

// Cotes du sommet (vidéo 17), au mètre, dans le repère de la tour AU REPOS (voir CONTRAT.md).
// Tout est enveloppé dans SuitTour par Sommet.tsx : ne jamais déformer ici.

/** Étages du bureau (dalle de la tour de y = 4n à 4n + 0,4 ; moquette posée dessus jusqu'à 4n + 0,42). */
export const ETAGES_BUREAU = [93, 94, 95, 96] as const;
export const solBureau = (n: number) => 4 * n + 0.42;
/** Plateau du bureau. */
export const PLATEAU = { x0: -19.9, x1: 7.95, z0: -19.9, z1: -0.05 };
/** Coin laissé libre pour l'évier (brique reseaux), étage 95 seulement. */
export const COIN_EVIER = { etage: 95, x0: -20, x1: -10, z0: -20, z1: -12 };
/** Gaine technique (brique reseaux) qui traverse les étages 93 à 95. */
export const GAINE = { x0: -17, x1: -13, z0: -12, z1: -8, yMax: 384 };

/** Pendule (amortisseur) : centre au repos, rayon, cadre, vérins. */
export const PENDULE = {
  centre: [0, 352, -1] as V3,
  rayon: 2.75,
  bloc: 0.5,
  cadreY: 368,
  /** ancrages des 8 câbles sous le cadre (rayon autour de l'axe) */
  rayonAncrage: 3.6,
  /** pieds des vérins sur le dessus du noyau (y = 344) */
  verinsY: 344.3,
  rayonVerins: 4.4,
  /** débattement maximal de la sphère par rapport à la tour (atrium de ±6 m, rayon 2,75) */
  debattement: 3.0,
};

/** Période du balancement de la tour (images) : celle de `balance` dans deformation.ts. */
export const PERIODE_BALANCE = 70;

export const REPERES_SOMMET = {
  cameras: {
    /** les 4 étages du bureau empilés (93 à 96), plateau x ≈ −10…0 */
    bureau: { pos: [-4.5, 382.6, 16], target: [-4.5, 380.2, -8], fov: 40 } as Cam,
    /** gros plan du pendule dans l'atrium, cadre en haut, vérins en bas */
    pendule: { pos: [0, 358.5, 25], target: [0, 357.2, -1], fov: 50 } as Cam,
    /** atrium + bureau au-dessus : la boule sous les étages qui tanguent */
    atrium: { pos: [0, 368, 62], target: [0, 366, -5], fov: 45 } as Cam,
  } satisfies Record<string, Cam>,
  /** points utiles (repère au repos : à passer dans deformePoint pour suivre la tour) */
  points: {
    sphere: [0, 352, -1] as V3,
    cadre: [0, 368, -1] as V3,
    tasse: [-4.0, solBureau(95) + 0.785, -5.75] as V3,
    chaise: [-0.6, solBureau(95), -4.2] as V3,
  },
  /** pieds de Mondo conseillés (taille ≈ 0,7) */
  mondo: {
    bureau: [2.6, solBureau(95), -2.2] as V3,
    pendule: [4.9, 344.02, 2.6] as V3,
  },
};
