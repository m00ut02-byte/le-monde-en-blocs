import React from 'react';
import { AbsoluteFill } from 'remotion';
import { Stage } from '../../../kit/Stage';
import type { Cam, V3 } from '../../../kit/camera';
import { ForetCretace, REPERES_FORET as RF } from '../../decors/index';
import { Lezard } from '../../persos/index';
import { SHOTS, motDe } from '../../timing';
import { H, W, derive, lin, mixCam, ss } from './commun';

// S09 — « Priorité 4 : manger. Mauvaise surprise : pas d'herbe, pas de blé, presque pas de fruits. »
// Matin, au ras du sol : mousses, prêles, litière, fougères basses, AUCUNE herbe. Lent travelling latéral ; un petit
// lézard fait ses pompes sur la mousse au premier plan (de profil). Le haut de l'image (y 520-900) reste calme
// (feuillage flou) pour les tampons HERBE / BLÉ / FRUITS de l'habillage.

export const S09_INSTANTS = {
  manger: motDe('L09', 'manger'),
  herbe: motDe('L09', 'herbe'),
  fruits: motDe('L09', 'fruits'),
};
const P = SHOTS.S09;
const R = RF.cameras.solRasant;
const C0: Cam = { ...R, pos: [R.pos[0] + 0.35, R.pos[1] + 0.02, R.pos[2] + 0.15], focus: 1.7, bokeh: 1.4 };
const C1: Cam = { ...R, pos: [R.pos[0] - 0.35, R.pos[1] + 0.05, R.pos[2] - 0.25], target: [R.target[0] - 0.3, R.target[1], R.target[2]], focus: 1.5, bokeh: 1.4 };
export const camS09 = (f: number): Cam => {
  const c = mixCam(C0, C1, ss(P.from - 10, P.to + 10, f));
  return derive({ ...c, focus: 2.1 - 0.2 * ss(P.from, P.to, f), bokeh: 1.4 }, f, 0.008);
};

/** lézard au premier plan, sur la mousse (y 0,02 au-dessus du sol de la forêt) */
const LEZARD: V3 = [R.pos[0] - 0.45, 0.02, R.pos[2] - 1.95];

export const PlanSol: React.FC<{ f: number }> = ({ f }) => {
  const cam = camS09(f);
  const l = f - P.from;
  const y = RF.hauteurSol(LEZARD[0], LEZARD[2]);
  return (
    <AbsoluteFill>
      <Stage width={W} height={H} cam={cam} look={RF.look('matin', cam)} {...RF.ombres(cam)} frame={f}>
        <ForetCretace look="matin" f={f} />
        <Lezard f={l + 20} action="idle" at={[LEZARD[0], y + 0.02, LEZARD[2]]} yaw={-75 + 10 * lin(P.from, P.to, f)} graine="lez9" />
      </Stage>
    </AbsoluteFill>
  );
};
