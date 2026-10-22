import { FILIGRANE } from '../../marque';
import { project } from '../../kit/camera';
import type { Cam, V3 } from '../../kit/camera';
import { camC5, etatHumain, teteHumain } from '../chapitres/c5/plan';
import { pointTete, poseHumain } from '../../persos/humain/poses';
import { H, SHOTS, W } from '../timing';

// Éclipses du filigrane de la chaîne : « le sujet passe avant la marque ».
// Le filigrane occupe la boîte FILIGRANE.zone (x 714 → 940, y 135 → 195). Quand un VISAGE la traverse,
// le filigrane s'efface le temps du passage (voir visibiliteFiligrane dans src/blocs/marque/Filigrane.tsx).
// Rien n'est codé en dur : on projette la tête du personnage avec la caméra du plan, image par image,
// et on garde les intervalles où elle recouvre la zone. Si le cadrage ou le minutage change, ça suit.

/** Une tête à surveiller : où elle est (monde), avec quelle caméra, sur quelles images, et sa taille. */
export type TeteSuivie = {
  /** images globales [de, a[ à examiner */
  de: number;
  a: number;
  tete: (f: number) => V3;
  cam: (f: number) => Cam;
  /** demi-largeur du visage, en blocs */
  rayon: number;
  /** ce qui dépasse au-dessus du centre (chapeau), en blocs */
  dessus: number;
};

/** Marge (px) autour de la zone du filigrane : on s'éclipse un peu avant que le visage ne la touche. */
const MARGE = 10;
/** Deux passages séparés de moins de TROU images sont fusionnés (pas de filigrane qui clignote). */
const TROU = 10;

/** Intervalles [de, a] (images globales, bornes incluses) pendant lesquels une des têtes recouvre la zone du filigrane. */
export function eclipsesFiligrane(tetes: TeteSuivie[]): [number, number][] {
  const z = FILIGRANE.zone;
  const touche: number[] = [];
  for (const t of tetes) {
    for (let f = t.de; f < t.a; f++) {
      const cam = t.cam(f);
      const p = t.tete(f);
      const c = project(cam, p, W, H);
      if (!c.visible) continue;
      // échelle à l'écran : combien de pixels pour un bloc, à la profondeur de la tête
      const haut = project(cam, [p[0], p[1] + 1, p[2]], W, H);
      const pxBloc = Math.hypot(haut.x - c.x, haut.y - c.y);
      const r = t.rayon * pxBloc;
      const x0 = c.x - r, x1 = c.x + r, y0 = c.y - t.dessus * pxBloc, y1 = c.y + r;
      if (x1 > z.x0 - MARGE && x0 < z.x1 + MARGE && y1 > z.y0 - MARGE && y0 < z.y1 + MARGE) touche.push(f);
    }
  }
  touche.sort((a, b) => a - b);
  const res: [number, number][] = [];
  for (const f of touche) {
    const der = res[res.length - 1];
    if (der && f - der[1] <= TROU) der[1] = f;
    else res.push([f, f]);
  }
  return res;
}

/**
 * Centre de la tête de l'explorateur de S10 (monde). Pendant « victoire », la pose porte son propre bond
 * (pose.pos) et son écrasement : on les ajoute à la position des pieds (teteHumain de C5 n'en tient pas compte).
 */
export function teteExplorateur(f: number): V3 {
  const e = etatHumain(f);
  if (e.action !== 'victoire') return teteHumain(f);
  const pose = poseHumain('victoire', e.f, 'explo');
  const t = pointTete(pose, [0, 0, 0]);
  const y = (e.yaw * Math.PI) / 180;
  const lx = pose.pos[0] + t[0], lz = pose.pos[2] + t[2];
  return [e.at[0] + lx * Math.cos(y) + lz * Math.sin(y), e.at[1] + pose.pos[1] + t[1], e.at[2] - lx * Math.sin(y) + lz * Math.cos(y)];
}

/**
 * Éclipses de la vidéo du barrage : l'explorateur du plan S10 (son bond peut l'amener dans le coin haut-droit).
 * Tête = cube de 0,64 bloc (demi-largeur 0,32 + marge) ; le sommet du chapeau est à 0,58 bloc au-dessus du centre.
 * Avec le cadrage actuel de C5 (personnages bas dans l'image), la liste est VIDE : le filigrane reste affiché
 * (au plus près, dans la mare, le sommet du chapeau passe ~55 px sous lui).
 */
export const ECLIPSES_FILIGRANE: [number, number][] = eclipsesFiligrane([
  { de: SHOTS.S10.from, a: SHOTS.S10.to, tete: teteExplorateur, cam: camC5, rayon: 0.4, dessus: 0.58 },
]);
