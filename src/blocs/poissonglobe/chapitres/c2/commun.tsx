import React, { useMemo } from 'react';
import * as THREE from 'three';
import type { V3 } from '../../../kit/camera';
import { Box } from '../../../kit/rig';
import { pixelTexture, rnd } from '../../../kit/textures';
import { Humain } from '../../../persos/Humain';
import type { HumainProps } from '../../../persos/Humain';
import sons from '../../sons.json';

// Outils communs du chapitre C2 (S04 hypothèses, S05 la photo de 2011, S06 le poisson gêné, S07 le cercle géant).

export const sat = (v: number) => Math.min(1, Math.max(0, v));
export const lisse = (a: number, b: number, v: number) => {
  const t = sat((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const add = (...vs: V3[]): V3 => vs.reduce((a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], [0, 0, 0] as V3);
export const mix3 = (a: V3, b: V3, t: number): V3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

// ——— sons ———
type Catalogue = Record<string, { gain_db_conseille?: number; repere_s?: Record<string, number | number[]> }>;
const CAT = sons as unknown as Catalogue;
/** gain ABSOLU : gain conseillé du catalogue + écart en dB */
export const gain = (son: string, ecart = 0): number => Math.round(((CAT[son]?.gain_db_conseille ?? 0) + ecart) * 10) / 10;
/** image de DÉBUT du fichier pour que son repère `repere` tombe sur `image` */
export const cale = (son: string, repere: string, image: number, rang = 0) => {
  const r = CAT[son]?.repere_s?.[repere];
  const s = Array.isArray(r) ? r[rang] ?? 0 : r ?? 0;
  return image - Math.round(s * 30);
};

/** Plongeur posé dans le monde ×10 (1 unité = 10 cm) : `at` en unités du MONDE. */
export const Plongeur: React.FC<{ at: V3; yaw?: number } & Omit<HumainProps, 'at' | 'yaw'>> = ({ at, yaw = 0, ...h }) => (
  <group position={at} rotation={[0, (yaw * Math.PI) / 180, 0]} scale={10}>
    <Humain {...h} />
  </group>
);

/** lumière chaude d'appoint (notice du poisson) visant `cible` */
export const LumiereChaude: React.FC<{ pos: V3; cible: V3; intensite?: number }> = ({ pos, cible, intensite = 0.9 }) => {
  const t = useMemo(() => new THREE.Object3D(), []);
  t.position.set(...cible);
  t.updateMatrixWorld();
  return (
    <>
      <primitive object={t} />
      <directionalLight position={pos} color="#ffc98f" intensity={intensite} target={t} />
    </>
  );
};

let texRoche: THREE.CanvasTexture | null = null;
const roche = () => {
  if (!texRoche) {
    const pal = ['#6c7672', '#7a8480', '#5e6864', '#86908a', '#64706a'];
    texRoche = pixelTexture(16, 16, (x, y) => pal[Math.floor(rnd('rocheC2', x, y) * pal.length)]);
    texRoche.wrapS = texRoche.wrapT = THREE.RepeatWrapping;
    texRoche.repeat.set(3, 2);
  }
  return texRoche;
};
/** rocher en blocs (S05 : l'affût du photographe), posé sur le sable, ≈ 15 × 4,4 × 7 */
export const Rocher: React.FC<{ at: V3; yaw?: number }> = ({ at, yaw = 0 }) => {
  const t = roche();
  return (
  <group position={at} rotation={[0, (yaw * Math.PI) / 180, 0]}>
    <Box size={[15, 2.6, 7]} at={[0, 1.2, 0]} skin={t} color="#ffffff" />
    <Box size={[10, 1.6, 5.6]} at={[1.6, 3.2, 0.3]} skin={t} color="#ffffff" />
    <Box size={[5, 1.4, 4.4]} at={[-4.4, 3, 0.6]} skin={t} color="#ffffff" />
    <Box size={[3.6, 1.2, 3]} at={[3.4, 4.3, 0]} skin={t} color="#ffffff" />
    <Box size={[2.4, 0.5, 2.6]} at={[-1.5, 4.15, -0.4]} color="#4f8a5c" />
    <Box size={[1.2, 0.4, 1.4]} at={[5.6, 2.7, 2.2]} color="#c7765e" />
    <Box size={[8, 1.4, 1.6]} at={[-2, 0.5, 3.6]} skin={t} color="#ffffff" />
  </group>
  );
};

/** feux de « soucoupe » autour de la lune de Mondo : 8 petits blocs qui clignotent en tournant + lueur */
const NUANCES = ['#ffe14a', '#ff5a4a', '#5af0ff', '#9dff5a'];
export const FeuxLune: React.FC<{ f: number; at: V3; cote: number; force: number }> = ({ f, at, cote, force }) => {
  if (force <= 0.01) return null;
  const r = cote * 0.78;
  return (
    <group position={at} rotation={[0.35, f * 0.18, 0]}>
      {Array.from({ length: 8 }, (_, i) => {
        const a = (i / 8) * Math.PI * 2;
        const on = (Math.floor(f / 3) + i) % 4 === 0 ? 1 : 0.25;
        const c = NUANCES[i % 4];
        return (
          <mesh key={i} position={[Math.cos(a) * r, 0, Math.sin(a) * r]} scale={cote * 0.2 * force}>
            <boxGeometry args={[1, 1, 1]} />
            <meshStandardMaterial color={c} emissive={c} emissiveIntensity={2.4 * on} toneMapped={false} />
          </mesh>
        );
      })}
      <pointLight color="#9dfff0" intensity={1.6 * force * (0.6 + 0.4 * Math.sin(f * 1.1))} distance={cote * 6} />
    </group>
  );
};
