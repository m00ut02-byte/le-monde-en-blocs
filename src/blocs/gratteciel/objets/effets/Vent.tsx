import React from 'react';
import { EtatDeformation, HAUTEUR_TOUR } from '../../decors/deformation';
import { ajoute, Bloc, Blocs, clamp01, decalageTour, h1, lisse, V3 } from './commun';

// VENT (personnage de la vidéo) : rubans bleu clair translucides, en blocs fins, qui arrivent de la gauche (−X), butent sur
// la tour et la CONTOURNENT (écoulement autour d'un cylindre de rayon `rayon`, dans le plan horizontal), une flèche « > »
// en tête de chaque ruban. Les rubans au-dessus du toit passent par-dessus en se soulevant. Le champ suit la tour déformée
// (flexion, tremblement, penche) : un ruban ne traverse jamais la tour.

export type PropsVent = {
  f: number;
  /** 0…1 : longueur, épaisseur et vitesse des rubans (0 = rien) */
  force?: number;
  etat?: EtatDeformation;
  /** hauteur de la tour (défaut 400) */
  hauteur?: number;
  /** décalage de tout l'effet */
  at?: V3;
  /** rayon de contournement autour de l'axe de la tour (défaut 31 : dégage les angles de la tour de 40 m) */
  rayon?: number;
  /** nombre de rubans (défaut 16) */
  nombre?: number;
  /** vitesse en m par image (défaut 6) */
  vitesse?: number;
  /** abscisses d'apparition et de disparition (défaut −190 et 200) */
  xDebut?: number;
  xFin?: number;
  /** épaisseur des rubans en m (défaut 4 : lisible en plan large ; 1 pour un gros plan) */
  epaisseur?: number;
  /** demi-profondeur de la nappe de rubans en z (défaut 50) */
  profondeur?: number;
  graine?: number;
};

export const COULEUR_VENT = '#9ad4f4';
export const COULEUR_FLECHE_VENT = '#62b3ea';

/** z d'une ligne de courant (z0 en amont) à l'abscisse x, autour d'un cylindre de rayon R (écoulement potentiel). */
export function zLigneCourant(x: number, z0: number, R: number): number {
  const s = z0 < 0 ? -1 : 1;
  const a = Math.max(0.6, Math.abs(z0));
  let lo = Math.max(a, Math.sqrt(Math.max(0, R * R - x * x)) + 0.01);
  let hi = a + R + 2;
  for (let k = 0; k < 24; k++) {
    const m = (lo + hi) / 2;
    if (m * (1 - (R * R) / (x * x + m * m)) - a > 0) hi = m;
    else lo = m;
  }
  return (s * (lo + hi)) / 2;
}

export function blocsVent(p: PropsVent): { rubans: Bloc[]; fleches: Bloc[] } {
  const force = clamp01(p.force ?? 1);
  const rubans: Bloc[] = [];
  const fleches: Bloc[] = [];
  if (force <= 0.01) return { rubans, fleches };
  const H = p.hauteur ?? HAUTEUR_TOUR;
  const R = p.rayon ?? 31;
  const n = p.nombre ?? 16;
  const g = p.graine ?? 0;
  const x0 = p.xDebut ?? -190, x1 = p.xFin ?? 200;
  const ep = (p.epaisseur ?? 4) * (0.45 + 0.55 * lisse(0, 0.6, force));
  const prof = p.profondeur ?? 50;
  const at = p.at ?? [0, 0, 0];
  for (let i = 0; i < n; i++) {
    const r = (k: number) => h1(i * 13 + k, g + 3);
    const yb = 14 + ((i + 0.25 + 0.5 * r(1)) / n) * (H + 46);
    // deux tiers des rubans passent devant (z > 0, vers la caméra), un tiers derrière
    const z0 = (i % 3 === 2 ? -1 : 1) * (3 + (prof - 3) * r(2));
    const v = (p.vitesse ?? 6) * (0.75 + 0.5 * r(3)) * (0.55 + 0.45 * force);
    const L = (38 + 38 * r(4)) * (0.45 + 0.55 * force);
    const span = x1 - x0 + L;
    // au-dessus du toit : le ruban ne contourne plus, il passe par-dessus en se soulevant
    const w = clamp01((H + 6 - yb) / 14);
    const posA = (x: number): V3 => {
      const zc = w > 0 ? zLigneCourant(x, z0, R) : z0;
      const z = z0 + (zc - z0) * w;
      let y = yb + 1.4 * Math.sin(x * 0.045 + p.f * 0.18 + i * 1.7);
      y += (1 - w) * 14 * Math.exp(-((x / 55) ** 2)) * clamp01((yb - H + 30) / 30);
      const [dx, dy] = decalageTour(y, p.etat);
      return [x + dx, y + dy, z];
    };
    for (let j = 0; j < 2; j++) {
      const xh = x0 + ((((p.f * v + r(5) * span + (j * span) / 2) % span) + span) % span);
      const pas = 2.6;
      for (let x = xh - L; x <= xh + 0.01; x += pas) {
        if (x < x0 || x > x1) continue;
        const u = (x - (xh - L)) / L;
        const bord = lisse(x0, x0 + 30, x) * (1 - lisse(x1 - 30, x1, x));
        const a = posA(x), b = posA(x + 1);
        const lacet = Math.atan2(-(b[2] - a[2]), b[0] - a[0]);
        const pente = Math.atan2(b[1] - a[1], Math.hypot(b[0] - a[0], b[2] - a[2]));
        const e = ep * (0.3 + 0.7 * u) * bord;
        rubans.push({ p: ajoute(a, at), s: [pas * 1.3, e, Math.max(0.25, e * 0.28)], r: [0, lacet, pente] });
      }
      // flèche « > » en tête
      if (xh >= x0 && xh <= x1) {
        const bord = lisse(x0, x0 + 30, xh) * (1 - lisse(x1 - 30, x1, xh));
        const a = posA(xh), b = posA(xh + 1);
        const lacet = Math.atan2(-(b[2] - a[2]), b[0] - a[0]);
        const k = ep * 2.4 * bord;
        for (const sg of [1, -1]) {
          const ox = -0.42 * k, oy = sg * 0.36 * k;
          const c = Math.cos(lacet), s = Math.sin(lacet);
          fleches.push({
            p: ajoute([a[0] + ox * c, a[1] + oy, a[2] - ox * s], at),
            s: [k * 1.05, ep * 0.85 * bord, Math.max(0.3, ep * 0.4)],
            r: [0, lacet, -sg * 0.72],
          });
        }
      }
    }
  }
  return { rubans, fleches };
}

/** Vent : rubans et flèches bleu clair translucides qui contournent la tour (vers +X). */
export const Vent: React.FC<PropsVent> = (p) => {
  const { rubans, fleches } = blocsVent(p);
  return (
    <>
      <Blocs blocs={rubans} couleur={COULEUR_VENT} opacite={0.62} ordre={6} max={3000} />
      <Blocs blocs={fleches} couleur={COULEUR_FLECHE_VENT} opacite={0.82} ordre={7} max={200} />
    </>
  );
};
