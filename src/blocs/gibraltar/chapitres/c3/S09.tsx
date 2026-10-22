import React from 'react';
import { AbsoluteFill } from 'remotion';
import { Stage } from '../../../kit/Stage';
import { mixCam } from '../../../kit/camera';
import type { Cam } from '../../../kit/camera';
import { Cascade, Detroit, DigueRoche, REPERES_DETROIT as R, lookDetroit } from '../../decors/index';
import { H, SHOTS, W, motDe } from '../../timing';
import { borne, entre } from './commun';

// S09 — L09 « Puis un jour, la barrière de Gibraltar a cédé. »
// Époque ancienne : la digue de roche entre l'océan plein (derrière) et la pente du bassin vide (devant). La caméra
// s'approche lentement de la brèche ; les fissures montent dès « un jour », le premier filet passe sur « barrière »,
// la roche tremble sur « Gibraltar » et CÈDE sur « cédé » : les blocs basculent et dévalent, le premier flot part.

const S = SHOTS.S09;
const JOUR = motDe('L09', 'jour');
const BARRIERE = motDe('L09', 'barrière');
const CEDE = motDe('L09', 'cédé');
export const T9 = { jour: JOUR, barriere: BARRIERE, cede: CEDE };

export function camS09(f: number): Cam {
  const u = borne((f - S.from) / (S.to - S.from));
  const c = mixCam(R.cameras.s09, R.cameras.s09Pres, entre(u, 0.05, 1) * 0.75);
  const t = (f - S.from) / 30;
  // tremblement de la caméra quand la digue cède
  const choc = f >= CEDE - 2 ? Math.exp(-(f - CEDE + 2) / 10) * 1.6 : 0;
  return {
    ...c,
    pos: [c.pos[0] + 0.8 * Math.sin(t * 0.7) + choc * Math.sin(f * 2.3), c.pos[1] + 0.5 * Math.sin(t * 1.1) + choc * Math.sin(f * 3.1), c.pos[2]],
    roll: 0.25 * Math.sin(t * 0.6) + choc * 0.6 * Math.sin(f * 2.7),
  };
}

export const PlanS09: React.FC<{ f: number }> = ({ f }) => {
  const cam = camS09(f);
  // 0,35 : jets qui suintent ; 0,5 : filet par l'encoche ; 0,75 : tremblement
  const fissure = f < BARRIERE ? 0.45 * entre(f, S.from + 4, BARRIERE) : 0.45 + 0.55 * entre(f, BARRIERE, CEDE - 1);
  const cede = entre(f, CEDE - 2, CEDE + 20);
  const debit = 0.03 * entre(f, BARRIERE, CEDE) + 0.12 * entre(f, CEDE + 4, S.to);
  return (
    <AbsoluteFill style={{ background: '#e2a978' }}>
      <Stage width={W} height={H} cam={cam} look={lookDetroit('ancien', cam)} shadowSize={R.ombres.s09} frame={f}>
        <Detroit f={f} epoque="ancien" courant={0.3 + 0.4 * cede} />
        <DigueRoche f={f} fissure={fissure} cede={cede} />
        {debit > 0.001 ? <Cascade f={f} debit={debit} versCam={cam.pos} rocher={false} /> : null}
      </Stage>
    </AbsoluteFill>
  );
};
