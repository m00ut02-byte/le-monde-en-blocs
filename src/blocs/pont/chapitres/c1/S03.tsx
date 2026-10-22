import React from 'react';
import { AbsoluteFill } from 'remotion';
import { Stage } from '../../../kit/Stage';
import { Cam, V3, mixCam, shake } from '../../../kit/camera';
import { Humain, placeFaceAFace } from '../../../persos/Humain';
import { Londres, REPERES_LONDRES as RL } from '../../decors/Londres';
import { Valise, ouvertureValise } from '../../objets/index';
import { CompteurDollars } from '../../habillage/index';
import { H, SHOTS, W, motDe } from '../../timing';
import type { Cue } from '../../timing';
import sons from '../../sons.json';
import { PontLondres, cadrer, doux, im, sat } from './commun';

// S03 — LE PRIX. Par-dessus le parapet nord, de trois quarts : l'acheteur ravi secoue la main du gentleman impassible
// contre le parapet sud, la Tamise dans la brume derrière eux. Entre eux, posée sur le parapet, la valise tressaute,
// s'ouvre d'un « clac » sur « deux millions » : les billets verts s'envolent en gerbe. Le compteur grimpe jusqu'à
// « 2 460 000 $ » et claque sur « dollars » (ding de caisse).

const PLAN = SHOTS.S03;

// ——— le minutage ———
/** la poignée de main se referme juste après la coupe */
const SERRE = 6;
export const POIGNEE_S03 = PLAN.from + SERRE;
/** le « clac » de la valise */
export const OUVRE_S03 = motDe('L03', 'deux') - 4;
const COMPTEUR_DEBUT = motDe('L03', 'deux') - 2;
/** le compteur claque : le ding */
export const DING_S03 = motDe('L03', 'dollars') + 3;

// ——— la scène ———
/** écart des deux hommes : au-delà de 1,4 pour que les chapeaux ne se touchent pas */
const ECART = 1.48;
/** le pont est descendu d'un cran en S02 : il y reste */
const DY = -0.6;
const Y_SOL = RL.yChaussee + DY;
const ACHETEUR: V3 = [-ECART / 2, Y_SOL, 1.8];
const QA = { action: 'serreMain' as const, at: ACHETEUR, yaw: 90, graine: 'mac', cles: { tend: -3, serre: SERRE, lache: 100000 } };
const GENT = placeFaceAFace(QA, ECART);
const VALISE: V3 = [0.02, RL.parapet.y + DY, RL.parapet.zSud + 0.02];
const POIGNEE: V3 = [0, Y_SOL + 0.98, 1.8];

// ——— la caméra ———
// Au nord-est, à peine plus haut que le parapet nord (qui meuble le bas du cadre), sous les visages.
const CAM_0 = cadrer(POIGNEE, [530, 950], 197, -1, 6.1, 50, 1.0);
const CAM_1 = cadrer(POIGNEE, [525, 940], 199, -1, 5.6, 50, 1.0);
export function camS03(f: number): Cam {
  const u = sat((f - PLAN.from) / (PLAN.to - PLAN.from));
  return shake(shake(mixCam(CAM_0, CAM_1, doux(u)), f, OUVRE_S03, 0.02, 10, 9), f, DING_S03, 0.015, 10, 9);
}
const LOOK = RL.look(CAM_0);

export const PlanS03: React.FC<{ f: number }> = ({ f }) => {
  const l = f - PLAN.from;
  const cam = camS03(f);
  const t = f - OUVRE_S03;
  return (
    <AbsoluteFill>
      <Stage width={W} height={H} cam={cam} look={LOOK} frame={f} shadowSize={10} shadowCenter={[0, Y_SOL, 0.5]}>
        <Londres f={f} />
        <PontLondres f={f} dy={DY} />
        <Humain {...QA} f={l} tenue="acheteur" tourne={42} />
        <Humain f={l} action="serreMain" cles={QA.cles} tenue="gentleman" at={GENT.at} yaw={GENT.yaw} graine="lord" allure={0.3} expr="flegme" tourne={-34} />
        <Valise position={VALISE} lacet={180} echelle={1.15} quantite={80} f={f} tremble={t < 0 ? sat((t + 12) / 8) : 0} ouverture={ouvertureValise(t)} envol={t - 2} sol={-0.6} />
      </Stage>
      <CompteurDollars f={f} debut={COMPTEUR_DEBUT} fin={DING_S03} />
    </AbsoluteFill>
  );
};

// ——— les repères sonores ———
export const CUES_S03: Cue[] = [
  { id: 's03_coupe', image: PLAN.from - im(sons.whoosh_coupe_a.repere_s.arrivee), son: 'whoosh_coupe_a', note: 'coupe S02 → S03' },
  { id: 's03_poignee', image: POIGNEE_S03, son: 'poignee_main', note: 'les mains se prennent et secouent' },
  { id: 's03_billets', image: OUVRE_S03, son: 'billets_envol', note: 'la valise s’ouvre, les billets s’envolent' },
  { id: 's03_tic', image: COMPTEUR_DEBUT, son: 'tic_compteur_a', note: 'le compteur de dollars apparaît' },
  { id: 's03_roulement', image: DING_S03 - im(sons.tics_roulement_court.repere_s.fin), son: 'tics_roulement_court', note: 'le compteur déroule ; sa fin nette tombe sur le ding' },
  { id: 's03_ding', image: DING_S03 - im(sons.ding_caisse.repere_s.cloche), son: 'ding_caisse', note: '« 2 460 000 $ » claque sur « dollars »' },
];
