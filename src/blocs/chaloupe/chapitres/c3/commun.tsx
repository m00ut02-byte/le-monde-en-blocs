import React from 'react';
import type { Cam, V3 } from '../../../kit/camera';
import { PLACES_CHALOUPE } from '../../decors/index';

// Outils communs du chapitre C3 (S08, S09, S10).

export const lisse = (x: number) => {
  const t = Math.max(0, Math.min(1, x));
  return t * t * (3 - 2 * t);
};
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const lerp3 = (a: V3, b: V3, t: number): V3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

/** Caméra qui vit : elle tangue doucement avec la houle (roulis + petit soulèvement), amplitude `k`. */
export function tangue(c: Cam, f: number, k = 1): Cam {
  const t = f / 30;
  const roll = (c.roll ?? 0) + k * (0.7 * Math.sin(t * 0.9) + 0.3 * Math.sin(t * 1.7 + 1.1));
  const dy = k * 0.06 * Math.sin(t * 0.9 + 0.6);
  return { ...c, roll, pos: [c.pos[0], c.pos[1] + dy, c.pos[2]], target: [c.target[0], c.target[1] + dy * 0.5, c.target[2]] };
}

/** Indice de la place de la chaloupe la plus proche de (x, z). */
export function placeVers(x: number, z: number): number {
  let best = 0, d = Infinity;
  PLACES_CHALOUPE.forEach((q, i) => {
    const e = Math.hypot(q.x - x, q.z - z);
    if (e < d) {
      d = e;
      best = i;
    }
  });
  return best;
}

/** Charge de la chaloupe une fois allégée (27 personnes sur 41) : même valeur dans les trois plans. */
export const CHARGE_ALLEGEE = 0.62;

/** Fondu au noir/couleur par-dessus la 3D (raccord doux). */
export const Voile: React.FC<{ couleur: string; opacite: number }> = ({ couleur, opacite }) =>
  opacite > 0.001 ? <div style={{ position: 'absolute', inset: 0, background: couleur, opacity: opacite }} /> : null;

/** Les 9 accroupis du fond : après le drame ils se sont assis sur les bancs du milieu ; on ne les dessine plus en C3
 * (la chaloupe doit se lire « à moitié vide » en une seconde). */
export const ACCROUPIS: number[] = PLACES_CHALOUPE.map((q, i) => (q.pose === 'accroupi' ? i : -1)).filter((i) => i >= 0);
