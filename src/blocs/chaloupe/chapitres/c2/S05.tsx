import React from 'react';
import { SHOTS, motDe } from '../../timing';
import { LOOK_MER_NUIT, PLACES_CHALOUPE } from '../../decors/index';
import { FouleChaloupe } from '../../objets/index';
import type { ConsignePlace } from '../../objets/index';
import { SE_LEVE_CLES } from '../../../persos/Humain';
import { DEBOUT_SECOND, Faisceau, LanterneBord, LueurLanterne, SceneChaloupe, Second, camBord, cl, degage, pose } from './commun';

// S05 — « Alors le second donne un ordre : alléger la chaloupe. Les hommes d'abord. »
// A : le second, vu de 3/4 avant à 3 m en légère contre-plongée, se lève et lève sa lanterne à côté de son visage
//     (visage chaud, lanterne dans le cadre). Personne entre lui et la caméra.
// B : face au premier rang (x = −3,3) : la lanterne entre par le bord haut et glisse ; la lumière chaude passe sur les
//     visages l'un après l'autre (premier rang puis deux visages du deuxième) ; une mère serre son enfant ; sur
//     « Les hommes d'abord », la lumière s'arrête sur un homme qui baisse les yeux.

export const FORCE_NUIT = 0.62;
export const EAU_NUIT = 0.36;
export const S05_INSTANTS = {
  leve: motDe('L05', 'second') - 12,
  lanterne: motDe('L05', 'ordre') + 2,
  hommes: motDe('L05', 'hommes'),
};
const I = S05_INSTANTS;
/** il est debout : on passe du geste « se lève » au geste « lanterne levée » */
const DEBOUT = I.leve + SE_LEVE_CLES.debout;
/** mère qui serre son enfant au premier rang (FouleChaloupe n'en trouve aucune de libre par défaut : on l'impose) */
export const MERE_S05 = [8];

/** visages successifs que la lumière trouve (repère chaloupe) */
const VISAGES: [number, number, number][] = [
  [-3.3, 1.5, 0.79], [-3.3, 1.5, 0.26], [-3.3, 1.5, -0.26], [-3.3, 1.5, -0.79], [-2.2, 1.55, -0.28], [-2.2, 1.55, 0.28],
];
const HOMME = 10;

export const PlanS05: React.FC<{ f: number }> = ({ f }) => {
  const p = pose(f, FORCE_NUIT);
  if (f < I.lanterne) {
    const camP: [number, number, number] = [-1.0, 1.25, -0.9];
    const cam = camBord(p, f, { pos: camP, cible: [-3.66, 1.25, 0.0], fov: 44, cible2: [-3.66, 1.4, 0.0], focus: 2.9, bokeh: 2 }, cl((f - I.leve) / 30));
    const etat = f < DEBOUT ? { mode: 'leve' as const, de: I.leve, tremble: 0.25 } : { mode: 'lanterne' as const, de: DEBOUT - 4, balaye: 0, tremble: 0.2 };
    return (
      <SceneChaloupe f={f} cam={cam} look={LOOK_MER_NUIT} lookMer="nuit" force={FORCE_NUIT} eauDedans={EAU_NUIT} ombres={6}>
        <FouleChaloupe places={PLACES_CHALOUPE} f={f} humeur={0.55} enfants={false} masque={[0, ...degage(camP, [[-3.66, 0, 0]], 0.6, [1, 5])]} />
        <Second f={f} etat={etat} intensite={1.6} />
      </SceneChaloupe>
    );
  }
  // B : face au premier rang ; la lanterne (main hors champ) glisse de gauche à droite en haut du cadre
  const camP: [number, number, number] = [-7.2, 1.95, 0.0];
  const cam = camBord(p, f, { pos: camP, cible: [-3.0, 1.1, 0.0], fov: 46, pos2: [-6.9, 1.92, 0.0], cible2: [-3.0, 1.12, 0.0], fov2: 43 }, cl((f - I.lanterne) / (SHOTS.S05.to - I.lanterne)));
  const n = VISAGES.length;
  const k = cl((f - I.lanterne - 2) / (I.hommes - 8 - I.lanterne - 2)) * (n - 1);
  const a = Math.floor(k), b = Math.min(n - 1, a + 1), t = k - a;
  const pas = t < 0.5 ? 0 : (t - 0.5) / 0.5; // s'arrête sur chaque visage, puis glisse
  const lerp3 = (u: [number, number, number], v: [number, number, number], s: number): [number, number, number] => [u[0] + (v[0] - u[0]) * s, u[1] + (v[1] - u[1]) * s, u[2] + (v[2] - u[2]) * s];
  let vise = lerp3(VISAGES[a], VISAGES[b], pas);
  const q = PLACES_CHALOUPE[HOMME];
  vise = lerp3(vise, [q.x, 1.5, q.z], cl((f - I.hommes + 6) / 10));
  // la lanterne suit la lumière, un peu en avant du rang, en haut du cadre
  const lant: [number, number, number] = [-5.0, 2.32, vise[2] * 0.75 - 0.15];
  const action: Partial<Record<number, ConsignePlace>> = {};
  [7, 9, 13, 14, 11].forEach((i, j) => (action[i] = { action: 'assis', expr: j % 2 ? 'froid' : 'peur', regard: [0, 0.5] }));
  action[HOMME] = { action: 'detourne', de: I.hommes, humeur: 0.3, cote: -1, expr: 'peur' };
  return (
    <SceneChaloupe f={f} cam={cam} look={LOOK_MER_NUIT} lookMer="nuit" force={FORCE_NUIT} eauDedans={EAU_NUIT} ombres={6}>
      <FouleChaloupe places={PLACES_CHALOUPE} f={f} humeur={0.6} action={action} enfants={MERE_S05} masque={[0, 1, 5, 32]} />
      <LanterneBord f={f} position={lant} intensite={0.8} />
      <Faisceau f={f} de={[lant[0], lant[1] - 0.25, lant[2]]} vers={vise} intensite={46} angle={0.17} />
      <LueurLanterne f={f} position={[DEBOUT_SECOND[0] - 1.5, 2.6, 0]} intensite={1.2} portee={5} />
    </SceneChaloupe>
  );
};
