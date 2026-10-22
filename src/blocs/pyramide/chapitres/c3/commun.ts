import { getInputProps } from 'remotion';
import type { Cam, V3 } from '../../../kit/camera';
import { W as LARGEUR, H as HAUTEUR } from '../../timing';

// Outils communs aux trois plans du chapitre C3 (S05 la carrière, S06 le poids, S07 la bascule).

export const W = LARGEUR;
export const H = HAUTEUR;

export const sat = (v: number) => Math.min(1, Math.max(0, v));
export const ajoute = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const mel = (a: V3, b: V3, t: number): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

/**
 * Caméra en orbite autour d'un point : `cap` = direction du REGARD en degrés (0 = vers +Z/sud, 90 = vers +X/est,
 * −90 = vers l'ouest, 180 = vers le nord), `elevation` = degrés (> 0 = la caméra regarde vers le haut, contre-plongée),
 * `distance` en blocs. `decal` = [droite, haut] en blocs : la caméra ET sa cible glissent d'autant dans le plan de
 * l'image, donc le point visé apparaît décalé de −decal à l'écran sans changer de taille. Deux caméras de même
 * distance, même focale et même `decal` montrent leur point visé EXACTEMENT au même endroit et à la même taille :
 * c'est ce qui fait le raccord de S05 à S06 (notre bloc ne bouge pas à l'écran).
 */
export function camOrbite(centre: V3, cap: number, elevation: number, distance: number, fov: number, decal: [number, number] = [0, 0], extra: Partial<Cam> = {}): Cam {
  const a = (cap * Math.PI) / 180, e = (elevation * Math.PI) / 180;
  const d: V3 = [Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)];
  // droite = d × haut ; haut de l'image = droite × d
  const n = Math.hypot(d[2], d[0]) || 1;
  const droite: V3 = [-d[2] / n, 0, d[0] / n];
  const haut: V3 = [droite[1] * d[2] - droite[2] * d[1], droite[2] * d[0] - droite[0] * d[2], droite[0] * d[1] - droite[1] * d[0]];
  const glisse: V3 = [droite[0] * decal[0] + haut[0] * decal[1], droite[1] * decal[0] + haut[1] * decal[1], droite[2] * decal[0] + haut[2] * decal[1]];
  const cible = ajoute(centre, glisse);
  return { pos: [cible[0] - d[0] * distance, cible[1] - d[1] * distance, cible[2] - d[2] * distance], target: cible, fov, ...extra };
}

/**
 * Mode essai (réglage des cadrages sans toucher au code) : une image de la composition = un essai.
 *   npx remotion render src/index.ts PyramideC3 dossier --sequence --image-format=png --frames=0-N --gl=angle --props=essais.json
 *   essais.json : {"c3":{"essais":[{"f":756,"cam":{"pos":[…],"target":[…],"fov":40}},{"f":600}]}}
 * `f` = image GLOBALE rendue, `cam` = caméra imposée (absente : celle du plan). Sans cette prop (vidéo finale), rien n'est modifié.
 */
export type EssaiC3 = { f: number; cam?: Cam };
export function essaisC3(): EssaiC3[] | null {
  const p = getInputProps() as { c3?: { essais?: EssaiC3[] } } | undefined;
  return p?.c3?.essais ?? null;
}

/**
 * Le cadrage du RACCORD S05 → S06 : notre bloc à gauche de la zone utile (x ≈ 340 : l'ouvrier tient à droite), 31 % de la largeur (335 px par bloc).
 * La dernière image de S05 et la première de S06 utilisent la même distance, la même focale et le même décalage.
 */
// (tour 1 : distance 8,86 → 10 et décalage 0,26 → 0,6 : le bloc est un peu plus petit (31 % de la largeur) et plus à gauche,
// le visage de l'homme au levier n'est plus coupé par le bord droit)
export const RACCORD = { distance: 10, fov: 32, decal: [0.6, -0.16] as [number, number] };
