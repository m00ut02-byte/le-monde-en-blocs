import React from 'react';
import { AbsoluteFill } from 'remotion';
import { E, kf } from '../../../../anim/motion';
import { mixCam } from '../../../kit/camera';
import type { Cam, V3 } from '../../../kit/camera';
import { flotte } from './decor';
import { Stage } from '../../../kit/Stage';
import { GLISSE_V_CLES, Humain, priseHumain } from '../../../persos/Humain';
import { Calage, LotVerins } from '../../objets/index';
import type { ItemVerin } from '../../objets/index';
import { CompteurVerins } from '../../habillage/index';
import { H, SHOTS, W, motDe } from '../../timing';
import { BASE, Dessous, LOOK_DESSOUS, X_RANGEE, Z_RANGEE } from './decor';

// S07 — « Pour la brique, on glisse des milliers de vérins sous les murs. »
// Dans la tranchée, au pied de la façade de brique (en haut du cadre) : des ouvriers à genoux sur le plancher de travail
// glissent des vérins sous la grosse poutre (de profil), chacun à son temps ; travelling latéral le long de la rangée
// qui se perd dans la pénombre ; rais de jour qui passent sous l'immeuble, lanternes au sol. Compteur « 6 000 VÉRINS ».

const S7 = SHOTS.S07;
/** sortie des vis déjà posées (la poutre porte) */
const SORTIE = 0.04;
/** les ouvriers à genoux : vérin de façade n° i, début de leur geste, variante */
export const GLISSES = [
  { i: 2, t0: S7.from + 14, v: '2', g: 'k1' },
  { i: 4, t0: S7.from - 8, v: '1', g: 'k2' },
  { i: 6, t0: S7.from + 26, v: '3', g: 'k3' },
  { i: 8, t0: S7.from + 4, v: '0', g: 'k4' },
];
/** le vérin glissé est calé (le « tok ») ; puis un cran d'essai : il touche la poutre */
export const calageDe = (t0: number) => t0 + GLISSE_V_CLES.cale - 2;
export const essaiDe = (t0: number) => calageDe(t0) + 5;
export const T7 = { verinsDebut: S7.from + 8, verinsFin: motDe('L07', 'vérins') + 4, verinsMot: motDe('L07', 'vérins') };

const c0: Cam = { pos: [5.75, 1.78, 2.75], target: [-0.75, 0.84, 0.3], fov: 44 };
const c1: Cam = { pos: [4.25, 1.72, 2.72], target: [-2.25, 0.8, 0.3], fov: 43 };
function camS07(f: number): Cam {
  const c = mixCam(c0, c1, kf(f, [[S7.from, 0], [S7.to, 1, E.linear]]));
  // caméra portée : un léger flottement
  const dx = 0.025 * flotte(71, f / 40), dy = 0.018 * flotte(72, f / 34);
  return { ...c, pos: [c.pos[0] + dx, c.pos[1] + dy, c.pos[2]], target: [c.target[0] + dx * 0.5, c.target[1] + dy * 0.5, c.target[2]] };
}

const LANTERNES: V3[] = [[2.2, BASE, 1.25], [-5.9, BASE, 1.05], [-12.6, BASE, 1.0], [-21, BASE, 0.95]];
const ATTENTE: ItemVerin[] = [
  { at: [1.45, BASE, 1.28], lacet: 0.4, tour: 0.2, sortie: 0, barre: false },
  { at: [1.0, BASE, 1.33], lacet: -0.3, tour: 1.1, sortie: 0.1, barre: false },
  { at: [3.0, BASE, 1.05], lacet: 0.1, tour: 2.0, sortie: 0, barre: false },
];

export const PlanS07: React.FC<{ f: number }> = ({ f }) => {
  const cam = camS07(f);
  const nouveaux: ItemVerin[] = [];
  const ouvriers = GLISSES.map((o) => {
    const q = { f: f - o.t0, action: 'glisseVerin' as const, at: [X_RANGEE(o.i), BASE, Z_RANGEE + 0.8] as V3, yaw: 180, graine: o.g, variante: o.v };
    const p = priseHumain('verin', q);
    const essai = kf(f, [[essaiDe(o.t0), 0], [essaiDe(o.t0) + 3, 1, E.out]]);
    if (p) nouveaux.push({ at: p.at, lacet: (p.rot[1] * Math.PI) / 180, tour: 0.3 + 0.6 * essai, sortie: SORTIE * essai, barre: false });
    return <Humain key={o.g} {...q} tenue="ouvrier1860" />;
  });
  return (
    <AbsoluteFill>
      <Stage width={W} height={H} cam={cam} look={LOOK_DESSOUS} frame={f} shadowSize={12} shadowCenter={[-1, 0.6, 0]}>
        <Dessous f={f} sortie={SORTIE} sans={GLISSES.map((o) => o.i)} plancher="large" lanternes={LANTERNES} />
        <LotVerins items={[...nouveaux, ...ATTENTE]} />
        <Calage position={[3.6, BASE, 0.85]} hauteur={0.45} largeur={0.8} pieces={3} lacet={20} max={3} graine={5} />
        {ouvriers}
      </Stage>
      <CompteurVerins f={f} debut={T7.verinsDebut} fin={T7.verinsFin} mentionDebut={T7.verinsMot} />
    </AbsoluteFill>
  );
};
