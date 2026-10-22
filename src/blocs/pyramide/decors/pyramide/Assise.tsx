import React from 'react';
import type { Cam, V3 } from '../../../kit/camera';
import { worldMaterials } from '../../../kit/World';
import { demiCoteAssise, GABARIT } from './gabarit';
import { ASSISES_SOUS_TERRASSE, cxLogement, CZ_RANGEE, DEMI_COTE_EN_COURS, geometrieBlocPose, geometrieChantier, NB_LOGEMENTS, PAS_LOGEMENT, Y_TERRASSE } from './chantier';
import { Pyramide } from './Gradins';
import { PlateauLointain } from './PlateauLointain';

// L'ASSISE DE TRAVAIL : le décor des plans rapprochés S01, S02 et de l'arrivée de S11.
// C'est la pyramide en chantier tronquée à mi-hauteur (75 assises, terrasse à y = 75), avec en plus :
// le dessus détaillé (dalles à joints inégaux), l'assise suivante en cours de pose (pourtour et RANGÉE avec
// ses logements), des blocs en attente, des éclats, du mortier, et le plateau lointain en contrebas.
// Le recul de S01 révèle donc la pyramide en gradins sans changer de décor.

export type CoteAssise = 'est' | 'ouest';

/** Brume basse par défaut du décor (densité par unité de trajet) : un voile, le plateau reste lisible d'en haut. */
const BRUME_BASSE_ASSISE = 0.0008;

const miroirV = (p: V3, s: number): V3 => [p[0] * s, p[1], p[2]];
const miroirCam = (c: Cam, s: number): Cam => ({ ...c, pos: miroirV(c.pos, s), target: miroirV(c.target, s), roll: c.roll ? c.roll * s : c.roll });

export type Logement = {
  /** numéro du logement (0 à 8 ; 4 = le logement central, celui de l'image 0 et de la dernière image) */
  k: number;
  /** centre du logement (le centre du bloc une fois calé) */
  centre: V3;
  /** centre du FOND du logement, au niveau de la terrasse (la base du bloc une fois calé) */
  sol: V3;
  /** centre de la base du bloc quand il est sur son traîneau, ARRÊTÉ en face du logement (au niveau de la terrasse : ajouter la hauteur des patins) */
  arret: V3;
  /** la même, un cube AVANT le logement (position du bloc à l'image 0 de S01) */
  approche: V3;
};

function reperes(cote: CoteAssise) {
  const s = cote === 'est' ? 1 : -1;
  const Y = Y_TERRASSE;
  const zR = CZ_RANGEE + 0.5;
  const zC = zR + 1.45; // axe du couloir des traîneaux
  const logements: Logement[] = [];
  for (let k = 0; k < NB_LOGEMENTS; k++) {
    const x = cxLogement(k) + 0.5;
    logements.push({ k, centre: [s * x, Y + 0.5, zR], sol: [s * x, Y, zR], arret: [s * x, Y, zC], approche: [s * (x - 1.5), Y, zC] });
  }
  const xc = cxLogement(4) + 0.5;
  const demi = demiCoteAssise(ASSISES_SOUS_TERRASSE - 1);
  // ——— caméras conseillées (écrites pour le côté est ; miroir en x pour le côté ouest) ———
  const C = (c: Cam): Cam => miroirCam(c, s);
  const cameras = {
    /** S01, image 0 : à hauteur du bloc, de trois quarts ; le logement central vide, le bloc sur son traîneau un cube avant */
    s01Image0: C({ pos: [xc + 5.7, Y + 1.55, zR + 11.1], target: [xc - 0.4, Y + 0.8, zR + 0.9], fov: 38, bokeh: 2.2 }),
    /** S01, fin du lent travelling avant (juste avant la pose) */
    s01Avant: C({ pos: [xc + 5.2, Y + 1.5, zR + 10.0], target: [xc - 0.3, Y + 0.78, zR + 0.8], fov: 38, bokeh: 2.2 }),
    /** S01, fin du recul : la caméra est sortie au-dessus du vide, à l'est ; le flanc est en gradins au soleil, l'arête nord-est qui plonge */
    s01Recul: C({ pos: [118, Y + 27, -30], target: [32, Y + 4, -63], fov: 50 }),
    /** S02, début du travelling latéral : perpendiculaire à la rangée, à hauteur d'homme, face au logement 0 */
    s02Debut: C({ pos: [cxLogement(0) - 1, Y + 1.75, zR + 13], target: [cxLogement(0) - 1, Y + 1.05, zR], fov: 32, bokeh: 1.2 }),
    /** S02, fin du travelling : face au logement 6 */
    s02Fin: C({ pos: [cxLogement(6) + 2, Y + 1.75, zR + 13], target: [cxLogement(6) + 2, Y + 1.05, zR], fov: 32, bokeh: 1.2 }),
    /** S11, bas de la remontée : le long du flanc au soleil, l'arête en profil contre le ciel */
    s11AreteBas: C({ pos: [118, 16, -30], target: [84, 45, -84], fov: 40 }),
    /** S11, milieu de la remontée */
    s11AreteMilieu: C({ pos: [90, 50, -50], target: [66, 68, -66], fov: 40 }),
    /** S11, la caméra passe le bord de la terrasse au coin et découvre la rangée */
    s11AreteHaut: C({ pos: [70, Y + 7, -49], target: [44, Y + 2.5, -57], fov: 50 }),
    /**
     * S11, variante d'arrivée AVEC le contour pointillé dans le ciel : la caméra regarde le long de la rangée, vers le
     * coin proche ; le logement n'est plus qu'une entaille dans la rangée, une arête du contour monte en haut du cadre
     */
    s11ArriveeContour: C({ pos: [xc - 12, Y + 2.6, zR + 2.3], target: [xc, Y + 1.2, zR + 0.3], fov: 40, bokeh: 1.2 }),
    /** S11, arrivée : cadrage serré sur la rangée, le logement central vide au centre, le ciel au-dessus (écho de l'image 0 de S01) */
    s11Arrivee: C({ pos: [xc + 3.9, Y + 2.3, zR + 7.5], target: [xc, Y + 0.5, zR + 0.2], fov: 30, bokeh: 1.6 }),
  };
  return {
    /** côté de la pyramide où se trouve le chantier ('est' le matin, 'ouest' le soir : le flanc voisin est au soleil) */
    cote,
    /** signe en x de ce côté : +1 à l'est, −1 à l'ouest (le côté ouest est le miroir du côté est) */
    signe: s,
    /** nombre d'assises complètes sous la terrasse : <Pyramide assises={75}> a la même terrasse */
    assises: ASSISES_SOUS_TERRASSE,
    /** y de la terrasse où marchent les équipes et glissent les traîneaux */
    yTerrasse: Y,
    /** y du dessus des blocs posés de la rangée (et du pourtour de l'assise en cours) */
    yRangee: Y + 1,
    /** demi-côté de la terrasse (bord extérieur de l'assise 74) : 60,8 */
    demiCote: demi,
    /** axe de la rangée (elle court le long de X) et z de son axe */
    axeRangee: [1, 0, 0] as V3,
    zRangee: zR,
    /** z de la face de la rangée côté terrasse (les blocs posés s'arrêtent là) */
    zFaceRangee: CZ_RANGEE + 1,
    /** direction du vide derrière la rangée (nord) et direction de la terrasse (sud) */
    versVide: [0, 0, -1] as V3,
    versTerrasse: [0, 0, 1] as V3,
    /** direction du coin proche le long de la rangée : c'est aussi d'où vient le soleil (est le matin, ouest le soir) */
    versCoin: [s, 0, 0] as V3,
    /** bord nord de la terrasse (z) et bord latéral proche (x) ; au-delà : le vide */
    bordNord: -demi,
    bordLateral: s * demi,
    /** le coin de la terrasse le plus proche (départ de l'arête en gradins qui plonge) */
    coin: [s * demi, Y, -demi] as V3,
    /** les 9 logements de la rangée, du plus loin du coin (0) au plus près du coin (8) */
    logements,
    /** numéro du logement central */
    central: 4,
    logementCentral: logements[4],
    /** écart entre deux logements (unités) */
    pasLogement: PAS_LOGEMENT,
    /**
     * Couloir des traîneaux : bande de terrasse libre qui longe la rangée. Un traîneau y avance parallèlement à
     * la rangée, VERS LE COIN (`sens`). Un cube avant son logement, son bloc est en `logements[k].approche` ;
     * arrêté en face, en `logements[k].arret` ; il glisse alors de 1,45 unité vers le nord (−Z) pour se caler
     * en `logements[k].sol`.
     */
    couloir: { zMin: CZ_RANGEE + 1.05, zMax: CZ_RANGEE + 3.4, zAxe: zC, sens: [s, 0, 0] as V3 },
    /**
     * Zones des équipes pour le logement k. Les haleurs tiennent la corde dans le couloir, DEVANT le traîneau
     * (côté coin, vers le soleil) : de `de` (le plus proche du bloc) à `a`, en deux files écartées de `ecartFiles`.
     * Les hommes aux leviers sont DERRIÈRE le traîneau (`arriere`) puis au SUD du bloc pour le pousser dans son
     * logement (`sud`, ils regardent vers le nord).
     */
    zoneHaleurs: (k: number) => {
      const x = cxLogement(k) + 0.5;
      return { de: [s * (x + 3.4), Y, zC] as V3, a: [s * (x + 11.5), Y, zC] as V3, ecartFiles: 0.9 };
    },
    zoneLeviers: (k: number) => {
      const x = cxLogement(k) + 0.5;
      return {
        arriere: [[s * (x - 3.3), Y, zC - 0.4], [s * (x - 3.3), Y, zC + 0.4]] as V3[],
        sud: [[s * (x - 0.4), Y, zC + 1.25], [s * (x + 0.4), Y, zC + 1.25]] as V3[],
      };
    },
    /** zone libre de la terrasse pour les AUTRES équipes vues dans le recul (rectangle au sol : x entre xMin et xMax) */
    zoneAutresEquipes: { xMin: Math.min(s * 8, s * 50), xMax: Math.max(s * 8, s * 50), zMin: -54, zMax: -40 },
    /** blocs en attente sur la terrasse (centres au sol) : obstacles à éviter, [x, z] */
    blocsEnAttente: ([[4.8, -48.3], [54.2, -45.3], [39, -37.3], [22.8, -35.3], [-13, -46.5]] as [number, number][]).map(([x, z]) => [s * x, z] as [number, number]),
    /** brume basse conseillée pour ce décor (densité passée par défaut à <AssiseTravail brumeBasse>) */
    brumeBasse: BRUME_BASSE_ASSISE,
    cameras,
  };
}

/** Repères de l'assise de travail d'un côté donné ('est' par défaut ; 'ouest' = miroir en x). */
export const reperesAssise = (cote: CoteAssise = 'est') => (cote === 'est' ? REPERES_ASSISE : REPERES_OUEST);
/** Repères de l'assise de travail, côté EST (celui du matin : S01, S02). */
export const REPERES_ASSISE = reperes('est');
const REPERES_OUEST = reperes('ouest');
export type ReperesAssise = typeof REPERES_ASSISE;

export type PropsAssiseTravail = {
  /**
   * Côté du chantier : 'est' (défaut ; le matin, look DESERT_AUBE : le soleil vient de l'est, le long de la
   * rangée) ou 'ouest' (le soir, look DESERT_SOIR). Le côté ouest est le miroir exact du côté est.
   */
  cote?: CoteAssise;
  /** numéros des logements VIDES (0 à 8) ; les autres portent un bloc posé. Défaut : [4] (le logement central seul). */
  vides?: readonly number[];
  /** dessine le plateau lointain en contrebas (défaut true ; false si la scène a déjà son sol) */
  plateau?: boolean;
  /**
   * Brume basse : nappe de poussière qui noie le plateau et le pied de la pyramide vus d'en haut (c'est elle
   * qui donne le vide). Densité par unité de trajet ; défaut 0,0008 ; 0 = aucune.
   */
  brumeBasse?: number;
  /** ombres portées (défaut true) */
  ombres?: boolean;
};

/**
 * L'assise de travail. Centrée comme la pyramide (origine au centre de la base). Les repères utiles
 * (logements, couloir, caméras…) sont dans REPERES_ASSISE / reperesAssise(cote).
 */
export const AssiseTravail: React.FC<PropsAssiseTravail> = ({ cote = 'est', vides = [4], plateau = true, brumeBasse = BRUME_BASSE_ASSISE, ombres = true }) => {
  const mat = worldMaterials().solid;
  const s = cote === 'est' ? 1 : -1;
  const poses: React.ReactNode[] = [];
  for (let k = 0; k < NB_LOGEMENTS; k++) {
    if (vides.includes(k)) continue;
    poses.push(<mesh key={k} geometry={geometrieBlocPose(k)} material={mat} castShadow={ombres} receiveShadow={ombres} />);
  }
  return (
    <group>
      {/* la pyramide en gradins jusqu'à l'assise en cours (son rang de parement compris), sans dessus : le chantier le pose */}
      <Pyramide assises={ASSISES_SOUS_TERRASSE + 1} dessus={false} ombres={ombres} brumeBasse={brumeBasse} />
      <group scale={[s, 1, 1]}>
        <mesh geometry={geometrieChantier()} material={mat} castShadow={ombres} receiveShadow={ombres} />
        {poses}
      </group>
      {plateau ? <PlateauLointain ombres={ombres} brumeBasse={brumeBasse} ombrePyramide={ombres ? ASSISES_SOUS_TERRASSE + 1 : 0} /> : null}
    </group>
  );
};

/** Demi-côté de l'assise en cours de pose (60) et hauteur du sommet, pour mémoire. */
export const ASSISE_EN_COURS = { demiCote: DEMI_COTE_EN_COURS, y0: Y_TERRASSE, y1: Y_TERRASSE + 1, sommet: GABARIT.hauteur };
