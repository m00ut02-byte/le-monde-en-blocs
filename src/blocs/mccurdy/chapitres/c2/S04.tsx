import React from 'react';
import { AbsoluteFill } from 'remotion';
import { Cam, camKeys, shake, V3 } from '../../../kit/camera';
import { Joint } from '../../../kit/rig';
import { E, noise } from '../../../../anim/motion';
import { Humain, priseHumain } from '../../../persos/Humain';
import type { Etape } from '../../../persos/Humain';
import { GESTES as G, LUMIERE_MONDO, MondoGuide, poseMondoGuide } from '../../../marque';
import type { MondoGuideProps } from '../../../marque';
import { Ouest, REPERES_OUEST as RO, LOOK_SEPIA_COUCHANT } from '../../decors/index';
import { TrainVapeur, Revolver, Lanterne } from '../../objets/index';
import { TamponAnnee, TEXTES } from '../../habillage/index';
import { SHOTS, motDe } from '../../timing';
import { CalqueMondo, SceneSepia, add, lisse } from './commun';

// S04 — « 1911, Oklahoma. Elmer McCurdy braque un train. »
//   A (ouverture, ≈ 1,6 s) : la prairie au couchant en contre-jour, le train arrêté et son panache ; Mondo surgit du
//      bord gauche avec sa petite lanterne (« remontons le temps »), la tend vers le train, cligne de l'œil et s'en va.
//      Tampon « 1911 ». Le train est petit : ce plan enchaîne vite sur B.
//   B : trois quarts sud-ouest sur la porte du wagon, Elmer GRAND : il arrive en fanfaron, monte dans le wagon et lève
//      le revolver au ciel sur « braque », crie de joie.

const S = SHOTS.S04;
const m = (q: string) => motDe('L04', q);

/** coupe A → B : avant « Elmer » */
const COUPE = m('Elmer') - 15;
/** Elmer : 18 images de marche fanfaronne, puis il monte ; revolver au ciel sur « braque » */
const MARCHE = 18;
const MONTE = COUPE + MARCHE;
const CLES_MONTE = { pas: 5, monte: 17, leve: m('braque') - MONTE, crie: m('braque') - MONTE + 6 };
const LEVE = MONTE + CLES_MONTE.leve;
/** Mondo */
const SURGIT = S.from + 8;
const POINTE = m('Oklahoma') - 6;
const CLIN = m('Oklahoma') + 6;
const PART = COUPE - 13;
const TAMPON = m('1911') - 5;
export const S04_INSTANTS = { coupe: COUPE, monte: MONTE, leve: LEVE, surgit: SURGIT, tampon: TAMPON, part: PART };

// ——— caméras ———
/** le long du train, au ras de la loco, vers l'ouest : contre-jour, panache doré (les poteaux filent à droite) */
const LARGE_A: Cam = { pos: [27, 1.35, -2.5], target: [8, 3.4, 1.2], fov: 52 };
const LARGE_B: Cam = { pos: [25.2, 1.45, -2.45], target: [7, 3.2, 1.3], fov: 50 };
/** contre le flanc du wagon, à l'ouest de la porte : Elmer arrive de trois quarts face, puis de profil en montant */
const PORTE_A: Cam = { pos: [-4.2, 1.6, 2.45], target: [0.05, 1.6, 2.45], fov: 44, bokeh: 1.2 };
const PORTE_B: Cam = { pos: [-5.3, 1.95, 2.5], target: [0.05, 2.55, 2.0], fov: 46, bokeh: 1.2 };

export function camS04(f: number): Cam {
  let c: Cam;
  if (f < COUPE) c = camKeys(f, [[S.from, LARGE_A], [COUPE, LARGE_B, E.out]]);
  else c = shake(camKeys(f, [[COUPE, PORTE_A], [MONTE + 4, PORTE_A], [LEVE - 2, PORTE_B, E.inOut], [S.to, { ...PORTE_B, pos: add(PORTE_B.pos, [0.3, 0, 0]) }, E.linear]]), f, LEVE, 0.025, 8, 8);
  const d: V3 = [0.015 * noise('s04x', f / 21), 0.012 * noise('s04y', f / 25), 0];
  return { ...c, pos: add(c.pos, d) };
}

// ——— Elmer ———
const YAW = 180;
const DEPART: V3 = [RO.elmer.devantPorte[0], 0, RO.elmer.devantPorte[2] + 0.029 * MARCHE * 1.0];
const suite: Etape[] = [
  { de: 0, action: 'marcheFanfaron' },
  { de: MARCHE, action: 'monteWagon', cles: CLES_MONTE, cote: 1, fondu: 3 },
];
const qElmer = (f: number) => ({ f: f - COUPE, sequence: suite, at: DEPART, yaw: YAW, graine: 'elmer' });

// ——— Mondo (hors filtre sépia) ———
const propsMondo = (f: number): MondoGuideProps => ({
  f,
  cam: camS04,
  depuis: S.from,
  ecran: { x: 250 - 520 * lisse(PART + 3, COUPE - 1, f), y: 760, largeur: 270, taille: 0.75 },
  lumiere: LUMIERE_MONDO.soir,
  ombre: false,
  expression: 'joie',
  gestes: [
    G.surgir({ a: SURGIT, de: [-1.6, 0.15, 0], coucou: false }),
    G.pointer({ a: POINTE, fin: PART - 4, cible: [6, 2.5, 0], grossit: 1.15 }),
    G.clin({ a: CLIN }),
    G.demiTour({ a: PART, angle: -60 }),
  ],
});

export const PlanS04: React.FC<{ f: number }> = ({ f }) => {
  const c = camS04(f);
  const large = f < COUPE;
  const q = qElmer(f);
  const rv = large ? null : priseHumain('revolver', q);
  const pm = large ? poseMondoGuide(propsMondo(f)) : null;
  return (
    <AbsoluteFill>
      <SceneSepia cam={c} look={LOOK_SEPIA_COUCHANT} f={f}>
        <Ouest f={f} />
        <TrainVapeur f={f} porte={large ? 0 : lisse(COUPE - 4, MONTE + 4, f)} />
        {large ? null : <Humain {...q} tenue="elmer" etat="vivant" />}
        {rv ? (
          <Joint at={rv.at} rot={rv.rot}>
            <Revolver rotation={[-90, 0, 0]} chien={lisse(LEVE - 2, LEVE, f)} />
          </Joint>
        ) : null}
      </SceneSepia>
      {pm && pm.visible ? (
        <CalqueMondo cam={c}>
          <MondoGuide {...propsMondo(f)} />
          <Lanterne position={add(pm.lune, [0, -0.02, 0])} echelle={2.2} f={f} />
        </CalqueMondo>
      ) : null}
      <TamponAnnee f={f} debut={TAMPON} fin={COUPE - 2} texte={TEXTES.annees.S04} x={760} y={560} />
    </AbsoluteFill>
  );
};
