// Brique « échelle » de la vidéo 12 (termites) : champ de 4 000 pyramides, flux de terre, dézoom jusqu'à l'orbite.
// Notice : src/blocs/notices/echelle-termites.md
import type { Cam } from '../../kit/camera';
import { camOrbite } from './echelle/Orbite';

export {
  VueOrbite, camOrbite, lookOrbite, ombresOrbite, inclinaisonOrbite, echelleOrbite,
  LOOK_ORBITE_SOL, LOOK_ORBITE_ESPACE, SOLEIL_ECHELLE, ZONE_LAT, ZONE_LON, ZONE_KM2, H0,
} from './echelle/Orbite';
export type { PropsVueOrbite } from './echelle/Orbite';
export {
  ChampPyramides, FluxTerre, LOOK_CHAMP, SOLEIL_CHAMP, ombresChamp, nombreVagues, terrasseHeros, placesPyramides,
  ECHELLE_CHAMP, PYR_BASE, PYR_HAUT, PAS_PYR, NB_PYR,
} from './echelle/Champ';
export type { PropsChampPyramides, PropsFluxTerre } from './echelle/Champ';
export { GB_TRACE, GB_CENTRE } from './echelle/contours';

const c = (pos: [number, number, number], target: [number, number, number], fov: number): Cam => ({ pos, target, fov });

/** Repères et caméras conseillées (S08 en unités du champ, 1 u = 10 m ; S02 et S09 en altitudes pour VueOrbite). */
export const REPERES_ECHELLE = {
  /** altitudes conseillées (m) */
  altitudes: {
    /** S02 début : la Terre entière, le Brésil arrive (tour −70 → 0) */
    s02Debut: 20_000_000,
    /** S02 : on plonge jusque là avant de couper sur la caatinga (Plaine) */
    s02Fin: 150,
    /** S09 début : juste au-dessus de la plaine aux buttes */
    s09Debut: 60,
    /** S09 : la Grande-Bretagne se pose vers cette altitude (contour 0 → 1) */
    s09Contour: 1_800_000,
    /** S09 fin : la tache et la Grande-Bretagne, la courbure de la Terre et l'espace */
    s09Fin: 3_500_000,
    /** S09 fin « visible depuis l'espace » : la Terre ronde, limbe bleu, étoiles, tache + Grande-Bretagne */
    s09FinEspace: 12_000_000,
  },
  /** S02 : rotation de la Terre (degrés) au début du plan */
  s02Tour: -70,
  /** caméras de S08 (unités du champ) */
  cameras: {
    /** la plaine aux buttes, la pyramide héros au fond qui commence à monter */
    s08Debut: c([9, 3.2, 70], [0, 6, 0], 42),
    /** les rubans de terre convergent vers la pyramide */
    s08Flux: c([18, 10, 56], [0, 8, 0], 45),
    /** les premières vagues de pyramides */
    s08Recul: c([40, 55, 150], [0, 4, -160], 48),
    /** les rangées jusqu'à l'horizon */
    s08Fin: c([0, 200, 320], [0, 0, -720], 50),
  },
  /** caméra de VueOrbite à une altitude (raccourci) */
  orbite: (altitude: number) => camOrbite(altitude),
};
