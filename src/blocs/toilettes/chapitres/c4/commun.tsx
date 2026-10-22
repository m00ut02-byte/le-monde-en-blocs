import React from 'react';
import type { Cam, V3 } from '../../../kit/camera';
import { orbiteMaison } from '../../../maison/decors/index';
import { lerp } from '../../../maison/chapitres/c4/commun';

// Outils communs du chapitre C4 de la vidéo 15 (S13, S14, S15). Les petites fonctions de temps viennent du C4 de la
// vidéo 14 (réutilisées telles quelles).
export { vivante, rampe, lin, lerp, lisse, pose, clamp01 } from '../../../maison/chapitres/c4/commun';

/** Orbite (cible, azimut, élévation, distance, champ) : interpolable. */
export type Orbite = { c: V3; az: number; el: number; d: number; fov: number };
export const mixO = (a: Orbite, b: Orbite, t: number): Orbite => ({
  c: [lerp(a.c[0], b.c[0], t), lerp(a.c[1], b.c[1], t), lerp(a.c[2], b.c[2], t)],
  az: lerp(a.az, b.az, t),
  el: lerp(a.el, b.el, t),
  d: lerp(a.d, b.d, t),
  fov: lerp(a.fov, b.fov, t),
});
export const versCam = (o: Orbite): Cam => orbiteMaison(o.c, o.az, o.el, o.d, o.fov);
/** cubique entrée-sortie */
export const doux3 = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

/** État du jardin acquis à la fin de C3 : tuyau posé (pente douce), fosse en service. */
export const JARDIN_ACQUIS = { tuyau: 1, fosse: 1, couches: 1, bacteries: 1 } as const;

/**
 * Brume sous le bloc-diagramme : au-delà des faces coupées la brique ne pose rien et le ciel faisait un vide blanc
 * en plongée. Un plan gris-bleu, loin dessous, le remplace (repris de la vidéo 14).
 */
export const Brume: React.FC = () => (
  <mesh position={[0, -9, 0]} rotation={[-Math.PI / 2, 0, 0]}>
    <planeGeometry args={[900, 900]} />
    <meshBasicMaterial color="#5f7689" />
  </mesh>
);
