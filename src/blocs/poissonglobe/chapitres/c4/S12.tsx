import React from 'react';
import { AbsoluteFill } from 'remotion';
import { Stage } from '../../../kit/Stage';
import type { Cam, V3 } from '../../../kit/camera';
import { mixLook } from '../../../kit/saisons';
import { E, kf } from '../../../../anim/motion';
import { Oeufs, PIROUETTE, PONTE, PoissonGlobe, Y_NAGE } from '../../../persos/PoissonGlobe';
import { FondMarin, LOOK_MER_DORE, LOOK_MER_JOUR, REPERES_FOND } from '../../decors/index';
import { H, SHOTS, W, motDe } from '../../timing';
import { LumiereChaude, clamp01, lerp, lisse } from './commun';

// S12 — L12 « Elle inspecte l'œuvre. Si elle lui plaît, elle pond au centre. »
// La lumière glisse vers le doré. La femelle tourne lentement autour du labyrinthe, l'air critique, le regard au sable ;
// le mâle, posté sur le côté, la suit des yeux, inquiet. Sur « plaît » elle file au centre, se pose et pond sur « pond »
// (les œufs dorés sortent un à un) ; le mâle fait une pirouette de joie avant la coupe.

const S = SHOTS.S12;
/** début de l'action 'pondre' : les œufs commencent à sortir (PONTE.ponte) sur « pond » */
export const S12_PONDRE = motDe('L12', 'pond') - PONTE.ponte;
/** image où le premier œuf sort */
export const S12_PREMIER_OEUF = S12_PONDRE + PONTE.ponte;
/** elle quitte le tour et file au centre */
const T_SPIRALE = S12_PONDRE - 14;
/** pirouette du mâle : finie juste avant la coupe */
export const S12_PIROUETTE = Math.min(motDe('L12', 'centre'), S.to - PIROUETTE.fin - 1);

const CENTRE = REPERES_FOND.oeufs; // [0, 0.04, 0]
const R_TOUR = 0.95;

/** trajet de la femelle (plan XZ) : arc lent autour du centre, puis spirale décidée vers le centre */
function trajetFemelle(f: number): [number, number] {
  let th: number, r: number;
  if (f <= T_SPIRALE) {
    th = lerp(62, 170, (f - (S.from - 4)) / (T_SPIRALE - (S.from - 4)));
    r = R_TOUR;
  } else {
    const u = lisse(T_SPIRALE, S12_PONDRE + 2, f);
    th = 170 - 40 * u;
    r = R_TOUR * (1 - u);
  }
  const a = (th * Math.PI) / 180;
  return [CENTRE[0] + r * Math.sin(a), CENTRE[2] + r * Math.cos(a)];
}
function capFemelle(f: number): number {
  const [x0, z0] = trajetFemelle(f - 1), [x1, z1] = trajetFemelle(f + 1);
  const mobile = Math.hypot(x1 - x0, z1 - z0) > 1e-4;
  if (!mobile) {
    const [a0, b0] = trajetFemelle(S12_PONDRE - 2), [a1, b1] = trajetFemelle(S12_PONDRE);
    return (Math.atan2(a1 - a0, b1 - b0) * 180) / Math.PI;
  }
  return (Math.atan2(x1 - x0, z1 - z0) * 180) / Math.PI;
}
const CAP_PONTE = capFemelle(S12_PONDRE - 1);

// caméra : un peu plongeante, qui tourne doucement autour du cercle puis se rapproche pour la ponte
const camS12 = (f: number): Cam => {
  const phi = ((kf(f, [[S.from, -9], [S.to, 7, E.inOut]]) * Math.PI) / 180);
  const D = kf(f, [[S.from, 4.5], [S12_PONDRE, 4.3, E.inOut], [S.to, 3.8, E.inOut]]);
  const h = kf(f, [[S.from, 1.05], [S.to, 1.0, E.inOut]]);
  const t: V3 = [lerp(-0.25, -0.15, lisse(S12_PONDRE, S.to, f)), 0.2, lerp(0.5, 0.35, lisse(S12_PONDRE, S.to, f))];
  return { pos: [t[0] + D * Math.sin(phi), h, t[2] + D * Math.cos(phi)], target: t, fov: 44, bokeh: 1.4, focus: D + 0.3 };
};

const MALE: V3 = [-0.85, Y_NAGE, 0.95];
/** après la ponte, elle s'écarte (vers la droite et le fond) pour dégager les œufs avant la coupe */
export const S12_ECART = motDe('L12', 'pond') + 6;
const ECART: V3 = [0.95, Y_NAGE + 0.12, -0.45];

export const PlanS12: React.FC<{ f: number }> = ({ f }) => {
  const c = camS12(f);
  const l = f - S.from;
  const look = mixLook(LOOK_MER_JOUR, LOOK_MER_DORE, 0.75 * lisse(S.from, S.from + 45, f));
  const ec = lisse(S12_ECART, S12_ECART + 8, f);
  const [xT, zT] = trajetFemelle(f);
  const xF = lerp(xT, ECART[0], ec), zF = lerp(zT, ECART[2], ec);
  const pondre = f >= S12_PONDRE;
  const yawF = pondre ? lerp(lerp(CAP_PONTE, 25, lisse(S12_PONDRE, S12_PONDRE + 14, f)), 115, lisse(S12_ECART - 2, S12_ECART + 6, f)) : capFemelle(f);
  const posee = lisse(S12_PONDRE, S12_PONDRE + PONTE.pose, f);
  const yF = lerp(lerp(Y_NAGE, CENTRE[1] + Y_NAGE, posee), ECART[1], ec);
  // le mâle suit la femelle des yeux (angle entre son cap et elle)
  const yawM = 42;
  const dir = (Math.atan2(xF - MALE[0], zF - MALE[2]) * 180) / Math.PI - yawM;
  const rx = Math.max(-1, Math.min(1, -Math.sin((dir * Math.PI) / 180) * 1.3));
  const joie = f >= S12_PIROUETTE;
  return (
    <AbsoluteFill style={{ background: '#2a5a58' }}>
      <Stage width={W} height={H} cam={c} look={look} frame={f} shadowSize={9} shadowCenter={[-0.6, 0, 0.8]}>
        <FondMarin f={f} cercles={[{ deco: 1 }]} />
        <LumiereChaude depuis={c.pos} vers={[-0.4, 0.4, 0.4]} intensite={0.85} />
        <PoissonGlobe
          f={l}
          at={MALE}
          yaw={yawM}
          variante="male"
          suite={[[0, 'stationnaire'], [S12_PIROUETTE - S.from, 'pirouette']]}
          regard={joie ? undefined : [rx, -0.25]}
          joues={joie ? 0.7 : 0.15}
          graine="male"
        />
        <PoissonGlobe
          f={l}
          at={[xF, yF, zF]}
          yaw={yawF}
          variante="femelle"
          suite={[[0, 'inspecter', { vitesse: 0 }], [S12_PONDRE - S.from, 'pondre'], [S12_ECART - S.from, 'nager', { vitesse: 0 }]]}
          sol={pondre && ec < 0.5 ? CENTRE[1] : 0}
          graine="femelle"
        />
        {pondre ? <Oeufs f={f - S12_PONDRE} at={CENTRE} ponte={clamp01((f - S12_PREMIER_OEUF) / (S12_ECART - S12_PREMIER_OEUF))} /> : null}
      </Stage>
    </AbsoluteFill>
  );
};
