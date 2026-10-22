import React from 'react';
import { AbsoluteFill } from 'remotion';
import { Stage } from '../../../kit/Stage';
import type { Cam, V3 } from '../../../kit/camera';
import { mixCam } from '../../../kit/camera';
import { FenetreCuisine, LOOKS_MAISON, REPERES_INTERIEUR as RI } from '../../decors/index';
import { H, SHOTS, W, motDe } from '../../timing';
import { lerp, rampe, vers, vivante } from './commun';

// S13 — L13 « Elle se colle aux vitres froides, et des taches noires envahissent les coins. »
// Gros plan de la fenêtre de la cuisine vue de l'intérieur (`FenetreCuisine` seule, caméra `fenetre`, look intérieur) :
// la buée gagne la vitre sur « colle / vitres », les gouttes coulent sur « froides », la tache noire part de l'angle
// sur « taches » et envahit le coin jusqu'à la fin du plan. La caméra avance doucement et glisse vers l'angle moisi.

const S = SHOTS.S13;
export const S13_BUEE = motDe('L13', 'colle') - 3;
export const S13_VITRES = motDe('L13', 'vitres');
export const S13_GOUTTES = motDe('L13', 'froides') - 2;
export const S13_TACHES = motDe('L13', 'taches') - 2;

const CF = RI.cameras.fenetre;
const COIN = RI.coinMoisi;
/** fin du plan : un peu plus près, la cible a glissé de 18 % vers l'angle moisi */
const CF1: Cam = (() => {
  const c = vers(CF, 0.12);
  const t: V3 = [lerp(c.target[0], COIN[0], 0.18), lerp(c.target[1], COIN[1], 0.18), lerp(c.target[2], COIN[2], 0.18)];
  return { ...c, target: t };
})();
export const camS13 = (f: number): Cam => vivante(mixCam(CF, CF1, rampe(f, S.from, S.to + 10)), f, 0.006);

export const etatFenetreS13 = (f: number) => ({
  buee: rampe(f, S13_BUEE, S13_VITRES + 14),
  gouttes: rampe(f, S13_GOUTTES, S13_GOUTTES + 26),
  moisissure: rampe(f, S13_TACHES, S.to - 4),
});

export const PlanS13: React.FC<{ f: number }> = ({ f }) => (
  <AbsoluteFill style={{ background: '#cdd4dc' }}>
    <Stage width={W} height={H} cam={camS13(f)} look={LOOKS_MAISON.interieur} shadowSize={4} shadowCenter={[2.5, 1.6, 2.6]} frame={f}>
      <FenetreCuisine f={f} {...etatFenetreS13(f)} />
    </Stage>
  </AbsoluteFill>
);
