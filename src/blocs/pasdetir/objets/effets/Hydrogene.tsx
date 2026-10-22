import React from 'react';
import { EtatFusee, FUSEE, pointFusee } from '../../decors/fusee';
import { Bloc, Blocs, clamp01, h1, lisse, V3 } from './outils';

// HYDROGÈNE (S09) : halo bleuté translucide qui ondule sous les tuyères (dans le trou de la table et autour de la jupe),
// en blocs d'un mètre qui frémissent ; `brule` 0…1 : de petites flammes bleu-orange s'allument dedans et le consument
// (le halo fond pendant que les flammes passent).

export type PropsHydrogene = { f: number; fuite?: number; brule?: number; etat?: EtatFusee };

export const Hydrogene: React.FC<PropsHydrogene> = ({ f, fuite = 1, brule = 0, etat }) => {
  const B = clamp01(brule);
  const H = clamp01(fuite) * (1 - lisse(0.15, 0.85, B));
  const c: V3 = etat ? pointFusee([0, 0, 0], etat) : [FUSEE.x, 0, FUSEE.z];
  const halo: Bloc[] = [];
  const voile: Bloc[] = [];
  if (H > 0.01) {
    for (let ix = -6; ix <= 6; ix++)
      for (let iz = -6; iz <= 6; iz++)
        for (let iy = -2; iy <= 3; iy++) {
          const x = ix + 0.5, z = iz + 0.5, y = iy + 0.5;
          const d = Math.hypot(x / 5.5, z / 5.5, (y - 0.3) / 2.6);
          const onde = 0.22 * Math.sin(x * 0.9 + f * 0.13) + 0.2 * Math.sin(z * 1.1 - f * 0.1) + 0.18 * Math.sin(y * 1.7 + f * 0.17);
          const v = (1 - d) * (0.6 + 0.6 * H) + onde;
          if (v < 0.32 + 0.4 * (1 - H)) continue;
          const dy = 0.25 * Math.sin(f * 0.11 + x * 0.7 + z * 0.4);
          (v > 0.62 ? halo : voile).push({ p: [c[0] + x, c[1] + y + dy, c[2] + z], s: 0.7 + 0.25 * Math.sin(f * 0.2 + x + z) });
        }
  }
  // petites flammes bleu-orange
  const bleu: Bloc[] = [];
  const orange: Bloc[] = [];
  if (B > 0.01 && B < 0.98) {
    const n = Math.round(36 * Math.sin(Math.PI * B));
    for (let i = 0; i < n; i++) {
      const r = (k: number) => h1(i * 7 + k, 23);
      const per = 10 + Math.floor(8 * r(0));
      const u = ((f + r(1) * per) % per) / per;
      const a = r(2) * Math.PI * 2, rr = 1 + 5 * Math.sqrt(r(3));
      const x = c[0] + rr * Math.cos(a), z = c[2] + rr * Math.sin(a), y = c[1] - 1.5 + 4 * r(4);
      const k = Math.sin(Math.PI * u);
      bleu.push({ p: [x, y, z], s: [0.55 * k + 0.05, 0.7 * k + 0.05, 0.55 * k + 0.05] });
      orange.push({ p: [x, y + 0.55 * k + 0.1, z], s: [0.4 * k + 0.04, 0.6 * k + 0.04, 0.4 * k + 0.04], r: [0, a, 0] });
      if (u < 0.5) orange.push({ p: [x + 0.1, y + 1.1 * k + 0.3 * u, z], s: 0.22 * k + 0.03, c: '#ffc94a' });
    }
  }
  return (
    <>
      <Blocs blocs={voile} couleur="#a9cdf0" opacite={0.07} ordre={3} max={1400} />
      <Blocs blocs={halo} couleur="#b8d8f4" opacite={0.12} ordre={4} max={1000} />
      <Blocs blocs={bleu} couleur="#4f7dff" max={64} />
      <Blocs blocs={orange} couleur="#ff9a3c" max={128} />
    </>
  );
};
