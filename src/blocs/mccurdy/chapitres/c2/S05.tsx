import React from 'react';
import { AbsoluteFill } from 'remotion';
import { Cam, camKeys, shake, V3 } from '../../../kit/camera';
import { Joint } from '../../../kit/rig';
import { E, noise } from '../../../../anim/motion';
import { Humain, priseHumain } from '../../../persos/Humain';
import { Ouest, REPERES_OUEST as RO, LOOK_SEPIA_COUCHANT, LOOK_GRANGE } from '../../decors/index';
import { TrainVapeur, SacButin, Cruche, REPERE_SAC, CRUCHE } from '../../objets/index';
import { Compteur46 } from '../../habillage/index';
import { SHOTS, motDe } from '../../timing';
import { SceneSepia, add, cloche, lisse, mul, sat } from './commun';

// S05 — « Butin : 46 dollars et deux cruches de whisky. La police l'abat. »
//   A : plan rapproché sur la porte du wagon : Elmer ressort, une cruche sous chaque bras, soupèse son petit sac,
//      soupire, épaules qui tombent ; compteur « 46 $ ».
//   B : la grange au crépuscule, lanternes des shérifs, trois shérifs de dos qui avancent.
//   C : sur « l'abat », la grange DE LOIN : un éclair bref à la porte (6 images), les corbeaux s'envolent. Rien de montré.

const S = SHOTS.S05;
const m = (q: string) => motDe('L05', q);

const DECU = S.from + 2;
const GRANGE = m('police') - 22;
const LOIN = m("l'abat") - 4;
const ECLAIR = m("l'abat");
const ENVOL = ECLAIR + 1;
const CRUCHES = m('cruches');
export const S05_INSTANTS = { decu: DECU, grange: GRANGE, loin: LOIN, eclair: ECLAIR, envol: ENVOL, cruches: CRUCHES, compteur: m('46') - 4, compteurFin: m('dollars') + 2 };

// ——— caméras ———
const W_A: Cam = { pos: [1.45, 1.4, 7.0], target: [0.3, 1.2, 2.9], fov: 40, bokeh: 1.6 };
const W_B: Cam = { pos: [1.3, 1.4, 6.4], target: [0.3, 1.22, 2.9], fov: 40, bokeh: 1.6 };
const G_A: Cam = { ...RO.cameras.s05Grange };
const G_B: Cam = { ...RO.cameras.s05Grange, pos: add(RO.cameras.s05Grange.pos, [0.4, 0, -2.2]) };
const L_A: Cam = { ...RO.cameras.s05Loin };
const L_B: Cam = { ...RO.cameras.s05Loin, pos: add(RO.cameras.s05Loin.pos, [0, 0.1, -0.8]) };

export function camS05(f: number): Cam {
  let c: Cam;
  if (f < GRANGE) c = shake(camKeys(f, [[S.from, W_A], [GRANGE, W_B, E.inOut]]), f, CRUCHES, 0.012, 9, 6);
  else if (f < LOIN) c = camKeys(f, [[GRANGE, G_A], [LOIN, G_B, E.linear]]);
  else c = shake(camKeys(f, [[LOIN, L_A], [S.to, L_B, E.linear]]), f, ECLAIR, 0.05, 10, 6);
  const d: V3 = [0.012 * noise('s05x', f / 19), 0.01 * noise('s05y', f / 23), 0];
  return { ...c, pos: add(c.pos, d) };
}

const qDecu = (f: number) => ({ f: f - DECU, action: 'ressortDecu' as const, at: RO.elmer.ressortie, yaw: 12, graine: 'elmer' });
/** un accessoire tenu : la prise donne le point et l'orientation, l'objet est décalé de sa propre prise */
const Tenu: React.FC<{ p: { at: V3; rot: V3 } | null; decale: V3; children: React.ReactNode }> = ({ p, decale, children }) =>
  p ? (
    <Joint at={p.at} rot={p.rot}>
      <Joint at={mul(decale, -1)}>{children}</Joint>
    </Joint>
  ) : null;

export const PlanS05: React.FC<{ f: number }> = ({ f }) => {
  const c = camS05(f);
  if (f < GRANGE) {
    const q = qDecu(f);
    const sac = priseHumain('sac', q), cg = priseHumain('crucheG', q), cd = priseHumain('crucheD', q);
    const mi: V3 = [0, CRUCHE.hauteur / 2, 0];
    return (
      <AbsoluteFill>
        <SceneSepia cam={c} look={LOOK_SEPIA_COUCHANT} f={f}>
          <Ouest f={f} />
          <TrainVapeur f={f} porte={1} />
          <Humain {...q} tenue="elmer" etat="vivant" />
          <Tenu p={sac} decale={REPERE_SAC.prise}>
            <SacButin f={f} />
          </Tenu>
          <Tenu p={cg} decale={mi}>
            <Cruche />
          </Tenu>
          <Tenu p={cd} decale={mi}>
            <Cruche rotation={[0, 180, 0]} />
          </Tenu>
        </SceneSepia>
        <Compteur46 f={f} debut={S05_INSTANTS.compteur} fin={S05_INSTANTS.compteurFin} sortie={GRANGE - 3} x={540} y={330} />
      </AbsoluteFill>
    );
  }
  const g = RO.grange;
  const loin = f >= LOIN;
  const eclair = cloche(ECLAIR - 3, ECLAIR + 4, f);
  return (
    <AbsoluteFill>
      <SceneSepia cam={c} look={LOOK_GRANGE} f={f}>
        <Ouest f={f} eclair={eclair} envol={sat((f - ENVOL) / 28)} />
        {g.sherifs.map((p, i) => {
          // les shérifs (de dos) marchent vers la grange, chacun décalé d'un temps
          return <Humain key={i} f={f - GRANGE + i * 9} action="marche" tenue="curieux" at={p} yaw={g.sherifsYaw + (i - 1) * 8} graine={`sherif${i}`} />;
        })}
      </SceneSepia>
      {/* l'éclair de la porte voile aussi l'image un instant */}
      <AbsoluteFill style={{ background: '#fff2c8', opacity: 0.18 * eclair * lisse(LOIN - 1, LOIN, f), mixBlendMode: 'screen' }} />
    </AbsoluteFill>
  );
};
