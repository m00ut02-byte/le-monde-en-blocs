import React from 'react';
import { Box, Joint, squash } from '../../../kit/rig';
import type { V3 } from '../../../kit/camera';

// Le lézard à collier du désert (turquoise, tête jaune, deux colliers noirs) : il file par à-coups, se fige,
// fait ses « pompes », regarde autour de lui, cligne. Tout est fonction de l'image `f`.
// Pivot : au sol, sous le milieu du corps ; il regarde +Z à lacet 0. Longueur ≈ 0,75 × ech (queue comprise).

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

export type PropsLezard = {
  f: number;
  at: V3;
  /** lacet en degrés (0 = regarde +Z, 90 = +X) */
  yaw?: number;
  /** 0 = à l'arrêt (pompes, regards), 1 = en pleine course */
  course?: number;
  /** échelle (défaut 1,6 : un lézard de cinéma, lisible en plan large) */
  ech?: number;
};

export const Lezard: React.FC<PropsLezard> = ({ f, at, yaw = 0, course = 0, ech = 1.6 }) => {
  const c = clamp(course, 0, 1);
  const pas = f * 1.9;
  // course : le corps ondule, les pattes moulinent en diagonale ; arrêt : pompes par salves, tête qui pivote
  const ondule = Math.sin(pas) * 14 * c;
  const salve = (f % 46) < 18 ? Math.abs(Math.sin(((f % 46) / 18) * Math.PI * 3)) : 0;
  const pompe = salve * (1 - c);
  const regard = (1 - c) * 28 * Math.sin(f / 13) * (Math.sin(f / 31) > 0 ? 1 : 0.2);
  const cligne = f % 53 < 3;
  const patte = (ph: number) => Math.sin(pas + ph) * 42 * c;
  const corpsY = 0.07 + 0.045 * pompe + 0.012 * Math.abs(Math.sin(pas)) * c;
  const etire = 1 + 0.16 * c * Math.sin(pas * 2) - 0.1 * pompe * 0;
  const T = '#3fb4a2', TS = '#2f9486', J = '#e9c548', N = '#1f1f1f', V = '#efe6c8';
  const membre = (sx: number, z: number, ph: number, avant: boolean) => (
    <Joint at={[sx * 0.075, 0.03, z]} rot={[patte(ph), 0, sx * (22 - 14 * pompe * (avant ? 1 : 0))]}>
      <Box size={[0.1, 0.035, 0.04]} at={[sx * 0.05, 0, 0]} color={TS} />
      <Box size={[0.045, 0.03, 0.09]} at={[sx * 0.1, -0.035 - corpsY * 0.5 + 0.035, 0.02]} color={J} />
    </Joint>
  );
  return (
    <Joint at={at} rot={[0, yaw, 0]} scale={ech}>
      <Joint at={[0, corpsY, 0]} rot={[-9 * pompe, ondule * 0.5, 0]} scale={[1, 1, etire]}>
        {/* corps, ventre clair, points jaunes */}
        <Box size={[0.15, 0.085, 0.3]} color={T} />
        <Box size={[0.13, 0.02, 0.28]} at={[0, -0.045, 0]} color={V} />
        <Box size={[0.04, 0.012, 0.04]} at={[0.035, 0.045, 0.06]} color={J} />
        <Box size={[0.04, 0.012, 0.04]} at={[-0.04, 0.045, -0.03]} color={J} />
        <Box size={[0.04, 0.012, 0.04]} at={[0.03, 0.045, -0.1]} color={J} />
        {/* colliers noirs */}
        <Box size={[0.155, 0.09, 0.025]} at={[0, 0, 0.125]} color={N} />
        <Box size={[0.155, 0.09, 0.02]} at={[0, 0, 0.085]} color={N} />
        {membre(1, 0.1, 0, true)}
        {membre(-1, 0.1, Math.PI, true)}
        {membre(1, -0.11, Math.PI, false)}
        {membre(-1, -0.11, 0, false)}
        {/* tête : elle se dresse pendant les pompes, pivote à l'arrêt */}
        <Joint at={[0, 0.015, 0.15]} rot={[-16 * pompe - 6, regard - ondule * 0.6, 0]} scale={squash(1 + 0.12 * pompe)}>
          <Box size={[0.13, 0.085, 0.13]} at={[0, 0.01, 0.065]} color={J} />
          <Box size={[0.09, 0.05, 0.05]} at={[0, -0.005, 0.15]} color={J} />
          <Box size={[0.012, cligne ? 0.008 : 0.034, 0.034]} at={[0.066, 0.03, 0.085]} color={N} />
          <Box size={[0.012, cligne ? 0.008 : 0.034, 0.034]} at={[-0.066, 0.03, 0.085]} color={N} />
          <Box size={[0.07, 0.008, 0.012]} at={[0, -0.025, 0.176]} color={N} />
        </Joint>
        {/* queue en trois tronçons, en retard sur le corps */}
        <Joint at={[0, -0.005, -0.15]} rot={[4 * pompe, -ondule * 0.9 + 8 * Math.sin(f / 9) * (1 - c), 0]}>
          <Box size={[0.085, 0.06, 0.14]} at={[0, 0, -0.07]} color={T} />
          <Joint at={[0, 0, -0.14]} rot={[0, -ondule * 1.1 + 10 * Math.sin(f / 9 - 0.8) * (1 - c), 0]}>
            <Box size={[0.06, 0.045, 0.14]} at={[0, 0, -0.07]} color={TS} />
            <Joint at={[0, 0, -0.14]} rot={[-6, -ondule * 1.2 + 12 * Math.sin(f / 9 - 1.6) * (1 - c), 0]}>
              <Box size={[0.035, 0.03, 0.14]} at={[0, 0, -0.07]} color={T} />
            </Joint>
          </Joint>
        </Joint>
      </Joint>
    </Joint>
  );
};

/**
 * Traversée par à-coups : u de 0 à 1 le long du segment a → b. Renvoie la position, le lacet et l'allure (0 arrêt, 1 course).
 * Trois élans séparés par deux arrêts (aux tiers du trajet).
 */
export function traverseeLezard(a: V3, b: V3, u: number): { at: V3; yaw: number; course: number } {
  const t = clamp(u, 0, 1);
  // élans : [0 ; 0,2], [0,38 ; 0,6], [0,8 ; 1]
  const CLES: [number, number][] = [[0, 0], [0.2, 0.34], [0.38, 0.34], [0.6, 0.7], [0.8, 0.7], [1, 1]];
  let s = 1, course = 0;
  for (let i = 1; i < CLES.length; i++) {
    const [t0, s0] = CLES[i - 1], [t1, s1] = CLES[i];
    if (t <= t1) {
      const k = (t - t0) / (t1 - t0);
      const e = k * k * (3 - 2 * k);
      s = s0 + (s1 - s0) * e;
      course = s1 > s0 ? Math.sin(k * Math.PI) ** 0.5 : 0;
      break;
    }
  }
  const dx = b[0] - a[0], dz = b[2] - a[2];
  return { at: [a[0] + dx * s, a[1] + (b[1] - a[1]) * s, a[2] + dz * s], yaw: (Math.atan2(dx, dz) * 180) / Math.PI, course };
}
