import React from 'react';
import { AbsoluteFill, Sequence, useCurrentFrame, useVideoConfig } from 'remotion';
import { Stage, GOLDEN_HOUR, Look } from '../../kit/Stage';
import { VoxelWorld } from '../../kit/World';
import { B, Grid } from '../../kit/voxel';
import type { Cam } from '../../kit/camera';
import { Deinosuchus, Triceratops, Troupeau } from '../persos/Herbivores';
import { GlobeTrex, camGlobeTrex, LOOK_GLOBE_TREX } from '../objets/GlobeTrex';

// Banc d'essai de la brique croco-trice : une visite de chaque action (300 images).
// 0 affût · 60 jaillit · 120 tricératops idle · 160 broute · 200 marche · 240 troupeau · 270 globe.

const LOOK: Look = {
  ...GOLDEN_HOUR,
  sunDir: [0.45, 0.72, 0.4],
  sunColor: '#ffe2b0',
  sunIntensity: 2.7,
  skyLight: '#b4cbe6',
  groundLight: '#4a5530',
  hemiIntensity: 0.72,
  horizon: '#dfe0c4',
  zenith: '#6f9ad0',
  fog: '#cfd1b4',
  fogNear: 60,
  fogFar: 520,
  exposure: 0.95,
  bloom: 0.3,
  vignette: 0.4,
  saturation: 0.1,
  contrast: 0.08,
  eau: { peu: '#6e5c36', profond: '#43391f', profondeur: 1.2, alphaPeu: 0.93, alphaProfond: 0.98, refletTeinte: '#b9b392', refletNeutre: 0.7, lisiere: '#2e3a20', ecume: '#c8c0a8', ecumeForce: 0.15, vagues: 0.5, scintille: 0.6, vitesse: 0.5 },
};

// carré d'eau brune local (la vraie rivière est dans la brique forêt) : surface à y = −0,4
const EAU = new Grid(40, 3, 40);
EAU.fill(0, 0, 0, 39, 0, 39, B.mud);
EAU.fill(0, 1, 0, 39, 2, 39, B.water);
const EAU_POS: [number, number, number] = [-20, -0.4 - 2.875, -35];

const Sol: React.FC = () => (
  <>
    <mesh position={[0, -0.53, 14]} receiveShadow>
      <boxGeometry args={[200, 1, 120]} />
      <meshStandardMaterial color="#4e5a2c" roughness={1} />
    </mesh>
    <mesh position={[0, -0.5, 14]} receiveShadow>
      <boxGeometry args={[200, 1, 5]} />
      <meshStandardMaterial color="#7a6440" roughness={1} />
    </mesh>
  </>
);

const Plan: React.FC<{ cam: Cam; look?: Look; children: React.ReactNode }> = ({ cam, look = LOOK, children }) => {
  const { width, height } = useVideoConfig();
  return (
    <AbsoluteFill>
      <Stage width={width} height={height} cam={cam} look={look}>
        {children}
      </Stage>
    </AbsoluteFill>
  );
};

const Affut: React.FC = () => {
  const f = useCurrentFrame();
  return (
    <Plan cam={{ pos: [1.4, 0.35, -10.8 - f * 0.01], target: [0, -0.25, -15], fov: 34 }}>
      <VoxelWorld grid={EAU} position={EAU_POS} />
      <Deinosuchus f={f} at={[0, -0.4, -15]} action="affut" />
    </Plan>
  );
};
const Jaillit: React.FC = () => {
  const f = useCurrentFrame();
  return (
    <Plan cam={{ pos: [6.5, 1.4, -8.5], target: [0, 0.9, -15], fov: 42 }}>
      <VoxelWorld grid={EAU} position={EAU_POS} />
      <Deinosuchus f={f} at={[0, -0.4, -15]} yaw={20} action="jaillit" t={f / 54} />
    </Plan>
  );
};
const TriceIdle: React.FC<{ action: 'idle' | 'broute'; cam: Cam }> = ({ action, cam }) => {
  const f = useCurrentFrame();
  return (
    <Plan cam={cam}>
      <Sol />
      <Triceratops f={f} at={[0, 0, 14]} yaw={30} action={action} />
    </Plan>
  );
};
const Marche: React.FC = () => {
  const f = useCurrentFrame();
  const x = -3 + f * 0.05;
  return (
    <Plan cam={{ pos: [x + 3, 2.4, 25], target: [x, 2.0, 14], fov: 42 }}>
      <Sol />
      <Triceratops f={f} at={[x, 0, 14]} yaw={90} action="marche" variante={2} />
    </Plan>
  );
};
const Herde: React.FC = () => {
  const f = useCurrentFrame();
  return (
    <Plan cam={{ pos: [9, 4.5, 33], target: [3, 1.8, 14], fov: 46 }}>
      <Sol />
      <Troupeau f={f} de={-40} a={40} progres={(52 + f * 0.05) / 80} />
    </Plan>
  );
};
const Globe: React.FC = () => {
  const f = useCurrentFrame();
  return (
    <Plan cam={camGlobeTrex(1)} look={LOOK_GLOBE_TREX}>
      <GlobeTrex f={f} zone={Math.min(1, f / 14)} />
    </Plan>
  );
};

export const DinosTestHerbivores: React.FC = () => (
  <AbsoluteFill style={{ background: '#222' }}>
    <Sequence durationInFrames={60}><Affut /></Sequence>
    <Sequence from={60} durationInFrames={60}><Jaillit /></Sequence>
    <Sequence from={120} durationInFrames={40}><TriceIdle action="idle" cam={{ pos: [14, 5.5, 7.5], target: [0, 2.3, 14], fov: 42 }} /></Sequence>
    <Sequence from={160} durationInFrames={40}><TriceIdle action="broute" cam={{ pos: [9, 2.6, 23.5], target: [1.5, 1.6, 15], fov: 42 }} /></Sequence>
    <Sequence from={200} durationInFrames={40}><Marche /></Sequence>
    <Sequence from={240} durationInFrames={30}><Herde /></Sequence>
    <Sequence from={270} durationInFrames={30}><Globe /></Sequence>
  </AbsoluteFill>
);
