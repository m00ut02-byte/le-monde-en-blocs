import React from 'react';
import { VoxelWorld, worldMaterials } from '../../kit/World';
import { Cam, dist, V3 } from '../../kit/camera';
import type { Look } from '../../kit/Stage';
import { brumeRecul, clamp, LOOK_DOREE, LOOK_MATIN, matiereCubes, nuanceNature, sm, teinteNature } from './nature/outils';
import { getMontagnes, Montagnes } from './nature/relief';
import { anneauNuages, Nuages } from './nature/nuages';
import { GEO, getTerrainVallee, hauteurSol, PRAIRIE, ruisseauX, YOFF, Z_BARRAGE, Z_SEUIL, ZONE } from './nature/terrainVallee';

// LA VALLÉE DE L'IDAHO (S02, S10, S11) : une vallée de montagne en août, à poser telle quelle dans un <Stage>
// (coordonnées MONDE, aucune position à donner) :
//   <Stage cam={cam} look={REPERES_VALLEE.look('doree', cam)} {...REPERES_VALLEE.ombres(cam)}><Vallee /></Stage>
// Centre de la prairie d'atterrissage = origine, dessus de la prairie à y = 0, +X = est, +Z = sud.
// La vallée court du nord (elle remonte et se referme sur les sommets) au sud ; le ruisseau longe la prairie à l'est,
// la contourne par le sud et file vers le sud-ouest, où se construit le petit barrage neuf.

export type PropsVallee = {
  /**
   * Le petit barrage neuf, 0 → 1 (défaut 0 = absent). Les 6 tronçons apparaissent un par un (des deux berges vers
   * le milieu, avec un petit rebond), puis la retenue monte d'un bloc derrière lui (de 0,5 à 1). Aucun maillage reconstruit.
   */
  barrage?: number;
  /** montagnes lointaines en gros blocs (défaut true ; false pour un plan serré qui regarde le sol) */
  lointain?: boolean;
  /** fleurs et touffes d'herbe de la prairie (défaut true) */
  semis?: boolean;
  /** nuages en blocs au-dessus des sommets (défaut true) */
  nuages?: boolean;
};

const TROU = { x0: ZONE.x0, x1: ZONE.x0 + ZONE.sx, z0: ZONE.z0, z1: ZONE.z0 + ZONE.sz };
const NUAGES = anneauNuages([0, 0, -100], 3, 26, 130);

/** rebond d'apparition d'un tronçon (0 → 1, dépasse un peu) */
const pop = (k: number) => (k <= 0 ? 0 : k >= 1 ? 1 : 1 + 2.70158 * Math.pow(k - 1, 3) + 1.70158 * Math.pow(k - 1, 2));

export const Vallee: React.FC<PropsVallee> = ({ barrage = 0, lointain = true, semis = true, nuages = true }) => {
  const t = getTerrainVallee();
  const mats = worldMaterials();
  const b = clamp(barrage, 0, 1);
  const niveau = sm(0.5, 1, b);
  const NT = GEO.barrage.troncons;
  return (
    <group>
      <VoxelWorld grid={t.grille} position={[ZONE.x0, -YOFF, ZONE.z0]} tint={teinteNature} nuance={nuanceNature} />
      {semis ? <mesh geometry={t.semis} material={matiereCubes()} receiveShadow /> : null}
      {b > 0.001
        ? t.troncons.map((tr, n) => {
            const k = clamp((b / 0.72) * NT - tr.rang, 0, 1);
            if (k <= 0) return null;
            return (
              <group key={n} position={[0, GEO.barrage.yBase, 0]} scale={[1, pop(k), 1]}>
                <VoxelWorld grid={tr.grille} position={[tr.pos[0], tr.pos[1] - GEO.barrage.yBase, tr.pos[2]]} tint={teinteNature} />
              </group>
            );
          })
        : null}
      {niveau > 0.001 ? <mesh geometry={t.retenue} material={mats.water} position={[0, niveau - 1 - 0.004, 0]} receiveShadow renderOrder={1} /> : null}
      {lointain ? <Montagnes trou={TROU} /> : null}
      {nuages ? <Nuages liste={NUAGES} /> : null}
    </group>
  );
};

// ——— Repères ———
const Bg = GEO.barrage;
const surBarrage = (travers: number, courant = 0, y = Bg.yCrete): V3 => [Bg.centre[0] + Bg.travers[0] * travers + Bg.courant[0] * courant, y, Bg.centre[1] + Bg.travers[1] * travers + Bg.courant[1] * courant];

/** Points de pose des caisses dans la prairie (spirale régulière : jamais deux au même endroit), y = 0. */
const POSES: V3[] = Array.from({ length: 14 }, (_, n) => {
  const r = Math.sqrt((n + 0.6) / 14.5), a = n * 2.399963;
  return [Math.round(PRAIRIE.cx + Math.cos(a) * r * (PRAIRIE.rx - 3)) + 0.5, 0, Math.round(PRAIRIE.cz + Math.sin(a) * r * (PRAIRIE.rz - 4)) + 0.5] as V3;
});

/** Tracé du ruisseau (surface de l'eau), du nord au sud, un point tous les 6 de z. */
const TRACE: V3[] = Array.from({ length: 60 }, (_, n) => {
  const z = -210 + n * 6;
  return [ruisseauX(z), z >= Z_SEUIL ? GEO.eauAval : GEO.eauAmont, z] as V3;
});

const LOOKS = { doree: LOOK_DOREE, matin: LOOK_MATIN };

export const REPERES_VALLEE = {
  prairie: {
    /** centre de la prairie d'atterrissage (dessus de l'herbe) */
    centre: [PRAIRIE.cx, 0, PRAIRIE.cz] as V3,
    /** demi-axes de l'ellipse plane et libre (aucun arbre, aucun rocher, aucune touffe haute) */
    rayonX: PRAIRIE.rx,
    rayonZ: PRAIRIE.rz,
    y: 0,
    /** 14 points de pose pour les caisses (du centre vers les bords) */
    poses: POSES,
    /** point du bas du cadre de S02 où le premier parachute touche l'herbe */
    premierPose: [-6.5, 0, 30.5] as V3,
  },
  ruisseau: {
    /** x du ruisseau pour un z (−232 ≤ z ≤ 152) */
    x: ruisseauX,
    /** ligne brisée de la surface de l'eau, du nord au sud */
    trace: TRACE,
    /** demi-largeur moyenne du lit */
    demiLargeur: 2.6,
    /** y de la surface : en amont du seuil (à fleur de prairie) et en aval (ravine, un bloc plus bas) */
    yAmont: GEO.eauAmont,
    yAval: GEO.eauAval,
    /** z du petit seuil (chute d'un bloc) */
    zSeuil: Z_SEUIL,
    /** berge la plus proche de la prairie, à l'est : là où les castors de S10 se mettent à l'eau */
    miseALEau: [ruisseauX(8) - 3.6, 0, 8.5] as V3,
    /** milieu du lit au même endroit (nage) */
    nage: [ruisseauX(8), GEO.eauAmont, 8.5] as V3,
    /** berge sud de la prairie (le ruisseau la contourne) : autre point de mise à l'eau, face à la caméra de S10 */
    miseALEauSud: [ruisseauX(52) - 0.5, 0, 46.5] as V3,
  },
  barrage: {
    /** milieu de la crête (dessus), sens du courant et sens du travers (vecteurs unitaires en x, z) */
    centre: surBarrage(0),
    courant: Bg.courant,
    travers: Bg.travers,
    /** les deux bouts de la crête (ouest, est) */
    bouts: [surBarrage(-Bg.demi + 1.5), surBarrage(Bg.demi - 1.5)] as [V3, V3],
    longueur: Bg.demi * 2,
    yCrete: Bg.yCrete,
    /** cap (degrés, 0 = +Z) d'un personnage posé sur la crête qui regarde vers l'amont (la retenue, la prairie) */
    capAmont: (Math.atan2(-Bg.courant[0], -Bg.courant[1]) * 180) / Math.PI,
    /** Geronimo sur la crête (dernière image de S11), un second castor à côté */
    castor: surBarrage(-1.2),
    castor2: surBarrage(3.4),
    /** berge ouest, juste en amont du barrage : où Mondo se pose (y = 0, herbe) */
    mondo: surBarrage(-Bg.demi - 2.5, -4, 0),
    /** milieu de la retenue et y de sa surface selon la prop `barrage` */
    retenue: [Bg.centre[0] - Bg.courant[0] * 9, GEO.eauAmont, Bg.centre[1] - Bg.courant[1] * 9] as V3,
    ySurface: (barrage: number) => GEO.eauAval + sm(0.5, 1, clamp(barrage, 0, 1)),
    z: Z_BARRAGE,
  },
  /** arbre isolé à ronger (S10, « un premier arbre rongé tombe au fond ») : emplacement libre au bord de l'eau, y = 0 */
  arbreARonger: [ruisseauX(-24) - 6.5, 0, -24.5] as V3,
  /** les plus hauts sommets des montagnes lointaines (position de la cime), du plus haut au plus bas */
  sommets: () => getMontagnes(5, TROU).sommets,
  /** hauteur du dessus du sol (y) au point (x, z) */
  hauteurSol,
  /** zone détaillée en cubes d'une unité (au-delà : gros blocs de 8) */
  zoneDetail: TROU,
  looks: LOOKS,
  /** look recalé sur la caméra (grands reculs : la brume ne noie pas la vallée) : look('doree' | 'matin', cam) */
  look: (nom: keyof typeof LOOKS, cam: Cam): Look => brumeRecul(LOOKS[nom], dist(cam.pos, cam.target)),
  /** props d'ombres du Stage adaptées à la caméra */
  ombres: (cam: Cam): { shadowSize: number; shadowCenter?: V3 } => {
    const d = dist(cam.pos, cam.target);
    if (d < 60) return { shadowSize: Math.max(26, d * 1.3) };
    return { shadowSize: Math.min(250, Math.max(90, d * 0.75)), shadowCenter: [cam.target[0], 0, cam.target[2] + d * 0.12] };
  },
  cameras: {
    /** S02, début : grand recul depuis le sud, en hauteur ; la prairie en bas du cadre, le ruisseau qui serpente, les sommets en haut */
    s02Debut: { pos: [-14, 92, 168], target: [4, 30, -70], fov: 58 } as Cam,
    /** S02, fin : la caméra a un peu descendu et avancé (le premier parachute touche l'herbe en bas du cadre) */
    s02Fin: { pos: [-12, 70, 142], target: [4, 22, -70], fov: 58 } as Cam,
    /** S10 : au ras de la prairie, depuis le sud-ouest, vers le nord-est (soleil du matin en contre-jour à droite) */
    s10: { pos: [-17, 3.6, 30], target: [6, 2.6, -4], fov: 50 } as Cam,
    /** S10, variante large : un peu plus haut, toute la prairie et le ruisseau à droite */
    s10Large: { pos: [-22, 11, 46], target: [6, 1.5, -6], fov: 52 } as Cam,
    /** S11, atterrissage : contre-plongée légère au centre de la prairie, ciel et sommets au nord */
    s11Pose: { pos: [3.5, 1.5, 9.5], target: [0, 2.6, 0], fov: 50 } as Cam,
    /** S11, dernière image : le petit barrage neuf et sa retenue, depuis la berge aval, sommets au fond */
    s11Barrage: { pos: [surBarrage(-4.5, 17)[0], 4.6, surBarrage(-4.5, 17)[2]], target: [surBarrage(0.5, -7)[0], 2.4, surBarrage(0.5, -7)[2]], fov: 46 } as Cam,
  },
};
