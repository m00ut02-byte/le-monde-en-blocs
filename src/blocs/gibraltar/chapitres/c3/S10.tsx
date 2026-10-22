import React from 'react';
import { AbsoluteFill } from 'remotion';
import { Stage } from '../../../kit/Stage';
import { mixCam } from '../../../kit/camera';
import type { Cam, V3 } from '../../../kit/camera';
import { GESTES as G, LUMIERE_MONDO, MondoGuide } from '../../../marque';
import type { MondoGuideProps } from '../../../marque';
import { Cascade, Detroit, DigueRoche, REPERES_DETROIT as R, lookDetroit } from '../../decors/index';
import { H, SHOTS, W, motDe } from '../../timing';
import { entre } from './commun';

// S10 — L10 « L'Atlantique s'est jeté dans le trou : 1 000 fois le débit de l'Amazone. »
// Trois angles de la cascade (époque ancienne), le débit monte de 0 à 1 dès « L'Atlantique » :
//   A (« L'Atlantique s'est jeté ») : de profil avec la tour de 330 m au premier plan (échelle), le front dévale ;
//   B (« dans le trou : 1 000 ») : Mondo (moment 3) sur son rocher au bord du flot, il vacille, s'agrippe penché
//      contre le souffle, bouche bée ;
//   C (« fois le débit de l'Amazone ») : s10Plongee à plein débit, du seuil on regarde le flot dévaler, arc-en-ciel.
// L'étiquette « × 1 000 AMAZONE » est posée par le calque global (y ≈ 410).

const S = SHOTS.S10;
const ATLANTIQUE = motDe('L10', 'Atlantique');
const TROU = motDe('L10', 'trou');
const FOIS = motDe('L10', 'fois');
/** coupes internes */
const COUPE_MONDO = TROU - 12;
const COUPE_PLONGEE = FOIS - 4;
export const T10 = { atlantique: ATLANTIQUE, coupeMondo: COUPE_MONDO, coupePlongee: COUPE_PLONGEE };

/** débit : le front part sur « L'Atlantique », plein débit vers « 1 000 » */
export const debitS10 = (f: number) => 0.1 + 0.9 * entre(f, ATLANTIQUE - 4, TROU + 10);

const vivre = (c: Cam, f: number, amp = 1): Cam => {
  const t = (f - S.from) / 30;
  // grondement : la caméra vibre un peu avec le débit
  const v = 0.35 * debitS10(f) * amp;
  return {
    ...c,
    pos: [c.pos[0] + amp * 0.9 * Math.sin(t * 0.7) + v * Math.sin(f * 2.1), c.pos[1] + amp * 0.6 * Math.sin(t * 1.1 + 1) + v * Math.sin(f * 2.9), c.pos[2] + v * Math.sin(f * 1.7)],
    roll: 0.3 * amp * Math.sin(t * 0.6) + 0.4 * v * Math.sin(f * 2.5),
  };
};

const P = R.cameras.s10Plongee;
const PLONGEE_FIN: Cam = { ...P, pos: [P.pos[0] + 40, P.pos[1] - 6, P.pos[2] - 10] };
const M = R.cameras.s10Mondo;
const PR = R.cameras.s10Profil;
const PROFIL_FIN: Cam = { ...PR, pos: [PR.pos[0] - 25, PR.pos[1] + 4, PR.pos[2] - 20] };

const camMondo = (f: number): Cam => vivre(M, f, 0.4);
export function camS10(f: number): Cam {
  if (f < COUPE_MONDO) return vivre(mixCam(PR, PROFIL_FIN, entre(f, S.from, COUPE_MONDO)), f, 1);
  if (f < COUPE_PLONGEE) return camMondo(f);
  return vivre(mixCam(P, PLONGEE_FIN, entre(f, COUPE_PLONGEE, S.to + 20)), f, 1);
}

// ——— Mondo sur son rocher (pose libre dans le monde) ———
const RM = R.rocherMondo;
const CENTRE_MONDO: V3 = [RM.sommet[0], RM.sommet[1] + 0.75 * RM.echelle, RM.sommet[2]];
/** vers l'aval de la cascade (le bassin, +X), vers le flot (au nord du rocher, −Z), et à l'opposé du flot */
const AVAL: V3 = [RM.sommet[0] + 200, RM.sommet[1] - 60, RM.sommet[2] - 40];
const FLOT: V3 = [RM.sommet[0] - 20, RM.sommet[1] - 10, RM.sommet[2] - 120];
const LOIN: V3 = [RM.sommet[0] + 40, RM.sommet[1] + 30, RM.sommet[2] + 200];

function propsMondo(f: number): MondoGuideProps {
  const a = COUPE_MONDO;
  return {
    f,
    cam: camMondo,
    depuis: a,
    monde: { at: CENTRE_MONDO, taille: RM.echelle },
    retard: 0.4,
    lumiere: LUMIERE_MONDO.soir,
    expression: 'surpris',
    parole: 3,
    gestes: [
      // la masse d'eau le frôle : il vacille vers le flot…
      G.basculer({ a: a + 3, vers: FLOT, force: 0.8 }),
      // … se rattrape et s'agrippe, penché contre le souffle de la cascade, yeux sur le flot
      G.pencher({ debut: a + 22, fin: COUPE_PLONGEE + 10, vers: LOIN, angle: 22, avance: 0.1, expression: 'choque' }),
      G.regarder({ debut: a + 22, fin: COUPE_PLONGEE + 10, vers: AVAL, tete: 0.8 }),
      G.sursauter({ a: TROU + 14, force: 0.5, duree: 9, expression: null }),
    ],
  };
}

export const PlanS10: React.FC<{ f: number }> = ({ f }) => {
  const cam = camS10(f);
  const plan = f < COUPE_MONDO ? 'profil' : f < COUPE_PLONGEE ? 'mondo' : 'plongee';
  const ombre = plan === 'plongee' ? R.ombres.s10Plongee : plan === 'mondo' ? R.ombres.s10Mondo : R.ombres.s10Profil;
  const debit = debitS10(f);
  return (
    <AbsoluteFill style={{ background: '#e2a978' }}>
      <Stage width={W} height={H} cam={cam} look={lookDetroit('ancien', cam)} shadowSize={ombre} frame={f}>
        <Detroit f={f} epoque="ancien" courant={0.6 + 0.4 * debit} />
        <DigueRoche f={f} fissure={1} cede={1} />
        <Cascade f={f} debit={debit} versCam={cam.pos} tour={plan === 'profil'} />
        {plan === 'mondo' ? <MondoGuide {...propsMondo(f)} /> : null}
      </Stage>
    </AbsoluteFill>
  );
};
