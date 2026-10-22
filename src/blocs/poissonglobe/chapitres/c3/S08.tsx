import React from 'react';
import { AbsoluteFill } from 'remotion';
import { Stage } from '../../../kit/Stage';
import type { Cam, V3 } from '../../../kit/camera';
import { E, kf, noise } from '../../../../anim/motion';
import { PoissonGlobe, reperesPoisson, LABOUR } from '../../../persos/PoissonGlobe';
import type { PoissonGlobeProps } from '../../../persos/PoissonGlobe';
import { FondMarin, LOOK_MER_JOUR } from '../../decors/index';
import { H, SHOTS, W, motDe } from '../../timing';
import { Gerbes, LumiereChaude, add, axes, mul, progresSillon, thSillon, yawDe } from './commun';

// S08 — L08 « Il se colle au fond et laboure le sable avec ses nageoires, sillon après sillon. »
// Plan serré à hauteur de poisson, de trois quarts arrière : le mâle laboure le sillon n° 3 par à-coups, gerbes de
// grains, le sillon se creuse derrière lui (`progres` lié à SA position). Sur « sillon (après sillon) » : ellipse, il
// laboure déjà le sillon voisin (n° 4), le n° 3 fini derrière lui.

const S = SHOTS.S08;
/** image de l'ellipse (2e sillon) */
export const S08_ELLIPSE = motDe('L08', 'sillon') - 2;
const PAS = 0.2; // avance par poussée (plus vif que le défaut pour que le sillon se voie avancer)
export const S08_PHASES = [
  { k: 3, debut: S.from, r0: 5.0 },
  { k: 4, debut: S08_ELLIPSE, r0: 4.7 },
];
/** images GLOBALES des poussées (gerbes de grains) */
export const S08_POUSSEES = S08_PHASES.flatMap((ph, i) => {
  const fin = i === 0 ? S08_ELLIPSE : S.to;
  const out: number[] = [];
  for (let t = ph.debut + 2; t < fin - 2; t += LABOUR.periode) out.push(t);
  return out;
});

const propsPoisson = (f: number) => {
  const i = f < S08_ELLIPSE ? 0 : 1;
  const ph = S08_PHASES[i];
  const th = thSillon(ph.k);
  const { d } = axes(th);
  const l = f - ph.debut;
  const p: PoissonGlobeProps = { f: l, at: add(mul(d, ph.r0), [0, 0.3, 0]), yaw: yawDe(th), action: 'labourer', pas: PAS, fatigue: 0.15, sol: 0, regard: [0.15 * noise('s08r', f / 20), -0.35] };
  return { p, ph, th, l, i };
};

const camS08 = (f: number): Cam => {
  const { ph, th, l, i } = propsPoisson(f);
  const { d, s } = axes(th);
  const rLin = ph.r0 + PAS * (l / LABOUR.periode + 0.6); // suit la tendance, pas les à-coups
  const c = add(mul(d, rLin), [0, 0.3, 0]);
  const vie: V3 = [noise('s08x', f / 40) * 0.12, noise('s08y', f / 33) * 0.08, noise('s08z', f / 37) * 0.12];
  if (i === 0) {
    const dolly = kf(l, [[0, 0], [S08_ELLIPSE - S.from, 1, E.inOut]]);
    // trois quarts arrière : on voit le sillon qui se creuse derrière lui
    return { pos: add(c, mul(s, 3.5 - 0.3 * dolly), mul(d, -2.4), [0, 1.35, 0], vie), target: add(c, mul(d, -0.1), [0, -0.08, 0]), fov: 38, bokeh: 1.3 };
  }
  // ellipse : plus haut et plus en arrière pour voir le sillon n° 3 fini à côté
  return { pos: add(c, mul(s, 3.3), mul(d, -2.9), [0, 1.8, 0], vie), target: add(c, mul(d, -0.3), [0, -0.12, 0]), fov: 40, bokeh: 1.2 };
};

/** gerbes : une par poussée, partie des nageoires (images globales) */
const GERBES = S08_POUSSEES.map((t) => {
  const { p, th } = propsPoisson(t);
  const { d, s } = axes(th);
  const c = reperesPoisson({ ...p, f: p.f + 3 }).centre;
  return { t, at: [c[0], 0, c[2]] as V3, d, s };
});

export const PlanS08: React.FC<{ f: number }> = ({ f }) => {
  const { p, ph } = propsPoisson(f);
  const rep = reperesPoisson(p);
  const r = Math.hypot(rep.centre[0], rep.centre[2]);
  const progres = progresSillon(ph.k, r + 0.15);
  const cam = camS08(f);
  return (
    <AbsoluteFill>
      <Stage width={W} height={H} cam={cam} look={LOOK_MER_JOUR} shadowSize={6} shadowCenter={rep.centre} frame={f}>
        <FondMarin f={f} cercles={[{ progres, deco: 0, efface: 0 }]} />
        <PoissonGlobe {...p} />
        <Gerbes f={f} poussees={GERBES} />
        {/* lampe d'appoint basse et latérale : lumière rasante, ombre franche au fond du sillon */}
        <LumiereChaude pos={add(rep.centre, mul(axes(thSillon(ph.k)).s, 2.2), mul(axes(thSillon(ph.k)).d, 1.2), [0, 0.7, 0])} cible={rep.centre} intensite={0.75} ombre />
      </Stage>
    </AbsoluteFill>
  );
};
