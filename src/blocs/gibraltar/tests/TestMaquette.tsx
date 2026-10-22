import React from 'react';
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from 'remotion';
import { Stage } from '../../kit/Stage';
import { mixCam } from '../../kit/camera';
import { mixLook } from '../../kit/saisons';
import {
  CAMERAS_MAQUETTE, LOOK_MAQUETTE_ANCIEN, LOOK_MAQUETTE_CHALEUR, LOOK_MAQUETTE_SOLEIL, MaquetteMediterranee,
} from '../decors/Maquette';

// Banc d'essai de la brique « maquette » : les caméras conseillées, 300 images.
// 0-49 S02 (dézoom, mur) · 50-99 S03 (vapeur, fleuves) · 100-169 S05 (vide 0 → 0,8, Marseille perché)
// 170-219 S06 (coupe, vide 1, sel, chaleur) · 220-259 S07 (virage ancien) · 260-299 S12 (remplissage depuis Gibraltar)

const lisse = (t: number) => t * t * (3 - 2 * t);
const rampe = (f: number, a: number, b: number) => lisse(Math.max(0, Math.min(1, (f - a) / (b - a))));

export const GibraltarTestMaquette: React.FC = () => {
  const f = useCurrentFrame();
  const { width, height } = useVideoConfig();
  let cle: keyof typeof CAMERAS_MAQUETTE = 'S02';
  let u = 0;
  let props: React.ComponentProps<typeof MaquetteMediterranee> = { f, mur: 1 };
  let look = LOOK_MAQUETTE_SOLEIL;
  if (f < 50) {
    cle = 'S02'; u = rampe(f, 0, 49);
  } else if (f < 100) {
    cle = 'S03'; u = rampe(f, 50, 99);
    props = { f, mur: 1, vapeur: rampe(f, 50, 62), fleuves: rampe(f, 55, 95) };
  } else if (f < 170) {
    cle = 'S05'; u = rampe(f, 100, 169);
    props = { f, mur: 1, vide: 0.8 * rampe(f, 100, 165) };
  } else if (f < 220) {
    cle = 'S06'; u = rampe(f, 170, 219);
    props = { f, mur: 1, vide: 1, sel: 1, coupe: rampe(f, 170, 195), look: 'chaleur' };
    look = LOOK_MAQUETTE_CHALEUR;
  } else if (f < 260) {
    cle = 'S07'; u = rampe(f, 230, 259);
    const a = rampe(f, 222, 240);
    props = { f, mur: 1, vide: 1, sel: 1, coupe: 1, look: 'chaleur', ancien: a };
    look = mixLook(LOOK_MAQUETTE_CHALEUR, LOOK_MAQUETTE_ANCIEN, a);
  } else {
    cle = 'S12'; u = rampe(f, 260, 299);
    props = { f, vide: 1 - rampe(f, 262, 296), sel: 1, look: 'ancien', mur: 0 };
    look = LOOK_MAQUETTE_ANCIEN;
  }
  const c = CAMERAS_MAQUETTE[cle];
  const cam = mixCam(c.debut, c.fin, u);
  return (
    <AbsoluteFill>
      <Stage width={width} height={height} cam={cam} look={look} shadowSize={c.ombreTaille} frame={f}>
        <MaquetteMediterranee {...props} />
      </Stage>
    </AbsoluteFill>
  );
};
