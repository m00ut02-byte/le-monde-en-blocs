import { Cam, V3 } from '../../../kit/camera';
import { DESERT_AUBE } from '../../../kit/saisons';
import { REPERES_ASSISE, lookAssise } from '../../decors/Pyramide';
import { SHOTS, motDe } from '../../timing';

// Chapitre C1 « le métronome » : ce que S01 et S02 partagent (décor, lumière, petits outils).
// Tout est calculé une fois, au chargement du module : rien n'est reconstruit d'une image à l'autre.

export const R = REPERES_ASSISE;
/** hauteur de la terrasse (le sol des traîneaux) et du dessus de la rangée */
export const Y = R.yTerrasse;

/** Aube sur le chantier : le même look du gros plan au grand recul (la brume ne saute pas). */
export const LOOK_C1 = lookAssise(DESERT_AUBE);

export const sat = (t: number) => Math.min(1, Math.max(0, t));
export const mel = (a: number, b: number, t: number) => a + (b - a) * t;
export const mel3 = (a: V3, b: V3, t: number): V3 => [mel(a[0], b[0], t), mel(a[1], b[1], t), mel(a[2], b[2], t)];
export const plus = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];

/** Cellule d'aspect du bloc destiné au logement k (même tirage de tuiles que ses voisins de rangée). */
export const celluleLogement = (k: number): V3 => [R.logements[k].sol[0] - 0.5, Y, -58];

// ——— les « toc » du chapitre (images GLOBALES, tous calés sur un mot) ———
/**
 * S01 : le bloc se cale juste APRÈS « posé », dans la pause de la voix (9 images avant « toutes ») : posé sur l'attaque
 * du mot, le « toc » le masquait (le limiteur écrasait 4 dB) et laissait la pause vide. Le bloc glisse pendant le mot.
 */
export const TOC_S01 = motDe('L01', 'toutes') - 9;
/**
 * S02 : trois « toc » RÉGULIERS (un métronome : 28 puis 26 images d'écart), hors des syllabes : juste avant « 10 »,
 * dans la virgule qui précède « tous », et après la fin de la voix, 7 images avant la coupe (tour 2 : 4 avant ; le
 * rebond et la poussière du troisième bloc se voient).
 */
export const TOCS_S02 = [motDe('L02', '10') - 2, motDe('L02', 'tous') - 9, SHOTS.S02.to - 7];

/**
 * Caméra placée pour qu'un point du monde tombe à un pixel donné de l'écran (1080 × 1920).
 * `cap` : 0 = elle regarde le nord (la rangée de face), positif = vers l'est ; `plongee` en degrés vers le bas ;
 * `distance` = profondeur du point le long de l'axe (c'est aussi la mise au point : le point est net).
 */
export function cadrer(point: V3, ecran: [number, number], cap: number, plongee: number, distance: number, fov: number, bokeh = 0): Cam {
  const c = (cap * Math.PI) / 180, p = (plongee * Math.PI) / 180;
  const F: V3 = [Math.sin(c) * Math.cos(p), -Math.sin(p), -Math.cos(c) * Math.cos(p)];
  const D: V3 = [Math.cos(c), 0, Math.sin(c)];
  const U: V3 = [-D[2] * F[1], D[2] * F[0] - D[0] * F[2], D[0] * F[1]];
  const tv = Math.tan((fov * Math.PI) / 360);
  const nx = ((ecran[0] - 540) / 960) * tv, ny = ((960 - ecran[1]) / 960) * tv;
  const pos: V3 = [0, 1, 2].map((i) => point[i] - distance * (F[i] + nx * D[i] + ny * U[i])) as V3;
  return { pos, target: [pos[0] + F[0] * distance, pos[1] + F[1] * distance, pos[2] + F[2] * distance], fov, bokeh };
}
