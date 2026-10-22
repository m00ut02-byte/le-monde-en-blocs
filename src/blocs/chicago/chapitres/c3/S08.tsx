import React from 'react';
import { AbsoluteFill } from 'remotion';
import { E, bump, kf } from '../../../../anim/motion';
import { camKeys, shake } from '../../../kit/camera';
import type { Cam, V3 } from '../../../kit/camera';
import { Stage } from '../../../kit/Stage';
import { BARRE_CRAN, Humain, SIFFLE_CLES, placeBarre, progresBarre, tourBarre } from '../../../persos/Humain';
import type { Etape } from '../../../persos/humain/ouvrier';
import { Silhouette } from '../../../persos/Silhouettes';
import { Calage, LotVerins, PRISE_BARRE } from '../../objets/index';
import type { ItemVerin } from '../../objets/index';
import { CompteurOuvriers } from '../../habillage/index';
import { H, SHOTS, W, ligne, motDe } from '../../timing';
import { BASE, ChutePoussiere, Dessous, LOOK_DESSOUS, X_RANGEE, Z_RANGEE, flotte, yPoutre } from './decor';

// S08 — « Au coup de sifflet, 600 ouvriers donnent un tour de vis… tous en même temps. »
// Le contremaître (melon, moustache) au premier plan siffle sur « sifflet » ; la caméra recule et découvre la rangée :
// 8 ouvriers complets puis des silhouettes qui se perdent dans la pénombre, chacun à son vérin. Sur « tour », TOUS
// poussent leur barre du même geste (le gag : seuls les visages et les regards diffèrent) et l'immeuble monte d'un
// cran (poussière, petit tassement) ; sur « tous en même temps », trois crans de plus, en rythme.

const S8 = SHOTS.S08;
const SIFFLET = motDe('L08', 'sifflet');
const TOUR = motDe('L08', 'tour');
const TOUS = motDe('L08', 'tous');
/** crans en rythme sur « tous en même temps » : de « tous » à la fin de la phrase */
const RYTHME = Math.max(11, Math.round((ligne('L08').to - TOUS) / 2));
/** les à-coups (image où la barre part), tous ensemble */
export const CRANS = [TOUR, TOUS, TOUS + RYTHME, TOUS + 2 * RYTHME].filter((c) => c + 5 < S8.to);
/** montée de l'immeuble par cran (m) */
const CRAN_M = 0.05;

type Cran = { de: number; fondu: number; cles: { arme: number; pousse: number; fin: number; retour: number } };
const ETAPES: Cran[] = CRANS.map((c, k) =>
  k === 0 ? { de: c - 20, fondu: 8, cles: { arme: 10, pousse: 20, fin: 31, retour: 40 } } : { de: c - 6, fondu: 5, cles: { arme: 1, pousse: 6, fin: 11, retour: 17 } },
);
/** fin de chaque poussée (image globale) : le tassement */
export const FINS = ETAPES.map((e) => e.de + e.cles.fin);

/** levée de l'immeuble depuis le début du plan (m) */
export function leveeS08(f: number): number {
  let l = 0;
  ETAPES.forEach((e, k) => {
    l += CRAN_M * (progresBarre(f - e.de, e.cles) - 0.14 * bump(f, FINS[k], FINS[k] + 9));
  });
  return l;
}
/** angle dont la barre a tourné dans le cran en cours (elle revient en arrière, cliquet, entre deux crans) */
function angleBarre(f: number): number {
  let k = 0;
  while (k + 1 < ETAPES.length && f >= ETAPES[k + 1].de) k++;
  const e = ETAPES[k], l = f - e.de;
  const a = tourBarre(l, e.cles, 1);
  return k > 0 && l < e.fondu ? BARRE_CRAN + (a - BARRE_CRAN) * E.inOut(Math.max(0, l / e.fondu)) : a;
}
const TOUR0 = (262 * Math.PI) / 180;
const S0 = 0;
const sortieS08 = (f: number) => S0 + leveeS08(f) / 0.6;
/** hauteur de la barre au-dessus du sol de l'ouvrier, au milieu du cran k */
const appui = (k: number) => BASE + PRISE_BARRE.y0 + 0.6 * S0 + CRAN_M * (k + 0.5);

const sequence: Etape[] = ETAPES.map((e, k) => ({ de: e.de, action: 'pousseBarre', fondu: e.fondu, cles: e.cles, cote: 1, appuiY: appui(k) }));

/** les 8 ouvriers complets : vérins de façade 1 à 8 ; petits écarts de regard au repos */
const OUVRIERS = [
  { i: 1, v: '2', tourne: 0 },
  { i: 2, v: '0', tourne: 28 },
  { i: 3, v: '3', tourne: 0 },
  { i: 4, v: '1', tourne: -14 },
  { i: 5, v: '0', tourne: 0 },
  { i: 6, v: '2', tourne: 32 },
  { i: 7, v: '1', tourne: 0 },
  { i: 8, v: '3', tourne: 12 },
];
const SILHOUETTES = Array.from({ length: 11 }, (_, k) => 9 + k);
const CONTREMAITRE: V3 = [1.3, 0, 2.3];

/** coupe franche : du contremaître (gros plan, le sifflet) à la rangée vue de haut (« 600 ouvriers… ») */
export const COUPE_B = motDe('L08', '600') - 3;
const k0: Cam = { pos: [4.38, 2.28, 3.62], target: [-4.6, -0.77, 0.05], fov: 40 };
const k0b: Cam = { pos: [4.1, 2.22, 3.52], target: [-4.6, -0.8, 0.05], fov: 39 };
const p0: Cam = { pos: [8.6, 4.2, 2.8], target: [-3.0, -0.3, 0.4], fov: 40 };
const p1: Cam = { pos: [8.0, 3.9, 2.75], target: [-3.2, -0.3, 0.4], fov: 39 };
function camS08(f: number): Cam {
  let c = f < COUPE_B ? camKeys(f, [[S8.from, k0], [COUPE_B, k0b, E.linear]]) : camKeys(f, [[COUPE_B, p0], [S8.to, p1, E.inOut]]);
  const dx = 0.02 * flotte(81, f / 38), dy = 0.015 * flotte(82, f / 31);
  c = { ...c, pos: [c.pos[0] + dx, c.pos[1] + dy, c.pos[2]] };
  for (const cr of CRANS) c = shake(c, f, cr + 2, 0.012);
  return c;
}

const RESERVE: ItemVerin[] = [
  { at: [2.3, 0, 1.9], lacet: 0.5, tour: 0.4, sortie: 0, barre: false },
  { at: [2.75, 0, 2.45], lacet: -0.2, tour: 1.3, sortie: 0.15, barre: false },
];
const LANTERNES: V3[] = [[3.9, 0, 1.45], [-3.1, 0, 1.1], [-9.4, 0, 1.1], [-15.7, 0, 1.05], [-24, 0, 1.0]];

export const PlanS08: React.FC<{ f: number }> = ({ f }) => {
  const cam = camS08(f);
  const sortie = sortieS08(f);
  const a = angleBarre(f);
  const tour = (i: number) => (i >= 1 && i <= 19 ? TOUR0 + a : 4.3 + ((i * 0.73) % 1.4));
  const instants = CRANS.map((c) => c - S8.from);
  return (
    <AbsoluteFill>
      <Stage width={W} height={H} cam={cam} look={LOOK_DESSOUS} frame={f} shadowSize={13} shadowCenter={[-1, 0.8, 0.5]}>
        <Dessous f={f} sortie={sortie} tour={tour} plancher="etroit" lanternes={LANTERNES} />
        <LotVerins items={RESERVE} />
        <Calage position={[3.2, 0, 2.0]} hauteur={0.6} largeur={0.85} pieces={3} lacet={25} max={4} graine={9} />
        <ChutePoussiere f={f} crans={CRANS.map((c) => c + 2)} y={yPoutre(sortie)} de={-12} a={3.4} />
        {OUVRIERS.map((o) => {
          const pl = placeBarre([X_RANGEE(o.i), 0, Z_RANGEE], TOUR0, 1);
          return <Humain key={o.i} f={f} sequence={sequence} tenue="ouvrier1860" variante={o.v} at={pl.at} yaw={pl.yaw} tourne={o.tourne} graine={`s8o${o.i}`} />;
        })}
        {SILHOUETTES.map((i) => {
          const pl = placeBarre([X_RANGEE(i), 0, Z_RANGEE], TOUR0, 1);
          return <Silhouette key={i} f={f - S8.from} type="haleur" at={pl.at} yaw={pl.yaw} instants={instants} graine={`s8s${i}`} contreJour={0.35} cote={0} />;
        })}
        <Humain
          f={f}
          sequence={[{ de: SIFFLET - SIFFLE_CLES.siffle, action: 'siffle', cles: SIFFLE_CLES }]}
          tenue="contremaitre"
          at={CONTREMAITRE}
          yaw={72}
          tourne={-6}
          graine="s8cm"
        />
      </Stage>
      <CompteurOuvriers f={f} debut={COUPE_B} fin={motDe('L08', 'ouvriers') + 2} mentionDebut={motDe('L08', 'ouvriers')} x={700} />
    </AbsoluteFill>
  );
};
