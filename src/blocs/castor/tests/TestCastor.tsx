import React, { useMemo } from 'react';
import { AbsoluteFill, getInputProps, useCurrentFrame, useVideoConfig } from 'remotion';
import { Stage, GOLDEN_HOUR } from '../../kit/Stage';
import { VoxelWorld } from '../../kit/World';
import { B, Grid } from '../../kit/voxel';
import { hash2 } from '../../kit/noise';
import { Cam, camKeys, shake, V3 } from '../../kit/camera';
import { Joint } from '../../kit/rig';
import { noise } from '../../../anim/motion';
import { BUCHE_POSEE, BucheCastor, Castor, IMPACT_POSE_BUCHE, deplacementCastor } from '../Castor';
import type { ActionCastor } from '../Castor';

// Banc d'essai du castor : un bout de barrage + lac sous GOLDEN_HOUR, caméra proche.
// 0-60 poseBuche · 60-120 idle · 120-170 porteBranche · 170-220 nage · 220-300 regardeCamera, avec 2 jeunes (taille 0,6).

function petitBarrage() {
  const g = new Grid(40, 16, 32);
  for (let z = 0; z < 32; z++)
    for (let x = 0; x < 40; x++) {
      g.fill(x, 0, z, x, 1, z, B.stone);
      g.set(x, 2, z, B.dirt);
      const rive = x <= 3 || x >= 37 || z >= 29;
      if (z <= 9) {
        g.set(x, 3, z, hash2(x, z, 4) > 0.85 ? B.reeds : B.grass);
      } else if (z === 10) {
        g.set(x, 3, z, B.mud);
        g.set(x, 4, z, hash2(x, z, 5) > 0.5 ? B.dam : B.mud);
      } else if (z <= 15) {
        g.fill(x, 3, z, x, 6, z, B.dam);
        if (z === 15 && hash2(x, z, 6) > 0.6) g.set(x, 7, z, B.branches);
        if (z === 11 && hash2(x, z, 7) > 0.7) g.set(x, 5, z - 1, B.dam);
      } else if (z === 16) {
        g.fill(x, 3, z, x, 5, z, B.dam);
        g.set(x, 6, z, B.water);
      } else {
        g.set(x, 2, z, B.mud);
        g.fill(x, 3, z, x, 6, z, B.water);
      }
      if (rive) {
        g.fill(x, 3, z, x, 6, z, B.dirt);
        g.set(x, 7, z, hash2(x, z, 8) > 0.9 ? B.coarse : B.grass);
      }
    }
  // bûches couchées sur le barrage, loin du héros
  g.fill(7, 7, 13, 10, 7, 13, B.log);
  g.fill(30, 7, 12, 30, 7, 14, B.log);
  // arbres de la rive d'en face
  for (let i = 0; i < 14; i++) {
    const x = 1 + Math.floor(hash2(i, 1, 3) * 38), z = 29 + Math.floor(hash2(i, 2, 3) * 3);
    const y = 8, h = 4 + Math.floor(hash2(i, 3, 3) * 4);
    g.fill(x, y, z, x, y + h, z, i % 3 ? B.log : B.birch);
    for (let k = 2; k <= h + 1; k++) {
      const r = Math.max(0, Math.floor((h + 2 - k) / 2));
      for (let dz = -r; dz <= r; dz++)
        for (let dx = -r; dx <= r; dx++) if (Math.abs(dx) + Math.abs(dz) <= r + 0.5 && (dx || dz || k > h)) g.set(x + dx, y + k, z + dz, i % 3 ? B.spruce : B.aspen);
    }
  }
  return g;
}

type Segment = { from: number; to: number; action: ActionCastor; at: V3; yaw: number };
const SEGMENTS: Segment[] = [
  { from: 0, to: 60, action: 'poseBuche', at: [19.5, 7, 13.5], yaw: -135 },
  { from: 60, to: 120, action: 'idle', at: [19.5, 7, 13.5], yaw: -135 },
  { from: 120, to: 170, action: 'porteBranche', at: [16.4, 7, 12.0], yaw: 90 },
  { from: 170, to: 220, action: 'nage', at: [15.5, 6.875, 20.5], yaw: 90 },
  { from: 220, to: 300, action: 'regardeCamera', at: [20.6, 7, 13.0], yaw: -171 },
];

const segAt = (f: number) => SEGMENTS.find((s) => f >= s.from && f < s.to) ?? SEGMENTS[SEGMENTS.length - 1];
const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];

function camera(f: number, seg: Segment): Cam {
  const l = f - seg.from;
  const vit: V3 = [0.03 * noise('cx', f / 40), 0.02 * noise('cy', f / 50), 0];
  let c: Cam;
  switch (seg.action) {
    case 'poseBuche':
      c = camKeys(l, [
        [0, { pos: [18.2, 7.72, 10.55], target: [19.35, 7.5, 13.3], fov: 40, bokeh: 3 }],
        [60, { pos: [18.0, 7.85, 10.35], target: [19.35, 7.42, 13.4], fov: 40, bokeh: 3 }],
      ]);
      c = shake(c, l, IMPACT_POSE_BUCHE, 0.045, 11, 8);
      break;
    case 'idle':
      c = camKeys(l, [
        [0, { pos: [18.0, 7.85, 10.35], target: [19.35, 7.42, 13.4], fov: 40, bokeh: 3 }],
        [60, { pos: [17.7, 8.4, 9.9], target: [19.45, 7.4, 13.7], fov: 42, bokeh: 2.5 }],
      ]);
      break;
    case 'porteBranche': {
      const x = seg.at[0] + deplacementCastor('porteBranche', l) ;
      c = { pos: [x + 1.8, 7.85, 9.6], target: [x + 0.35, 7.35, 12.0], fov: 40, bokeh: 2.5 };
      break;
    }
    case 'nage': {
      const x = seg.at[0] + deplacementCastor('nage', l);
      c = { pos: [x + 2.3, 7.6, 18.5], target: [x + 0.45, 6.95, 20.5], fov: 40, bokeh: 2.5 };
      break;
    }
    case 'tasseBoue':
    case 'idle' as never:
      c = { pos: [18.0, 7.85, 10.35], target: [19.35, 7.35, 13.4], fov: 40, bokeh: 3 };
      break;
    default:
      c = camKeys(l, [
        [0, { pos: [20.05, 8.0, 9.9], target: [20.55, 7.5, 13.2], fov: 42, bokeh: 3 }],
        [80, { pos: [20.2, 7.85, 10.3], target: [20.6, 7.55, 13.2], fov: 40, bokeh: 3.5 }],
      ]);
  }
  return { ...c, pos: add(c.pos, vit), target: add(c.target, vit) };
}

export const CastorTestPerso: React.FC = () => {
  const f = useCurrentFrame();
  const { width, height } = useVideoConfig();
  const grid = useMemo(petitBarrage, []);
  // essai d'une seule action sur toute la durée : --props='{"essai":"tasseBoue"}'
  const essai = getInputProps().essai as ActionCastor | undefined;
  const seg: Segment = essai ? { from: 0, to: 300, action: essai, at: [19.5, 7, 13.5], yaw: -135 } : segAt(f);
  const l = f - seg.from;
  const cam = camera(f, seg);
  const heroA = SEGMENTS[0];
  const finale = seg.action === 'regardeCamera';
  // les jeunes : sur le barrage, ils regardent le héros (ou la caméra à la fin)
  const jeunes: { at: V3; yaw: number; graine: string; regard: [number, number] }[] = finale
    ? [
        { at: [19.95, 7, 13.85], yaw: -160, graine: 'jeune1', regard: [0.1, 0.2] },
        { at: [21.3, 7, 13.9], yaw: -182, graine: 'jeune2', regard: [-0.2, 0.2] },
      ]
    : [
        { at: [18.75, 7, 14.45], yaw: -100, graine: 'jeune1', regard: [0.6, 0] },
        { at: [20.4, 7, 14.35], yaw: -160, graine: 'jeune2', regard: [-0.6, 0] },
      ];
  return (
    <AbsoluteFill>
      <Stage width={width} height={height} cam={cam} look={GOLDEN_HOUR} shadowSize={6} shadowCenter={seg.at} raw={Boolean(getInputProps().raw)}>
        <VoxelWorld grid={grid} />
        <Castor f={l} action={seg.action} at={seg.at} yaw={seg.yaw} graine="heros" />
        {seg.from >= 60 && !essai ? (
          <Joint at={heroA.at} rot={[0, heroA.yaw, 0]}>
            <BucheCastor at={BUCHE_POSEE} />
          </Joint>
        ) : null}
        {seg.action !== 'nage' && seg.action !== 'porteBranche'
          ? jeunes.map((j) => <Castor key={j.graine} f={f} action="idle" at={j.at} yaw={j.yaw} taille={0.6} graine={j.graine} regard={j.regard} />)
          : null}
      </Stage>
    </AbsoluteFill>
  );
};
