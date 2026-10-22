import React from 'react';
import { AbsoluteFill } from 'remotion';
import { Stage } from '../../../kit/Stage';
import type { Cam } from '../../../kit/camera';
import { mixLook } from '../../../kit/saisons';
import { CAMERAS_MAQUETTE, LOOK_MAQUETTE_ANCIEN, LOOK_MAQUETTE_CHALEUR, MaquetteMediterranee } from '../../decors/index';
import { SHOTS, motDe } from '../../timing';
import { H, W, derive, mixCam, ss } from './commun';
import { CAM_S06 } from './S06';

// S07 — « Et le plus fou… c'est déjà arrivé. Il y a près de 6 millions d'années. »
// Même bassin vide qu'en S06, ARRÊT SUR IMAGE (le temps de la maquette est gelé, la musique se tait) ; sur « arrivé »
// le décor vire à l'ancien (ciel orangé, roche brune, villes effacées) jusqu'à « millions », caméra qui glisse.

export const S07_INSTANTS = { arrive: motDe('L07', 'arriv'), millions: motDe('L07', 'millions') };
const I = S07_INSTANTS;
/** même bassin que S06 (on repart de sa dernière caméra), léger glissement */
const C = { debut: CAM_S06.fin, fin: { pos: [242, 33.5, 76], target: [205, -7.2, 10], fov: 41 } as Cam, ombreTaille: CAMERAS_MAQUETTE.S07.ombreTaille };

/** virage chaleur → ancien */
export const ancienS07 = (f: number) => ss(I.arrive - 4, I.millions + 2, f);
/** temps de la maquette : gelé jusqu'à « arrivé », puis il repart */
const tempsMaquette = (f: number) => (f < I.arrive ? SHOTS.S07.from : SHOTS.S07.from + (f - I.arrive));

const camS07 = (f: number): Cam => {
  // arrêt sur image : caméra immobile (à peine un resserrement), puis glissement après « arrivé »
  const gel = ss(SHOTS.S07.from, I.arrive, f);
  const c = mixCam(C.debut, C.fin, ss(I.arrive - 2, SHOTS.S07.to + 10, f));
  const cGel: Cam = { ...c, fov: c.fov - 0.8 * gel };
  return f < I.arrive ? cGel : derive(cGel, f - I.arrive, 0.12 * ss(I.arrive, I.arrive + 30, f));
};

export const PlanS07: React.FC<{ f: number }> = ({ f }) => {
  const a = ancienS07(f);
  const t = tempsMaquette(f);
  return (
    <AbsoluteFill>
      <Stage width={W} height={H} cam={camS07(f)} look={mixLook(LOOK_MAQUETTE_CHALEUR, LOOK_MAQUETTE_ANCIEN, a)} frame={t} shadowSize={C.ombreTaille}>
        <MaquetteMediterranee f={t} vide={1} sel={1} coupe={1} vapeur={0.15 * (1 - a)} mur={1} look="chaleur" ancien={a} villes />
      </Stage>
    </AbsoluteFill>
  );
};
