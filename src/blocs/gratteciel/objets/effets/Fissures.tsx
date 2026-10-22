import React from 'react';
import { deformePoint, DEMI_LARGEUR, EtatDeformation } from '../../decors/deformation';
import { Bloc, Blocs, clamp01, h1, V3 } from './commun';

// FISSURES : lézardes sombres en zigzag qui partent d'un point et courent sur une face de la tour, avec une branche,
// et s'allongent avec `t` (0…1, départs échelonnés). Dessinées 0,1 à 0,3 m DEVANT la face (jamais coplanaires).
// Faces : 'coupe' (plan z = 0, tour en coupe), 'avant' (z = +20), 'gauche' (x = −20), 'droite' (x = +20).
// Elles suivent la tour déformée (etat).

export type PropsFissures = {
  /** 0…1 : avancée des fissures */
  t: number;
  face?: 'coupe' | 'avant' | 'gauche' | 'droite';
  /** zone en hauteur (défaut 0 à 48 m : étages 0 à 11) */
  y0?: number;
  y1?: number;
  /** zone le long de la face (x pour coupe/avant, z pour gauche/droite ; défaut −20 à 20) */
  u0?: number;
  u1?: number;
  /** nombre de fissures (défaut 8) */
  nombre?: number;
  /** longueur d'une fissure en m (défaut 14) */
  longueur?: number;
  /** épaisseur du trait en m (défaut 0,45) */
  epaisseur?: number;
  etat?: EtatDeformation;
  graine?: number;
};

export const COULEURS_FISSURE = ['#3a3530', '#2f2b27', '#45403a'];

export function blocsFissures(p: PropsFissures): Bloc[] {
  const out: Bloc[] = [];
  const t = clamp01(p.t);
  if (t <= 0) return out;
  const face = p.face ?? 'coupe';
  const y0 = p.y0 ?? 0, y1 = p.y1 ?? 48;
  const u0 = p.u0 ?? -DEMI_LARGEUR, u1 = p.u1 ?? DEMI_LARGEUR;
  const n = p.nombre ?? 8;
  const g = p.graine ?? 0;
  const ep = p.epaisseur ?? 0.45;
  const Lm = p.longueur ?? 14;
  const decal = 0.2; // centre du trait 0,2 m devant la face (il occupe 0,05 → 0,35)
  const monde = (u: number, y: number): V3 => {
    const q: V3 =
      face === 'coupe' ? [u, y, decal] : face === 'avant' ? [u, y, DEMI_LARGEUR + decal] : face === 'gauche' ? [-DEMI_LARGEUR - decal, y, -u] : [DEMI_LARGEUR + decal, y, u];
    return p.etat ? deformePoint(q, p.etat) : q;
  };
  const lacet = face === 'gauche' ? Math.PI / 2 : face === 'droite' ? -Math.PI / 2 : 0;
  const branche = (u: number, y: number, ang: number, L: number, e0: number, gg: number, avance: number) => {
    let a = ang, cu = u, cy = y, fait = 0;
    let seg = 0;
    while (fait < L * avance) {
      const ls = Math.min(1.4 + 1.6 * h1(seg, gg), L * avance - fait);
      const zig = (seg % 2 === 0 ? 1 : -1) * (0.35 + 0.4 * h1(seg, gg + 1));
      const aa = a + zig;
      const nu = cu + Math.cos(aa) * ls, ny = cy + Math.sin(aa) * ls;
      const m = Math.max(1, Math.ceil(ls / 0.5));
      for (let k = 0; k < m; k++) {
        const w = (k + 0.5) / m;
        const pu = cu + (nu - cu) * w, py = cy + (ny - cy) * w;
        if (pu < u0 + 0.3 || pu > u1 - 0.3 || py < y0 || py > y1) return;
        const e = e0 * (1.25 - 0.8 * ((fait + ls * w) / L));
        out.push({ p: monde(pu, py), s: [(ls / m) * 1.25, e, 0.3], r: [0, lacet, aa], c: COULEURS_FISSURE[(seg + k) % 3] });
      }
      fait += ls;
      cu = nu;
      cy = ny;
      a += (h1(seg, gg + 2) - 0.5) * 0.5;
      seg++;
    }
  };
  for (let i = 0; i < n; i++) {
    const r = (k: number) => h1(i * 11 + k, g + 50);
    const av = clamp01(t * 1.4 - r(0) * 0.4);
    if (av <= 0) continue;
    const u = u0 + (u1 - u0) * (0.08 + 0.84 * r(1));
    const y = y0 + (y1 - y0) * (0.1 + 0.8 * r(2));
    // surtout en diagonale, vers le bas ou vers le haut
    const ang = (r(3) < 0.5 ? -1 : 1) * Math.PI / 2 + (r(4) - 0.5) * 1.6;
    const L = Lm * (0.6 + 0.8 * r(5));
    branche(u, y, ang, L, ep, g + i * 17, av);
    // une branche au tiers
    const av2 = clamp01((av - 0.35) / 0.65);
    if (av2 > 0) branche(u + Math.cos(ang) * L * 0.33, y + Math.sin(ang) * L * 0.33, ang + (r(6) < 0.5 ? 0.8 : -0.8), L * 0.45, ep * 0.7, g + i * 17 + 5, av2);
  }
  return out;
}

export const Fissures: React.FC<PropsFissures> = (p) => <Blocs blocs={blocsFissures(p)} couleur={COULEURS_FISSURE[0]} eclaire max={3000} />;
