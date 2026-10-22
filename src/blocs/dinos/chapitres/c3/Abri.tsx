import React from 'react';
import { AbsoluteFill } from 'remotion';
import { Stage } from '../../../kit/Stage';
import type { Cam, V3 } from '../../../kit/camera';
import { Humain } from '../../../persos/Humain';
import { ForetCretace, REPERES_FORET as RF } from '../../decors/index';
import { Feu, Plateforme, reperesPlateforme } from '../../objets/index';
import { Troupeau, MARCHE_VITESSE } from '../../persos/index';
import { SHOTS, motDe } from '../../timing';
import { H, W, derive, lin, mixCam, ss } from './commun';

// S07 — « Priorité 3 : un abri en hauteur, loin des sentiers où passent les troupeaux. »
// a) contre-plongée sur l'araucaria : le voyageur assis au bord de sa plateforme, jambes dans le vide (« abri en hauteur ») ;
// b) coupe sur « loin » : plongée de trois quarts sur le sentier (sans lui) ; la file de tricératops avance
//    et piétine les fougères, la bête de tête au premier plan sur « troupeaux ».

export const S07_INSTANTS = {
  hauteur: motDe('L07', 'hauteur'),
  loin: motDe('L07', 'loin'),
  sentiers: motDe('L07', 'sentiers'),
  troupeaux: motDe('L07', 'troupeaux'),
};
const I = S07_INSTANTS;
/** coupe interne du plan : de la contre-plongée à la plongée sur le sentier */
export const COUPE_S07 = I.loin - 3;

export const PLATEFORME = reperesPlateforme();
const V = PLATEFORME.assisBord as V3;
const YAW = PLATEFORME.yawVoyageur;

/** x de la bête de tête du troupeau à l'image f (elle avance à MARCHE_VITESSE vers +X) ; une bête passe au centre sur « troupeaux » */
const X_CENTRE = 1.2;
const ECART = 10.5;
const DE = X_CENTRE + ECART - I.troupeaux * MARCHE_VITESSE; // la 2e bête est au centre sur « troupeaux »
export const ARRIVEE_TROUPEAU = COUPE_S07;

// caméras
const A0: Cam = { pos: [0.2, 1.35, 5.4], target: [V[0] + 0.2, V[1] + 0.1, V[2]], fov: 50 };
const A1: Cam = { pos: [0.6, 1.5, 4.7], target: [V[0] + 0.1, V[1] + 0.35, V[2]], fov: 47 };
// b) plongée depuis la plateforme (seule ligne de vue dégagée sur le sentier), sans le voyageur dans le cadre
const B0: Cam = { pos: [V[0] - 1.25, V[1] + 1.55, V[2] - 2.1], target: [X_CENTRE + 0.6, 0.9, 14], fov: 58 };
const B1: Cam = { pos: [V[0] - 1.1, V[1] + 1.35, V[2] - 1.75], target: [X_CENTRE, 0.8, 14], fov: 55 };

export const camS07 = (f: number): Cam =>
  f < COUPE_S07
    ? derive(mixCam(A0, A1, ss(SHOTS.S07.from, COUPE_S07 + 6, f)), f, 0.04)
    : derive(mixCam(B0, B1, ss(COUPE_S07, SHOTS.S07.to + 10, f)), f, 0.03);

export const PlanAbri: React.FC<{ f: number }> = ({ f }) => {
  const cam = camS07(f);
  const l = f - SHOTS.S07.from;
  return (
    <AbsoluteFill>
      <Stage width={W} height={H} cam={cam} look={RF.look('jour', cam)} {...RF.ombres(f < COUPE_S07 ? A1 : { ...B1, target: [V[0], 0, 6] })} frame={f}>
        <ForetCretace look="jour" f={f} fougeresEcrasees={0.25 + 0.65 * lin(COUPE_S07, SHOTS.S07.to, f)} />
        <Plateforme f={f} />
        <Feu f={f} allume={0.3} fumee={0.6} lumiere={0.2} />
        <Humain f={l} tenue="voyageur" action="assisPlateforme" at={V} yaw={YAW} tourne={0} graine="zoe" />
        <Troupeau f={f} de={DE} a={60} z={RF.sentier.z(X_CENTRE)} nombre={6} graine="troupeau" />
      </Stage>
    </AbsoluteFill>
  );
};
