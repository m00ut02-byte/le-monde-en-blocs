import type { Cam, V3 } from '../../../kit/camera';
import { NX, NZ, X0, Z0, centreCase, hauteurEn, terrainMaquette, versX, versZ } from './geo';

// Repères et caméras conseillées de la maquette (échelle MAQUETTE : 1 u = 10 km, verticale ×20, +X = est, +Z = SUD comme le kit).

const sur = (lon: number, lat: number, dy = 0): V3 => {
  const x = versX(lon), z = versZ(lat);
  return [x, hauteurEn(x, z) + dy, z];
};

function plusProfond(): V3 {
  const t = terrainMaquette();
  let best = 0, bi = 0;
  for (let n = 0; n < NX * NZ; n++) if (t.h[n] < best && X0 + (n % NX) > 0) { best = t.h[n]; bi = n; }
  const [x, z] = centreCase(bi % NX, Math.floor(bi / NX));
  return [x, best, z];
}

export type CamMaquette = { debut: Cam; fin: Cam; ombreTaille: number };

/** Caméras conseillées (9:16, fov vertical) ; passer `ombreTaille` à `shadowSize` du Stage et `cam.target` reste le centre des ombres. */
export const CAMERAS_MAQUETTE: Record<'S02' | 'S03' | 'S05' | 'S06' | 'S07' | 'S12', CamMaquette> = {
  // dézoom : du goulet (mur) à toute la mer fermée, le goulet à gauche
  S02: {
    debut: { pos: [-12, 8, 35], target: [4, -1, 19.5], fov: 40 },
    fin: { pos: [-170, 370, 140], target: [175, -5, 0], fov: 36 },
    ombreTaille: 300,
  },
  // soleil blanc sur le bassin, vapeur qui monte ; Rhône à gauche, Nil loin à droite
  S03: {
    debut: { pos: [-80, 215, 86], target: [160, -5, 0], fov: 40 },
    fin: { pos: [-60, 195, 80], target: [165, -5, 0], fov: 38 },
    ombreTaille: 220,
  },
  // l'eau se retire : grand plan du bassin ouest (îles qui deviennent des massifs) puis Marseille perché
  S05: {
    debut: { pos: [40, 48, 40], target: [100, -6, -35], fov: 42 },
    fin: { pos: [100.6, 4.6, -66.2], target: [80, -5.5, -45], fov: 50 },
    ombreTaille: 90,
  },
  // coupe en long, vide 1 : côté sud (Afrique effacée), on plonge dans le gouffre ionien par-dessus sa tranche
  S06: {
    debut: { pos: [238, 23, 54], target: [212, -7, 5], fov: 46 },
    fin: { pos: [240, 21, 50], target: [212, -7, 5], fov: 46 },
    ombreTaille: 140,
  },
  // même bassin, teinte ancienne, arrêt sur image puis léger glissement
  S07: {
    debut: { pos: [240, 21, 50], target: [212, -7, 5], fov: 46 },
    fin: { pos: [241, 20, 48], target: [212, -7, 5], fov: 45 },
    ombreTaille: 140,
  },
  // remplissage depuis Gibraltar : on regarde vers l'est, l'eau entre par le goulet
  S12: {
    debut: { pos: [-60, 80, 60], target: [60, -5, 0], fov: 42 },
    fin: { pos: [-170, 370, 140], target: [175, -5, 0], fov: 36 },
    ombreTaille: 220,
  },
};

export const REPERES_MAQUETTE = {
  /** milieu du goulet (le mur y est posé), au niveau de la mer */
  gibraltar: [0, 0, 20] as V3,
  /** port de Marseille : milieu du Vieux-Port (eau à y = 0) */
  marseille: [96, 0, -61.5] as V3,
  /** quai du Vieux-Port (quai du fond, à l'est) : là où Mondo se tient, il regarde vers l'ouest (la mer) */
  marseilleQuai: { at: [97.14, 0.27, -61.5] as V3, regard: [-1, 0, 0.35] as V3 },
  corse: sur(9.05, 42.15),
  sardaigne: sur(9.05, 40.05),
  sicile: sur(14.1, 37.55),
  crete: sur(24.8, 35.25),
  baleares: sur(2.95, 39.65),
  chypre: sur(33.0, 35.0),
  /** embouchure du Nil et du Rhône (au niveau de la mer) */
  nil: [versX(30.9), 0, versZ(31.5)] as V3,
  rhone: [versX(4.62), 0, versZ(43.38)] as V3,
  /** case la plus profonde du bassin (lac salé à vide = 1) */
  plusProfond: plusProfond(),
  /** centre de la maquette et taille (unités) */
  centre: [X0 + NX / 2, 0, Z0 + NZ / 2] as V3,
  taille: [NX, NZ] as [number, number],
  cameras: CAMERAS_MAQUETTE,
};
