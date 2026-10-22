import React from 'react';
import { AbsoluteFill } from 'remotion';
import { Stage } from '../../../kit/Stage';
import { project } from '../../../kit/camera';
import type { Cam, V3 } from '../../../kit/camera';
import { GESTES as G, LUMIERE_MONDO, MondoGuide } from '../../../marque';
import type { MondoGuideProps } from '../../../marque';
import { Humain, RETIRE_CLES } from '../../../persos/Humain';
import { ForetCretace, REPERES_FORET as RF } from '../../decors/index';
import { H, SHOTS, W, motDe } from '../../timing';
import { LOOK_C4, mixCam, rampe, vivante } from './commun';

// S10 — L10 « Ces palmiers trapus sont des cycas, et leurs graines sont toxiques. »
// Le cycas vedette de trois quarts, couronne de palmes entière ; le voyageur à droite, curieux. Lente avancée vers le
// cœur. Sur « graines » le cône orange s'éveille et sa main part vers lui ; sur « toxiques » Mondo 3 jaillit entre sa
// main et le cycas, inquiet, et le voyageur retire la main d'un coup (TOXIQUE de l'habillage au-dessus).

const S = SHOTS.S10;
export const S10_GRAINES = motDe('L10', 'graines');
export const S10_TOXIQUES = motDe('L10', 'toxiques');
/** la main est retirée PILE sur « toxiques » */
const GESTE = S10_TOXIQUES - RETIRE_CLES.retire;

const CY = RF.cycas; // (−3, 0, 2)
/** voyageur juste derrière la couronne du cycas (vu de nous), face à nous, qui se penche vers le cône */
const VOY: V3 = [CY[0] + 0.65, 0, CY[2] - 1.2];
const YAW_VOY = -28;
/** cœur du cône (monde) et cible de la main dans le repère du voyageur (devant lui, hauteur du cône) */
const CONE: V3 = [CY[0], 0.86, CY[2]];
const CIBLE_MAIN: V3 = [0.05, 0.95, 0.95];

const CAM_A: Cam = { pos: [-2.5, 2.2, 6.7], target: [-2.8, 0.75, 1.6], fov: 44 };
const CAM_B: Cam = { pos: [-2.5, 2.1, 6.3], target: [-2.8, 0.75, 1.6], fov: 44 };
export const camS10 = (f: number): Cam => vivante(mixCam(CAM_A, CAM_B, rampe(f, S.from, S.to + 10)), f, 0.015);

/** Mondo : entre la main et le cône, un peu vers nous */
const MONDO_AT: V3 = [CY[0] + 0.62, 1.3, CY[2] + 0.55];
const propsMondoS10 = (f: number): MondoGuideProps => ({
  f,
  cam: camS10,
  depuis: S.from,
  monde: { at: MONDO_AT, taille: 0.3 },
  lumiere: LUMIERE_MONDO.desert,
  ombre: false,
  retard: 0,
  visible: f >= S10_TOXIQUES - 8,
  gestes: [
    G.surgir({ a: S10_TOXIQUES, de: [0, -1.3, 0], coucou: false, expression: 'inquiet' }),
    G.exprimer({ debut: S10_TOXIQUES, fin: S.to + 20, expression: 'inquiet' }),
    G.regarder({ debut: S10_TOXIQUES + 8, fin: S.to + 20, vers: [VOY[0], 1.55, VOY[2]], tete: 0.8 }),
  ],
});

/** l'étiquette TOXIQUE de l'habillage suit le cœur du cycas (au-dessus de lui, hors de Mondo) */
export const POSITION_TOXIQUE_C4 = (f: number): { x: number; y: number } => {
  const p = project(camS10(Math.min(Math.max(f, S.from), S.to - 1)), CONE, W, H);
  return { x: Math.round(Math.min(800, Math.max(280, p.x))), y: Math.round(Math.max(330, p.y - 330)) };
};

export const PlanS10: React.FC<{ f: number }> = ({ f }) => {
  const cam = camS10(f);
  const graines = 0.15 + 0.5 * rampe(f, S10_GRAINES - 4, S10_GRAINES + 10);
  return (
    <AbsoluteFill>
      <Stage width={W} height={H} cam={cam} look={RF.look(LOOK_C4, cam)} {...RF.ombres(cam)} frame={f}>
        <ForetCretace look={LOOK_C4} grainesCycas={graines} f={f} />
        <Humain f={Math.max(0, f - GESTE)} action="tendMainRetire" cible={CIBLE_MAIN} tenue="voyageur" at={VOY} yaw={YAW_VOY} graine="zoe" />
        <MondoGuide {...propsMondoS10(f)} />
      </Stage>
    </AbsoluteFill>
  );
};
