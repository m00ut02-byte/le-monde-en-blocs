import React from 'react';
import { AbsoluteFill } from 'remotion';
import { E, kf } from '../../../../anim/motion';
import type { Cam } from '../../../kit/camera';
import { Stage } from '../../../kit/Stage';
import type { Look } from '../../../kit/Stage';
import { Humain } from '../../../persos/Humain';
import { Foire, LOOK_FOIRE, REPERES_FOIRE as RF } from '../../decors/index';
import type { LieuFoire } from '../../decors/index';
import { SuiteTampons, TAMPON_CLAQUE, TEXTES } from '../../habillage/index';
import { H, SHOTS, W, motDe } from '../../timing';
import { camMix, punch } from './commun';

// S09 — « Fêtes foraines, musées du crime, trains fantômes : pendant 60 ans, il passe de main en main. »
// Montage rapide : un lieu par groupe de mots (chacun tient au moins 1 s), coupes calées sur « Fêtes », « musées »,
// « trains » ; puis le reste de la phrase sur l'entrée du train fantôme, les tampons 1916 → 1933 → 1967 → 1976
// claquant sur « pendant », « ans », « passe », « main » (petit coup de caméra à chaque claque).

const S9 = SHOTS.S09;
/** coupe tente → musée (un peu avant « musées » : le musée tient 30 images) */
export const COUPE_MUSEE = motDe('L09', 'musées') - 5;
/** coupe musée → entrée (sur « trains ») */
export const COUPE_ENTREE = motDe('L09', 'trains') + 1;
/** les quatre claques des tampons */
export const CLAQUES_S09 = [motDe('L09', 'pendant'), motDe('L09', 'ans'), motDe('L09', 'passe'), motDe('L09', 'main', 1)];

const camTente0: Cam = { pos: [0, 3.55, 6.9], target: [0, 1.95, -1.9], fov: 46 };
const camTente1: Cam = { pos: [0.2, 3.3, 6.1], target: [0, 1.95, -1.9], fov: 46 };
const camMusee0: Cam = { pos: [0.6, 1.8, 5.6], target: [0, 1.6, -2.1], fov: 56 };
const camMusee1: Cam = { pos: [0.3, 1.75, 5.0], target: [0, 1.6, -2.1], fov: 56 };
const camEntree0: Cam = { pos: [0.1, 2.0, 7.6], target: [-0.3, 2.55, -1.4], fov: 54 };
const camEntree1: Cam = { pos: [-1.1, 1.75, 3.3], target: [-1.45, 1.45, -0.7], fov: 50 };

function lieuAt(f: number): LieuFoire {
  return f < COUPE_MUSEE ? 'tente' : f < COUPE_ENTREE ? 'musee' : 'entree';
}

function camS09(f: number): Cam {
  const lieu = lieuAt(f);
  if (lieu === 'tente') return camMix(camTente0, camTente1, kf(f, [[S9.from, 0], [COUPE_MUSEE, 1, E.out]]));
  if (lieu === 'musee') return camMix(camMusee0, camMusee1, kf(f, [[COUPE_MUSEE, 0], [COUPE_ENTREE, 1, E.out]]));
  const c = camMix(camEntree0, camEntree1, kf(f, [[CLAQUES_S09[0] - 6, 0], [CLAQUES_S09[2], 1, E.inOut]]));
  const p = CLAQUES_S09.reduce((s, a) => s + punch(f, a, 0.8), 0);
  return { ...c, fov: c.fov - 2.6 * p };
}

const look: Look = { ...LOOK_FOIRE };

export const PlanS09: React.FC<{ f: number }> = ({ f }) => {
  const lieu = lieuAt(f);
  const cam = camS09(f);
  const rep = RF[lieu];
  const yaw = lieu === 'entree' ? RF.entree.lacet : 0;
  return (
    <AbsoluteFill style={{ background: '#140c1e' }}>
      <Stage width={W} height={H} cam={cam} look={look} frame={f} shadowSize={8} shadowCenter={rep.elmer}>
        <Foire lieu={lieu} f={f} />
        {/* une clé chaude sur Elmer : il reste le sujet de chaque lieu */}
        <pointLight position={[rep.elmer[0] + 0.9, rep.elmer[1] + 2.4, rep.elmer[2] + 2.2]} color="#ffd9a0" intensity={0.9} decay={0} />
        <Humain f={f - S9.from} tenue="elmer" etat="embaume" action="raide" at={rep.elmer} yaw={yaw} graine="elmer" />
      </Stage>
      <SuiteTampons f={f} debuts={CLAQUES_S09.map((a) => a - TAMPON_CLAQUE)} annees={TEXTES.annees.S09} fin={S9.to + 2} x={770} y={330} dx={-40} dy={96} px={8} />
    </AbsoluteFill>
  );
};
