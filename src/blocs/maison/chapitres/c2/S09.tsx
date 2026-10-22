import React from 'react';
import { AbsoluteFill } from 'remotion';
import { Stage } from '../../../kit/Stage';
import type { Cam } from '../../../kit/camera';
import { ETATS_MAISON, LOOKS_MAISON, MaisonTerrain, REPERES_MAISON as RM, orbiteMaison } from '../../decors/index';
import { SHOTS, motDe } from '../../timing';
import { H, W, derive, kf, lerp, lin, mixCam, ss } from './commun';

// S09 — « Alors tu ajoutes une gouttière, et un tuyau qui l'emmène loin de la maison. »
// Coin de la gouttière : sur « gouttière » elle claque le long du bord du toit (le rideau d'eau s'arrête), la descente
// pousse vers le sol ; sur « tuyau » la caméra recule, le tuyau enterré file dans la face coupée et ressort dans le
// jardin ; l'eau suit tout le trajet et jaillit loin du mur sur « loin ». Le pied du mur sèche, la pluie cesse.

const P = SHOTS.S09;
export const S09_INSTANTS = {
  gouttiere: motDe('L09', 'gouttière'),
  tuyau: motDe('L09', 'tuyau'),
  loin: motDe('L09', 'loin'),
};
const I = S09_INSTANTS;
const G0 = I.gouttiere - 5;
/** pose de la gouttière (brique : gouttière 0-0,4 avec impact à 0,2 ; descente 0,28-0,6 ; tuyau 0,5-0,88 ; sortie, impact à 0,88) */
export const gouttiereS09 = (f: number) => kf(f, [[G0, 0], [G0 + 18, 0.42], [G0 + 31, 0.62], [G0 + 44, 0.88], [G0 + 54, 1]]);
/** images des impacts (pour les sons) */
export const S09_POSES = {
  gouttiere: Math.round(G0 + (0.2 / 0.42) * 18),
  descente: G0 + 31,
  tuyau: G0 + 44,
  sortie: G0 + 44,
};
/** l'eau suit le trajet (le front atteint la sortie à 0,74) */
export const ecoulementS09 = (f: number) => kf(f, [[G0 + 19, 0], [G0 + 51, 0.74], [G0 + 60, 1]]);
/** l'eau ressort dans le jardin */
export const SORTIE_EAU = G0 + 51;

/** serré sur la gouttière et la descente */
const A = orbiteMaison([3.3, 0.6, 5.2], 62, 13, 13, 38);
/** recul : gouttière y ≈ 400, descente, tuyau dans la coupe y ≈ 950-1020, sortie dans le jardin à gauche */
const B = orbiteMaison([3.4, -0.1, 6.3], 58, 16, 15, 38);
const RECUL = [I.tuyau - 6, I.tuyau + 18] as const;

export const camS09 = (f: number): Cam => {
  const t = ss(RECUL[0], RECUL[1], f);
  const a = mixCam(orbiteMaison([3.3, 0.62, 5.2], 63, 13, 13.6, 38), A, lin(P.from, RECUL[0], f));
  return derive(mixCam(a, B, t, true), f, 0.05);
};

export const PlanS09: React.FC<{ f: number }> = ({ f }) => (
  <AbsoluteFill>
    <Stage width={W} height={H} cam={camS09(f)} look={LOOKS_MAISON.pluie} frame={f} shadowSize={RM.ombres.gouttiere}>
      <MaisonTerrain
        f={f}
        look="pluie"
        {...ETATS_MAISON.S07}
        pluie={1 - 0.75 * ss(I.loin - 10, P.to, f)}
        rideau={1 - lin(I.gouttiere + 5, I.gouttiere + 16, f)}
        piedMouille={lerp(1, 0, ss(I.tuyau, P.to - 4, f))}
        gouttiere={gouttiereS09(f)}
        ecoulement={ecoulementS09(f)}
      />
    </Stage>
  </AbsoluteFill>
);
