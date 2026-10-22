import React, { useLayoutEffect, useRef } from 'react';
import * as THREE from 'three';
import { useThree } from '@react-three/fiber';
import { E, kf } from '../../../../anim/motion';
import type { Cam, V3 } from '../../../kit/camera';

// Outils communs du chapitre C3 (S08, S09, S10).

/** Mélange de deux caméras (t 0…1). */
export function camMix(a: Cam, b: Cam, t: number): Cam {
  const m = (u: V3, v: V3): V3 => [u[0] + (v[0] - u[0]) * t, u[1] + (v[1] - u[1]) * t, u[2] + (v[2] - u[2]) * t];
  return { ...a, pos: m(a.pos, b.pos), target: m(a.target, b.target), fov: (a.fov ?? 50) + ((b.fov ?? 50) - (a.fov ?? 50)) * t };
}

/** Petit « coup de poing » de caméra (resserre la focale) à l'image `a`. */
export const punch = (f: number, a: number, force = 1) => force * kf(f, [[a - 1, 0], [a + 1, 1, E.out], [a + 9, 0, E.inOut]]);

// ——— Découpe par un plan (peinture qui recouvre Elmer couche après couche) ———
// Les matériaux des enfants sont remplacés par des copies qui portent le plan de coupe (copies en cache, une par
// matériau d'origine et par plan). Le plan est en coordonnées MONDE ; on le règle à chaque image (plan.constant).
const COPIES = new Map<THREE.Plane, WeakMap<THREE.Material, THREE.Material>>();
const ESTCOPIE = new WeakSet<THREE.Material>();

export const Decoupe: React.FC<{ plan: THREE.Plane; children?: React.ReactNode }> = ({ plan, children }) => {
  const ref = useRef<THREE.Group>(null);
  const gl = useThree((s) => s.gl);
  gl.localClippingEnabled = true;
  useLayoutEffect(() => {
    let wm = COPIES.get(plan);
    if (!wm) {
      wm = new WeakMap();
      COPIES.set(plan, wm);
    }
    const conv = (m: THREE.Material): THREE.Material => {
      if (ESTCOPIE.has(m)) return m;
      let c = wm!.get(m);
      if (!c) {
        c = m.clone();
        c.clippingPlanes = [plan];
        c.clipShadows = true;
        ESTCOPIE.add(c);
        wm!.set(m, c);
      }
      return c;
    };
    ref.current?.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh || !mesh.material) return;
      mesh.material = Array.isArray(mesh.material) ? mesh.material.map(conv) : conv(mesh.material);
    });
  });
  return <group ref={ref}>{children}</group>;
};
