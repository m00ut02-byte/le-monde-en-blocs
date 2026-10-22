import React from 'react';
import * as THREE from 'three';
import type { V3 } from '../../../kit/camera';

// Pavé tendu entre deux points (bâton, corde, liane, entretoise).
const Y = new THREE.Vector3(0, 1, 0);
const q = new THREE.Quaternion();
const v = new THREE.Vector3();

export function poseSegment(a: V3, b: V3, roulis = 0): { position: V3; quaternion: THREE.Quaternion; longueur: number } {
  v.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  const longueur = v.length();
  q.setFromUnitVectors(Y, v.normalize());
  const quat = q.clone();
  if (roulis) quat.multiply(new THREE.Quaternion().setFromAxisAngle(Y, roulis));
  return { position: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], quaternion: quat, longueur };
}

export const Segment: React.FC<{ a: V3; b: V3; e: number | [number, number]; couleur: string; roulis?: number; rugosite?: number; ombre?: boolean; deborde?: number }> = ({
  a,
  b,
  e,
  couleur,
  roulis = 0,
  rugosite = 0.9,
  ombre = true,
  deborde = 0,
}) => {
  const p = poseSegment(a, b, roulis);
  const [ex, ez] = typeof e === 'number' ? [e, e] : e;
  return (
    <mesh position={p.position} quaternion={p.quaternion} castShadow={ombre} receiveShadow>
      <boxGeometry args={[ex, p.longueur + deborde, ez]} />
      <meshStandardMaterial color={couleur} roughness={rugosite} />
    </mesh>
  );
};
