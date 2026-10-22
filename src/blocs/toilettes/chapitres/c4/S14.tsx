import React from 'react';
import { AbsoluteFill } from 'remotion';
import { Stage } from '../../../kit/Stage';
import { ETATS_MAISON, LOOKS_MAISON, MaisonTerrain } from '../../../maison/decors/index';
import { SousJardin } from '../../decors/index';
import { H, SHOTS, W, motDe } from '../../timing';
import { Brume, JARDIN_ACQUIS, Orbite, doux3, lin, mixO, versCam, vivante } from './commun';

// S14 — L14 « La terre et ses microbes finissent le travail, et l'eau retourne propre à la nappe. »
// Plan serré sous les drains (coin des faces coupées) : la nappe bleue apparaît au fond sur « terre », les rubans
// d'eau descendent des tranchées en passant du gris au bleu, la caméra les suit en descendant ; l'eau touche la nappe
// PILE sur « nappe » (ronds dans l'eau ensuite).

const S = SHOTS.S14;
export const S14_TERRE = motDe('L14', 'terre');
export const S14_PROPRE = motDe('L14', 'propre');
export const S14_NAPPE = motDe('L14', 'nappe');
/** la brique amène l'eau à la nappe à filtration ≈ 0,8 : on cale cet instant sur « nappe » */
export const S14_FILTRE_DE = S14_TERRE - 6;
const FILTRE_DUREE = Math.round((S14_NAPPE + 1 - S14_FILTRE_DE) / 0.8);

const K0: Orbite = { c: [3.05, -1.85, 8.45], az: 36, el: 5, d: 6.8, fov: 40 };
const K1: Orbite = { c: [3.0, -2.4, 8.5], az: 32, el: 4, d: 6.3, fov: 40 };
export const camS14 = (f: number) => vivante(versCam(mixO(K0, K1, doux3(lin(f, S.from + 4, S14_NAPPE + 4)))), f, 0.015);

export const jardinS14 = (f: number) => ({
  ...JARDIN_ACQUIS,
  drains: 1,
  suintement: 1,
  filtration: lin(f, S14_FILTRE_DE, S14_FILTRE_DE + FILTRE_DUREE),
});

export const PlanS14: React.FC<{ f: number }> = ({ f }) => (
  <AbsoluteFill style={{ background: '#a8cdf5' }}>
    <Stage width={W} height={H} cam={camS14(f)} look={LOOKS_MAISON.printemps} shadowSize={7} frame={f}>
      <Brume />
      <MaisonTerrain f={f} look="printemps" {...ETATS_MAISON.S15} />
      <SousJardin f={f} {...jardinS14(f)} />
    </Stage>
  </AbsoluteFill>
);
