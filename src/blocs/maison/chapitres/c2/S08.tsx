import React from 'react';
import { AbsoluteFill } from 'remotion';
import { Stage } from '../../../kit/Stage';
import type { Cam } from '../../../kit/camera';
import { ETATS_MAISON, LOOKS_MAISON, MaisonTerrain, REPERES_MAISON as RM, orbiteMaison } from '../../decors/index';
import { SHOTS, motDe } from '../../timing';
import { H, W, derive, lin, mixCam, ss } from './commun';

// S08 — « Mais toute l'eau tombe au pied des murs et détrempe tes fondations. »
// Plan serré sur le coin avant-droit : le rideau d'eau tombe du bord du toit (plein sur « tombe ») ; sur « pied » la
// flaque boueuse s'étale au pied de la façade ; la caméra descend avec l'eau vers la face coupée, où la terre autour du
// béton fonce sur « détrempe » … « fondations ».

const P = SHOTS.S08;
export const S08_INSTANTS = {
  tombe: motDe('L08', 'tombe'),
  pied: motDe('L08', 'pied'),
  detrempe: motDe('L08', 'détrempe'),
  fondations: motDe('L08', 'fondations'),
};
const I = S08_INSTANTS;
/** le rideau d'eau s'installe dès la coupe, plein avant « tombe » */
const RIDEAU = [P.from + 2, I.tombe - 4] as const;
/** flaque boueuse et terre qui fonce, de « pied » à « fondations » */
const MOUILLE = [I.pied - 6, I.fondations + 12] as const;
/** la caméra suit l'eau vers le bas, du bord du toit à la fondation */
const DESCENTE = [I.pied + 2, I.detrempe + 4] as const;

/** haut : bord du toit (y ≈ 470) → pied du mur (y ≈ 1100) */
const A1 = orbiteMaison([3.0, 0.7, 3.7], 52, 10, 10.5, 40);
const A2 = orbiteMaison([3.0, 0.66, 3.7], 52, 10, 9.9, 40);
/** bas (en tournant un peu vers la face coupée) : pied du mur (y ≈ 800), coin du béton au centre et terre détrempée (y ≈ 1000-1100) */
const B1 = orbiteMaison([3.6, -0.5, 3.3], 60, 14, 10, 40);
const B2 = orbiteMaison([3.6, -0.55, 3.3], 61, 15, 9.4, 40);

export const camS08 = (f: number): Cam => {
  if (f < DESCENTE[0]) return derive(mixCam(A1, A2, lin(P.from, DESCENTE[0], f)), f, 0.035);
  if (f < DESCENTE[1]) return derive(mixCam(A2, B1, ss(DESCENTE[0], DESCENTE[1], f)), f, 0.035);
  return derive(mixCam(B1, B2, lin(DESCENTE[1], P.to, f)), f, 0.035);
};

export const PlanS08: React.FC<{ f: number }> = ({ f }) => (
  <AbsoluteFill>
    <Stage width={W} height={H} cam={camS08(f)} look={LOOKS_MAISON.pluie} frame={f} shadowSize={RM.ombres.bordToit}>
      <MaisonTerrain
        f={f}
        look="pluie"
        {...ETATS_MAISON.S07}
        rideau={ss(RIDEAU[0], RIDEAU[1], f)}
        piedMouille={lin(MOUILLE[0], MOUILLE[1], f)}
      />
    </Stage>
  </AbsoluteFill>
);
