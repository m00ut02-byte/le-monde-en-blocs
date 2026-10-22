import React from 'react';
import * as THREE from 'three';
import { AbsoluteFill } from 'remotion';
import { Stage } from '../../../kit/Stage';
import type { Cam, V3 } from '../../../kit/camera';
import { camKeys } from '../../../kit/camera';
import { E, kf } from '../../../../anim/motion';
import { Ile, LOOK_ILE } from '../../decors/index';
import { Chronometre, Halo } from '../../objets/index';
import { H, SHOTS, W } from '../../timing';
import { CLAC, MONTRE, Voyageur, crabe, teteVoyageur } from './ile';

// S10 — LE CHRONOMÈTRE (L10 « Durée du voyage : 42 minutes. »), en deux temps dans le MÊME décor.
// (1) Le gros chronomètre en blocs flotte dans le ciel de l'île, juste au-dessus du voyageur assis (tout petit en bas
//     du cadre, il époussette son casque) : l'affichage court et CLAQUE sur « 42 ».
// (2) La caméra redescend et se resserre sur le voyageur : il regarde sa montre, hausse les épaules. Pas mal.

const S = SHOTS.S10;

/** la caméra : plein sud, basse, à peine décalée à l'est */
const POS: V3 = [1.2, 1.0, 5.2];
/** centre du chronomètre : au-dessus du bord nord du trou */
export const CHRONO: V3 = [-0.25, 4.25, -1.6];
const ECH = 0.61;
// il fait face à la caméra
const dx = POS[0] - CHRONO[0], dy = POS[1] - CHRONO[1], dz = POS[2] - CHRONO[2];
const ROT = new THREE.Euler(Math.atan2(-dy, Math.hypot(dx, dz)), Math.atan2(dx, dz), 0, 'YXZ');

const A0: Cam = { pos: POS, target: [CHRONO[0], CHRONO[1] - 1.12, CHRONO[2]], fov: 51 };
const A1: Cam = { pos: [POS[0], POS[1], POS[2] - 0.25], target: [CHRONO[0], CHRONO[1] - 1.06, CHRONO[2]], fov: 49 };
const B0: Cam = { pos: [1.1, 1.05, 4.7], target: [-0.12, 0.86, -1.4], fov: 31 };
const B1: Cam = { pos: [1.0, 1.05, 4.5], target: [-0.12, 0.9, -1.4], fov: 30 };
/** la caméra redescend sur le voyageur */
export const DESCENTE = CLAC + 5;
export const camS10 = (f: number): Cam => {
  const c = camKeys(f, [[S.from, A0], [DESCENTE, A1, E.linear], [DESCENTE + 15, B0, E.inOut], [S.to + 6, B1, E.out]]);
  return { ...c, pos: [c.pos[0] + 0.015 * Math.sin(f / 15), c.pos[1] + 0.01 * Math.sin(f / 11), c.pos[2]] };
};

export const PlanS10: React.FC<{ f: number }> = ({ f }) => {
  const cam = camS10(f);
  const temps = kf(f, [[S.from + 2, 0], [CLAC, 1, E.inQuad]]);
  const claque = f < CLAC ? 0 : Math.min(1, (f - CLAC + 1) / 15);
  // le crabe regarde le chronomètre, puis le voyageur
  const regard: V3 = f < MONTRE ? CHRONO : teteVoyageur(f);
  return (
    <AbsoluteFill>
      <Stage width={W} height={H} cam={cam} look={LOOK_ILE} frame={f} shadowCenter={[0, 0, 0]} shadowSize={12}>
        <Ile f={f} crabe={crabe(f, regard)} />
        <Voyageur f={f} />
        <directionalLight position={[2.5, 2.2, 6]} color="#ffe2bc" intensity={0.55} />
        <Halo at={[CHRONO[0], CHRONO[1], CHRONO[2] - 0.6]} taille={7.5} couleur="#9a7bff" opacite={0.3 + 0.25 * kf(f, [[CLAC, 0], [CLAC + 3, 1], [CLAC + 16, 0.3]])} />
        <group position={CHRONO} rotation={ROT}>
          <Chronometre f={f} temps={temps} claque={claque} echelle={ECH} apparition={kf(f, [[S.from - 1, 0.35], [S.from + 6, 1, E.linear]])} />
        </group>
      </Stage>
    </AbsoluteFill>
  );
};
