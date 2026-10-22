import React from 'react';
import { AbsoluteFill } from 'remotion';
import { Stage } from '../../../kit/Stage';
import { project } from '../../../kit/camera';
import type { Cam, V3 } from '../../../kit/camera';
import { E, kf, noise } from '../../../../anim/motion';
import { PoissonGlobe, capVers, reperesPoisson } from '../../../persos/PoissonGlobe';
import type { PoissonGlobeProps } from '../../../persos/PoissonGlobe';
import { FondMarin, LOOK_MER_JOUR } from '../../decors/index';
import { RegleCm } from '../../habillage/index';
import { H, SHOTS, W, motDe } from '../../timing';
import { LumiereChaude, add } from './commun';

// S06 — L06 « Un poisson-globe… de 12 centimètres. »
// Gros plan à hauteur de poisson, au bord du labyrinthe : le mâle de profil, qui stationne ; sur « poisson-globe » il
// sursaute, gêné d'être vu, et se tourne vers la caméra (joues rouges, yeux fuyants) et reste
// gêné jusqu'à la coupe). Règle « 12 CM » sous lui sur « 12 ».

const S = SHOTS.S06;
export const S06_INSTANTS = {
  gene: motDe('L06', 'poisson-globe') + 2,
  camera: motDe('L06', '12') - 8,
  regle: motDe('L06', '12') - 6,
};
const I = S06_INSTANTS;
const CENTRE: V3 = [0, 0.55, 2.6];

export const camS06 = (f: number): Cam => {
  const u = kf(f, [[S.from, 0], [S.to, 1, E.inOut]]);
  const d = 6.2 - 1.1 * u;
  const vie: V3 = [0.05 * noise('s6x', f / 30), 0.04 * noise('s6y', f / 36), 0];
  const pos = add(CENTRE, [1.2 - 0.6 * u, 0.85, d], vie);
  return { pos, target: add(CENTRE, [0, -0.62, 0]), fov: 30, bokeh: 2.2 };
};

const propsPoisson = (f: number, cam: Cam): PoissonGlobeProps => {
  const base: PoissonGlobeProps = {
    f: f - S.from,
    at: CENTRE,
    yaw: 90,
    variante: 'male',
    bulles: false,
    sol: 0,
    suite: [[0, 'stationnaire'], [I.gene - S.from, 'gene']],
  };
  return { ...base, cap: capVers(base, cam.pos) };
};

export const PlanS06: React.FC<{ f: number }> = ({ f }) => {
  const cam = camS06(f);
  const pp = propsPoisson(f, cam);
  const rep = reperesPoisson(pp);
  // règle : longueur projetée du poisson (1,2) à sa distance
  const a = project(cam, add(rep.centre, [-0.6, -0.42, 0]), W, H);
  const b = project(cam, add(rep.centre, [0.6, -0.42, 0]), W, H);
  return (
    <AbsoluteFill>
      <Stage width={W} height={H} cam={cam} look={LOOK_MER_JOUR} shadowSize={6} shadowCenter={CENTRE} frame={f}>
        <FondMarin f={f} cercles={[{ progres: 1, deco: 0, efface: 0 }]} />
        <PoissonGlobe {...pp} />
        <LumiereChaude pos={cam.pos} cible={rep.centre} intensite={1} />
      </Stage>
      <RegleCm f={f} x={(a.x + b.x) / 2} y={Math.min(1000, (a.y + b.y) / 2 + 30)} debut={I.regle} longueur={Math.abs(b.x - a.x)} />
    </AbsoluteFill>
  );
};
