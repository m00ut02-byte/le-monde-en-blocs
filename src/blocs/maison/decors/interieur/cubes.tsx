import React, { useMemo } from 'react';
import * as THREE from 'three';
import type { V3 } from '../../../kit/camera';

// Petits pavés instanciés (chaleur, vapeur, gouttes, air neuf, flammes) : la liste est recalculée à chaque image
// (fonction pure de f) ; le maillage instancié et sa matière sont créés une fois par composant.

export type Bloc = { p: V3; s: V3 | number; r?: V3; c?: number; o?: number };

const geo = new THREE.BoxGeometry(1, 1, 1);
const tmp = new THREE.Object3D();
const col = new THREE.Color();

/** Hachage déterministe 0…1 (entiers ou réels). */
export const hh = (i: number, s = 0) => {
  const v = Math.sin(i * 127.1 + s * 311.7) * 43758.5453;
  return v - Math.floor(v);
};
export const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
export const lisse = (a: number, b: number, x: number) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

export const Blocs: React.FC<{
  blocs: Bloc[];
  couleur: string;
  emissif?: string;
  force?: number;
  /** opacité de la matière (< 1 : transparente, sans écriture de profondeur) */
  opacite?: number;
  max?: number;
  rugosite?: number;
  ombres?: boolean;
  ordre?: number;
}> = ({ blocs, couleur, emissif = '#000000', force = 0, opacite = 1, max = 256, rugosite = 0.6, ombres = false, ordre = 0 }) => {
  const mesh = useMemo(() => {
    const mat = new THREE.MeshStandardMaterial({
      color: '#ffffff',
      roughness: rugosite,
      metalness: 0,
      emissive: emissif,
      emissiveIntensity: force,
      transparent: opacite < 1,
      opacity: opacite,
      depthWrite: opacite >= 1,
      envMapIntensity: 0.6,
    });
    const m = new THREE.InstancedMesh(geo, mat, max);
    m.frustumCulled = false;
    return m;
  }, [max, rugosite, emissif, force, opacite]);
  const base = useMemo(() => new THREE.Color(couleur), [couleur]);
  const n = Math.min(max, blocs.length);
  for (let i = 0; i < n; i++) {
    const b = blocs[i];
    tmp.position.set(b.p[0], b.p[1], b.p[2]);
    if (typeof b.s === 'number') tmp.scale.setScalar(Math.max(0.0001, b.s));
    else tmp.scale.set(Math.max(0.0001, b.s[0]), Math.max(0.0001, b.s[1]), Math.max(0.0001, b.s[2]));
    tmp.rotation.set(b.r?.[0] ?? 0, b.r?.[1] ?? 0, b.r?.[2] ?? 0);
    tmp.updateMatrix();
    mesh.setMatrixAt(i, tmp.matrix);
    mesh.setColorAt(i, col.copy(base).multiplyScalar(b.c ?? 1));
  }
  mesh.count = n;
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  mesh.castShadow = ombres;
  mesh.renderOrder = ordre;
  return <primitive object={mesh} />;
};

const NIVEAUX = [0.3, 0.55, 0.8, 1];
/** Pavés translucides : chaque pavé a son opacité `o` (0…1), rangée dans 4 paliers × `opacite`. */
export const BlocsFondus: React.FC<{ blocs: Bloc[]; couleur: string; emissif?: string; force?: number; opacite: number; max?: number; ordre?: number }> = ({
  blocs,
  couleur,
  emissif,
  force,
  opacite,
  max = 256,
  ordre = 6,
}) => {
  const lots: Bloc[][] = NIVEAUX.map(() => []);
  for (const b of blocs) {
    const o = b.o ?? 1;
    if (o <= 0.04) continue;
    const k = o < 0.42 ? 0 : o < 0.67 ? 1 : o < 0.9 ? 2 : 3;
    lots[k].push(b);
  }
  return (
    <>
      {NIVEAUX.map((niv, k) => (
        <Blocs key={k} blocs={lots[k]} couleur={couleur} emissif={emissif} force={force} opacite={Math.min(0.999, niv * opacite)} max={max} rugosite={1} ordre={ordre} />
      ))}
    </>
  );
};
