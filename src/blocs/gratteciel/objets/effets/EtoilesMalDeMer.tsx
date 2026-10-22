import React from 'react';
import { Bloc, Blocs, clamp01, h1, V3 } from './commun';

// MAL DE MER : 3 petites spirales vertes qui tournent en rond au-dessus d'une tête (façon étoiles de dessin animé), qui
// apparaissent avec un rebond. Le plan de la ronde est incliné vers la caméra (+Z) pour se lire de face comme de haut.

export type PropsEtoilesMalDeMer = {
  f: number;
  /** sommet de la tête (monde) */
  at: V3;
  /** 0…1 : apparition (avec rebond) / disparition */
  intensite?: number;
  /** 1 = pour un humain de 1,9 m */
  taille?: number;
  nombre?: number;
  graine?: number;
};

export const COULEURS_MAL_DE_MER = ['#5fd650', '#3fbf48', '#8ee86c'];

export function blocsEtoilesMalDeMer(p: PropsEtoilesMalDeMer): Bloc[] {
  const out: Bloc[] = [];
  const k = clamp01(p.intensite ?? 1);
  if (k <= 0) return out;
  // pop avec dépassement
  const pop = k < 1 ? 1 + 0.35 * Math.sin(k * Math.PI) * (k > 0.5 ? 1 : 0.4) : 1;
  const T = (p.taille ?? 1) * Math.min(1, k * 1.6) * pop;
  const n = p.nombre ?? 3;
  const g = p.graine ?? 0;
  const ronde = 0.38 * T;
  const incl = 0.5; // inclinaison du plan de ronde vers la caméra
  for (let i = 0; i < n; i++) {
    const a = p.f * 0.13 + (i * 2 * Math.PI) / n + h1(g, 1);
    const cx = Math.cos(a) * ronde;
    const cz0 = Math.sin(a) * ronde;
    const c: V3 = [p.at[0] + cx, p.at[1] + 0.22 * T + cz0 * Math.sin(incl) * 0.6 + 0.04 * T * Math.sin(p.f * 0.3 + i), p.at[2] + cz0 * Math.cos(incl)];
    // petite spirale dans le plan de la caméra
    const m = 9;
    const R = 0.11 * T;
    const tourne = -p.f * 0.35 + i;
    for (let j = 1; j <= m; j++) {
      const u = j / m;
      const th = u * 1.6 * 2 * Math.PI + tourne;
      const r = R * u;
      const e = 0.03 * T * (0.6 + 0.6 * u);
      out.push({ p: [c[0] + r * Math.cos(th), c[1] + r * Math.sin(th), c[2]], s: [e * 1.4, e, e], r: [0, 0, th + Math.PI / 2], c: COULEURS_MAL_DE_MER[(i + j) % 3] });
    }
  }
  return out;
}

export const EtoilesMalDeMer: React.FC<PropsEtoilesMalDeMer> = (p) => <Blocs blocs={blocsEtoilesMalDeMer(p)} couleur={COULEURS_MAL_DE_MER[0]} max={128} />;
