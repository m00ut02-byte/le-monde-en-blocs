import React from 'react';
import { AbsoluteFill } from 'remotion';
import { Stage } from '../../../kit/Stage';
import { mixCam } from '../../../kit/camera';
import type { Cam } from '../../../kit/camera';
import { SolVille, TourGratteCiel } from '../../decors/index';
import type { EtatDeformation } from '../../decors/index';
import { Tourbillons } from '../../objets';
import { H, SHOTS, W, motDe } from '../../timing';
import { LOOK_C3, TOUR_C3, entre } from './commun';
import type { Look } from '../../../kit/Stage';

/** brume repoussée : on est à 170 m de la tour */
const LOOK_S07: Look = { ...LOOK_C3, fogNear: 700, fogFar: 3200 };

// S07 — L07 « Alors tu arrondis les angles, et tu affines le sommet. »
// Trois quarts sur le haut de la tour (vue extérieure, sans coupe) : les angles s'arrondissent sur « arrondis », le sommet
// s'affine en gradins sur « affines » (`forme` 0 → 1), les tourbillons se brisent en petits remous, la secousse retombe.

const S = SHOTS.S07;
const ARRONDIS = motDe('L07', 'arrondis');
const AFFINES = motDe('L07', 'affines');
const SOMMET = motDe('L07', 'sommet');
export const T07 = { arrondis: ARRONDIS, affines: AFFINES, sommet: SOMMET };

const C0: Cam = { pos: [104, 374, 136], target: [0, 351, 0], fov: 44, near: 1, far: 6000 };
const C1: Cam = { pos: [96, 372, 124], target: [0, 352, 0], fov: 44, near: 1, far: 6000 };
export const camS07 = (f: number): Cam => mixCam(C0, C1, entre(f, S.from, S.to + 10));

/** forme : la moitié (angles arrondis) sur « arrondis », le reste (gradins du sommet) sur « affines » */
export const formeS07 = (f: number) => 0.5 * entre(f, ARRONDIS - 2, ARRONDIS + 10) + 0.5 * entre(f, AFFINES - 2, SOMMET + 6);
export const briseS07 = (f: number) => entre(f, ARRONDIS, SOMMET + 4);
export const etatS07 = (f: number): EtatDeformation => ({ f, tremble: 1 - 0.8 * entre(f, ARRONDIS, SOMMET + 8) });

export const PlanS07: React.FC<{ f: number }> = ({ f }) => {
  const etat = etatS07(f);
  return (
    <AbsoluteFill style={{ background: '#9fc2e4' }}>
      <Stage width={W} height={H} cam={camS07(f)} look={LOOK_S07} shadowSize={90} shadowCenter={[0, 330, 0]} frame={f}>
        <SolVille f={f} pieux={1} radier={1} look="jour" deformation={etat} />
        <TourGratteCiel f={f} deformation={etat} {...TOUR_C3} forme={formeS07(f)} coupe={0} />
        <Tourbillons f={f} force={1} brise={briseS07(f)} etat={etat} vue="deux" />
      </Stage>
    </AbsoluteFill>
  );
};
