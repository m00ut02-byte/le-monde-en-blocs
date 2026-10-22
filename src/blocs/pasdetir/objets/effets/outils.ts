// Outils communs des effets de la vidéo 18 (pas de tir). On RÉUTILISE la couche de blocs instanciés de la vidéo 17
// (gratteciel/objets/effets/commun : Blocs, h1, lisse…) sans la modifier.
import { Bloc, clamp01, h1, lisse } from '../../../gratteciel/objets/effets/commun';
import type { V3 } from '../../decors/fusee';

export { Blocs, h1, lisse, clamp01 } from '../../../gratteciel/objets/effets/commun';
export type { Bloc } from '../../../gratteciel/objets/effets/commun';
export type { V3 };

/** Dégradé de la flamme le long du jet (u = 0 à la tuyère, 1 au bout) : cœur crème, jamais blanc saturé. */
export const COULEURS_FLAMME = ['#ffe2a2', '#ffc94a', '#ffa233', '#f2711f', '#c9521c'];
export function couleurFlamme(u: number, h = 0.5): string {
  const v = u + (h - 0.5) * 0.12;
  return COULEURS_FLAMME[v < 0.1 ? 0 : v < 0.32 ? 1 : v < 0.6 ? 2 : v < 0.85 ? 3 : 4];
}

/** Un point de passage d'un jet : position, demi-étendue du jet (x, y, z) et taille des blocs. */
export type Etape = { p: V3; e: V3; s: number };

function surChemin(ch: Etape[], cum: number[], u: number): Etape {
  const L = cum[cum.length - 1];
  const d = clamp01(u) * L;
  let j = 0;
  while (j < ch.length - 2 && cum[j + 1] < d) j++;
  const w = clamp01((d - cum[j]) / Math.max(1e-6, cum[j + 1] - cum[j]));
  const a = ch[j], b = ch[j + 1];
  const m = (x: number, y: number) => x + (y - x) * w;
  return { p: [m(a.p[0], b.p[0]), m(a.p[1], b.p[1]), m(a.p[2], b.p[2])], e: [m(a.e[0], b.e[0]), m(a.e[1], b.e[1]), m(a.e[2], b.e[2])], s: m(a.s, b.s) };
}

/**
 * Jet de blocs qui s'écoulent le long d'un chemin (flamme, eau…). `n` blocs, `vitesse` en m/image,
 * `jusque` 0…1 = part du chemin atteinte (la flamme qui s'allonge), `graine` pour décorréler deux jets.
 */
export function jet(ch: Etape[], f: number, n: number, vitesse: number, jusque: number, graine: number, out: Bloc[], couleur: (u: number, h: number) => string = couleurFlamme) {
  const cum = [0];
  for (let j = 1; j < ch.length; j++) cum.push(cum[j - 1] + Math.hypot(ch[j].p[0] - ch[j - 1].p[0], ch[j].p[1] - ch[j - 1].p[1], ch[j].p[2] - ch[j - 1].p[2]));
  const L = cum[cum.length - 1];
  const tic = Math.floor(f / 2);
  for (let i = 0; i < n; i++) {
    const u = ((f * vitesse) / L + h1(i, graine)) % 1;
    if (u > jusque) continue;
    const q = surChemin(ch, cum, u);
    const r = (k: number) => h1(i * 7 + k, graine + tic * 0.37) - 0.5;
    const fin = jusque < 1 ? 1 - lisse(jusque - 0.12, jusque, u) * 0.6 : 1;
    const s = q.s * (0.65 + 0.7 * h1(i, graine + 3)) * fin;
    out.push({
      p: [q.p[0] + 2 * r(1) * q.e[0], q.p[1] + 2 * r(2) * q.e[1], q.p[2] + 2 * r(3) * q.e[2]],
      s: [s, s * (0.9 + 0.3 * h1(i, graine + 4)), s],
      r: [0.3 * r(4), 2 * r(5), 0.3 * r(6)],
      c: couleur(u, h1(i, graine + 5)),
    });
  }
}
