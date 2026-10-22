import React from 'react';
import { AbsoluteFill } from 'remotion';
import { Stage } from '../../../kit/Stage';
import type { Cam, V3 } from '../../../kit/camera';
import { E, kf, noise } from '../../../../anim/motion';
import { GESTES as G, LUMIERE_MONDO, MondoGuide } from '../../../marque';
import type { MondoGuideProps } from '../../../marque';
import { CERCLE_S07, FondMarin, LOOK_MER_GEANT, REPERES_FOND } from '../../decors/index';
import { EtiquetteGeante } from '../../habillage/index';
import { H, SHOTS, W, motDe } from '../../timing';
import { Plongeur, add, mix3 } from './commun';

// S07 — L07 « À notre échelle, c'est comme creuser un cercle de 30 mètres… à la nage. »
// Le cercle à l'échelle humaine (×15 = 30 m) : on part près du plongeur posé au bord, puis grue qui monte et recule
// jusqu'à la vue géante (caméra s07) sur « cercle de 30 » ; le plongeur, minuscule, reste bouche bée puis soupire,
// découragé. « 30 M » tombe sur « 30 ». Mondo (moment 2) surgit à droite, bouche bée, la lune sur la tête.

const S = SHOTS.S07;
export const S07_INSTANTS = {
  grue0: motDe('L07', 'comme') - 4,
  grue1: motDe('L07', '30') + 4,
  bee: motDe('L07', 'creuser'),
  soupir: motDe('L07', 'nage') - 6,
  etiquette: motDe('L07', '30') - 5,
  mondo: motDe('L07', 'cercle') - 4,
  tete: motDe('L07', '30') + 2,
};
const I = S07_INSTANTS;
const PL = REPERES_FOND.plongeurS07;
// (le `fov` du kit est vertical) : près du plongeur, puis tout le cercle de 300 vu de haut
const PRES: Cam = { pos: [22, 15, 224], target: [0, 9, 165], fov: 50 };
const LOIN: Cam = { pos: [8, 130, 290], target: [3, 0, 125], fov: 72 };

export const camS07 = (f: number): Cam => {
  const u = kf(f, [[S.from, 0], [I.grue0, 0.08, E.inOut], [I.grue1, 1, E.inOut], [S.to, 1.04]]);
  const vie: V3 = [0.3 * noise('s7x', f / 40), 0.25 * noise('s7y', f / 44), 0.3 * noise('s7z', f / 42)];
  return { pos: add(mix3(PRES.pos, LOIN.pos, u), vie), target: mix3(PRES.target, LOIN.target, u), fov: PRES.fov + (LOIN.fov - PRES.fov) * u };
};

const propsMondo = (f: number): MondoGuideProps => ({
  f,
  cam: camS07,
  depuis: S.from,
  ecran: { x: 820, y: 930, largeur: 240, tailleMax: 6 },
  lumiere: LUMIERE_MONDO.desert,
  ombre: false,
  expression: 'surpris',
  parole: f >= I.tete ? 3 : undefined,
  gestes: [
    G.surgir({ a: I.mondo, de: [0, -1.4, 0] }),
    G.sursauter({ a: I.tete - 3, force: 0.8, expression: 'choque' }),
    G.hausser({ a: I.tete, fin: S.to + 20, expression: 'choque' }),
  ],
});

export const PlanS07: React.FC<{ f: number }> = ({ f }) => {
  const cam = camS07(f);
  return (
    <AbsoluteFill>
      <Stage width={W} height={H} cam={cam} look={LOOK_MER_GEANT} shadowSize={REPERES_FOND.ombres.s07} shadowCenter={[0, 0, 110]} frame={f}>
        <FondMarin f={f} cercles={[CERCLE_S07]} />
        <Plongeur at={PL} yaw={152} f={f - S.from} action="decourage" tenue="plongeur" variante="0" cles={{ bee: I.bee - S.from, soupir: I.soupir - S.from }} graine="geant" />
        <MondoGuide {...propsMondo(f)} />
      </Stage>
      <EtiquetteGeante f={f} debut={I.etiquette} y={520} px={18} />
    </AbsoluteFill>
  );
};
