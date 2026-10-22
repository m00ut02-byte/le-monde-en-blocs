import React from 'react';
import { AbsoluteFill } from 'remotion';
import { E, kf, wobble } from '../../../../anim/motion';
import { Stage } from '../../../kit/Stage';
import { Cam, V3, camKeys, shake } from '../../../kit/camera';
import { Box, Joint } from '../../../kit/rig';
import { Humain, priseHumain } from '../../../persos/Humain';
import { BusRouge, Londres, REPERES_LONDRES as RL } from '../../decors/Londres';
import { REPERES_PONT } from '../../decors/Pont';
import { Pancarte } from '../../objets/index';
import { TEXTES } from '../../habillage/index';
import { H, SHOTS, W, motDe } from '../../timing';
import type { Cue } from '../../timing';
import sons from '../../sons.json';
import { EchelleCrue, PontLondres, cadrer, im, sat } from './commun';

// S02 — LE PONT S'ENFONCE. Trois quarts bas, au ras de la Tamise : la pile, deux demi-arches, l'échelle de crue plantée
// dans le fleuve. Sur « s'enfonçait » le pont descend d'un cran en trois à-coups (clapot, bulles) ; le bus qui arrivait
// pile net, grimace, klaxonne. Là-haut, le gentleman au chapeau melon encaisse chaque secousse sans un mot. Puis la
// caméra file jusqu'à lui : sur « en vente » il pend l'écriteau « À VENDRE » au lampadaire, le redresse du bout du doigt.

const PLAN = SHOTS.S02;

// ——— le minutage ———
/** les trois à-coups (images globales) : 0,2 de descente chacun */
export const COUPS_S02 = [motDe('L02', 'enfon') + 2, motDe('L02', 'enfon') + 13, motDe('L02', 'Tamise') + 3];
const CRAN = 0.2;
/** la caméra file vers le gentleman */
const FILE = motDe('L02', 'ville') - 4;
const FILE_FIN = FILE + 11;
/** l'écriteau se pend au clou sur « en » (vente) */
export const ACCROCHE_S02 = motDe('L02', 'en', 1);
const TA = ACCROCHE_S02 - PLAN.from;
const CLES = { leve: TA - 14, accroche: TA, redresse: TA + 8, recule: TA + 14 };

/** enfoncement du pont (≤ 0) : chute sèche de 3 images, puis il tangue un peu */
export function enfonceS02(f: number): number {
  let dy = 0;
  for (const t of COUPS_S02) dy += -CRAN * kf(f, [[t, 0], [t + 3, 1, E.in]]) + wobble(f, t + 3, 0.045, 5, 8);
  return dy;
}
/** écrasement d'un passager du pont à chaque à-coup (1 = au repos) */
function secousse(f: number, retard = 1): number {
  let s = 1;
  for (const t of COUPS_S02) s += (f >= t + retard && f < t + retard + 3 ? 0.1 : 0) - wobble(f, t + retard + 3, 0.14, 3.4, 7);
  return s;
}

// ——— la scène ———
const PILE = REPERES_PONT.piles[1];
const LAMPE = REPERES_PONT.lampadaires.find((l) => Math.abs(l.pied[0] - PILE.cx) < 0.1 && l.pied[2] < 0)!;
/**
 * Le gentleman, sur le trottoir nord, face au lampadaire. L'écriteau se pend à une petite potence de fonte qui
 * dépasse du fût côté fleuve : il passe DEVANT le socle et le fût (pendu au fût même, ils le coupaient en deux).
 */
const CLOU_LOCAL: V3 = [0.32, 1.4, 0.61];
const GENT: V3 = [LAMPE.pied[0] + CLOU_LOCAL[0], RL.yChaussee, LAMPE.pied[2] + 0.42];
const CLOU: V3 = [LAMPE.pied[0], RL.yChaussee + CLOU_LOCAL[1], GENT[2] - CLOU_LOCAL[2]];
const ECHELLE_ECRITEAU = 0.75;
const TEXTE = TEXTES.S02.pancarte;
const Potence: React.FC = () => (
  <>
    <Box size={[0.05, 0.05, CLOU_LOCAL[2] - 0.42 + 0.06]} at={[CLOU[0], CLOU[1] + 0.045, (CLOU[2] + LAMPE.pied[2]) / 2]} color="#23292c" />
    <Box size={[0.09, 0.12, 0.09]} at={[CLOU[0], CLOU[1] + 0.02, LAMPE.pied[2]]} color="#3a4447" />
  </>
);

// ——— la caméra ———
const CAM_A0: Cam = { pos: [-12.6, 0.85, -15.2], target: [-2.4, 4.5, 0], fov: 54 };
const CAM_A1: Cam = { pos: [-12.1, 0.95, -14.6], target: [-2.6, 4.3, 0], fov: 54 };
/** centre de l'écriteau pendu, pont enfoncé */
const PANNEAU: V3 = [CLOU[0], CLOU[1] - 0.46 * ECHELLE_ECRITEAU * 1.3 - 3 * CRAN, CLOU[2] - 0.06];
// gros plan : du nord-est, d'en dessous ; le visage du gentleman à gauche du fût, l'écriteau plein cadre
const CAM_B0 = cadrer(PANNEAU, [600, 1030], 204, -8, 6.3, 40, 0.8);
const CAM_B1 = cadrer(PANNEAU, [596, 1022], 205, -8, 5.9, 40, 0.8);
export function camS02(f: number): Cam {
  let cam = camKeys(f, [[PLAN.from, CAM_A0], [FILE, CAM_A1, E.linear], [FILE_FIN, CAM_B0, E.inOut], [PLAN.to, CAM_B1, E.out]]);
  for (const t of COUPS_S02) cam = shake(cam, f, t + 3, 0.05, 9, 8);
  return shake(cam, f, ACCROCHE_S02, 0.012, 10, 9);
}
const LOOK = RL.look(CAM_B0);

// ——— le bus : il arrive vers l'ouest (son visage vers nous), pile sur le premier à-coup, reste planté là ———
const busX = (f: number) => kf(f, [[PLAN.from, 7.4], [COUPS_S02[0], 4.6, E.linear], [COUPS_S02[0] + 16, 3.3, E.out]]);

export const PlanS02: React.FC<{ f: number }> = ({ f }) => {
  const l = f - PLAN.from;
  const cam = camS02(f);
  const dy = enfonceS02(f);
  const grimace = kf(f, [[COUPS_S02[0] - 1, 0], [COUPS_S02[0] + 3, 1, E.out]]);
  const freine = kf(f, [[COUPS_S02[0], 0], [COUPS_S02[0] + 5, 1, E.out], [COUPS_S02[0] + 16, 0, E.inOut]]);
  const coule = sat((f - COUPS_S02[0]) / 4);
  const q = { f: l, action: 'accrocheEcriteau' as const, yaw: 180, graine: 'lord', cote: 1 as const, cles: CLES, cible: CLOU_LOCAL, tourne: -8 };
  const prise = priseHumain('ecriteau', { ...q, at: [0, 0, 0] });
  const sg = secousse(f, 1), sb = secousse(f, 2);
  const wg = 1 / Math.sqrt(sg);
  return (
    <AbsoluteFill>
      <Stage width={W} height={H} cam={cam} look={LOOK} frame={f} {...RL.ombres(CAM_A0)}>
        <Londres f={f} />
        <PontLondres f={f} dy={dy} clapot={1 + 0.8 * coule} bulles={coule} enPlus={<Potence />} />
        <EchelleCrue at={[PILE.cx - 1.7, -0.5, -4.3]} haut={3.6} lacet={-140} />
        <BusRouge
          at={[busX(f), RL.bus.y + enfonceS02(f - 2), RL.bus.zVersOuest]}
          lacet={RL.bus.lacetVersOuest - 24 * grimace}
          avance={7.4 - busX(f)}
          f={f}
          grimace={grimace}
          regard={[grimace ? 0.5 * Math.sin(f * 0.45) : -0.4, grimace ? -0.7 : 0]}
          rebond={1 + 0.5 * grimace}
          ecrase={sb}
          pique={9 * freine}
        />
        <group position={[GENT[0], GENT[1] + enfonceS02(f - 1), GENT[2]]} scale={[wg, sg, wg]}>
          <Humain {...q} at={[0, 0, 0]} tenue="gentleman" expr="flegme" />
          {prise ? (
            <Joint at={prise.at} rot={prise.rot}>
              {/* la face lisible vers le fleuve (et vers nous), pas vers lui */}
              <Joint rot={[0, 180, 0]}>
                <Pancarte style="aVendre" texte={TEXTE} echelle={ECHELLE_ECRITEAU} f={f} />
              </Joint>
            </Joint>
          ) : null}
        </group>
      </Stage>
    </AbsoluteFill>
  );
};

// ——— les repères sonores ———
export const CUES_S02: Cue[] = [
  { id: 's02_bus', image: PLAN.from, son: 'bus_ronron', gain_db: -4, note: 'le bus arrive sur le pont' },
  { id: 's02_cran1', image: COUPS_S02[0] - im(sons.pont_enfonce_a.repere_s.creux), son: 'pont_enfonce_a', note: '1er à-coup : le pont descend d’un cran' },
  { id: 's02_klaxon', image: COUPS_S02[0] + 5, son: 'klaxon_ancien', note: 'le bus pile et grimace' },
  { id: 's02_cran2', image: COUPS_S02[1] - im(sons.pont_enfonce_b.repere_s.creux), son: 'pont_enfonce_b', note: '2e à-coup' },
  { id: 's02_cran3', image: COUPS_S02[2] - im(sons.pont_enfonce_a.repere_s.creux), son: 'pont_enfonce_a', gain_db: -2, note: '3e à-coup' },
  { id: 's02_file', image: FILE + 1, son: 'whoosh_coupe_b', gain_db: -3, note: 'la caméra file jusqu’au gentleman' },
  { id: 's02_ecriteau', image: ACCROCHE_S02, son: 'toc_court_b', note: 'l’écriteau « À VENDRE » se pend au lampadaire sur « en vente »' },
];
