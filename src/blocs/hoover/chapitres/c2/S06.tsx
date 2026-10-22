import React from 'react';
import { AbsoluteFill } from 'remotion';
import { Stage } from '../../../kit/Stage';
import type { Cam, V3 } from '../../../kit/camera';
import { E, kf } from '../../../../anim/motion';
import { Humain } from '../../../persos/Humain';
import { Chantier, LOOK_CHANTIER_CHALEUR, REPERES_CHANTIER as RC } from '../../decors/index';
import { AirChaud, Thermometre } from '../../objets/index';
import { H, SHOTS, W, motDe } from '../../timing';
import { add, mix3, vie } from './commun';

// S06 — L06 « En durcissant, le béton chauffe. Énormément. »
// Gros plan sur la couche fraîche (gris foncé luisant, lueur orangée modérée) qui fume ; l'air tremble au-dessus.
// L'ouvrier saute d'une botte sur l'autre ; à sa gauche (droite de l'image) un thermomètre planté dans le béton
// monte et atteint le rouge sur « Énormément » (u ≤ 0,75 : il tremble et gonfle sans éclater). Petit coup de
// caméra vers lui sur « Énormément ».

const S = SHOTS.S06;
export const S06_INSTANTS = {
  beton: motDe('L06', 'béton'),
  chauffe: motDe('L06', 'chauffe'),
  rouge: motDe('L06', 'Énormément'),
};
const I = S06_INSTANTS;
const C0 = RC.cameras.s06;
const OUVRIER = RC.s06Ouvrier;
/** pied du thermomètre, planté dans la couche fraîche à droite de l'ouvrier (à l'image) */
export const THERMO: V3 = [-1.45, OUVRIER.at[1] - 0.06, 3.35];
const ECHELLE_THERMO = 0.62;

export const thermoS06 = (f: number) =>
  kf(f, [[S.from, 0.02], [S.from + 6, 0.12, E.out], [I.beton, 0.32, E.inOut], [I.chauffe, 0.5, E.inOut], [I.rouge, 0.75, E.out]]);
export const chaleurS06 = (f: number) => kf(f, [[S.from, 0.3], [I.rouge, 0.5, E.inOut]]);

// recul léger au départ, lente poussée, petit « coup » vers le thermomètre sur « Énormément »
const RECUL: V3 = [0.8, 0.4, 1.6];
export const camS06 = (f: number): Cam => {
  const u = kf(f, [[S.from, 0], [S.to, 1, E.inOut]]);
  const coup = kf(f, [[I.rouge - 3, 0], [I.rouge + 4, 1, E.out], [S.to, 0.85, E.inOut]]);
  const pos = add(mix3(add(C0.pos, RECUL), C0.pos, u), [0.25 * coup, 0, -0.55 * coup], vie('s06', f, 0.04, 30));
  const target = add(C0.target, [0.35 * coup, 0.05 * coup, 0]);
  return { ...C0, pos, target };
};

export const PlanS06: React.FC<{ f: number }> = ({ f }) => {
  const cam = camS06(f);
  const l = f - S.from;
  const ch = chaleurS06(f);
  return (
    <AbsoluteFill>
      <AirChaud f={f} force={0.35 + 0.45 * ch} zone={{ x: 0, y: 380, largeur: 1080, hauteur: 900 }} finesse={1.2}>
        <Stage width={W} height={H} cam={cam} look={LOOK_CHANTIER_CHALEUR} frame={f} {...RC.ombres}>
          <Chantier f={f} coulee={1} fumee={0.45 + 0.25 * ch} chaleur={ch} />
          <Humain f={l} action="sauteBottes" tenue="ouvrier1931" variante="0" at={OUVRIER.at} yaw={OUVRIER.yaw} graine="s06" tourne={-10} />
          <Thermometre f={f} u={thermoS06(f)} position={THERMO} echelle={ECHELLE_THERMO} />
        </Stage>
      </AirChaud>
    </AbsoluteFill>
  );
};
