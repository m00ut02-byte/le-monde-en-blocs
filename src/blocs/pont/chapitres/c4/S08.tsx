import React from 'react';
import { AbsoluteFill } from 'remotion';
import { E, kf } from '../../../../anim/motion';
import { Cam, V3, camKeys } from '../../../kit/camera';
import { Stage } from '../../../kit/Stage';
import { GESTES as G, LUMIERE_MONDO, MondoGuide } from '../../../marque';
import type { MondoGuideProps } from '../../../marque';
import { Humain } from '../../../persos/Humain';
import { REPERES_ARIZONA as RA } from '../../decors/Arizona';
import { EtiquetteGoutte } from '../../habillage/index';
import { H, SHOTS, W, ligne, motDe } from '../../timing';
import { ACHETEUR, GRAINE_ACHETEUR, Monde } from './commun';

// S08 — LE GAG (L08 « Petit problème : il est en plein désert. Pas une goutte d'eau dessous. »)
// Trois temps, deux cadrages :
//   1. serré, d'en dessous, sur l'acheteur penché par-dessus le parapet, main en visière : il cherche l'eau ;
//      sur « il est en plein désert », la caméra s'arrache en arrière d'un seul coup : le pont majestueux… sur du sable ;
//   2. coupe sur « Pas » : sous l'arche centrale, le saguaro, le lézard qui traverse, « 0 GOUTTE » sur « goutte » ;
//   3. sur « dessous » la caméra remonte le long du pont jusqu'à l'acheteur qui se gratte le chapeau (le wah-wah).
// Mondo (moment 3) dit toute la phrase en bas à gauche : il lève les yeux vers l'acheteur, regarde sous le pont la
// lune à plat au-dessus de lui (en visière), puis nous regarde, dépité.

const S = SHOTS.S08;
const L08 = ligne('L08');
const m = (fragment: string) => motDe('L08', fragment);

// ——— les instants (images GLOBALES) ———
/** la caméra s'arrache du parapet… */
const RECUL = m('il') - 4;
/** …et le plan large est en place sur « plein » */
const LARGE = m('plein') - 1;
/** coupe vers l'arche */
const COUPE = m('Pas') - 4;
/** « 0 GOUTTE » se plaque sur le mot */
const GOUTTE = m('goutte');
/** la caméra remonte vers l'acheteur */
const LEVE = m('dessous') - 4;
const LEVE_FIN = LEVE + 14;
/** il se gratte le chapeau (sur le wah-wah de la musique) */
const GRATTE = m('dessous') + 4;
/** Mondo entre par la gauche */
const MONDO = S.from + 5;
/** Mondo nous regarde, dépité */
const DEPITE = m('dessous') + 8;

export const T08 = { recul: RECUL, large: LARGE, coupe: COUPE, goutte: GOUTTE, leve: LEVE, gratte: GRATTE, mondo: MONDO, depite: DEPITE };

// ——— les caméras ———
const TETE: V3 = [ACHETEUR[0], 7.5, ACHETEUR[2] + 0.5];
const SERRE0: Cam = { pos: [-1.5, 6.15, 7.6], target: [0.55, 7.05, 2.2], fov: 36 };
const SERRE1: Cam = { pos: [-1.2, 6.2, 7.1], target: [0.55, 7.05, 2.2], fov: 36 };
const LARGE0: Cam = RA.cameras.s08Large;
const LARGE1: Cam = { pos: [-22.8, 1.6, 20.2], target: [0, 4.0, 0], fov: 52 };
const ARCHE0: Cam = RA.cameras.s08Arche;
const ARCHE1: Cam = { pos: [3.5, 1.5, 13.2], target: [0.5, 2.3, 0], fov: 40 };
const HAUT0: Cam = { pos: [2.7, 3.0, 10.6], target: [0.7, 6.85, 1.9], fov: 40 };
const HAUT1: Cam = { pos: [2.5, 3.1, 10.0], target: [0.7, 6.9, 1.9], fov: 40 };

export const camS08 = (f: number): Cam =>
  f < COUPE
    ? camKeys(f, [[S.from, SERRE0], [RECUL, SERRE1, E.linear], [LARGE, LARGE0, E.inOut], [COUPE, LARGE1, E.linear]])
    : camKeys(f, [[COUPE, ARCHE0], [LEVE, ARCHE1, E.linear], [LEVE_FIN, HAUT0, E.inOut], [S.to + 12, HAUT1, E.linear]]);

// ——— l'acheteur ———
const propsAcheteur = (f: number) => ({
  f: f - S.from + 4,
  action: 'regardeParapet' as const,
  cles: { penche: 6, cherche: 16, releve: LEVE - S.from - 4, gratte: GRATTE - S.from + 4 },
  at: ACHETEUR,
  yaw: 0,
  graine: GRAINE_ACHETEUR,
});

// ——— Mondo ———
const SOUS_ARCHE: V3 = [1.2, 1.0, 1.5];
const propsMondo = (f: number): MondoGuideProps => ({
  f,
  cam: camS08,
  depuis: f < COUPE ? S.from : COUPE,
  retard: 0.5,
  ecran: { x: 205, y: 1020, largeur: 215, distance: 3 },
  voix: L08,
  lumiere: LUMIERE_MONDO.desert,
  ombre: false,
  gestes: [
    G.surgir({ a: MONDO, coucou: false, de: [-1.9, -0.2, 0] }),
    G.regarder({ debut: m('problème') + 2, fin: RECUL + 2, vers: TETE }),
    G.exprimer({ debut: LARGE - 2, fin: COUPE, expression: 'inquiet' }),
    G.pencher({ debut: COUPE + 1, fin: DEPITE - 6, vers: SOUS_ARCHE, angle: 20, expression: 'curieux' }),
    G.hausser({ a: COUPE + 1, fin: DEPITE - 6, expression: null }),
    G.exprimer({ debut: DEPITE, fin: S.to + 12, expression: 'triste', regard: [0, 0] }),
  ],
});

export const PlanS08: React.FC<{ f: number }> = ({ f }) => {
  const cam = camS08(f);
  // le lézard : il approche pendant le plan large, traverse devant le cactus après la coupe
  const lezard = f < COUPE ? kf(f, [[S.from, 0.08], [COUPE, 0.3, E.linear]]) : kf(f, [[COUPE, 0.47], [LEVE + 8, 0.8, E.linear]]);
  return (
    <AbsoluteFill style={{ background: '#bcd8f4' }}>
      <Stage width={W} height={H} cam={cam} look={RA.look('jour', cam)} frame={f} {...RA.ombres(cam)}>
        <Monde f={f} lezard={lezard} lezardEch={f < COUPE ? 4 : 3} restes />
        <Humain {...propsAcheteur(f)} tenue="acheteur" />
        <MondoGuide {...propsMondo(f)} />
      </Stage>
      <EtiquetteGoutte f={f} x={498} y={500} debut={GOUTTE - 5} fin={S.to - 5} />
    </AbsoluteFill>
  );
};
