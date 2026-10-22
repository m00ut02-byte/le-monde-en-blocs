import React from 'react';
import { AbsoluteFill } from 'remotion';
import { Stage } from '../../../kit/Stage';
import { ETATS_MAISON, LOOKS_MAISON, MaisonTerrain } from '../../../maison/decors/index';
import { SousJardin } from '../../decors/index';
import { H, SHOTS, W, motDe } from '../../timing';
import { Brume, JARDIN_ACQUIS, Orbite, doux3, lin, mixO, versCam, vivante } from './commun';

// S13 — L13 « Mais l'eau qui en sort est encore sale. Alors tu l'envoies dans des drains percés, couchés dans du gravier. »
// Plan moyen sur le coin avant-droit du jardin coupé : la fosse en service (bactéries qui grignotent) à droite, la
// terre vide à gauche. Sur « Alors », le gravier des trois tranchées se déverse ; les tuyaux percés tombent dans les
// tranchées, le premier PILE sur « drains » ; sur « gravier », le gravier se mouille et l'eau suinte par les trous.
// La caméra avance doucement et glisse vers les tranchées.

const S = SHOTS.S13;
export const S13_SALE = motDe('L13', 'sale');
export const S13_ALORS = motDe('L13', 'Alors');
export const S13_DRAINS = motDe('L13', 'drains');
export const S13_GRAVIER = motDe('L13', 'gravier');
/** rampe `drains` : la brique pose les tuyaux des sections à drains ≈ 0,61 / 0,69 / 0,77 (tuyau en long à 0,77) */
const DRAINS_DUREE = 50;
export const S13_DRAINS_DE = S13_DRAINS + 1 - Math.round(0.61 * DRAINS_DUREE);
export const S13_TUYAUX_CLAC = [0.61, 0.69, 0.77].map((v) => S13_DRAINS_DE + Math.round(v * DRAINS_DUREE));
export const S13_SUINTE = S13_GRAVIER - 16;

const K0: Orbite = { c: [3.5, -1.45, 7.45], az: 54, el: 10, d: 9.6, fov: 40 };
const K1: Orbite = { c: [3.3, -1.5, 7.8], az: 48, el: 10, d: 8.5, fov: 40 };
export const camS13 = (f: number) => vivante(versCam(mixO(K0, K1, doux3(lin(f, S.from, S.to)))), f, 0.02);

export const jardinS13 = (f: number) => ({
  ...JARDIN_ACQUIS,
  drains: lin(f, S13_DRAINS_DE, S13_DRAINS_DE + DRAINS_DUREE),
  suintement: lin(f, S13_SUINTE, S13_SUINTE + 26),
  // « l'eau qui en SORT est encore sale » : l'eau sort de la fosse vers les drains dès le début du plan
  sortieFosse: lin(f, motDe('L13', 'sort') - 6, motDe('L13', 'sort') + 4),
});

export const PlanS13: React.FC<{ f: number }> = ({ f }) => (
  <AbsoluteFill style={{ background: '#a8cdf5' }}>
    <Stage width={W} height={H} cam={camS13(f)} look={LOOKS_MAISON.printemps} shadowSize={9} frame={f}>
      <Brume />
      <MaisonTerrain f={f} look="printemps" {...ETATS_MAISON.S15} />
      <SousJardin f={f} {...jardinS13(f)} />
    </Stage>
  </AbsoluteFill>
);
