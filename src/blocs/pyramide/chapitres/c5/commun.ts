import type { Cam, V3 } from '../../../kit/camera';
import { dist } from '../../../kit/camera';

// Petits outils du chapitre C5 (fonctions pures).

export const sat = (t: number) => Math.min(1, Math.max(0, t));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const mel = (a: V3, b: V3, t: number): V3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
export const plus = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
/** fondu doux de 0 (f ≤ a) à 1 (f ≥ b) */
export const sm = (a: number, b: number, f: number) => {
  const t = sat((f - a) / Math.max(1e-6, b - a));
  return t * t * (3 - 2 * t);
};

/** Point d'une courbe de Catmull-Rom qui passe par tous les points `p` (u de 0 à 1, répartition uniforme des points). */
export function courbe(p: V3[], u: number): V3 {
  const n = p.length - 1;
  const x = sat(u) * n;
  const i = Math.min(n - 1, Math.floor(x));
  const t = x - i;
  const p0 = p[Math.max(0, i - 1)], p1 = p[i], p2 = p[i + 1], p3 = p[Math.min(n, i + 2)];
  const c = (k: 0 | 1 | 2) => {
    const a = p0[k], b = p1[k], cc = p2[k], d = p3[k];
    return 0.5 * (2 * b + (-a + cc) * t + (2 * a - 5 * b + 4 * cc - d) * t * t + (-a + 3 * b - 3 * cc + d) * t * t * t);
  };
  return [c(0), c(1), c(2)];
}
/** Valeur d'une suite de nombres interpolée de la même façon (u de 0 à 1). */
export function courbe1(v: number[], u: number): number {
  return courbe(v.map((x) => [x, 0, 0] as V3), u)[0];
}

/** Caméra le long d'une suite de caméras clés, sans à-coup aux clés (positions et cibles sur une courbe lisse). */
export function camCourbe(cles: Cam[], u: number): Cam {
  const pos = courbe(cles.map((c) => c.pos), u);
  const target = courbe(cles.map((c) => c.target), u);
  return {
    pos,
    target,
    fov: courbe1(cles.map((c) => c.fov), u),
    bokeh: Math.max(0, courbe1(cles.map((c) => c.bokeh ?? 0), u)),
    focus: courbe1(cles.map((c) => c.focus ?? dist(c.pos, c.target)), u),
  };
}
