import React from 'react';
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from 'remotion';
import { Stage } from '../../kit/Stage';
import { mixCam, V3 } from '../../kit/camera';
import { Humain } from '../../persos/Humain';
import { Butte, Caatinga, Plaine, Poussiere } from '../decors/Paysage';
import { CAMERAS_PAYSAGE, REPERES_PAYSAGE } from '../decors/paysage/reperes';
import { lookPaysage, NomLookPaysage } from '../decors/paysage/looks';

// Banc d'essai de la brique « paysage » : les caméras conseillées, 300 images.
// 0-39 S01 · 40-79 S02 fin · 80-119 S03 · 120-159 S04 (croissance puis écorché) · 160-209 S10 · 210-249 S11 · 250-299 S13

type Seg = { de: number; a: number; cam: keyof typeof CAMERAS_PAYSAGE; look: NomLookPaysage; densite: number };
const SEGS: Seg[] = [
  { de: 0, a: 40, cam: 'S01', look: 'dore', densite: 0.3 },
  { de: 40, a: 80, cam: 'S02fin', look: 'dore', densite: 0.85 },
  { de: 80, a: 120, cam: 'S03', look: 'dore', densite: 0.35 },
  { de: 120, a: 160, cam: 'S04', look: 'jour', densite: 0.35 },
  { de: 160, a: 210, cam: 'S10', look: 'jour', densite: 0.35 },
  { de: 210, a: 250, cam: 'S11', look: 'jour', densite: 0.9 },
  { de: 250, a: 300, cam: 'S13', look: 'coucher', densite: 0.3 },
];
const lisse = (t: number) => t * t * (3 - 2 * t);
const rampe = (f: number, a: number, b: number) => lisse(Math.max(0, Math.min(1, (f - a) / (b - a))));

export const TermitesTestPaysage: React.FC = () => {
  const f = useCurrentFrame();
  const { width, height } = useVideoConfig();
  const seg = SEGS.find((s) => f >= s.de && f < s.a) ?? SEGS[0];
  const t = (f - seg.de) / (seg.a - seg.de);
  const c = CAMERAS_PAYSAGE[seg.cam];
  const cam = mixCam(c.debut, c.fin, lisse(t));
  const accel = seg.cam === 'S10' ? rampe(f, 165, 208) : undefined;
  const look = lookPaysage(seg.look, accel);
  const R = REPERES_PAYSAGE;
  const premier = R.buttePremierPlan;
  const croissance = seg.cam === 'S04' ? rampe(f, 120, 136) : 1;
  const ecorche = seg.cam === 'S04' ? rampe(f, 138, 156) : seg.cam === 'S10' ? 1 : 0;
  const couches = seg.cam === 'S10' ? rampe(f, 160, 175) : 0;
  const defriche = seg.cam === 'S11' ? rampe(f, 212, 248) : 0;
  const devant: V3 = [cam.pos[0] + (cam.target[0] - cam.pos[0]) * 0.04, 0, cam.pos[2] + (cam.target[2] - cam.pos[2]) * 0.04];
  return (
    <AbsoluteFill>
      <Stage width={width} height={height} cam={cam} look={look} shadowSize={c.ombreTaille} frame={f}>
        <Plaine f={f} look={seg.look} ombresAccelerees={accel} densite={seg.densite} defriche={defriche} sauf={[premier]} degager={R.degager} centre={seg.cam === 'S11' ? [12, 0, -25] : [0, 0, 0]} />
        <Butte f={f} position={premier} look={seg.look} ombresAccelerees={accel} croissance={croissance} ecorche={ecorche} couches={couches} />
        {seg.cam === 'S02fin' ? <Caatinga f={f} position={R.bosquet} look={seg.look} vent={0.5} /> : null}
        {seg.cam === 'S03' || seg.cam === 'S11' ? <Humain f={f} tenue="explorateur" at={R.chercheur.at} yaw={R.chercheur.yaw} graine="chercheur" /> : null}
        {seg.look === 'dore' || seg.look === 'coucher' ? <Poussiere f={f} centre={devant} rayon={9} hauteur={5} /> : null}
      </Stage>
    </AbsoluteFill>
  );
};
