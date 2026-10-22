import React, { useMemo } from 'react';
import * as THREE from 'three';

// Petits cubes instanciés (gouttes, écume, embruns) : la liste des cubes est recalculée à chaque image
// (fonction pure de f), le maillage instancié est créé une fois par composant.

export type Cube = { p: [number, number, number]; s: number; c?: number };

const geo = new THREE.BoxGeometry(1, 1, 1);
const tmp = new THREE.Object3D();
const col = new THREE.Color();

export const Cubes: React.FC<{
  cubes: Cube[];
  couleur: string;
  /** lueur propre (lisible de nuit) */
  emissif?: string;
  emissifForce?: number;
  max?: number;
  rugosite?: number;
  ombres?: boolean;
}> = ({ cubes, couleur, emissif = '#000000', emissifForce = 0, max = 256, rugosite = 0.35, ombres = false }) => {
  const mesh = useMemo(() => {
    const m = new THREE.InstancedMesh(
      geo,
      new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: rugosite, metalness: 0, emissive: emissif, emissiveIntensity: emissifForce, envMapIntensity: 0.8 }),
      max,
    );
    m.frustumCulled = false;
    return m;
  }, [max, rugosite, emissif, emissifForce]);
  const base = useMemo(() => new THREE.Color(couleur), [couleur]);
  const n = Math.min(max, cubes.length);
  for (let i = 0; i < n; i++) {
    const c = cubes[i];
    tmp.position.set(c.p[0], c.p[1], c.p[2]);
    tmp.scale.setScalar(Math.max(0.0001, c.s));
    tmp.rotation.set(0, 0, 0);
    tmp.updateMatrix();
    mesh.setMatrixAt(i, tmp.matrix);
    mesh.setColorAt(i, col.copy(base).multiplyScalar(c.c ?? 1));
  }
  mesh.count = n;
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  mesh.castShadow = ombres;
  return <primitive object={mesh} />;
};

/** Hachage déterministe 0…1. */
export const h1 = (i: number, s = 0) => {
  const v = Math.sin(i * 127.1 + s * 311.7) * 43758.5453;
  return v - Math.floor(v);
};
