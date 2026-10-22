import React, { useMemo } from 'react';
import * as THREE from 'three';
import { V3 } from './camera';

// Personnages en blocs : des pavés texturés pixel, accrochés à des articulations (groupes).
// Une articulation = un pivot ; le pavé est décalé par rapport au pivot (ex. une patte pend sous l'épaule).

export type FaceKey = 'px' | 'nx' | 'py' | 'ny' | 'pz' | 'nz';
/** Une texture par face (+x, −x, +y, −y, +z avant, −z arrière), ou une seule pour toutes. */
export type BoxSkin = THREE.Texture | Partial<Record<FaceKey, THREE.Texture>>;
const ORDER: FaceKey[] = ['px', 'nx', 'py', 'ny', 'pz', 'nz'];

const matCache = new Map<THREE.Texture | string, THREE.MeshStandardMaterial>();
function mat(t: THREE.Texture | undefined, color: string) {
  const key = t ?? color;
  let m = matCache.get(key);
  if (!m) {
    m = new THREE.MeshStandardMaterial({ map: t ?? null, color: t ? '#ffffff' : color, roughness: 0.85, metalness: 0, envMapIntensity: 0.35 });
    matCache.set(key, m);
  }
  return m;
}

export const Box: React.FC<{
  size: V3;
  /** centre du pavé par rapport au pivot du parent */
  at?: V3;
  skin?: BoxSkin;
  /** couleur unie si pas de texture */
  color?: string;
  /** texture de secours pour les faces non précisées */
  fallback?: THREE.Texture;
}> = ({ size, at = [0, 0, 0], skin, color = '#ffffff', fallback }) => {
  const materials = useMemo(() => {
    if (skin instanceof THREE.Texture) return mat(skin, color);
    return ORDER.map((k) => mat(skin?.[k] ?? fallback, color));
  }, [skin, color, fallback]);
  return (
    <mesh position={at} material={materials} castShadow receiveShadow>
      <boxGeometry args={size} />
    </mesh>
  );
};

/** Articulation : pivot positionné, rotations en degrés (ordre YXZ), échelle (écrasement/étirement). */
export const Joint: React.FC<{
  at?: V3;
  rot?: V3;
  scale?: V3 | number;
  children?: React.ReactNode;
}> = ({ at = [0, 0, 0], rot = [0, 0, 0], scale = 1, children }) => {
  const r = rot.map((d) => (d * Math.PI) / 180) as V3;
  return (
    <group position={at} rotation={[r[0], r[1], r[2], 'YXZ']} scale={scale}>
      {children}
    </group>
  );
};

/** Écrasement/étirement à volume constant : s > 1 étire en hauteur, s < 1 écrase. */
export const squash = (s: number): V3 => {
  const w = 1 / Math.sqrt(Math.max(0.05, s));
  return [w, s, w];
};
