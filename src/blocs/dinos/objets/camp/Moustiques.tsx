import React from 'react';
import type { V3 } from '../../../kit/camera';
import { Bloc, Blocs, BlocsFondus, clamp01, hh, lisse, noise } from './outils';

// MOUSTIQUES caricaturaux (corps de 3-4 cm à l'échelle 1) : petit essaim qui tourne en zigzag autour de `at`.
// `chasse` 0…1 : chacun à son tour se fait souffler par la fumée (sursaut, culbute, s'enfuit vers le haut et le
// côté opposé au feu, rapetisse et disparaît). À 1 il n'en reste aucun. Rayés gris-brun, grands yeux, trompe, ailes
// translucides qui battent très vite. Rien de répugnant.

export type PropsMoustiques = {
  f: number;
  /** centre de l'essaim (ex. au-dessus de la tête du voyageur) */
  at: V3;
  nombre?: number;
  /** rayon de l'essaim (m) */
  rayon?: number;
  /** 0 : l'essaim tourne ; 1 : tous chassés */
  chasse?: number;
  /** d'où vient la fumée (le feu) : ils fuient dans l'autre sens ; défaut : en dessous */
  source?: V3;
  /** échelle (1 = 4 cm ; 2 ou 3 pour les lire de plus loin) */
  taille?: number;
};

export const Moustiques: React.FC<PropsMoustiques> = ({ f, at, nombre = 6, rayon = 0.45, chasse = 0, source, taille = 1 }) => {
  const ch = clamp01(chasse);
  const corps: Bloc[] = [], rayures: Bloc[] = [], pattes: Bloc[] = [], yeux: Bloc[] = [], pupilles: Bloc[] = [], ailes: Bloc[] = [];
  const src = source ?? [at[0], at[1] - 1.5, at[2]];
  for (let i = 0; i < nombre; i++) {
    const seuil = 0.05 + 0.75 * (i / Math.max(1, nombre - 1)) * (0.8 + 0.2 * hh(i, 1));
    const k = clamp01((ch - seuil) / 0.2); // 0 : en essaim ; 1 : parti
    if (k >= 1) continue;
    const t = f / 30;
    let x = at[0] + rayon * noise(`mx${i}`, t * 1.6 + i * 3) + 0.03 * Math.sin(f * 1.3 + i);
    let y = at[1] + rayon * 0.5 * noise(`my${i}`, t * 1.9 + i * 5) + 0.02 * Math.sin(f * 1.7 + i * 2);
    let z = at[2] + rayon * noise(`mz${i}`, t * 1.4 + i * 7) + 0.03 * Math.cos(f * 1.1 + i);
    // fuite : à l'opposé de la source, vers le haut, en culbutant
    let roulis = 0;
    if (k > 0) {
      let dx = x - src[0], dz = z - src[2];
      const n = Math.hypot(dx, dz) || 1;
      dx /= n; dz /= n;
      const d = k * k * 2.6;
      x += dx * d + 0.15 * Math.sin(k * 20 + i) * k;
      z += dz * d;
      y += k * 1.2 + 0.1 * Math.sin(k * 25);
      roulis = k * 14 + i;
    }
    const S = 0.04 * taille * (1 - lisse(0.6, 1, k));
    if (S < 0.002) continue;
    const vx = noise(`mx${i}`, (f + 1) / 30 * 1.6 + i * 3) - noise(`mx${i}`, f / 30 * 1.6 + i * 3);
    const cap = Math.atan2(vx, 0.01) * 0.6 + (i % 2 ? 0.8 : -0.8) + 0.4 * Math.sin(f * 0.05 + i);
    const rot = (r: V3): V3 => [r[0] + roulis, r[1] + cap, r[2] + roulis * 0.5];
    // repère du moustique : +Z = devant ; tout est déplacé à la main (cap autour de Y)
    const P = (lx: number, ly: number, lz: number): V3 => {
      const c = Math.cos(cap), s = Math.sin(cap), cr = Math.cos(roulis), sr = Math.sin(roulis);
      const ly2 = ly * cr - lz * sr, lz2 = ly * sr + lz * cr;
      return [x + (lx * c + lz2 * s) * S, y + ly2 * S, z + (-lx * s + lz2 * c) * S];
    };
    corps.push({ p: P(0, 0, -0.35), s: [0.32 * S, 0.3 * S, 0.75 * S], r: rot([0.25, 0, 0]) }); // abdomen
    corps.push({ p: P(0, 0.08, 0.2), s: [0.38 * S, 0.36 * S, 0.36 * S], r: rot([0, 0, 0]) }); // thorax
    corps.push({ p: P(0, 0.1, 0.48), s: [0.3 * S, 0.28 * S, 0.26 * S], r: rot([0, 0, 0]) }); // tête
    corps.push({ p: P(0, 0.02, 0.85), s: [0.05 * S, 0.05 * S, 0.55 * S], r: rot([-0.35, 0, 0]) }); // trompe
    for (let b = 0; b < 3; b++) rayures.push({ p: P(0, 0, -0.12 - b * 0.22), s: [0.34 * S, 0.32 * S, 0.07 * S], r: rot([0.25, 0, 0]) });
    for (const sg of [-1, 1]) {
      yeux.push({ p: P(sg * 0.12, 0.17, 0.58), s: [0.16 * S, 0.18 * S, 0.1 * S], r: rot([0, 0, 0]) });
      pupilles.push({ p: P(sg * 0.12, 0.16, 0.635), s: [0.08 * S, 0.1 * S, 0.03 * S], r: rot([0, 0, 0]) });
      const bat = Math.sin(f * 2.6 + i) > 0 ? 0.9 : -0.2; // battement très rapide (2 positions)
      ailes.push({ p: P(sg * 0.45, 0.32 + 0.12 * bat, 0.05), s: [0.75 * S, 0.02 * S, 0.3 * S], r: rot([0, sg * 0.35, sg * bat * 0.5]) });
      for (let l = 0; l < 3; l++) {
        const ag = 0.4 * Math.sin(f * 0.4 + l + i);
        pattes.push({ p: P(sg * 0.35, -0.3, 0.05 + 0.18 * (l - 1)), s: [0.6 * S, 0.035 * S, 0.035 * S], r: rot([0, sg * (0.3 * (l - 1)), sg * (-0.9 + ag)]) });
      }
    }
  }
  return (
    <group>
      <Blocs blocs={corps} couleur="#4a403a" max={nombre * 4} rugosite={0.6} />
      <Blocs blocs={rayures} couleur="#a39a8a" max={nombre * 3} rugosite={0.6} />
      <Blocs blocs={pattes} couleur="#3a322e" max={nombre * 6} rugosite={0.7} />
      <Blocs blocs={yeux} couleur="#d6cfbf" max={nombre * 2} rugosite={0.4} />
      <Blocs blocs={pupilles} couleur="#161210" max={nombre * 2} rugosite={0.4} />
      <BlocsFondus blocs={ailes.map((a) => ({ ...a, o: 0.85 }))} couleur="#c4d0d8" opacite={0.55} max={nombre * 2} ordre={7} />
    </group>
  );
};
