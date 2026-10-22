import React from 'react';
import { AbsoluteFill } from 'remotion';
import { Stage } from '../../../kit/Stage';
import type { Cam, V3 } from '../../../kit/camera';
import { E, kf, noise } from '../../../../anim/motion';
import { PoissonGlobe, reperesPoisson, COQUILLAGE } from '../../../persos/PoissonGlobe';
import type { EtapePoisson, PoissonGlobeProps } from '../../../persos/PoissonGlobe';
import { FondMarin, LOOK_MER_JOUR } from '../../decors/index';
import { H, SHOTS, W, motDe } from '../../timing';
import { Eclat, LumiereChaude, Scintille, add, axes, dot, hauteurCrete, mul, thCrete, yawDe } from './commun';

// S10 — L10 « Puis il décore : des éclats de coquillages, posés sur les crêtes. »
// Retour au plan serré, cercle fini. Sur « décore » le mâle pousse du museau un éclat blanc le long de la crête n° 4
// (trois coups), recule pour juger, revient et le replace d'un dernier coup ; en fond les crêtes se perlent de blanc
// (`deco`), qui s'emballe sur « coquillages ».

const S = SHOTS.S10;
const K = 4;
const TH = thCrete(K);
const { d: D, s: SIDE } = axes(TH);
const R0 = 5.5;
const T_DECORE = motDe('L10', 'décore') - S.from - 5; // l locale du début des coups de museau
const T_JUGER = T_DECORE + 52;
const T_REVIENT = T_JUGER + 24;
const T_REPLACE = T_REVIENT + 13;
const SUITE: EtapePoisson[] = [[0, 'stationnaire'], [T_DECORE, 'coquillage'], [T_JUGER, 'juger'], [T_REVIENT, 'nager'], [T_REPLACE, 'coquillage']];
/** images GLOBALES des coups de museau (contact avec l'éclat) */
export const S10_COUPS = [0, 1, 2].map((i) => S.from + T_DECORE + COQUILLAGE.debut + i * COQUILLAGE.periode + 3).concat([S.from + T_REPLACE + COQUILLAGE.debut + 3]);
export const S10_RECUL = S.from + T_JUGER;
/** perles de coquillages sur les crêtes */
const T_COQ = motDe('L10', 'coquillages');
const decoS10 = (f: number) => kf(f, [[T_COQ - 2, 0], [T_COQ + 14, 0.55, E.out], [S.to - 4, 1, E.inOut]]);

const propsS10 = (l: number): PoissonGlobeProps => {
  const r = R0;
  return { f: l, at: add(mul(D, r), [0, hauteurCrete(r) + 0.47, 0]), yaw: yawDe(TH), suite: SUITE, vitesse: 0.035, bulles: false, regard: [0, -0.4] };
};
const pousse = (l: number) => (l >= T_DECORE && l < T_JUGER) || l >= T_REPLACE;
/** rayon de l'éclat : poussé par le museau (+ 0,05), laissé en place quand il recule */
const rayonEclat = (l: number) => {
  const rm = (j: number) => dot(reperesPoisson(propsS10(j)).museau, D) + 0.05;
  let r = rm(T_DECORE);
  for (let j = T_DECORE; j <= l; j++) if (pousse(j)) r = Math.max(r, rm(j));
  return r;
};

const camS10 = (f: number): Cam => {
  const l = f - S.from;
  const dolly = kf(l, [[0, 0], [S.to - S.from, 1, E.inOut]]);
  const c = add(mul(D, R0 + 0.35), [0, hauteurCrete(R0) + 0.45, 0]);
  const vie: V3 = [noise('s10x', f / 40) * 0.1, noise('s10y', f / 31) * 0.07, noise('s10z', f / 36) * 0.1];
  return { pos: add(c, mul(SIDE, 3.9 - 0.3 * dolly), mul(D, -0.2), [0, 1.3 - 0.1 * dolly, 0], vie), target: add(c, mul(D, 0.3), [0, -0.1, 0]), fov: 38, bokeh: 1.3 };
};

export const PlanS10: React.FC<{ f: number }> = ({ f }) => {
  const l = f - S.from;
  const p = propsS10(l);
  const rep = reperesPoisson(p);
  const re = rayonEclat(l);
  const eclat: V3 = add(mul(D, re), [0, hauteurCrete(re) + 0.06, 0]);
  const tPose = Math.max(...S10_COUPS.map((t) => (f >= t ? f - t : -99)));
  const cam = camS10(f);
  return (
    <AbsoluteFill>
      <Stage width={W} height={H} cam={cam} look={LOOK_MER_JOUR} shadowSize={6} shadowCenter={rep.centre} frame={f}>
        <FondMarin f={f} cercles={[{ progres: 1, deco: decoS10(f), efface: 0 }]} />
        <PoissonGlobe {...p} />
        <Scintille at={add(eclat, [0, 0.12, 0])} t={tPose} />
        <Eclat at={eclat} taille={0.22} yaw={yawDe(TH) + 18 + kf(l, [[T_REPLACE + 6, 0], [T_REPLACE + 14, 22, E.out]])} />
        <LumiereChaude pos={cam.pos} cible={rep.centre} intensite={0.6} />
      </Stage>
    </AbsoluteFill>
  );
};
