import React, { useMemo } from 'react';
import { AbsoluteFill, getInputProps, useCurrentFrame, useVideoConfig } from 'remotion';
import { Stage } from '../kit/Stage';
import { VoxelWorld } from '../kit/World';
import { B, Grid } from '../kit/voxel';
import { fbm, hash2 } from '../kit/noise';
import { camKeys } from '../kit/camera';
import { Box, Joint, squash } from '../kit/rig';
import { kf, wobble } from '../../anim/motion';

// Scène d'essai du kit : relief, étang, petit barrage, arbres, un cube-personnage.
function makeGrid() {
  const g = new Grid(96, 40, 96);
  for (let z = 0; z < 96; z++)
    for (let x = 0; x < 96; x++) {
      const h = Math.floor(10 + fbm(x / 28, z / 28, 1) * 14);
      const lake = Math.hypot(x - 40, z - 52) < 18;
      const top = lake ? 8 : h;
      g.fill(x, 0, z, x, top - 3, z, B.stone);
      g.fill(x, top - 2, z, x, top - 1, z, B.dirt);
      g.set(x, top, z, lake ? B.mud : B.grass);
      if (lake) g.fill(x, top + 1, z, x, 12, z, B.water);
    }
  for (let x = 20; x < 62; x++) g.fill(x, 9, 34, x, 13, 35, B.dam);
  for (let i = 0; i < 60; i++) {
    const x = Math.floor(hash2(i, 1, 9) * 92) + 2, z = Math.floor(hash2(i, 2, 9) * 92) + 2;
    if (Math.hypot(x - 40, z - 52) < 21) continue;
    const y = g.top(x, z) + 1;
    const hgt = 5 + Math.floor(hash2(i, 3, 9) * 5);
    g.fill(x, y, z, x, y + hgt, z, B.log);
    for (let k = 2; k <= hgt + 1; k++) {
      const r = Math.max(0, Math.floor((hgt + 2 - k) / 2.2));
      for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) if (Math.abs(dx) + Math.abs(dz) <= r + 0.5 && (dx || dz || k > hgt)) g.set(x + dx, y + k, z + dz, i % 4 ? B.spruce : B.aspen);
    }
  }
  return g;
}

export const BlocsSmoke: React.FC = () => {
  const f = useCurrentFrame();
  const { width, height } = useVideoConfig();
  const grid = useMemo(makeGrid, []);
  const cam = camKeys(f, [
    [0, { pos: [52, 17, 26], target: [41, 13, 35], fov: 40, bokeh: 3 }],
    [60, { pos: [80, 70, 10], target: [44, 10, 50], fov: 45, bokeh: 0 }],
  ]);
  const hop = Math.max(0, Math.sin((f / 30) * Math.PI * 3)) * 0.6;
  return (
    <AbsoluteFill>
      <Stage width={width} height={height} cam={cam} raw={Boolean(getInputProps().raw)}>
        <VoxelWorld grid={grid} />
        <Joint at={[41, 14 + hop, 35]} scale={squash(1 + wobble(f, 10, 0.25, 3, 4))}>
          <Box size={[1, 0.8, 1.3]} at={[0, 0.4, 0]} color="#6b4226" />
          <Joint at={[0, 0.9, 0.55]} rot={[0, kf(f, [[0, -20], [40, 20]]), 0]}>
            <Box size={[0.7, 0.6, 0.6]} at={[0, 0, 0.1]} color="#7a4c2c" />
          </Joint>
        </Joint>
      </Stage>
    </AbsoluteFill>
  );
};
