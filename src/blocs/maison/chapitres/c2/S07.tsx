import React from 'react';
import { AbsoluteFill } from 'remotion';
import { Stage } from '../../../kit/Stage';
import type { Cam } from '../../../kit/camera';
import { ETATS_MAISON, LOOKS_MAISON, MaisonTerrain, REPERES_MAISON as RM, orbiteMaison } from '../../decors/index';
import { SHOTS, motDe } from '../../timing';
import { H, W, derive, lin, mixCam, secousse, ss } from './commun';

// S07 — « Alors tu penches le toit et tu le couvres de tuiles qui se chevauchent. »
// Vue A (plan large, coupe franche après le salon) : la flaque est encore sur le toit plat ; sur « penches » il se plie
// en deux pans de 40° (claquement, l'eau part), les pignons montent ; sur « tuiles » les rangées se posent du bas vers
// le faîte jusqu'aux faîtières, sous la pluie qui ruisselle sur la terre cuite. Lente avancée vers le toit.

const P = SHOTS.S07;
export const S07_INSTANTS = {
  penches: motDe('L07', 'penches'),
  tuiles: motDe('L07', 'tuiles'),
};
const I = S07_INSTANTS;
/** pliage : `pente` 0 → 1 (ressort : le claquement tombe vers 20 %, soit ≈ 1 image après « penches ») */
export const PLIE = [I.penches - 3, I.penches + 19] as const;
export const CLAC_PLIE = Math.round(PLIE[0] + 0.2 * (PLIE[1] - PLIE[0]));
/** tuiles : 19 rangées du bas vers le faîte, puis les faîtières */
export const TUILES = [I.tuiles - 4, I.tuiles + 30] as const;

const A = RM.cameras.vueA;
const B = orbiteMaison([0.3, 2.0, 1.3], 41, 14, 26, 36);
export const camS07 = (f: number): Cam => derive(secousse(mixCam(A, B, ss(P.from, P.to + 10, f)), f, CLAC_PLIE, 0.12), f, 0.08);

export const PlanS07: React.FC<{ f: number }> = ({ f }) => {
  const plat = f < PLIE[0];
  return (
    <AbsoluteFill>
      <Stage width={W} height={H} cam={camS07(f)} look={LOOKS_MAISON.pluie} frame={f} shadowSize={RM.ombres.vueA}>
        <MaisonTerrain
          f={f}
          look="pluie"
          {...ETATS_MAISON.S05}
          toit={plat ? 'plat' : 'pente'}
          flaqueToit={plat ? 1 : 0}
          pente={lin(PLIE[0], PLIE[1], f)}
          tuiles={lin(TUILES[0], TUILES[1], f)}
          pluie={1}
        />
      </Stage>
    </AbsoluteFill>
  );
};
