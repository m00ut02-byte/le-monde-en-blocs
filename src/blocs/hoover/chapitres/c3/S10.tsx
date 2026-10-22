import React from 'react';
import { AbsoluteFill } from 'remotion';
import { Stage } from '../../../kit/Stage';
import type { Cam } from '../../../kit/camera';
import { kf } from '../../../../anim/motion';
import { Humain } from '../../../persos/Humain';
import { ColonneCoupe, LOOK_STUDIO_COUPE, REPERES_COUPE_COLONNE as RK } from '../../decors/index';
import { H, SHOTS, W, motDe } from '../../timing';
import { add, lerp3, lisse, respire } from './commun';

// S10 — L10 « Et dans chaque couche, des tuyaux où circule de l'eau glacée. »
// La coupe de la colonne (brique validée telle quelle) : rouge de chaleur et vapeur au-dessus ; l'eau bleue glacée
// entre sur « glacée » et le béton refroidit couche par couche jusqu'à la coupe. Lente poussée ; sur le dessus,
// l'ouvrier (petit) s'éponge le front tant que c'est chaud.

const S = SHOTS.S10;
const GLACEE = motDe('L10', 'glacée');
/** l'eau entre dès « tuyaux » : le béton passe du rouge au gris couche par couche avant la coupe ; « glacée » = scintillement */
export const S10_EAU = motDe('L10', 'tuyaux') - 2;
export const S10_GLACEE = GLACEE;
export const froidS10 = (f: number) => kf(f, [[S10_EAU, 0], [S.to - 6, 1]]);

const CAM_A: Cam = RK.cameras.s10;
const CAM_B: Cam = { ...RK.cameras.s10, pos: add(RK.cameras.s10.pos, [-0.6, -0.4, -3.2]), target: add(RK.cameras.s10.target, [0, 0.15, 0]) };
export function camS10(f: number): Cam {
  const t = lisse((f - S.from) / (S.to - S.from));
  return respire({ ...CAM_A, pos: lerp3(CAM_A.pos, CAM_B.pos, t), target: lerp3(CAM_A.target, CAM_B.target, t) }, f, 's10', 0.06);
}

export const PlanS10: React.FC<{ f: number }> = ({ f }) => {
  const l = f - S.from;
  return (
    <AbsoluteFill>
      <Stage width={W} height={H} cam={camS10(f)} look={LOOK_STUDIO_COUPE} frame={f} {...RK.ombres}>
        <ColonneCoupe f={f} froid={froidS10(f)} />
        <Humain f={l - 6} action={l >= 6 && l - 6 < 66 ? 'epongeFront' : 'idle'} tenue="ouvrier1931" variante="1" at={RK.ouvrier.at} yaw={RK.ouvrier.yaw} tourne={l > 72 ? -25 : undefined} graine="c3d" />
      </Stage>
    </AbsoluteFill>
  );
};
