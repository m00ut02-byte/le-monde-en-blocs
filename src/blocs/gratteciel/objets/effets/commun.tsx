import React, { useMemo } from 'react';
import * as THREE from 'three';
import { deformePoint, EtatDeformation } from '../../decors/deformation';

// Outils communs des effets de la vidéo 17 : blocs instanciés (une couche = un maillage), hasard déterministe,
// et décalage de la tour déformée (source unique : decors/deformation.ts).

export type V3 = [number, number, number];
/** Un bloc : centre, dimensions (un nombre = cube), rotation en RADIANS (ordre YXZ : inclinaison Z locale, puis lacet Y), couleur. */
export type Bloc = { p: V3; s: V3 | number; r?: V3; c?: string };

export const h1 = (i: number, s = 0) => {
  const v = Math.sin(i * 127.1 + s * 311.7 + 0.5) * 43758.5453;
  return v - Math.floor(v);
};
export const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
export const lisse = (a: number, b: number, x: number) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
export const ajoute = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];

/** Décalage (dx, dy) de la tour déformée à la hauteur y (flexion, tremblement, penche, enfoncement). */
export function decalageTour(y: number, etat?: EtatDeformation): [number, number] {
  if (!etat) return [0, 0];
  const p = deformePoint([0, y, 0], etat);
  return [p[0], p[1] - y];
}

const geo = new THREE.BoxGeometry(1, 1, 1);
const tmp = new THREE.Object3D();
const col = new THREE.Color();

/**
 * Une couche de blocs instanciés. Transparente si `opacite` < 1 : alors depthWrite faux et `ordre` (renderOrder) maîtrisé,
 * pour ne jamais clignoter contre la tour ni contre une autre couche. `eclaire` = matière éclairée (fissures) ; sinon
 * matière sans ombrage (effets lumineux ou d'air lisibles en toute lumière).
 */
export const Blocs: React.FC<{ blocs: Bloc[]; couleur?: string; opacite?: number; ordre?: number; max?: number; eclaire?: boolean }> = ({
  blocs,
  couleur = '#9ad4f4',
  opacite = 1,
  ordre = 0,
  max = 2048,
  eclaire = false,
}) => {
  const mesh = useMemo(() => {
    const transp = opacite < 1;
    const mat = eclaire
      ? new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.92, metalness: 0, transparent: transp, opacity: opacite, depthWrite: !transp })
      : new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: transp, opacity: opacite, depthWrite: !transp, fog: false });
    const m = new THREE.InstancedMesh(geo, mat, max);
    m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(max * 3), 3);
    m.frustumCulled = false;
    m.renderOrder = ordre;
    m.castShadow = false;
    m.receiveShadow = eclaire;
    return m;
  }, [opacite, eclaire, max, ordre]);
  const n = Math.min(max, blocs.length);
  for (let i = 0; i < n; i++) {
    const b = blocs[i];
    const s = typeof b.s === 'number' ? [b.s, b.s, b.s] : b.s;
    tmp.position.set(b.p[0], b.p[1], b.p[2]);
    tmp.scale.set(Math.max(1e-4, s[0]), Math.max(1e-4, s[1]), Math.max(1e-4, s[2]));
    const r = b.r ?? [0, 0, 0];
    tmp.rotation.set(r[0], r[1], r[2], 'YXZ');
    tmp.updateMatrix();
    mesh.setMatrixAt(i, tmp.matrix);
    mesh.setColorAt(i, col.set(b.c ?? couleur));
  }
  mesh.count = n;
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  return n > 0 ? <primitive object={mesh} /> : null;
};
