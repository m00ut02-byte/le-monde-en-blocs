import React from 'react';
import type { V3 } from '../../../kit/camera';
import { Bloc, Blocs, mix } from './outils';

// LARVE dodue (ver blanc de coléoptère, version mignonne) : 7 anneaux crème qui se recourbent en C, petite tête
// ambrée, deux yeux pixel. Elle gigote (`gigote`) et dore à la cuisson (`cuite`). Axe local : +X = de la queue à la tête,
// centrée sur l'origine, ventre vers −Y. Longueur ≈ 0,12 m × `taille`.

export type PropsLarve = {
  f?: number;
  at?: V3;
  /** degrés, ordre YXZ comme `Joint` du kit */
  rotation?: V3;
  taille?: number;
  /** 0 : immobile ; 1 : se tortille gentiment */
  gigote?: number;
  /** 0 : crème ; 1 : dorée, grillée */
  cuite?: number;
  /** false : sans les yeux */
  yeux?: boolean;
  graine?: number;
  /** reflet chaud du feu sur le corps (0…1), pour une larve à contre-jour au-dessus des flammes */
  lueur?: number;
};

const N = 7;
export const Larve: React.FC<PropsLarve> = ({ f = 0, at = [0, 0, 0], rotation = [0, 0, 0], taille = 1, gigote = 1, cuite = 0, yeux = true, graine = 0, lueur = 0 }) => {
  const anneaux: Bloc[] = [], plis: Bloc[] = [], tete: Bloc[] = [], noirs: Bloc[] = [];
  const L = 0.12;
  const pas = L / N;
  // courbe : chaque anneau tourne un peu (C de base + vague qui court le long du corps)
  let x = 0, y = 0, ang = 0;
  const pts: { x: number; y: number; a: number }[] = [];
  for (let k = 0; k < N; k++) {
    pts.push({ x, y, a: ang });
    const courbe = 0.22 + gigote * 0.32 * Math.sin(f * 0.32 + graine * 2.1 - k * 0.9);
    ang += courbe;
    x += pas * Math.cos(ang);
    y += pas * Math.sin(ang);
  }
  // recentrer
  const cx = (pts[0].x + pts[N - 1].x) / 2, cy = (pts[0].y + pts[N - 1].y) / 2;
  const ondule = gigote * 0.004 * Math.sin(f * 0.5 + graine);
  pts.forEach((p, k) => {
    const u = k / (N - 1);
    const epais = 0.03 * (0.7 + 0.55 * Math.sin(Math.PI * (0.15 + 0.75 * u))); // plus dodue au milieu
    const px = p.x - cx, py = -(p.y - cy) + ondule * Math.sin(k);
    anneaux.push({ p: [px, py, 0], s: [pas * 1.25, epais, epais * 1.05], r: [0, 0, -p.a], c: k % 2 ? 0.94 : 1.04 });
    plis.push({ p: [px - pas * 0.5 * Math.cos(p.a), py + pas * 0.5 * Math.sin(p.a), 0], s: [0.004, epais * 1.04, epais * 1.09], r: [0, 0, -p.a], c: 1 });
  });
  const last = pts[N - 1];
  const hx = last.x - cx + pas * 0.85 * Math.cos(last.a), hy = -(last.y - cy) - pas * 0.85 * Math.sin(last.a);
  tete.push({ p: [hx, hy, 0], s: [0.026, 0.026, 0.028], r: [0, 0, -last.a], c: 1 });
  if (yeux)
    for (const sg of [-1, 1]) noirs.push({ p: [hx + 0.004, hy + 0.006, sg * 0.0145], s: [0.007, 0.008, 0.004], r: [0, 0, -last.a] });
  // pattes : trois paires de petits crochets sous les premiers anneaux près de la tête
  for (let k = N - 3; k < N; k++) {
    const p = pts[k];
    for (const sg of [-1, 1]) noirs.push({ p: [p.x - cx, -(p.y - cy) - 0.016, sg * 0.012], s: [0.004, 0.01, 0.004], r: [0, 0, 0.4 * Math.sin(f * 0.6 + k)], c: 1 });
  }
  const corps = mix('#f2d49c', '#c87a30', cuite);
  return (
    <group position={at} rotation={[(rotation[0] * Math.PI) / 180, (rotation[1] * Math.PI) / 180, (rotation[2] * Math.PI) / 180, 'YXZ']} scale={taille}>
      <Blocs blocs={anneaux} couleur={corps} emissif="#ffa050" force={0.08 + 0.3 * lueur} max={N} rugosite={0.5} ombres />
      <Blocs blocs={plis} couleur={mix('#d0a466', '#8e5a28', cuite)} max={N} rugosite={0.6} />
      <Blocs blocs={tete} couleur={mix('#c27a36', '#7a4418', cuite)} max={1} rugosite={0.45} />
      <Blocs blocs={noirs} couleur={mix('#5a3a1e', '#3a2410', cuite)} max={8} rugosite={0.5} />
    </group>
  );
};
