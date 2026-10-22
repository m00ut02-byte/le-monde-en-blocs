import React from 'react';
import { FUSEE } from '../../decors/fusee';
import { Bloc, Blocs, clamp01, h1, V3 } from './outils';

// DÉLUGE (S05) : 16 lances posées tout autour de la table (x ∈ [−8, 8], z ∈ [−18, −2]) crachent des gerbes d'eau
// bleu-vert translucide en arc vers la base de la fusée ; l'eau retombe en rideau par le trou de la table et le long
// des bords, jusqu'au fond de la tranchée (y = −14), avec des éclaboussures. `debit` 0…1 (portée, densité).
// `bras` (facultatif) : points de sortie supplémentaires (ex. les tuyaux des bras de la tour), arrosent vers la base.

export type PropsDeluge = { f: number; debit?: number; rideau?: boolean; bras?: V3[] };

export const COULEURS_EAU = { jet: '#3fa3ae', goutte: '#8fd0cc', ecume: '#cfe6df' };

function lances(): { p: V3; vise: V3 }[] {
  const L: { p: V3; vise: V3 }[] = [];
  const pts: V3[] = [];
  for (let k = 0; k < 5; k++) pts.push([-8.6 + (17.2 * k) / 4, 0.4, -1.4], [-8.6 + (17.2 * k) / 4, 0.4, -18.6]);
  for (let k = 1; k < 4; k++) pts.push([-9.2, 0.4, -18.6 + (17.2 * k) / 4], [9.2, 0.4, -18.6 + (17.2 * k) / 4]);
  for (const p of pts) {
    const dx = FUSEE.x - p[0], dz = FUSEE.z - p[2];
    const d = Math.hypot(dx, dz);
    // vise un point juste devant la base, côté lance
    L.push({ p, vise: [FUSEE.x - (dx / d) * 4, 1.5, FUSEE.z - (dz / d) * 4] });
  }
  return L;
}
const LANCES = lances();

export const Deluge: React.FC<PropsDeluge> = ({ f, debit = 1, rideau = true, bras = [] }) => {
  const D = clamp01(debit);
  if (D <= 0.01) return null;
  const jets: Bloc[] = [];
  const gouttes: Bloc[] = [];
  const ecume: Bloc[] = [];
  const sources = [...LANCES, ...bras.map((p) => ({ p, vise: [FUSEE.x + 3.5, 3, FUSEE.z] as V3 }))];
  sources.forEach((l, j) => {
    const grosse = j % 3 === 0 && j < LANCES.length;
    const n = Math.round((grosse ? 170 : 110) * D);
    const H = (grosse ? 9 + 6 * D : 5 + 6 * D) * (0.85 + 0.3 * h1(j, 2)) + (l.p[1] > 5 ? -l.p[1] * 0.4 : 0);
    const portee = 0.55 + 0.45 * D;
    const cible: V3 = [l.p[0] + (l.vise[0] - l.p[0]) * portee, l.vise[1], l.p[2] + (l.vise[2] - l.p[2]) * portee];
    for (let i = 0; i < n; i++) {
      const u = (f / 20 + h1(i, j + 3)) % 1;
      const r = (k: number) => h1(i * 3 + k, j + Math.floor(f / 2) * 0.13) - 0.5;
      const ec = (grosse ? 0.9 : 0.6) + 1.7 * u;
      const p: V3 = [
        l.p[0] + (cible[0] - l.p[0]) * u + r(0) * ec,
        l.p[1] + (cible[1] - l.p[1]) * u + 4 * H * u * (1 - u) + r(1) * ec * 0.7,
        l.p[2] + (cible[2] - l.p[2]) * u + r(2) * ec,
      ];
      const s = (grosse ? 0.75 : 0.55) + 0.75 * u * h1(i, j + 7);
      const bl: Bloc = { p, s: [s, s * 0.8, s], r: [r(3), r(4) * 3, 0] };
      // écume claire sur la crête de l'arc (dessus du jet, milieu de la course) et au point de chute
      if ((r(1) > 0.3 && u > 0.3 && u < 0.7) || u > 0.94) ecume.push(bl);
      else (h1(i, j + 9) < 0.75 ? jets : gouttes).push(bl);
    }
  });
  // rideau dans la tranchée : par le trou de la table et le long des bords de la table
  if (rideau) {
    const n = Math.round(260 * D);
    for (let i = 0; i < n; i++) {
      const r = (k: number) => h1(i * 5 + k, 71);
      const u = (f / 26 + r(0)) % 1;
      // bord du trou (x ∈ [−4, 4], z ∈ [−14, −6]) ou bord de la table (z = −2,2 / −17,8 hors trou)
      let x: number, z: number;
      const q = r(1);
      if (q < 0.55) {
        const per = r(2) * 4;
        x = per < 1 ? -3.6 + 7.2 * per : per < 2 ? 3.6 : per < 3 ? 3.6 - 7.2 * (per - 2) : -3.6;
        z = per < 1 ? -6.4 : per < 2 ? -6.4 - 7.2 * (per - 1) : per < 3 ? -13.6 : -13.6 + 7.2 * (per - 3);
      } else {
        x = -7.6 + 15.2 * r(3);
        z = q < 0.78 ? -2.6 : -17.4;
      }
      const y = -2.3 - u * u * 11.4;
      const s = 0.3 + 0.25 * r(4);
      (r(5) < 0.75 ? jets : gouttes).push({ p: [x + (r(6) - 0.5) * 0.6 * u, y, z + (r(7) - 0.5) * 0.6 * u], s: [s, s * (1.6 + 2 * u), s] });
    }
    // éclaboussures au fond
    for (let i = 0; i < Math.round(60 * D); i++) {
      const r = (k: number) => h1(i * 3 + k, 91);
      const u = (f / 14 + r(0)) % 1;
      const a = r(1) * Math.PI * 2;
      gouttes.push({ p: [-4 + 8 * r(2) + Math.cos(a) * u * 2, -13.6 + 2.4 * u * (1 - u) * 2, -15 + 10 * r(3) + Math.sin(a) * u * 2], s: 0.3 * (1 - u) + 0.1 });
    }
  }
  return (
    <>
      <Blocs blocs={jets} couleur={COULEURS_EAU.jet} opacite={0.72} ordre={4} max={3200} />
      <Blocs blocs={gouttes} couleur={COULEURS_EAU.goutte} opacite={0.55} ordre={5} max={1500} />
      <Blocs blocs={ecume} couleur={COULEURS_EAU.ecume} opacite={0.85} ordre={6} max={1500} />
    </>
  );
};
