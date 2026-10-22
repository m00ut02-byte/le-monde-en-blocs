import React from 'react';
import { AbsoluteFill } from 'remotion';
import { Stage } from '../../../kit/Stage';
import type { Cam, V3 } from '../../../kit/camera';
import { E, kf } from '../../../../anim/motion';
import { GESTES as G, LUMIERE_MONDO, MondoGuide } from '../../../marque';
import type { MondoGuideProps } from '../../../marque';
import { Benne, Canyon, REPERES_CANYON as RC } from '../../decors/index';
import { H, SHOTS, W, motDe } from '../../timing';
import { add, lerp, vie } from './commun';
import { CouleeBeton } from './Coulee';

// S05 — L05 « Puis vient le béton. Et là… gros problème. »
// Au fond du canyon asséché : la benne arrive d'en haut au bout de ses câbles (la caméra la suit en contre-plongée
// puis se pose), s'arrête avec un rebond et ouvre ses trappes sur « béton » : premier béton gris, éclaboussures,
// tas de béton en blocs qui s'étale (CouleeBeton, il recouvre la flaque en disques de Benne). Mondo (moment 1) surgit en haut à droite et grimace « oh oh » sur « problème ».

const S = SHOTS.S05;
const P = motDe('L05', 'problème');
export const S05_INSTANTS = {
  arrivee: motDe('L05', 'béton') + 2,
  verse: motDe('L05', 'béton') + 4,
  mondo: P - 5,
  grimace: P + 1,
};
const I = S05_INSTANTS;
const B = RC.benne;

export const descenteS05 = (f: number) => kf(f, [[S.from, 0.86], [I.arrivee, 1, E.out]]);
export const vidageS05 = (f: number) => kf(f, [[I.verse, 0], [S.to, 1, E.out]]);

// caméra posée au fond, à hauteur d'homme ; pendant la descente elle regarde la benne (contre-plongée) puis se pose
const POS0: V3 = [14.5, 7.8, 86];
const POS1: V3 = [13, 9, 82];
const CIBLE_Y = 0.6;
export const camS05 = (f: number): Cam => {
  const d = descenteS05(f);
  const yb = RC.yBenne(d) + 1.3;
  const pose = kf(f, [[S.from, 0], [I.arrivee + 6, 1, E.inOut]]);
  const ty = lerp(Math.min(yb - 3, 40), CIBLE_Y, pose);
  const u = kf(f, [[S.from, 0], [S.to, 1, E.inOut]]);
  const pos = add([lerp(POS0[0], POS1[0], u), lerp(POS0[1], POS1[1], u), lerp(POS0[2], POS1[2], u)], vie('s05', f, 0.12, 36));
  return { pos, target: [0, Math.max(CIBLE_Y, ty), B.z], fov: lerp(44, 36, pose) };
};

const propsMondo = (f: number): MondoGuideProps => ({
  f,
  cam: camS05,
  depuis: S.from,
  ecran: { x: 860, y: 480, largeur: 230, tailleMax: 1.6 },
  lumiere: LUMIERE_MONDO.desert,
  ombre: false,
  expression: 'inquiet',
  // « oh oh » : deux bouches rondes calées sur les deux notes du son
  parole: (f >= I.grimace && f < I.grimace + 5) || (f >= I.grimace + 8 && f < I.grimace + 13) ? 3 : undefined,
  gestes: [
    G.surgir({ a: I.mondo, de: [0, -1.3, 0], coucou: false, expression: 'surpris' }),
    G.sursauter({ a: I.grimace, force: 0.7, duree: 10, expression: 'choque' }),
    G.exprimer({ debut: I.grimace + 10, fin: S.to + 10, expression: 'inquiet' }),
    G.regarder({ debut: I.grimace + 12, fin: S.to + 10, vers: [B.x, 1, B.z] }),
  ],
});

export const PlanS05: React.FC<{ f: number }> = ({ f }) => {
  const cam = camS05(f);
  const o = RC.ombres(cam);
  return (
    <AbsoluteFill>
      <Stage width={W} height={H} cam={cam} look={RC.look('chaleur', cam)} frame={f} shadowSize={o.shadowSize} shadowCenter={o.shadowCenter}>
        <Canyon f={f} assechement={1} />
        <Benne f={f} descente={descenteS05(f)} vidage={vidageS05(f)} />
        <CouleeBeton f={f} descente={descenteS05(f)} vidage={vidageS05(f)} />
        {f >= I.mondo - 8 ? <MondoGuide {...propsMondo(f)} /> : null}
      </Stage>
    </AbsoluteFill>
  );
};
