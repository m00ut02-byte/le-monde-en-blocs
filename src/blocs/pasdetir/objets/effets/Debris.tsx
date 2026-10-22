import React from 'react';
import { EtatFusee, FUSEE, pointFusee } from '../../decors/fusee';
import { Bloc, Blocs, clamp01, h1, V3 } from './outils';

// DÉBRIS (S02) : des blocs de béton gris chaud jaillissent du cratère autour de (0, 0, −10), retombent et restent
// sur la dalle ; 8 d'entre eux filent droit sur la fusée (côté caméra), y rebondissent avec une gerbe d'étincelles.
// `t` 0…1 couvre ~3 s. `etat` = celui de la fusée (pour viser sa paroi même si elle tremble).

export type PropsDebris = { f: number; t: number; etat?: EtatFusee; nombre?: number };

const G = 22; // pesanteur (m/s²), un peu forte : plus nerveux à l'écran
const DUREE = 3;
const COULEURS_BETON = ['#a9a49a', '#b4afa5', '#c0bbb0', '#9c978e'];

type Vol = { p: V3; v: V3; t0: number };
/** Position balistique, posée sur la dalle (y = demi-taille) après l'atterrissage. */
function balistique(o: Vol, T: number, demi: number): { p: V3; tv: number; pose: boolean } {
  const dt = T - o.t0;
  const a = G / 2, b = o.v[1], c = o.p[1] - demi;
  const tl = (b + Math.sqrt(Math.max(0, b * b + 4 * a * c))) / (2 * a);
  const tv = Math.max(0, Math.min(dt, tl));
  return { p: [o.p[0] + o.v[0] * tv, o.p[1] + o.v[1] * tv - a * tv * tv, o.p[2] + o.v[2] * tv], tv, pose: dt >= tl };
}

export const Debris: React.FC<PropsDebris> = ({ f, t, etat, nombre = 70 }) => {
  if (t <= 0) return null;
  const T = clamp01(t) * DUREE;
  const e = etat ?? { f };
  const beton: Bloc[] = [];
  const etincelles: Bloc[] = [];
  for (let i = 0; i < nombre; i++) {
    const r = (k: number) => h1(i * 11 + k, 5);
    const s = 0.5 + 1.4 * r(0) * r(0);
    const t0 = 0.3 * r(1);
    if (T < t0) continue;
    const th = r(2) * Math.PI * 2;
    const rr = 3.5 + 5 * r(3);
    const A: V3 = [FUSEE.x + rr * Math.cos(th), -0.5, FUSEE.z + rr * Math.sin(th)];
    const vh = 5 + 14 * r(4);
    const vol: Vol = { p: A, v: [vh * Math.cos(th), 13 + 20 * r(5), vh * Math.sin(th)], t0 };
    const { p, tv } = balistique(vol, T, s / 2);
    beton.push({ p, s: [s, s * (0.6 + 0.5 * r(6)), s * (0.8 + 0.4 * r(7))], r: [tv * 6 * r(8), tv * 5 * r(9), tv * 4 * r(10)], c: COULEURS_BETON[i % 4] });
  }
  // les 8 qui cognent la fusée
  for (let i = 0; i < 8; i++) {
    const r = (k: number) => h1(i * 13 + k, 9);
    const s = 0.7 + 0.6 * r(0);
    const t0 = 0.05 + 0.5 * r(1);
    if (T < t0) continue;
    const phi = (r(2) - 0.5) * 2.2;
    const hauteur = 6 + 16 * r(3);
    const loc: V3 = [FUSEE.rayon * Math.sin(phi), hauteur, FUSEE.rayon * Math.cos(phi)];
    const H = pointFusee(loc, e);
    const A: V3 = [FUSEE.x + 6 * Math.sin(phi * 1.6), -0.5, FUSEE.z + 6 * Math.cos(phi * 1.6)];
    const dt = 0.35 + 0.25 * r(4);
    const v: V3 = [(H[0] - A[0]) / dt, (H[1] - A[1]) / dt + (G * dt) / 2, (H[2] - A[2]) / dt];
    let p: V3, tv: number;
    if (T < t0 + dt) {
      ({ p, tv } = balistique({ p: A, v, t0 }, T, -50));
    } else {
      // rebond : vers l'extérieur de la paroi, plus lent
      const n: V3 = [Math.sin(phi), 0, Math.cos(phi)];
      const vb: V3 = [n[0] * (7 + 5 * r(5)), 3 + 4 * r(6), n[2] * (7 + 5 * r(5))];
      ({ p, tv } = balistique({ p: H, v: vb, t0: t0 + dt }, T, s / 2));
      tv += dt;
      // gerbe d'étincelles au point d'impact (0,35 s)
      const te = T - t0 - dt;
      if (te < 0.35)
        for (let q = 0; q < 12; q++) {
          const g = (k: number) => h1(q * 5 + k, 40 + i);
          const a = (g(0) - 0.5) * 2.6 + phi, el = (g(1) - 0.3) * 1.6, vv = 14 + 18 * g(2);
          etincelles.push({
            p: [H[0] + Math.sin(a) * Math.cos(el) * vv * te, H[1] + Math.sin(el) * vv * te - 12 * te * te, H[2] + Math.cos(a) * Math.cos(el) * vv * te],
            s: (0.18 + 0.2 * g(3)) * (1 - te / 0.35) + 0.05,
            c: g(4) < 0.5 ? '#ffd36a' : '#ffb340',
          });
        }
    }
    beton.push({ p, s, r: [tv * 7, tv * 5, tv * 3], c: COULEURS_BETON[i % 4] });
  }
  return (
    <>
      <Blocs blocs={beton} eclaire max={128} />
      <Blocs blocs={etincelles} couleur="#ffd36a" max={128} />
    </>
  );
};
