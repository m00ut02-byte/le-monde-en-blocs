import React from 'react';
import * as THREE from 'three';
import type { V3 } from '../../../kit/camera';

// Pavés simples du sommet : une géométrie partagée, des matières mises en cache par couleur.

export const GEO = new THREE.BoxGeometry(1, 1, 1);
const cache = new Map<string, THREE.MeshStandardMaterial>();

export function matiere(couleur: string, o: { metal?: number; rug?: number; emissif?: string; force?: number } = {}) {
  const cle = `${couleur}|${o.metal ?? 0}|${o.rug ?? 0.8}|${o.emissif ?? ''}|${o.force ?? 0}`;
  let m = cache.get(cle);
  if (!m) {
    m = new THREE.MeshStandardMaterial({
      color: couleur,
      metalness: o.metal ?? 0,
      roughness: o.rug ?? 0.8,
      emissive: o.emissif ?? '#000000',
      emissiveIntensity: o.force ?? 0,
    });
    cache.set(cle, m);
  }
  return m;
}

export const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
export const lisse = (a: number, b: number, x: number) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
export const hh = (i: number, s = 0) => {
  const v = Math.sin(i * 127.1 + s * 311.7) * 43758.5453;
  return v - Math.floor(v);
};

/** Pavé centré. */
export const P: React.FC<{ p: V3; s: V3; c: string; r?: V3; metal?: number; rug?: number; emissif?: string; force?: number; ombre?: boolean }> = ({
  p,
  s,
  c,
  r,
  metal,
  rug,
  emissif,
  force,
  ombre = true,
}) => (
  <mesh
    geometry={GEO}
    material={matiere(c, { metal, rug, emissif, force })}
    position={p}
    scale={s}
    rotation={r ?? [0, 0, 0]}
    castShadow={ombre}
    receiveShadow
  />
);

/** Pavé donné par ses deux coins. */
export const Bx: React.FC<{ a: V3; b: V3; c: string; metal?: number; rug?: number; emissif?: string; force?: number; ombre?: boolean }> = ({ a, b, ...m }) => (
  <P p={[(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2]} s={[Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1]), Math.abs(b[2] - a[2])]} {...m} />
);

const _a = new THREE.Vector3();
const _b = new THREE.Vector3();
const _q = new THREE.Quaternion();
const Y = new THREE.Vector3(0, 1, 0);

/** Barre (câble, tige, vérin) d'un point à un autre, section carrée `e`. */
export const Barre: React.FC<{ de: V3; a: V3; e: number; c: string; metal?: number; rug?: number }> = ({ de, a, e, c, metal, rug }) => {
  _a.set(...de);
  _b.set(...a);
  const d = _b.clone().sub(_a);
  const L = Math.max(0.0001, d.length());
  _q.setFromUnitVectors(Y, d.normalize());
  const m = _a.clone().add(_b).multiplyScalar(0.5);
  return (
    <mesh geometry={GEO} material={matiere(c, { metal, rug })} position={[m.x, m.y, m.z]} quaternion={_q.clone()} scale={[e, L, e]} castShadow receiveShadow />
  );
};
