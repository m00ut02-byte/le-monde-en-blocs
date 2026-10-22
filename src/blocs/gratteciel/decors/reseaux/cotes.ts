import type { Cam, V3 } from '../../../kit/camera';
import { deformePoint, EtatDeformation } from '../deformation';

// Cotes de la brique « réseaux » (vidéo 17), au repos, en mètres (contrat : src/blocs/gratteciel/CONTRAT.md).

/** Haut de la dalle de l'étage n (les objets se posent à +2 cm au-dessus). */
export const yDalle = (n: number) => 4 * n + 0.4;

export const GAINE = { x0: -17, x1: -13, z0: -12, z1: -8, haut: 384 };
/** Colonne montante ouverte en long (coupe), dans la gaine. */
export const COLONNE = { x: -15, z: -10, W: 1.6, bas: 0.02, haut: yDalle(95) + 0.6 };
export const ETAGES_TECHNIQUES = [20, 40, 60, 80] as const;
/** Hauteur où l'eau de la ville s'arrête sans pompe (étage 14). */
export const NIVEAU_VILLE = 56;
/** Réservoir 4 × 3 × 3 m, ouvert vers la caméra. Décalé à gauche de la colonne (x ≈ −17,8 au lieu de −15) pour ne pas être caché par elle. */
export const RESERVOIR = { x0: -19.7, x1: -15.9, z0: -17.5, z1: -14.5, h: 3 };
/** Hauteur de la dérivation qui verse dans le réservoir, au-dessus de la dalle. */
export const DERIVATION = 3.25;
/** Évier et robinet du 95e (bec au-dessus de la cuve). */
export const EVIER = { x: -14, z: -16, y: yDalle(95), bec: [-14, yDalle(95) + 1.32, -16.03] as V3 };

/** Ascenseurs : gaine basse (et gaine unique) x ∈ [10, 14] ; la gaine haute glisse à x ∈ [6, 10] en état « relais ». */
export const ASC = { x0: 10, x1: 14, z0: -10, z1: -6, haut: 392, decalageHaute: -4, palier: 50, yPalier: yDalle(50) };
export const PALIER = { x0: 4, x1: 18, z0: -14, z1: -0.05 };

const cam = (pos: V3, target: V3, fov: number): Cam => ({ pos, target, fov });

export const REPERES_RESEAUX = {
  cameras: {
    /** coupe de la gaine d'eau sur toute la hauteur des 4 pompes (étages 12 à 88), légèrement de côté */
    eau: cam([4, 205, 430], [-12, 205, -12], 38),
    /** gros plan d'un palier de pompe (étage 40 : colonne, pompe, réservoir) */
    pompe: cam([-21, 163.2, 17], [-15.2, 161.9, -13], 40),
    /** gros plan du robinet du 95e (3/4 au-dessus) */
    robinet: cam([-12.4, 382.6, -12.6], [-14, 381.25, -16.1], 42),
    /** gaine(s) d'ascenseur sur toute la hauteur, le palier de l'étage 50 au centre */
    ascenseurs: cam([26, 200, 450], [10, 200, -8], 38),
    /** palier de correspondance (sky lobby) de l'étage 50, au centre */
    palier: cam([12.5, 203.4, 21], [10.5, 202.1, -6], 48),
    /** haut de la gaine unique : treuil et câble (gag de la fibre qui lâche) */
    cable: cam([14.5, 388.4, 9], [12, 387.3, -8], 44),
  },
  points: {
    robinet: EVIER.bec,
    pompes: ETAGES_TECHNIQUES.map((n) => [-15, yDalle(n) + 2.1, -10] as V3),
    reservoirs: ETAGES_TECHNIQUES.map((n) => [-17.8, yDalle(n) + 1.5, -15] as V3),
    /** centre du palier de l'étage 50 (étiquette « SKY LOBBY ») */
    palier: [11, yDalle(50) + 2.6, -4] as V3,
    /** point où la fibre du câble unique lâche */
    rupture: [12, 386, -8] as V3,
  },
};

/** Caméra au repos qui suit la tour : décale position et cible du déplacement du point visé (à utiliser pour les gros plans). */
export function camSuitTour(c: Cam, etat: EtatDeformation): Cam {
  const [x, y] = deformePoint(c.target, etat);
  const dx = x - c.target[0];
  const dy = y - c.target[1];
  return { ...c, pos: [c.pos[0] + dx, c.pos[1] + dy, c.pos[2]], target: [x, y, c.target[2]] };
}
