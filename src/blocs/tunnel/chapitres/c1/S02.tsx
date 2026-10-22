import React from 'react';
import { AbsoluteFill } from 'remotion';
import { Stage } from '../../../kit/Stage';
import { mixCam, project, shake } from '../../../kit/camera';
import type { Cam } from '../../../kit/camera';
import { LigneKm } from '../../habillage/index';
import { CAM_COUPE, CielEtoile, LOOK_COUPE, REPERES_COUPE, TerreCoupe } from '../../objets/index';
import { H, SHOTS, W, motDe } from '../../timing';
import type { Cue } from '../../timing';
import sons from '../../sons.json';
import { doux, im, rapprocher, sat, viser } from './commun';

// S02 — TREIZE MILLE KILOMÈTRES. La Terre en coupe plein cadre sur fond d'étoiles, grossie et descendue (elle remplit
// la largeur, son bas passe sous les sous-titres). Le tunnel se trace de haut en bas comme un trait de crayon ; une
// ligne de mesure se déroule à côté de lui et son panneau, au-dessus de la coupe, compte jusqu'à « 12 742 KM » et
// claque sur « mille ».

const PLAN = SHOTS.S02;

// ——— le minutage ———
/** le premier trait de crayon */
export const TRACE_S02 = motDe('L02', 'Il') - 3;
/** le tunnel touche le bas, le panneau claque : le ding */
export const DING_S02 = motDe('L02', 'mille') + 4;
const LIGNE_DEBUT = TRACE_S02 + 5;

// ——— la caméra ———
/** la coupe entière : 92 % de la largeur, centre vers y = 1035 */
export const CAM_ENTIERE = viser(rapprocher(CAM_COUPE.entiere, 0.9), REPERES_COUPE.centre, [545, 1035]);
const CAM_DEBUT = viser(rapprocher(CAM_COUPE.entiere, 0.97), REPERES_COUPE.centre, [545, 1035]);
export function camS02(f: number): Cam {
  const u = sat((f - PLAN.from) / (PLAN.to - PLAN.from));
  return shake(mixCam(CAM_DEBUT, CAM_ENTIERE, doux(u)), f, DING_S02, 0.22, 10, 9);
}
/** avancement du tracé : il part vite, hésite deux fois (le crayon), finit net sur le ding */
export function traceS02(f: number): number {
  const u = sat((f - TRACE_S02) / (DING_S02 - TRACE_S02));
  return sat(u + 0.03 * Math.sin(u * Math.PI * 4) * (1 - u));
}

export const PlanS02: React.FC<{ f: number }> = ({ f }) => {
  const cam = camS02(f);
  const haut = project(cam, REPERES_COUPE.haut, W, H), bas = project(cam, REPERES_COUPE.bas, W, H);
  return (
    <AbsoluteFill style={{ background: '#000' }}>
      <Stage width={W} height={H} cam={cam} look={LOOK_COUPE} shadowSize={14} frame={f}>
        <CielEtoile cam={cam} axe={[0, 0, -1]} ouverture={36} n={5200} />
        <TerreCoupe f={f} trace={traceS02(f)} pulse={0.7} />
      </Stage>
      <LigneKm
        f={f}
        points={[{ x: haut.x + 74, y: haut.y + 6 }, { x: bas.x + 74, y: bas.y - 6 }]}
        debut={LIGNE_DEBUT}
        fin={DING_S02}
        sortie={PLAN.to - 7}
        etiquette={{ x: 540, y: 452 }}
      />
    </AbsoluteFill>
  );
};

// ——— les repères sonores ———
export const CUES_S02: Cue[] = [
  { id: 's02_coupe', image: PLAN.from - im(sons.whoosh_coupe_a.repere_s.arrivee), son: 'whoosh_coupe_a', note: 'coupe S01 → S02 : la Terre en coupe' },
  { id: 's02_crayon', image: TRACE_S02, son: 'crayon_tunnel', note: 'le tunnel se trace de haut en bas (tap final à 1,78 s = le bas de la coupe)' },
  { id: 's02_tic', image: LIGNE_DEBUT, son: 'tic_compteur_a', note: 'le panneau de la ligne de mesure apparaît' },
  { id: 's02_roulement', image: DING_S02 - im(sons.tics_roulement_court.repere_s.fin), son: 'tics_roulement_court', note: 'le compteur de kilomètres déroule ; sa fin nette tombe sur le ding' },
  { id: 's02_ding', image: DING_S02, son: 'ding_compteur', note: '« 12 742 KM » claque sur « mille »' },
];
