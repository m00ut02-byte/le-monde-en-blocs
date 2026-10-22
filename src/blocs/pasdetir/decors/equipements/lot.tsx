import React, { useMemo } from 'react';
import * as THREE from 'three';
import { V3 } from '../fusee';

// Outils communs de la brique « équipements » : boîtes instanciées (une InstancedMesh par matière), repère orienté
// le long d'un segment, courbes d'animation (rebond, retour arrière) et petit hachage déterministe.

export type Boite = { p: V3; s: V3; q?: THREE.Quaternion; c?: number };

const UNITE = new THREE.BoxGeometry(1, 1, 1);
const _m = new THREE.Matrix4();
const _p = new THREE.Vector3();
const _s = new THREE.Vector3();
const _q = new THREE.Quaternion();
const _c = new THREE.Color();

/** Lot de boîtes d'une même matière ; `c` multiplie la couleur de la boîte (variété façon blocs). */
export const Lot: React.FC<{ boites: Boite[]; mat: THREE.Material; max?: number; ombre?: boolean }> = ({ boites, mat, max = 1024, ombre = true }) => {
  const mesh = useMemo(() => {
    const m = new THREE.InstancedMesh(UNITE, mat, max);
    m.castShadow = ombre;
    m.receiveShadow = true;
    m.frustumCulled = false;
    m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(max * 3), 3);
    return m;
  }, [mat, max, ombre]);
  const n = Math.min(max, boites.length);
  for (let i = 0; i < n; i++) {
    const b = boites[i];
    _p.set(b.p[0], b.p[1], b.p[2]);
    _s.set(Math.max(1e-4, b.s[0]), Math.max(1e-4, b.s[1]), Math.max(1e-4, b.s[2]));
    _m.compose(_p, b.q ?? _q.identity(), _s);
    mesh.setMatrixAt(i, _m);
    const k = b.c ?? 1;
    _c.setRGB(k, k, k);
    mesh.setColorAt(i, _c);
  }
  mesh.count = n;
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  return <primitive object={mesh} />;
};

/** Repère dont l'axe Z local suit `fwd` (X = droite, Y = haut). */
export function cadre(fwd: V3): { q: THREE.Quaternion; d: V3; r: V3; u: V3 } {
  const F = new THREE.Vector3(...fwd).normalize();
  const up = Math.abs(F.y) > 0.98 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0);
  const R = new THREE.Vector3().crossVectors(up, F).normalize();
  const U = new THREE.Vector3().crossVectors(F, R);
  const q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(R, U, F));
  return { q, d: [F.x, F.y, F.z], r: [R.x, R.y, R.z], u: [U.x, U.y, U.z] };
}

/** Boîte allongée de a à b, de section l × h. */
export function barre(a: V3, b: V3, l: number, h: number, c = 1): Boite {
  const d: V3 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const len = Math.hypot(d[0], d[1], d[2]);
  return { p: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], s: [l, h, len], q: cadre(d).q, c };
}

export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const lisse = (x: number) => { const t = clamp01(x); return t * t * (3 - 2 * t); };
export const sortie = (x: number) => { const t = clamp01(x); return 1 - Math.pow(1 - t, 3); };
/** 0 → 1 avec un dépassement (retour arrière) : un « clac » qui rebondit. */
export const ressort = (x: number, k = 1.9) => { const t = clamp01(x) - 1; return 1 + (k + 1) * t * t * t + k * t * t; };
/** chute 1 → 0 puis un petit rebond (pour un élément qui tombe et se pose) */
export function chute(x: number): number {
  const t = clamp01(x);
  if (t < 0.62) { const u = t / 0.62; return 1 - u * u; }
  return 0.12 * Math.sin((Math.PI * (t - 0.62)) / 0.38);
}
export const hache = (n: number) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
export const ajoute = (a: V3, b: V3, k = 1): V3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];

/** Matière d'acier ou de béton, sans aucun blanc pur. */
export function matiere(couleur: string, rugo = 0.75, metal = 0.25, emissif?: string): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color: couleur, roughness: rugo, metalness: metal, emissive: emissif ?? '#000000', emissiveIntensity: emissif ? 1 : 0 });
}
