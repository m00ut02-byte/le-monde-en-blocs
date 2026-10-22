import React from 'react';
import { AbsoluteFill } from 'remotion';
import { Cam, camKeys, V3 } from '../../../kit/camera';
import { E, noise } from '../../../../anim/motion';
import { GABARIT_CERCUEIL, Humain } from '../../../persos/Humain';
import type { Etape } from '../../../persos/Humain';
import { Boutique, REPERES_OUEST as RO, LOOK_BOUTIQUE } from '../../decors/index';
import { Cercueil } from '../../objets/index';
import { SHOTS, motDe } from '../../timing';
import { SceneSepia, add } from './commun';

// S06 — « Personne ne réclame son corps. Le croque-mort l'embaume… et l'expose. »
//   A : serré sur le croque-mort devant l'horloge (profondeur de champ : le mur plat reste flou) : il sort sa montre,
//      la lit, tape du pied, la range ; personne ne vient ; il soupire (buée), s'affaisse.
//   B : le coin d'Elmer : embaumé, raide, debout dans son cercueil dressé, bougeoir ; lente poussée vers lui.

const S = SHOTS.S06;
const m = (q: string) => motDe('L06', q);
const B = RO.boutique;

const MONTRE = S.from + 2;
/** il soupire sur la fin de « corps » */
const SOUPIRE = m('corps') + 2;
const COIN = m("l'embaume") + 10;
export const S06_INSTANTS = { montre: MONTRE, soupire: SOUPIRE, souffle: SOUPIRE + 16 - 4, coin: COIN };

const suiteCM: Etape[] = [
  { de: 0, action: 'attendMontre', cles: { sort: 4, lit: 11, tape: 18, range: SOUPIRE - MONTRE - 8 } },
  { de: SOUPIRE - MONTRE, action: 'soupire', fondu: 4 },
];

// ——— caméras : serrées, flou d'arrière-plan ———
const CM = B.croqueMort.at;
const A_A: Cam = { pos: [0.75, 1.55, 3.7], target: [CM[0] - 0.1, 1.3, CM[2]], fov: 40, bokeh: 4 };
const A_B: Cam = { pos: [0.55, 1.6, 3.0], target: [CM[0] - 0.05, 1.4, CM[2]], fov: 40, bokeh: 4 };
const P = B.piedsElmer;
const C_A: Cam = { pos: [0.45, 1.5, 1.75], target: [P[0] - 0.05, 1.3, P[2]], fov: 40, bokeh: 3.5 };
const C_B: Cam = { pos: [1.0, 1.5, 0.95], target: [P[0] - 0.02, 1.38, P[2]], fov: 40, bokeh: 3.5 };

export function camS06(f: number): Cam {
  const c = f < COIN ? camKeys(f, [[S.from, A_A], [COIN, A_B, E.inOut]]) : camKeys(f, [[COIN, C_A], [S.to + 10, C_B, E.out]]);
  const d: V3 = [0.01 * noise('s06x', f / 23), 0.008 * noise('s06y', f / 27), 0];
  return { ...c, pos: add(c.pos, d) };
}

/** Elmer embaumé dans son cercueil dressé (S06 B et S07) : cercueil SANS inclinaison pour qu'il y tienne d'aplomb */
export const ElmerExpose: React.FC<{ f: number }> = ({ f }) => (
  <>
    <Cercueil debout sansCouvercle at={B.coinElmer.at} yaw={B.coinElmer.yaw} f={f} />
    <Humain f={0} tenue="elmer" etat="embaume" action="raide" at={P} yaw={B.elmerYaw} cercueil graine="elmer" />
  </>
);
export const ELMER_BOUCHE_Q = { f: 0, action: 'raide' as const, at: P, yaw: B.elmerYaw, ...GABARIT_CERCUEIL };

export const PlanS06: React.FC<{ f: number }> = ({ f }) => {
  const c = camS06(f);
  const coin = f >= COIN;
  return (
    <AbsoluteFill>
      <SceneSepia cam={c} look={LOOK_BOUTIQUE} f={f} ombres={{ shadowSize: 7, shadowCenter: c.target }}>
        <Boutique f={f} cercueilElmer={false} />
        <ElmerExpose f={f} />
        {coin ? null : <Humain f={f - MONTRE} sequence={suiteCM} tenue="croqueMort" at={CM} yaw={B.croqueMort.yaw} graine="cm" />}
      </SceneSepia>
    </AbsoluteFill>
  );
};
