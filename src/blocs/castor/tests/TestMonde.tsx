import React from 'react';
import { AbsoluteFill, getInputProps, useCurrentFrame, useVideoConfig } from 'remotion';
import { Stage } from '../../kit/Stage';
import { VoxelWorld } from '../../kit/World';
import { Box, Joint } from '../../kit/rig';
import type { V3 } from '../../kit/camera';
import { getMonde, TINT } from '../monde';
import { camAt, FAMILY_YAW, HERO_YAW, shotAt } from '../camera';
import { lookAt, reglerEau } from '../look';

// Test du monde et de la caméra : décor complet + pavés témoins de la taille d'un castor
// (1,2 de long × 0,7 de haut × 0,6 de large) à la place du héros et de la famille.
// Option : --props='{"raw":true}' pour couper les effets, '{"debug":true}' pour afficher plan/temps.

const Temoin: React.FC<{ at: V3; yaw: number; color: string; scale?: number }> = ({ at, yaw, color, scale = 1 }) => (
  <Joint at={at} rot={[0, yaw, 0]} scale={scale}>
    <Box size={[0.6, 0.7, 1.2]} at={[0, 0.35, 0]} color={color} />
    {/* museau : indique le regard (+Z local) */}
    <Box size={[0.34, 0.3, 0.2]} at={[0, 0.45, 0.68]} color="#e8d2b0" />
    {/* queue plate */}
    <Box size={[0.4, 0.1, 0.5]} at={[0, 0.08, -0.82]} color="#2d1f14" />
  </Joint>
);

export const CastorTestMonde: React.FC = () => {
  const f = useCurrentFrame();
  const { width, height } = useVideoConfig();
  const monde = getMonde();
  reglerEau();
  const props = getInputProps() as { raw?: boolean; debug?: boolean };
  const shot = shotAt(f);
  const cam = camAt(f);
  return (
    <AbsoluteFill>
      <Stage width={width} height={height} cam={cam} look={lookAt(f)} raw={Boolean(props.raw)}>
        <VoxelWorld grid={monde.grid} tint={TINT} />
        <Temoin at={monde.hero} yaw={HERO_YAW[shot]} color="#7a4a26" />
        {/* bûche posée (témoin) */}
        <Joint at={monde.logSpot} rot={[0, HERO_YAW.A + 90, 0]}>
          <Box size={[0.28, 0.28, 0.95]} at={[0, 0.14, 0]} color="#6b4a2a" />
        </Joint>
        {monde.family.map((p, i) => (
          <Temoin key={i} at={p} yaw={FAMILY_YAW[i] ?? 0} color={i % 2 ? '#8a5a32' : '#5e3a1e'} scale={i === 1 ? 0.7 : 1} />
        ))}
      </Stage>
      {props.debug ? (
        <div style={{ position: 'absolute', left: 30, bottom: 30, color: '#fff', font: '32px monospace', textShadow: '0 2px 4px #000' }}>
          plan {shot} · image {f} · monde {monde.stats.buildMs.toFixed(0)} ms
        </div>
      ) : null}
    </AbsoluteFill>
  );
};
