import React from 'react';
import { AbsoluteFill } from 'remotion';
import { Stage } from '../../../kit/Stage';
import type { Cam, V3 } from '../../../kit/camera';
import { E, kf, noise } from '../../../../anim/motion';
import { Canyon, REPERES_CANYON as RC } from '../../decors/index';
import { CompteurAnnees } from '../../habillage/index';
import { H, SHOTS, W, motDe } from '../../timing';
import { add, mix3, vie } from './commun';

// S07 — L07 « Coulé d'un seul bloc, ce mur aurait mis 125 ans à refroidir, en se fissurant de partout. »
// Hypothèse : le barrage d'un seul bloc, de face, dans le canyon à midi. Il roussit puis rougeoie de « bloc » à « ans »,
// pendant que le compteur d'années file de 2 à 125 (jamais « 1 ANS ») (piloté par la même chaleur, ding sur « ans » + 2) ; sur
// « fissurant », les fissures courent depuis le pied et des morceaux tombent ; la caméra tremble un peu.

const S = SHOTS.S07;
export const S07_INSTANTS = {
  chauffe0: motDe('L07', 'bloc'),
  ding: motDe('L07', 'ans') + 2,
  fissures0: motDe('L07', 'fissurant') - 3,
  partout: motDe('L07', 'partout'),
};
const I = S07_INSTANTS;

/** 0 → 1 : la chaleur monte de « bloc » au ding (même courbe que le compteur) */
export const chauffeS07 = (f: number) => kf(f, [[I.chauffe0, 0], [I.ding, 1, E.inOut]]);
export const fissuresS07 = (f: number) => kf(f, [[I.fissures0, 0], [I.partout + 2, 0.75, E.inOut], [S.to, 1, E.out]]);

// face aval, plus haut et en léger trois-quarts que s07 (on devine la crête et la courbe)
const LOIN: Cam = { pos: [45, 195, 745], target: [0, 92, 70], fov: 50 };
const PRES: Cam = { pos: [41, 196, 708], target: [0, 94, 70], fov: 50 };
export const camS07 = (f: number): Cam => {
  const u = kf(f, [[S.from, 0], [S.to, 1, E.inOut]]);
  const secousse = kf(f, [[I.fissures0, 0], [I.fissures0 + 4, 1], [I.partout + 10, 0.6], [S.to, 0.15]]);
  const choc: V3 = [1.6 * secousse * noise('s7cx', f / 2.2), 1.2 * secousse * noise('s7cy', f / 2.5), 0];
  return { pos: add(mix3(LOIN.pos, PRES.pos, u), vie('s07', f, 0.6, 40), choc), target: add(mix3(LOIN.target, PRES.target, u), choc), fov: 50 };
};

export const PlanS07: React.FC<{ f: number }> = ({ f }) => {
  const cam = camS07(f);
  const o = RC.ombres(cam);
  const ch = chauffeS07(f);
  return (
    <AbsoluteFill>
      <Stage width={W} height={H} cam={cam} look={RC.look('chaleur', cam)} frame={f} shadowSize={o.shadowSize} shadowCenter={o.shadowCenter}>
        <Canyon f={f} assechement={1} barrage={{ monolithe: 1, chaleur: 0.12 + 0.88 * ch, fissures: fissuresS07(f) }} />
      </Stage>
      <CompteurAnnees f={f} debut={I.chauffe0 - 3} fin={I.ding} de={2} valeur={2 + 123 * ch} y={400} />
    </AbsoluteFill>
  );
};
