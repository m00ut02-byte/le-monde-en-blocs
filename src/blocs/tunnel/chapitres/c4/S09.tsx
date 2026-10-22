import React from 'react';
import { AbsoluteFill } from 'remotion';
import { Stage } from '../../../kit/Stage';
import type { Cam } from '../../../kit/camera';
import { camKeys } from '../../../kit/camera';
import { E } from '../../../../anim/motion';
import { Poussiere } from '../../../pyramide/objets';
import { Ile, LOOK_ILE } from '../../decors/index';
import { H, SHOTS, W } from '../../timing';
import { ARRET, ASSIS, AT, MAIN, Voyageur, crabe } from './ile';

// S09 — L'ARRIVÉE (L09 « Tu arrives de l'autre côté, pile à l'arrêt : il suffit d'attraper le bord. »).
// L'île de nuit. Le voyageur sort du trou de plus en plus lentement, s'immobilise en l'air au ras du bord sur
// « pile à l'arrêt », pose tranquillement une main sur le bord sur « attraper », se hisse, s'assied, époussette son
// casque. Le crabe, sur la margelle à côté de lui, le regarde et lève les pinces.
// Caméra BASSE au sud-est : la margelle sud cache l'intérieur du puits, il n'apparaît qu'en sortant.

const S = SHOTS.S09;

const C0: Cam = { pos: [2.9, 0.82, 4.6], target: [-0.42, 0.4, -1.4], fov: 39 };
const C1: Cam = { pos: [2.6, 0.86, 4.3], target: [-0.42, 0.5, -1.4], fov: 36 };
const C2: Cam = { pos: [2.45, 0.9, 4.2], target: [-0.42, 0.62, -1.4], fov: 35 };
export const camS09 = (f: number): Cam => {
  const c = camKeys(f, [[S.from, C0], [ARRET + 6, C1, E.out], [MAIN + 10, C1], [S.to + 10, C2, E.inOut]]);
  return { ...c, pos: [c.pos[0] + 0.02 * Math.sin(f / 17), c.pos[1] + 0.012 * Math.sin(f / 12), c.pos[2]] };
};

export const PlanS09: React.FC<{ f: number }> = ({ f }) => {
  const cam = camS09(f);
  return (
    <AbsoluteFill>
      <Stage width={W} height={H} cam={cam} look={LOOK_ILE} frame={f}>
        <Ile f={f} crabe={crabe(f)} />
        <Voyageur f={f} />
        {/* lampe d'appoint chaude, sans ombre : le sable et la margelle restent couleur sable sous la lune, son visage se lit */}
        <directionalLight position={[2.5, 2.2, 6]} color="#ffe2bc" intensity={0.55} />
        {/* grains de sable quand la main se pose, poussière quand il retombe assis */}
        <Poussiere f={f} origine={[AT[0] - 0.38, 0.27, -1.6]} depart={MAIN} anneau={0.12} quantite={7} taille={0.07} force={0.2} vie={14} couleur={['#f1e2b8', '#e6d3a0', '#fff6da']} />
        <Poussiere f={f} origine={[AT[0], 0.27, -1.65]} depart={ASSIS} anneau={0.4} quantite={12} taille={0.11} force={0.3} vie={18} couleur={['#f1e2b8', '#e6d3a0', '#fff6da']} />
      </Stage>
    </AbsoluteFill>
  );
};
