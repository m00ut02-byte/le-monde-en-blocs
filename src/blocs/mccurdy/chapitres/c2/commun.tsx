import React from 'react';
import * as THREE from 'three';
import { ThreeCanvas } from '@remotion/three';
import { useFrame, useThree } from '@react-three/fiber';
import { AbsoluteFill } from 'remotion';
import { Stage } from '../../../kit/Stage';
import type { Look } from '../../../kit/Stage';
import { applyCam } from '../../../kit/camera';
import type { Cam, V3 } from '../../../kit/camera';
import { FILTRE_SEPIA, REPERES_OUEST as RO } from '../../decors/index';
import { W as LARGEUR, H as HAUTEUR } from '../../timing';
import sons from '../../sons.json';

// Outils communs du chapitre C2 (flash-back 1911 : S04 le train, S05 le butin et la grange, S06 la boutique, S07 la pièce).

export const W = LARGEUR;
export const H = HAUTEUR;
export const sat = (v: number) => Math.min(1, Math.max(0, v));
export const lisse = (a: number, b: number, v: number) => {
  const t = sat((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
/** cloche 0 → 1 → 0 entre a et b */
export const cloche = (a: number, b: number, v: number) => (v <= a || v >= b ? 0 : Math.sin(((v - a) / (b - a)) * Math.PI));
export const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const mul = (a: V3, k: number): V3 => [a[0] * k, a[1] * k, a[2] * k];
/** passe un point MONDE dans le repère local d'un personnage posé en `at`, tourné de `yaw` degrés */
export const versLocal = (p: V3, at: V3, yaw: number): V3 => {
  const r = (yaw * Math.PI) / 180, c = Math.cos(r), s = Math.sin(r);
  const dx = p[0] - at[0], dz = p[2] - at[2];
  return [c * dx - s * dz, p[1] - at[1], s * dx + c * dz];
};
/** l'inverse : point local d'un personnage → monde */
export const versMonde = (l: V3, at: V3, yaw: number): V3 => {
  const r = (yaw * Math.PI) / 180, c = Math.cos(r), s = Math.sin(r);
  return [at[0] + c * l[0] + s * l[2], at[1] + l[1], at[2] - s * l[0] + c * l[2]];
};

// ——— sons ———
type Catalogue = Record<string, { gain_db_conseille?: number; repere_s?: Record<string, number> }>;
const CAT = sons as unknown as Catalogue;
/** Gain ABSOLU d'un repère : gain conseillé du catalogue + écart en dB */
export const gain = (son: string, ecart: number): number => Math.round(((CAT[son]?.gain_db_conseille ?? 0) + ecart) * 10) / 10;
/** image de DÉBUT du fichier pour que son repère `repere` tombe sur l'image `image` */
export const cale = (son: string, repere: string, image: number) => image - Math.round((CAT[son]?.repere_s?.[repere] ?? 0) * 30);

// ——— la scène sépia : TOUT le flash-back passe par ce conteneur filtré (Mondo est posé à part, hors filtre) ———
export const SceneSepia: React.FC<{ cam: Cam; look: Look; f: number; ombres?: { shadowSize: number; shadowCenter: V3 }; children: React.ReactNode }> = ({ cam, look, f, ombres, children }) => (
  <AbsoluteFill style={{ background: '#000', filter: FILTRE_SEPIA }}>
    <Stage width={W} height={H} cam={cam} look={look} frame={f} {...(ombres ?? RO.ombres(cam))}>
      {children}
    </Stage>
  </AbsoluteFill>
);

// ——— calque 3D transparent pour Mondo (hors du filtre sépia : il garde son bleu) ———
const SuitCamera: React.FC<{ cam: Cam }> = ({ cam }) => {
  const { camera, size } = useThree();
  useFrame(() => applyCam(camera as THREE.PerspectiveCamera, cam, size.width / size.height), -1);
  return null;
};
/** Canevas transparent à la MÊME caméra que le plan : Mondo et sa lanterne y sont dessinés par-dessus la scène sépia. */
export const CalqueMondo: React.FC<{ cam: Cam; children: React.ReactNode }> = ({ cam, children }) => (
  <AbsoluteFill style={{ pointerEvents: 'none' }}>
    <ThreeCanvas
      width={W}
      height={H}
      gl={{ alpha: true, antialias: true, preserveDrawingBuffer: true }}
      camera={{ fov: cam.fov, near: 0.05, far: 600, position: cam.pos }}
      style={{ background: 'transparent' }}
    >
      <SuitCamera cam={cam} />
      <hemisphereLight args={['#fff1da', '#6a5040', 1.25]} />
      <directionalLight position={add(cam.pos, [-3, 5, 2])} intensity={1.6} color="#ffd9a8" />
      {children}
    </ThreeCanvas>
  </AbsoluteFill>
);
