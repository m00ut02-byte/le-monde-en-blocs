import React from 'react';
import { AbsoluteFill } from 'remotion';
import { Stage } from '../../../kit/Stage';
import type { Cam } from '../../../kit/camera';
import { E, kf } from '../../../../anim/motion';
import { PoissonGlobe } from '../../../persos/PoissonGlobe';
import { FondMarin, mixJourNuit, reperesCercle } from '../../decors/index';
import { CompteurJours } from '../../habillage/index';
import { H, SHOTS, W } from '../../timing';
import { yawDe } from './commun';

// S09 — L09 « Jour et nuit, sans pause, pendant plus d'une semaine. »
// Accéléré vu de dessus : le cercle se dessine de 0,3 à 1, la lumière alterne jour/nuit (8 cycles), le poisson tout
// petit file sur les sillons puis tourne dans le labyrinthe ; compteur « JOUR 1 → 8 ».

const S = SHOTS.S09;
const LONG = S.to - S.from;
const CYCLES = 8;
/** avancement 0 → 1 de l'accéléré (fini 8 images avant la coupe) */
const av = (f: number) => Math.min(1, Math.max(0, (f - S.from) / (LONG - 8)));
/** 0 = jour, 1 = nuit : commence de jour, 8 nuits */
const nuitS09 = (f: number) => 0.5 - 0.5 * Math.cos(2 * Math.PI * CYCLES * av(f));
/** jour affiché (1 → 8) */
export const jourS09 = (img: number) => Math.min(CYCLES, 1 + Math.floor(CYCLES * av(img)));
/** images GLOBALES où le jour change (2 → 8) */
export const S09_JOURS = Array.from({ length: CYCLES - 1 }, (_, i) => {
  for (let g = S.from; g < S.to; g++) if (jourS09(g) >= i + 2) return g;
  return S.to;
});
const progresS09 = (f: number) => 0.3 + 0.7 * kf(f, [[S.from, 0], [S.from + LONG - 8, 1, E.linear]]);

const camS09 = (f: number): Cam => {
  const t = (f - S.from) / LONG;
  const a = (-4 + 8 * t) * (Math.PI / 180); // lente rotation : la vue vit
  const h = 66 - 5 * t;
  return { pos: [0, h, 4.4], target: [0, 0, 4.4], fov: 45, up: [Math.sin(a), 0, -Math.cos(a)] };
};

export const PlanS09: React.FC<{ f: number }> = ({ f }) => {
  const progres = progresS09(f);
  const nuit = nuitS09(f);
  const rep = reperesCercle({ progres });
  const l = f - S.from;
  // le poisson : sur le sillon en cours, puis il tourne dans le labyrinthe
  let at: [number, number, number];
  let yaw: number;
  if (rep.sillon) {
    at = [rep.sillon.pointe[0], 0.3, rep.sillon.pointe[2]];
    yaw = rep.sillon.yaw;
  } else {
    const th = l * 0.35;
    at = [2.2 * Math.cos(th), 0.25, 2.2 * Math.sin(th)];
    yaw = yawDe(th + Math.PI / 2);
  }
  return (
    <AbsoluteFill>
      <Stage width={W} height={H} cam={camS09(f)} look={mixJourNuit(nuit)} shadowSize={26} frame={f}>
        <FondMarin f={f} nuit={nuit} cercles={[{ progres, deco: 0, efface: 0 }]} />
        <PoissonGlobe f={l} at={at} yaw={yaw} action="labourer" pas={0} fatigue={0.3 + 0.5 * av(f)} taille={1.7} sol={0} />
      </Stage>
      <CompteurJours f={f} valeur={jourS09} debut={S.from + 2} x={540} y={300} px={12} />
    </AbsoluteFill>
  );
};
