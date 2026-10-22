import React from 'react';
import { AbsoluteFill, useCurrentFrame } from 'remotion';
import type { Cam } from '../../kit/camera';
import { Stage } from '../../kit/Stage';
import { SHOTS } from '../timing';
import {
  CoupeFondMarin,
  FalaiseBassin,
  JeteePort,
  LOOK_GROSPLANS_ANCIEN,
  LOOK_GROSPLANS_SOLEIL,
  LOOK_GROSPLANS_SOUSMER,
  REPERES_GROSPLANS as R,
  TEMPS_S08,
} from '../decors/GrosPlans';

// Banc d'essai des gros plans (300 images) : S04 (jetée, l'eau descend), S08 (coupe : forage, carotte, géologue),
// S11 (falaise, l'eau monte). Props : `seg` + `u` (une image d'un segment), `cam` (caméra imposée), `bande` (sous-titres).
type Seg = 's04' | 's08' | 's11';
const SEGS: [Seg, number, number][] = [
  ['s04', 0, 80],
  ['s08', 80, 230],
  ['s11', 230, 300],
];
const W = 1080, H = 1920;
const D08 = SHOTS.S08.to - SHOTS.S08.from;

export const GibraltarTestFondMarin: React.FC<{ seg?: Seg; u?: number; cam?: Cam; bande?: boolean }> = (p) => {
  const fr = useCurrentFrame();
  const courant = SEGS.find(([, a, b]) => fr >= a && fr < b) ?? SEGS[0];
  const seg = p.seg ?? courant[0];
  const [, a, b] = SEGS.find(([s]) => s === seg)!;
  const u = p.u ?? Math.min(1, (fr - a) / (b - a - 1));
  const f = Math.round(u * 120) + 600;
  let scene: React.ReactNode;
  if (seg === 's04')
    scene = (
      <Stage width={W} height={H} cam={p.cam ?? R.cameras.s04(u)} look={LOOK_GROSPLANS_SOLEIL} frame={f} {...R.ombres.s04}>
        <JeteePort f={f} niveau={R.pilotage.niveauS04(u)} />
      </Stage>
    );
  else if (seg === 's08') {
    const pont = u > TEMPS_S08.bascule[0] + 0.1;
    const geste = u >= TEMPS_S08.geste ? (u - TEMPS_S08.geste) * D08 : undefined;
    scene = (
      <Stage width={W} height={H} cam={p.cam ?? R.cameras.s08(u)} look={LOOK_GROSPLANS_SOUSMER} frame={f} {...(pont ? R.ombres.s08Pont : R.ombres.s08Coupe)}>
        <CoupeFondMarin f={f} forage={R.pilotage.forageS08(u)} carotte={R.pilotage.carotteS08(u)} geologue={geste} />
      </Stage>
    );
  } else
    scene = (
      <Stage width={W} height={H} cam={p.cam ?? R.cameras.s11(u)} look={LOOK_GROSPLANS_ANCIEN} frame={f} {...R.ombres.s11}>
        <FalaiseBassin f={f} niveau={R.pilotage.niveauS11(u)} />
      </Stage>
    );
  return (
    <AbsoluteFill style={{ background: '#000' }}>
      {scene}
      {p.bande ? <div style={{ position: 'absolute', left: 0, right: 0, top: 1180, height: 240, background: 'rgba(255,0,0,0.18)' }} /> : null}
    </AbsoluteFill>
  );
};
