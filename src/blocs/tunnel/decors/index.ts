import { Cam, V3 } from '../../kit/camera';
import { TROU } from './commun';
import { DEBLAIS } from './Prairie';
import { CRABE_PLACE, DIR_LUNE_ILE } from './Ile';

// Décors de la vidéo 6 (le tunnel à travers la Terre) : la prairie du départ, l'intérieur du conduit, l'île d'arrivée.
// Notice : src/blocs/notices/tunnel-decors.md

export { Prairie, LOOK_PRAIRIE } from './Prairie';
export type { PropsPrairie } from './Prairie';
export { Ile, Crabe, crabeAuto, LOOK_ILE } from './Ile';
export type { PropsIle, PropsCrabe } from './Ile';
export { Tunnel, LOOK_TUNNEL, STRATES, NOMS_STRATES, strateA, couleurStrate, chaleurTunnel, enfoncement } from './Tunnel';
export type { PropsTunnel } from './Tunnel';
export { Trou, TROU } from './commun';

const cam = (pos: V3, target: V3, fov: number, bokeh?: number): Cam => ({ pos, target, fov, ...(bokeh ? { bokeh } : {}) });

/** Repères communs aux trois décors (origine = centre du trou, sol à y = 0, +X = est, +Z = sud). */
export const REPERES_DECORS = {
  trou: {
    /** demi-côté du trou (x et z de −1,5 à +1,5) */
    demi: TROU.demi,
    /** la margelle va de 1,5 à 1,9 du centre, dessus à y = 0,25 */
    margelle: { largeur: TROU.margelleLargeur, hauteur: TROU.margelleHauteur, exterieur: TROU.demi + TROU.margelleLargeur },
    /** milieu du dessus de la margelle, bord sud (là où une main s'agrippe) et arête intérieure */
    bordSud: [0, 0.25, 1.7] as V3,
    areteSud: [0, 0.25, 1.5] as V3,
    centre: [0, 0, 0] as V3,
  },
  /** place du voyageur : pieds au sol au bord sud, face au nord (lacet 180) */
  voyageur: { at: [0, 0, 2.2] as V3, lacet: 180, departElan: [0, 0, 6.5] as V3 },
  /** place de la pelleteuse, à l'est, tournée vers le trou (lacet −90 = elle regarde −X) */
  pelleteuse: { at: [5.6, 0, -0.4] as V3, lacet: -90 },
  /** centre du tas de déblais de la prairie (3 × 3, 2 de haut) */
  deblais: DEBLAIS as V3,
  /** île : place du crabe, direction de la lune visible */
  crabe: CRABE_PLACE,
  lune: DIR_LUNE_ILE,
  /** tunnel : le voyageur est à l'origine, paroi du fond à z = −1,5, parois à x = ±1,5 ; la caméra reste à x = 0 */
  tunnel: { demi: 1.5, voyageur: [0, 0, 0] as V3, zFond: -1.5 },
  cameras: {
    /** S01 : gros plan sur le trou, le voyageur penché au bord sud vu de face, pelleteuse à gauche */
    s01: cam([1.7, 2.5, -4.6], [0.1, 0.75, 1.1], 44),
    /** S05 : de trois quarts depuis le nord-ouest : l'élan (du sud vers le trou) puis le plongeon */
    s05: cam([-4.6, 2.3, -3.9], [0.2, 0.8, 1.4], 46),
    /** S06 : la chute, de côté, voyageur au centre */
    s06: cam([0, 0.3, 7], [0, 0, 0], 49),
    /** S07 : le centre, un peu plus près */
    s07: cam([0, 0, 5.8], [0, 0, 0], 47),
    /** S08 : la remontée, légère contre-plongée vers le bout du tunnel */
    s08: cam([0, -1.3, 7], [0, 0.5, 0], 50),
    /** S08 (fin) : contre-plongée franche, le carré de ciel étoilé en haut */
    s08Fin: cam([0, -2.6, 6.6], [0, 1.6, 0], 54),
    /** S09 : sortie du trou, de trois quarts bas depuis le sud-est ; lune et palmiers derrière, crabe à gauche */
    s09: cam([3.5, 0.8, 5.6], [-0.4, 1.1, 0.5], 50),
  },
};
