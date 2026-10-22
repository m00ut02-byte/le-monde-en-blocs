import React from 'react';
import { AbsoluteFill } from 'remotion';
import { Stage } from '../../../kit/Stage';
import type { Cam, V3 } from '../../../kit/camera';
import { E, kf } from '../../../../anim/motion';
import { GESTES as G, LUMIERE_MONDO, MondoGuide } from '../../../marque';
import type { MondoGuideProps } from '../../../marque';
import { Canyon, REPERES_CANYON as RC } from '../../decors/index';
import { H, SHOTS, W, motDe } from '../../timing';
import { add, mix3, vie } from './commun';
import { camS07 } from './S07';

// S08 — L08 « Alors les ingénieurs ont une idée : le construire… en blocs. »
// On repart du monolithe gris (l'hypothèse oubliée) ; la caméra monte vers la vue plus haute (s08) pendant
// « Alors les ingénieurs ont une idée » ; sur « construire… » le monolithe se redécoupe en damier de colonnes de
// hauteurs différentes, de gauche à droite (rafale de « clac »), complet juste après « blocs ».
// Mondo (moment 2) surgit en bas à droite et fait un clin d'œil complice sur « blocs » (lui aussi est en blocs).

const S = SHOTS.S08;
const BL = motDe('L08', 'blocs');
/** durée de la rafale de clacs jusqu'au « tonk » de clôture (sons.json : blocs_clac_rafale, tonk à 1,25 s) */
const RAFALE = 38;
export const S08_INSTANTS = {
  monte1: motDe('L08', 'idée'),
  mondo: motDe('L08', 'idée') + 2,
  /** le damier est complet (le « tonk ») */
  complet: BL + 6,
  decoupe0: BL + 6 - RAFALE,
  clin: BL,
};
const I = S08_INSTANTS;
const PROGRES = 0.55;

export const monolitheS08 = (f: number) => kf(f, [[I.decoupe0, 1], [I.complet, 0, E.inOut]]);

const C8 = RC.cameras.s08;
export const camS08 = (f: number): Cam => {
  const debut = camS07(S.from - 1);
  const u = kf(f, [[S.from, 0], [I.monte1, 1, E.inOut]]);
  const recul = kf(f, [[I.monte1, 0], [S.to, 1, E.inOut]]);
  const fin: V3 = add(C8.pos, [-4 * recul, 6 * recul, 14 * recul]);
  return { pos: add(mix3(debut.pos, fin, u), vie('s08', f, 0.5, 40)), target: mix3(debut.target, C8.target, u), fov: 50 };
};

const propsMondo = (f: number): MondoGuideProps => ({
  f,
  cam: camS08,
  depuis: S.from,
  ecran: { x: 860, y: 1030, largeur: 220, tailleMax: 3 },
  lumiere: LUMIERE_MONDO.desert,
  ombre: false,
  expression: 'curieux',
  gestes: [
    G.surgir({ a: I.mondo, de: [0, -1.3, 0], coucou: false, expression: 'curieux' }),
    G.regarder({ debut: I.mondo + 8, fin: I.clin - 3, vers: [0, 120, 100] }),
    G.clin({ a: I.clin, duree: 12 }),
    G.rebondir({ a: I.complet + 1, force: 0.6, surprise: 2, joie: 30 }),
  ],
});

export const PlanS08: React.FC<{ f: number }> = ({ f }) => {
  const cam = camS08(f);
  const o = RC.ombres(cam);
  return (
    <AbsoluteFill>
      <Stage width={W} height={H} cam={cam} look={RC.look('chaleur', cam)} frame={f} shadowSize={o.shadowSize} shadowCenter={o.shadowCenter}>
        <Canyon f={f} assechement={1} barrage={{ monolithe: monolitheS08(f), progres: PROGRES }} />
        {f >= I.mondo - 8 ? <MondoGuide {...propsMondo(f)} /> : null}
      </Stage>
    </AbsoluteFill>
  );
};
