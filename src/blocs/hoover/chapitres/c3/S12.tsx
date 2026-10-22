import React from 'react';
import { AbsoluteFill } from 'remotion';
import { Stage } from '../../../kit/Stage';
import { project } from '../../../kit/camera';
import type { Cam, V3 } from '../../../kit/camera';
import { E, kf } from '../../../../anim/motion';
import { Canyon, REPERES_CANYON as RC } from '../../decors/index';
import { LigneKm } from '../../habillage/index';
import { H, SHOTS, W, motDe } from '../../timing';
import { add, lerp3, lisse, respire } from './commun';

// S12 — L12 « Plus de 900 kilomètres de tuyaux, noyés dans le béton. »
// Le barrage en chantier devient verre fumé dès la coupe ; sur « 900 », les tuyaux s'allument par vagues (bas → haut)
// jusqu'à « tuyaux » ; « 900 KM » se déroule le long d'un tuyau de la façade (de « 900 » − 4 à « kilomètres » + 8).
// Lent recul qui monte : le réseau se révèle dans tout le barrage.

const S = SHOTS.S12;
export const S12_LIGNE = { debut: motDe('L12', '900') - 4, fin: motDe('L12', 'kilomètres') + 8 };
export const S12_ALLUME = { debut: motDe('L12', '900') - 4, fin: motDe('L12', 'tuyaux') + 12 };
const transparence = (f: number) => kf(f, [[S.from, 0.15], [S.from + 14, 1, E.out]]);
const allumes = (f: number) => kf(f, [[S12_ALLUME.debut, 0], [S12_ALLUME.fin, 1, E.inOut]]);

const CAM_A: Cam = RC.cameras.s12;
const CAM_B: Cam = { ...RC.cameras.s12, pos: add(RC.cameras.s12.pos, [-8, 22, 55]), target: add(RC.cameras.s12.target, [0, 6, 0]) };
export function camS12(f: number): Cam {
  const t = lisse((f - S.from) / (S.to - S.from));
  return respire({ ...CAM_A, pos: lerp3(CAM_A.pos, CAM_B.pos, t), target: lerp3(CAM_A.target, CAM_B.target, t) }, f, 's12', 0.8);
}

/** un tuyau horizontal le long de la façade aval, à mi-hauteur (points monde, de gauche à droite) */
const Y_TUYAU = 112;
const TUYAU: V3[] = Array.from({ length: 9 }, (_, i) => {
  const x = -128 + i * 32;
  return [x, Y_TUYAU, RC.zAval(x, Y_TUYAU) - 3] as V3;
});

export const PlanS12: React.FC<{ f: number }> = ({ f }) => {
  const cam = camS12(f);
  const pts = TUYAU.map((p) => project(cam, p, W, H));
  return (
    <AbsoluteFill>
      <Stage width={W} height={H} cam={cam} look={RC.look('chaleur', cam)} frame={f} {...RC.ombres(cam)}>
        <Canyon f={f} assechement={1} barrage={{ progres: 0.82, transparence: transparence(f), tuyauxAllumes: allumes(f) }} />
      </Stage>
      <LigneKm f={f} points={pts} debut={S12_LIGNE.debut} fin={S12_LIGNE.fin} />
    </AbsoluteFill>
  );
};
