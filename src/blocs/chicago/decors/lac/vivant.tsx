import React from 'react';
import * as THREE from 'three';
import { hash2 } from '../../../kit/noise';
import type { V3 } from '../../../kit/camera';
import { Boite, Boites, construireBoites, memo } from '../../../parachute/decors/interieurs/outils';
import { matUniBrume } from './ville';

// Ce qui bouge dans la vue du lac : voilier, roseaux au vent, drapeau. Tout est fonction pure de `f`.

// ——— Voilier (goélette des Grands Lacs) : origine = milieu de la coque à la flottaison, proue vers +Z ———
const VOILIER = memo(() => {
  const b: Boite[] = [];
  b.push({ at: [0, -0.1, 0], size: [2.6, 1.1, 9], c: '#2f2a27', fil: 2 });
  b.push({ at: [0, 0.33, 0], size: [2.68, 0.2, 9.08], c: '#e7dfcc', grain: 'uni' });
  b.push({ at: [0, -0.15, 5.1], size: [1.7, 0.95, 1.4], c: '#2f2a27', fil: 2 });
  b.push({ at: [0, -0.2, 6.1], size: [0.8, 0.8, 0.9], c: '#2f2a27', fil: 2 });
  b.push({ at: [0, 0.47, 0.2], size: [2.4, 0.08, 9.6], c: '#a38862', fil: 2 });
  b.push({ at: [0, 0.85, -2.6], size: [1.5, 0.7, 2.2], c: '#8a6a49', fil: 2 });
  b.push({ at: [0, 1.22, -2.6], size: [1.7, 0.08, 2.4], c: '#e7dfcc', grain: 'uni' });
  for (const z of [1.9, -1.2]) b.push({ at: [0, 5.2, z], size: [0.2, 9.4, 0.2], c: '#5b4430', fil: 1 });
  b.push({ at: [0, 0.6, 7.2], size: [0.14, 0.14, 3.2], c: '#5b4430', fil: 2, rot: [-12, 0, 0] });
  return construireBoites(b);
});
const VOILES = memo(() => {
  const b: Boite[] = [];
  // voiles à corne derrière chaque mât, foc vers la proue : toile crème un peu sale
  b.push({ at: [0, 4.9, 0.25], size: [0.05, 6.8, 3.1], c: '#f1ead8', grain: 'uni', ecart: 0.04, pied: 0.92 });
  b.push({ at: [0, 4.4, -2.9], size: [0.05, 6.2, 3.2], c: '#e2d9c2', grain: 'uni', ecart: 0.04, pied: 0.92 });
  return construireBoites(b);
});
const matDrapeau = new THREE.MeshStandardMaterial({ color: '#b03a2e', roughness: 0.9 });
const geoDrapeau = new THREE.BoxGeometry(0.04, 0.6, 1.0);
geoDrapeau.translate(0, 0, -0.5);

export const Voilier: React.FC<{ at: V3; lacet?: number; f: number; gite?: number }> = ({ at, lacet = 0, f, gite = 3 }) => {
  const t = f / 30;
  const pil = Math.sin(t * 1.3) * 0.07;
  const roulis = gite + Math.sin(t * 0.9) * 1.6;
  const tangage = Math.sin(t * 1.1 + 1) * 0.9;
  const gonfle = 1 + 0.05 * Math.sin(t * 0.7);
  return (
    <group position={[at[0], at[1] + pil, at[2]]} rotation={[(tangage * Math.PI) / 180, (lacet * Math.PI) / 180, (roulis * Math.PI) / 180, 'YXZ']}>
      <Boites lot={VOILIER()} />
      <group rotation={[0, (12 * Math.PI) / 180, 0]} scale={[gonfle, 1, 1]}>
        <mesh geometry={VOILES().uni} material={matUniBrume()} castShadow receiveShadow />
      </group>
      <group position={[0, 9.8, 1.9]} rotation={[0, (-20 + 14 * Math.sin(t * 3.1)) * (Math.PI / 180), 0]}>
        <mesh geometry={geoDrapeau} material={matDrapeau} />
      </group>
    </group>
  );
};

// ——— Roseaux : touffes de tiges et de massettes qui ondulent, chacune avec sa phase ———
const TOUFFES = memo(() =>
  [0, 1, 2].map((v) => {
    const b: Boite[] = [];
    const n = 9 + v * 3;
    for (let i = 0; i < n; i++) {
      const r = (k: number) => hash2(v * 50 + i, k, 701);
      const h = 1.1 + r(1) * 1.3;
      const x = (r(2) - 0.5) * 1.3, z = (r(3) - 0.5) * 1.3;
      const c = r(4) > 0.55 ? '#7d8a4a' : r(4) > 0.25 ? '#9a9152' : '#b29a5c';
      b.push({ at: [x, h / 2, z], size: [0.06, h, 0.06], c, grain: 'uni', rot: [(r(5) - 0.5) * 14, 0, (r(6) - 0.5) * 14], pivot: [x, 0, z] });
      if (r(7) > 0.55) b.push({ at: [x, h - 0.12, z], size: [0.11, 0.34, 0.11], c: '#5a3a22', grain: 'uni', rot: [(r(5) - 0.5) * 14, 0, (r(6) - 0.5) * 14], pivot: [x, 0, z] });
      if (r(8) > 0.5) b.push({ at: [x + 0.12, h * 0.35, z], size: [0.22, 0.03, 0.05], c: '#8e9152', grain: 'uni', rot: [0, r(9) * 180, -30], pivot: [x, h * 0.35, z] });
    }
    return construireBoites(b);
  }),
);

export type Touffe = { at: V3; v: number; taille: number; ph: number };

export const Roseaux: React.FC<{ liste: Touffe[]; f: number; vent?: number }> = ({ liste, f, vent = 1 }) => (
  <>
    {liste.map((t, i) => {
      const a = vent * (3 + 2.5 * Math.sin(f * 0.05 + t.ph)) + vent * 1.4 * Math.sin(f * 0.17 + t.ph * 2);
      return (
        <group key={i} position={t.at} rotation={[(a * 0.35 * Math.PI) / 180, t.ph, (a * Math.PI) / 180]} scale={t.taille}>
          <mesh geometry={TOUFFES()[t.v].uni} material={matUniBrume()} castShadow receiveShadow />
        </group>
      );
    })}
  </>
);

/** drapeau de l'hôtel (mât posé par la ville) */
export const DrapeauHotel: React.FC<{ at: V3; f: number }> = ({ at, f }) => {
  const t = f / 30;
  return (
    <group position={at} rotation={[0, (-70 + 12 * Math.sin(t * 2.3)) * (Math.PI / 180), (Math.sin(t * 4.1) * 6 * Math.PI) / 180]}>
      <mesh geometry={geoDrapeau} material={matDrapeau} scale={[1, 1.6, 2.2]} position={[0, -0.5, 0]} />
    </group>
  );
};
