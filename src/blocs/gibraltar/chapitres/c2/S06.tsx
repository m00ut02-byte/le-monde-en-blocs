import React from 'react';
import { AbsoluteFill } from 'remotion';
import { Stage } from '../../../kit/Stage';
import type { Cam } from '../../../kit/camera';
import { CAMERAS_MAQUETTE, LOOK_MAQUETTE_CHALEUR, MaquetteMediterranee } from '../../decors/index';
import { SHOTS, motDe } from '../../timing';
import { H, W, derive, lerp, mixCam, ss } from './commun';

// S06 — « En un millier d'années, il ne reste presque rien : un gouffre de plusieurs kilomètres, tapissé de sel. »
// Bassin presque vide (vide 1) sous la chaleur blanche ; la maquette se coupe en long (l'Afrique s'efface, la tranche
// montre le gouffre) avant « gouffre », puis la croûte de sel monte sur « tapissé de sel ».

export const S06_INSTANTS = { gouffre: motDe('L06', 'gouffre'), tapisse: motDe('L06', 'tapiss'), sel: motDe('L06', 'sel.') };
const I = S06_INSTANTS;
const C = CAMERAS_MAQUETTE.S06;

export const coupeS06 = (f: number) => ss(SHOTS.S06.from + 4, I.gouffre - 4, f);
export const selS06 = (f: number) => lerp(0.12, 1, ss(I.tapisse - 6, I.sel + 14, f));

/** cadrage retenu (au lieu de CAMERAS_MAQUETTE.S06, où le lac ionien remplissait l'image) : 3/4 haut côté sud,
 * la tranche de la coupe montre la profondeur du gouffre, croûte de sel et lac au fond */
export const CAM_S06 = { debut: { pos: [250, 40, 85], target: [205, -7, 10], fov: 42 } as Cam, fin: { pos: [246, 36.5, 80], target: [205, -7.2, 10], fov: 42 } as Cam };
const camS06 = (f: number): Cam => derive(mixCam(CAM_S06.debut, CAM_S06.fin, ss(SHOTS.S06.from, SHOTS.S06.to, f)), f, 0.15);

export const PlanS06: React.FC<{ f: number }> = ({ f }) => (
  <AbsoluteFill>
    <Stage width={W} height={H} cam={camS06(f)} look={LOOK_MAQUETTE_CHALEUR} frame={f} shadowSize={C.ombreTaille}>
      <MaquetteMediterranee f={f} vide={1} sel={selS06(f)} coupe={coupeS06(f)} vapeur={0.15} mur={1} look="chaleur" villes />
    </Stage>
  </AbsoluteFill>
);
