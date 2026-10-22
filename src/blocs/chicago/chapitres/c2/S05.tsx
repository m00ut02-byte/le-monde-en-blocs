import React from 'react';
import { AbsoluteFill } from 'remotion';
import { Stage } from '../../../kit/Stage';
import { camKeys, project } from '../../../kit/camera';
import type { Cam, V3 } from '../../../kit/camera';
import { E, noise } from '../../../../anim/motion';
import { GESTES as G, LUMIERE_MONDO, MondoGuide, extraitVoix } from '../../../marque';
import type { MondoGuideProps } from '../../../marque';
import { CoupeRue, LOOK_STUDIO_COUPE, REPERES_COUPE as RC } from '../../decors/index';
import { EtiquetteCoupe, FlecheHaut, TEXTES, ETIQUETTE_IMPACT } from '../../habillage/index';
import { SHOTS, ligne, motDe } from '../../timing';
import { W, H, add, sat } from './commun';
import { FondPeint } from './FondPeint';

// S05 — « La solution : poser les égouts sur les rues, les recouvrir de terre… et remonter toute la ville. »
// La coupe de la rue en maquette de studio. Serré sur l'ancienne rue : sur « égouts », la conduite de brique descend au bout
// de ses cordes et se pose (étiquette ÉGOUT). Recul sur « sur les rues » (ANCIENNE RUE) ; sur « terre », la terre la recouvre
// tranche par tranche et la rue monte : les portes des immeubles se retrouvent SOUS la nouvelle rue (NOUVELLE RUE ; ÉGOUT
// sort quand la terre arrive). Sur « remonter », les deux immeubles remontent cran par cran ; la flèche ↑ pousse à chaque
// cran ; Mondo (moment 2), en haut à droite, pointe vers le haut avec sa lune et dit « remonter toute la ville ».

const S = SHOTS.S05;
const L05 = ligne('L05');
const m = (q: string) => motDe('L05', q);

// ——— minutage (tout sur les mots) ———
const EGOUTS = m('égouts');
/** la conduite descend dès « solution » (on la voit arriver du haut) ; posée (0,82) sur « égouts » */
const POSE0 = m('solution');
const POSE1 = EGOUTS + 4;
const POSE_IMPACT = Math.round(POSE0 + 0.82 * (POSE1 - POSE0));
/** recul serré → large pendant « sur les rues, les recouvrir » */
const RECUL0 = m('sur') - 2;
const RECUL1 = m('recouvrir') + 4;
/** la terre : 6 tranches sur « recouvrir de terre », la chaussée arrive juste après « terre » */
const TERRE = m('terre');
const REMBLAI0 = TERRE - 14;
const REMBLAI1 = TERRE + 8;
/** les immeubles remontent (6 crans) après « remonter » : le gag des portes enterrées tient au moins 0,6 s avant */
const REMONTER = m('remonter');
const LEVEE0 = Math.max(REMONTER + 6, REMBLAI1 + 19);
const LEVEE1 = m('ville') + 14;
const CRANS = [0, 1, 2, 3, 4, 5].map((k) => Math.round(LEVEE0 + (k * (LEVEE1 - LEVEE0)) / 6));
/** étiquettes (l'impact tombe à debut + ETIQUETTE_IMPACT) */
const ET_EGOUT = POSE_IMPACT + 2 - ETIQUETTE_IMPACT;
const ET_EGOUT_FIN = REMBLAI0 - 2;
const ET_ANCIENNE = m('rues') + 2 - ETIQUETTE_IMPACT;
const ET_NOUVELLE = REMBLAI1 - ETIQUETTE_IMPACT;
/** Mondo surgit quand le recul s'achève, regarde la terre monter, pointe en haut sur « remonter » */
const MONDO = RECUL1 + 4;

export const S05_INSTANTS = {
  poseImpact: POSE_IMPACT,
  recul0: RECUL0,
  recul1: RECUL1,
  remblai0: REMBLAI0,
  remblai1: REMBLAI1,
  /** image où chacune des 6 tranches de terre achève de monter */
  tranches: [1, 2, 3, 4, 5, 6].map((k) => Math.round(REMBLAI0 + (k * (REMBLAI1 - REMBLAI0)) / 6)),
  levee0: LEVEE0,
  crans: CRANS,
  egout: ET_EGOUT + ETIQUETTE_IMPACT,
  ancienne: ET_ANCIENNE + ETIQUETTE_IMPACT,
  nouvelle: ET_NOUVELLE + ETIQUETTE_IMPACT,
  fleche: REMONTER,
  mondo: MONDO,
};

const pose = (f: number) => sat((f - POSE0) / (POSE1 - POSE0));
const remblai = (f: number) => sat((f - REMBLAI0) / (REMBLAI1 - REMBLAI0));
const levee = (f: number) => sat((f - LEVEE0) / (LEVEE1 - LEVEE0));

// ——— caméra ———
/** serré : l'ancienne rue vers y ≈ 1000, la conduite descend dans la moitié haute devant la toile peinte */
const SERRE: Cam = { pos: [0.3, 1.25, 14.5], target: [0, 0.3, 0], fov: 40, bokeh: 1.6 };
/** large : ancienne rue vers y ≈ 980, nouvelle vers 780 ; les rez-de-chaussée et premiers étages coupés de chaque côté */
const LARGE: Cam = { pos: [0.4, 2.2, 24], target: [0, 0.2, 0], fov: 40, bokeh: 1.0 };
export function camS05(f: number): Cam {
  // serré : très lente poussée pendant la descente ; recul ensuite ; large : léger travelling qui monte avec les immeubles
  const serreA: Cam = { ...SERRE, pos: add(SERRE.pos, [0.15, 0.1, 0.8]) };
  const largeB: Cam = { ...LARGE, pos: add(LARGE.pos, [-0.25, 0.35, -0.6]), target: add(LARGE.target, [0, 0.12, 0]) };
  let c = camKeys(f, [
    [S.from, serreA],
    [RECUL0, SERRE, E.inOut],
    [RECUL1, LARGE, E.inOut],
    [S.to, largeB, E.inOut],
  ]);
  // petit tressaut quand la conduite se pose
  const choc = Math.exp(-Math.max(0, f - POSE_IMPACT) / 3) * (f >= POSE_IMPACT ? 1 : 0);
  c = { ...c, pos: add(c.pos, [0.012 * noise('c5x', f / 19), 0.01 * noise('c5y', f / 23) - 0.03 * choc * Math.cos((f - POSE_IMPACT) * 2.2), 0]) };
  return c;
}

// ——— Mondo (moment 2) ———
const propsMondo = (f: number): MondoGuideProps => ({
  f,
  cam: camS05,
  depuis: S.from,
  // un peu plus à gauche que la place conseillée : entre les immeubles, au-dessus de NOUVELLE RUE
  ecran: { ...RC.mondo.ecran, x: 700, y: 540 },
  voix: extraitVoix(L05, 'remonter'),
  lumiere: LUMIERE_MONDO.studio,
  ombre: false,
  expression: 'curieux',
  gestes: [
    G.surgir({ a: MONDO, de: [1.4, 0.1, 0] }), // il entre par la droite : il ne traverse pas l'étiquette ÉGOUT
    G.regarder({ debut: MONDO + 8, fin: REMONTER - 6, vers: [0.8, 1.2, 0] }),
    G.pointer({ a: REMONTER, fin: S.to + 20, cible: RC.mondo.pointe, grossit: 1.5, expression: 'joie' }),
  ],
});

export const PlanS05: React.FC<{ f: number }> = ({ f }) => {
  const c = camS05(f);
  const P = (p: V3) => project(c, p, W, H);
  const eg = P(RC.etiquettes.egoutBord);
  // ANCIENNE RUE pointe la vieille chaussée plus près de la conduite : le panneau ne couvre pas la porte bleue
  const an = P([-1.0, RC.yAncienneRue, 0.06]);
  const no = P(RC.etiquettes.nouvelleRue);
  // la flèche : dans le vide entre les immeubles, à gauche, au-dessus d'ANCIENNE RUE ; poussée à chaque cran
  const fl = P([-1.4, 3.3, 0.06]);
  return (
    <AbsoluteFill>
      <Stage width={W} height={H} cam={c} look={LOOK_STUDIO_COUPE} frame={f} {...RC.ombres}>
        <FondPeint />
        <CoupeRue f={f} pose={pose(f)} remblai={remblai(f)} levee={levee(f)} />
        <MondoGuide {...propsMondo(f)} />
      </Stage>
      <EtiquetteCoupe f={f} x={eg.x} y={eg.y} debut={ET_EGOUT} fin={ET_EGOUT_FIN} texte={TEXTES.S05.egout} px={5} />
      <EtiquetteCoupe f={f} x={an.x} y={an.y} debut={ET_ANCIENNE} texte={TEXTES.S05.ancienne} px={5} />
      <EtiquetteCoupe f={f} x={no.x} y={no.y} debut={ET_NOUVELLE} texte={TEXTES.S05.nouvelle} px={5} />
      <FlecheHaut f={f} x={fl.x} y={fl.y} debut={REMONTER} hauteur={260} poussees={CRANS} />
    </AbsoluteFill>
  );
};

