import React from 'react';
import { AbsoluteFill, useCurrentFrame } from 'remotion';
import { Stage } from '../../kit/Stage';
import { mixCam, V3 } from '../../kit/camera';
import { Humain } from '../../persos/Humain';
import {
  CERCLE_S07,
  CERCLES_S03,
  COUPE,
  CoupeCourant,
  Crabe,
  crabeAuto,
  FondMarin,
  LOOK_COUPE,
  LOOK_MER_DORE,
  LOOK_MER_GEANT,
  LOOK_MER_JOUR,
  mixJourNuit,
  reperesCercle,
  REPERES_FOND as RF,
} from '../decors/index';

// Banc d'essai du fond marin : 10 vues de 30 images (S01, S02, S03, S07, S08, S09 nuit, S10/S12 doré, S13, S15, S14).
const W = 1080, H = 1920;
const C = RF.cameras;

const Poisson: React.FC<{ at: V3; yaw?: number }> = ({ at, yaw = 0 }) => (
  <mesh position={at} rotation={[0, (yaw * Math.PI) / 180, 0]} castShadow>
    <boxGeometry args={[0.55, 0.6, 1.2]} />
    <meshStandardMaterial color="#d9a24a" />
  </mesh>
);
const Plongeur: React.FC<{ at: V3; yaw?: number; f: number }> = ({ at, yaw = 0, f }) => (
  <group position={at} scale={10}>
    <Humain f={f} tenue="explorateur" yaw={yaw} />
  </group>
);

export const PoissonGlobeTestFondMarin: React.FC = () => {
  const f = useCurrentFrame();
  const vue = Math.min(9, Math.floor(f / 30));
  const l = (f % 30) / 29;
  if (vue === 0)
    return (
      <AbsoluteFill>
        <Stage width={W} height={H} cam={C.s01} look={LOOK_MER_JOUR} shadowSize={RF.ombres.s01} frame={f}>
          <FondMarin f={f} cercles={[{}]} />
          <Plongeur at={RF.plongeursS01[0]} yaw={160} f={f} />
          <Plongeur at={RF.plongeursS01[1]} yaw={200} f={f} />
        </Stage>
      </AbsoluteFill>
    );
  if (vue === 1)
    return (
      <AbsoluteFill>
        <Stage width={W} height={H} cam={mixCam(C.s02a, C.s02b, l)} look={LOOK_MER_JOUR} shadowSize={RF.ombres.s02} frame={f}>
          <FondMarin f={f} cercles={[{ centre: l }]} />
        </Stage>
      </AbsoluteFill>
    );
  if (vue === 2)
    return (
      <AbsoluteFill>
        <Stage width={W} height={H} cam={C.s03} look={LOOK_MER_JOUR} shadowSize={RF.ombres.s03} frame={f}>
          <FondMarin f={f} cercles={CERCLES_S03} />
        </Stage>
      </AbsoluteFill>
    );
  if (vue === 3)
    return (
      <AbsoluteFill>
        <Stage width={W} height={H} cam={C.s07} look={LOOK_MER_GEANT} shadowSize={RF.ombres.s07} frame={f}>
          <FondMarin f={f} cercles={[CERCLE_S07]} />
          <Plongeur at={RF.plongeurS07} yaw={180} f={f} />
        </Stage>
      </AbsoluteFill>
    );
  if (vue === 4) {
    const p = 0.1 + 0.02 * l;
    const s = reperesCercle({ progres: p }).sillon!;
    return (
      <AbsoluteFill>
        <Stage width={W} height={H} cam={{ ...C.s08, target: [s.pointe[0], 0.25, s.pointe[2]], pos: [s.pointe[0] - 4.5, 1.4, s.pointe[2] + 3.5] }} look={LOOK_MER_JOUR} shadowSize={RF.ombres.s08} frame={f}>
          <FondMarin f={f} cercles={[{ progres: p }]} />
          <Poisson at={[s.pointe[0], 0.4, s.pointe[2]]} yaw={s.yaw} />
        </Stage>
      </AbsoluteFill>
    );
  }
  if (vue === 5)
    return (
      <AbsoluteFill>
        <Stage width={W} height={H} cam={C.s09} look={mixJourNuit(0.85)} shadowSize={RF.ombres.s09} frame={f}>
          <FondMarin f={f} nuit={0.85} cercles={[{ progres: 0.55 + 0.1 * l }]} />
        </Stage>
      </AbsoluteFill>
    );
  if (vue === 6)
    return (
      <AbsoluteFill>
        <Stage width={W} height={H} cam={{ pos: [4, 9, 15], target: [0, 0, 2], fov: 45 }} look={LOOK_MER_DORE} shadowSize={16} frame={f}>
          <FondMarin f={f} cercles={[{ deco: 0.4 + 0.6 * l }]} />
          <Poisson at={[0, 0.45, 0]} yaw={30} />
        </Stage>
      </AbsoluteFill>
    );
  if (vue === 7)
    return (
      <AbsoluteFill>
        <Stage width={W} height={H} cam={COUPE.camera} look={LOOK_COUPE} shadowSize={COUPE.ombre} frame={f}>
          <CoupeCourant f={f} />
        </Stage>
      </AbsoluteFill>
    );
  if (vue === 8)
    return (
      <AbsoluteFill>
        <Stage width={W} height={H} cam={C.s15} look={LOOK_MER_JOUR} shadowSize={RF.ombres.s15} frame={f}>
          <FondMarin f={f} cercles={[{ deco: 1, efface: 0.2 + 0.6 * l }]} />
        </Stage>
      </AbsoluteFill>
    );
  return (
    <AbsoluteFill>
      <Stage width={W} height={H} cam={{ pos: [0, 2.2, 5.5], target: [0, 0.2, 0], fov: 40 }} look={LOOK_MER_DORE} shadowSize={8} frame={f}>
        <FondMarin f={f} cercles={[{ deco: 1 }]} />
        <Crabe {...crabeAuto(f, [0, 1, 5])} at={[1.0, 0.05, 1.2]} ech={0.6} />
        <Poisson at={[-0.9, 0.45, 0.2]} yaw={60} />
      </Stage>
    </AbsoluteFill>
  );
};
