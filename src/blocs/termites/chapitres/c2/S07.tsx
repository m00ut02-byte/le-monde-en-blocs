import React from 'react';
import { AbsoluteFill } from 'remotion';
import { Stage } from '../../../kit/Stage';
import type { Look } from '../../../kit/Stage';
import type { Cam } from '../../../kit/camera';
import { Butte, CHEMINS_MACRO, LOOK_MACRO_DORE, LOOK_MACRO_SOUSSOL, MacroSol, Plaine, REPERES_PAYSAGE, REPERES_SOUSSOL as R, lookPaysage } from '../../decors/index';
import { FileTermites, Termite } from '../../persos/index';
import { SHOTS, motDe } from '../../timing';
import { H, W, derive, lerp, ss } from './commun';

// S07 — « Chaque grain de terre creusé doit bien aller quelque part. Alors ils le remontent… et l'empilent. Grain par grain. »
// A : macro galerie : file de porteurs qui monte en diagonale, le jour en haut ; la caméra monte avec eux.
// B : macro sommet : un porteur arrive, pose sa boulette sur « empilent » et la tasse (deux autres sortent derrière).
// C : sur « Grain par grain », échelle paysage : la butte du premier plan grandit en accéléré (ombres qui tournent).

export const S07_INSTANTS = {
  empilent: motDe('L07', 'empilent'),
  /** coupe vers le sommet : la boulette tombe (DEPOSE à 21) sur « empilent » */
  sommet: motDe('L07', 'empilent') - 21,
  /** « Grain par grain » */
  grain: motDe('L07', 'grain', 1) - 2,
};
const I = S07_INSTANTS;

/** galerie moins orange : jour d'en haut plus froid, saturation baissée */
const LOOK_GALERIE: Look = { ...LOOK_MACRO_SOUSSOL, skyLight: '#e2e6ee', sunColor: '#fff6e8', saturation: 0.0, contrast: 0.16, exposure: 1.08 };
const camGalerie = (f: number): Cam => {
  const u = ss(SHOTS.S07.from, I.sommet, f);
  return derive(
    {
      pos: [lerp(2.2, 2.6, u), lerp(-3.0, 2.4, u), lerp(8.4, 8.2, u)],
      target: [lerp(-0.9, 0.9, u), lerp(-2.0, 3.2, u), 0],
      fov: 36,
      roll: -14,
      bokeh: 2.5,
    },
    f,
    0.03,
  );
};

/** sommet : cible abaissée de 0,7 (la tête du termite qui dépose passe à y ≈ 780-950, hors des sous-titres) */
const camSommet = (f: number): Cam => {
  const c = R.cameras.s07Sommet(ss(I.sommet, I.grain, f));
  return derive({ ...c, target: [c.target[0] + 0.2, c.target[1] - 0.7, c.target[2]] }, f, 0.02);
};

/** butte qui grandit : 3/4 un peu haut, la plaine et ses voisines derrière */
const CAM_BUTTE_A: Cam = { pos: [12.4, 3.4, 13.2], target: [0, 1.0, 0], fov: 40 };
const CAM_BUTTE_B: Cam = { pos: [11.2, 3.0, 11.8], target: [0, 1.1, 0], fov: 40 };

export const PlanS07: React.FC<{ f: number }> = ({ f }) => {
  if (f < I.sommet) {
    return (
      <AbsoluteFill>
        <Stage width={W} height={H} cam={camGalerie(f)} look={LOOK_GALERIE} frame={f} {...R.ombres.galerie}>
          <MacroSol vue="galerie" f={f} look="sousSol" />
          <FileTermites chemin={CHEMINS_MACRO.galerie} nombre={7} f={f - SHOTS.S07.from + 120} porte espacement={1.9} graine="gal" />
        </Stage>
      </AbsoluteFill>
    );
  }
  if (f < I.grain) {
    const lf = f - I.sommet;
    return (
      <AbsoluteFill>
        <Stage width={W} height={H} cam={camSommet(f)} look={LOOK_MACRO_DORE} frame={f} {...R.ombres.macro}>
          <MacroSol vue="sommet" f={f} look="dore" />
          <FileTermites chemin={CHEMINS_MACRO.sommet} nombre={2} f={lf + 20} porte boucle={false} espacement={1.6} graine="som" />
          <Termite f={lf} action="depose" at={CHEMINS_MACRO.sommet[4]} yaw={40} graine="dep" />
        </Stage>
      </AbsoluteFill>
    );
  }
  const u = ss(I.grain, SHOTS.S07.to, f);
  const croissance = lerp(0.12, 1, Math.min(1, (f - I.grain) / (SHOTS.S07.to - I.grain - 4)));
  const accel = 0.03 + 0.17 * u;
  const cam: Cam = {
    pos: [lerp(CAM_BUTTE_A.pos[0], CAM_BUTTE_B.pos[0], u), lerp(CAM_BUTTE_A.pos[1], CAM_BUTTE_B.pos[1], u), lerp(CAM_BUTTE_A.pos[2], CAM_BUTTE_B.pos[2], u)],
    target: [0, lerp(1.0, 1.1, u), 0],
    fov: 40,
  };
  return (
    <AbsoluteFill>
      <Stage width={W} height={H} cam={cam} look={lookPaysage('dore', accel)} frame={f} shadowSize={REPERES_PAYSAGE.cameras.S04.ombreTaille}>
        <Plaine f={f} look="dore" ombresAccelerees={accel} densite={0.4} sauf={[REPERES_PAYSAGE.buttePremierPlan]} degager={REPERES_PAYSAGE.degager} />
        <Butte f={f} look="dore" ombresAccelerees={accel} croissance={croissance} />
      </Stage>
    </AbsoluteFill>
  );
};
