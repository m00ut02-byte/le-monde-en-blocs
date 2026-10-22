import React from 'react';
import { AbsoluteFill } from 'remotion';
import { Cam, camKeys, shake, V3 } from '../../../kit/camera';
import { Joint } from '../../../kit/rig';
import { E, noise } from '../../../../anim/motion';
import { GLISSE_CIBLE, Humain, priseHumain, repereHumain } from '../../../persos/Humain';
import type { Etape, QuiQuand } from '../../../persos/Humain';
import { Boutique, REPERES_OUEST as RO, LOOK_BOUTIQUE } from '../../decors/index';
import { Piece } from '../../objets/index';
import { SHOTS, motDe } from '../../timing';
import { SceneSepia, add, cloche, mul, versLocal, versMonde } from './commun';
import { ELMER_BOUCHE_Q, ElmerExpose } from './S06';

// S07 — « Pour le voir, on glisse une pièce dans sa bouche. »
//   A : la file des curieux de 1910 devant le cercueil (canotiers, robe longue), chacun se hausse pour voir, piétine ;
//      le premier fait un pas et tend sa pièce.
//   B : gros plan sur la bouche d'Elmer : la pièce glisse entre ses lèvres, tintement, éclat ; le curieux frissonne.
//   C : le croque-mort, ravi, se frotte les mains ; derrière lui le curieux rit et recule.

const S = SHOTS.S07;
const m = (q: string) => motDe('L07', q);
const B = RO.boutique;

const GLISSE = m('pièce');
const GLISSE_DEBUT = GLISSE - 22;
const BOUCHE_PLAN = GLISSE - 9;
const FROTTE_PLAN = m('bouche') - 4;
export const S07_INSTANTS = { glisse: GLISSE, bouche: BOUCHE_PLAN, frotte: FROTTE_PLAN };

// ——— le curieux qui glisse la pièce : placé pour que sa cible (GLISSE_CIBLE) tombe sur la vraie bouche d'Elmer ———
const BOUCHE: V3 = repereHumain('bouche', ELMER_BOUCHE_Q as QuiQuand) ?? (B.boucheElmer as unknown as V3);
/** il ne se tient pas pile en face : décalé de 70° (côté sud-est), la caméra du gros plan passe de l'autre côté */
const YAW_C = B.elmerYaw + 180 + 70;
const AT_C: V3 = (() => {
  const p = versMonde([GLISSE_CIBLE[0], 0, GLISSE_CIBLE[2]], [0, 0, 0], YAW_C);
  return [BOUCHE[0] - p[0], 0, BOUCHE[2] - p[2]];
})();
const CIBLE = versLocal(BOUCHE, AT_C, YAW_C);
const suiteC: Etape[] = [
  { de: 0, action: 'faitLaQueue', cote: 1 },
  { de: GLISSE_DEBUT - S.from, action: 'glissePiece', cible: CIBLE, fondu: 4 },
];
const qC = (f: number) => ({ f: f - S.from, sequence: suiteC, at: AT_C, yaw: YAW_C, graine: 'curieux0' });
/** la file derrière lui (curieuse, curieux, curieuse), dans son dos, le long du mur est */
const AVANT: V3 = [Math.sin((YAW_C * Math.PI) / 180), 0, Math.cos((YAW_C * Math.PI) / 180)];
const FILE = [0, 1, 2].map((i) => ({ at: add(AT_C, [-0.15 * (i + 1), 0, 0.9 * (i + 1)]), tenue: (i % 2 ? 'curieux' : 'curieuse') as 'curieux' | 'curieuse', graine: `file${i}` }));

// ——— caméras ———
const D: V3 = [Math.sin((B.elmerYaw * Math.PI) / 180), 0, Math.cos((B.elmerYaw * Math.PI) / 180)];
const PERP: V3 = [D[2], 0, -D[0]];
/** depuis le sud-est (contre le mur est) : Elmer de trois quarts à droite, le curieux de dos qui tend la pièce, la file à gauche */
/** depuis le sud-ouest : Elmer de face à gauche, la file de profil à droite le long du mur est */
const A_A: Cam = { pos: [0.1, 1.68, 1.4], target: [3.1, 1.3, -1.7], fov: 48, bokeh: 2 };
const A_B: Cam = { pos: [0.4, 1.66, 1.0], target: [3.15, 1.32, -1.75], fov: 47, bokeh: 2 };
/** gros plan bouche, recalé sur le vrai Elmer : à 40° de son axe (côté ouest, à l'opposé du curieux : la paroi du cercueil ne masque pas le
 *  visage, la tête du curieux passe à côté), son visage et la main qui glisse la pièce */
const B_A: Cam = { pos: add(BOUCHE, add(add(mul(D, 1.93), mul(PERP, -2.3)), [0, 0.1, 0])), target: add(BOUCHE, [0, -0.12, 0]), fov: 40, bokeh: 3 };
const B_B: Cam = { pos: add(BOUCHE, add(add(mul(D, 1.77), mul(PERP, -2.1)), [0, 0.1, 0])), target: add(BOUCHE, [0, -0.12, 0]), fov: 40, bokeh: 3 };
const CM = B.croqueMortS07.at;
const C_A: Cam = { pos: [CM[0] - 0.9, 1.6, CM[2] + 3.7], target: [CM[0] + 0.55, 1.4, CM[2]], fov: 40, bokeh: 3 };
const C_B: Cam = { pos: [CM[0] - 0.75, 1.6, CM[2] + 3.3], target: [CM[0] + 0.55, 1.45, CM[2]], fov: 40, bokeh: 3 };

export function camS07(f: number): Cam {
  let c: Cam;
  if (f < BOUCHE_PLAN) c = camKeys(f, [[S.from, A_A], [BOUCHE_PLAN, A_B, E.inOut]]);
  else if (f < FROTTE_PLAN) c = shake(camKeys(f, [[BOUCHE_PLAN, B_A], [FROTTE_PLAN, B_B, E.out]]), f, GLISSE, 0.006, 9, 7);
  else c = camKeys(f, [[FROTTE_PLAN, C_A], [S.to + 6, C_B, E.out]]);
  const d: V3 = [0.01 * noise('s07x', f / 21), 0.008 * noise('s07y', f / 26), 0];
  return { ...c, pos: add(c.pos, d) };
}

export const PlanS07: React.FC<{ f: number }> = ({ f }) => {
  const c = camS07(f);
  const q = qC(f);
  const pc = f >= GLISSE_DEBUT ? priseHumain('piece', q) : null;
  const eclat = cloche(GLISSE - 1, GLISSE + 12, f);
  return (
    <AbsoluteFill>
      <SceneSepia cam={c} look={LOOK_BOUTIQUE} f={f} ombres={{ shadowSize: 7, shadowCenter: c.target }}>
        <Boutique f={f} cercueilElmer={false} />
        <ElmerExpose f={f} />
        <Humain {...q} tenue="curieux" />
        {FILE.map((p, i) => (
          <Humain key={i} f={f + i * 23} action="faitLaQueue" cote={-1} tenue={p.tenue} at={p.at} yaw={YAW_C - 20 + (i - 1) * 6} graine={p.graine} />
        ))}
        {f >= BOUCHE_PLAN && f < FROTTE_PLAN ? null : <Humain f={f - FROTTE_PLAN + 6} action={f >= FROTTE_PLAN - 6 ? 'frotteMains' : 'idle'} tenue="croqueMort" at={CM} yaw={B.croqueMortS07.yaw} graine="cm" />}
        {pc ? (
          <Joint at={pc.at} rot={pc.rot}>
            <Piece annee={1911} diametre={0.04} eclat={eclat} />
          </Joint>
        ) : null}
      </SceneSepia>
    </AbsoluteFill>
  );
};
