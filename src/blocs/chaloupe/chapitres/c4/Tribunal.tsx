import React from 'react';
import { AbsoluteFill } from 'remotion';
import { Stage } from '../../../kit/Stage';
import type { Cam } from '../../../kit/camera';
import { camKeys, shake } from '../../../kit/camera';
import { E } from '../../../../anim/motion';
import { CAMERAS_TRIBUNAL as CT, IMPACT_MARTEAU, LOOK_TRIBUNAL, OMBRES_TRIBUNAL, Tribunal } from '../../decors/index';
import { CAMERA_TIRAGE_FIN, ChapeauTirage, LOOK_TIRAGE, OMBRES_TIRAGE } from '../../objets/index';
import { H, SHOTS, W, motDe } from '../../timing';
import { clamp01, vivante } from './commun';
import { DESIGNE_DEBUT, Salle } from './Salle';

// S11 — L11 « À Philadelphie, les rescapés réclament justice. Holmes est le seul marin qu'on retrouve. Le seul jugé. »
//   a) ensemble depuis le fond, au-dessus du public : les rescapés désignent Holmes ; lente avancée.
//   b) contrechamp côté juge : Holmes seul au banc, tête basse, bonnet entre les mains ; il relève la tête sur « Le seul jugé ».
// S12 — L12 « Verdict : 6 mois de prison. Le juge ajoute qu'il aurait fallu… tirer au sort. »
//   a) le juge en contre-plongée ; b) gros plan du marteau qui tombe sur « mois » ; c) retour sur le juge qui parle ;
//   d) insert imaginaire sur « tirer au sort » : la main pioche un papier plié dans un chapeau.

const S11 = SHOTS.S11;
const S12 = SHOTS.S12;
/** coupe S11a → S11b, juste avant « Holmes » */
export const S11_ACCUSE = motDe('L11', 'Holmes') - 4;
/** le marteau frappe sur « mois » (coup = IMPACT_MARTEAU) */
export const S12_IMPACT = motDe('L12', 'mois');
const COUP_DUREE = 30;
const COUP_DEBUT = S12_IMPACT - Math.round(IMPACT_MARTEAU * COUP_DUREE);
/** coupes de S12 : gros plan du marteau, retour au juge, insert du tirage */
export const S12_MARTEAU = COUP_DEBUT - 1;
export const S12_JUGE2 = motDe('L12', 'Le') - 3;
export const S12_TIRAGE = motDe('L12', 'tirer') - 6;
/** la main tient le papier tourné vers nous sur « sort » */
export const S12_PIOCHE = S12_TIRAGE;
const PIOCHE_FIN = SHOTS.S12.to - 2;

/** contrechamp sur Holmes recalé sur le vrai personnage (assis, 1,06) : visage vers y ≈ 820 px */
const ACCUSE: Cam = { pos: [-1.25, 1.7, -3.9], target: [0.05, 1.5, 0.4], fov: 50, bokeh: 1.2 };
const ACCUSE_FIN: Cam = { ...ACCUSE, pos: [-1.1, 1.68, -3.5], fov: 47 };
/** ensemble : depuis le coin du juge, Holmes de face dans son box, les jurés à droite, les rescapés qui le désignent derrière */
/** départ : les jurés dans leur box (« À Philadelphie »), puis panoramique vers l'accusé et le public */
const JURES: Cam = { pos: [-3.7, 3.0, -5.2], target: [3.6, 1.4, -1.9], fov: 50, bokeh: 0.5 };
const ENSEMBLE: Cam = { pos: [-4.1, 3.3, -5.3], target: [0.7, 1.15, 1.9], fov: 50, bokeh: 0.5 };
const ENSEMBLE_FIN: Cam = { pos: [-3.5, 2.95, -4.5], target: [0.6, 1.2, 1.7], fov: 47, bokeh: 0.6 };

/** insert du tirage : cadre basculé (roulis) et plus bas, la main entre par le coin au lieu d'une colonne noire plein haut */
const TIRAGE: Cam = { ...CAMERA_TIRAGE_FIN, pos: [0.3, 0.5, 0.9], target: [0, 0.36, 0], fov: 46, roll: -32 };
const TIRAGE_FIN: Cam = { ...TIRAGE, pos: [0.26, 0.47, 0.8] };
/** le juge : exposition baissée et chandelles réduites (son visage était brûlé) */
const LOOK_JUGE = { ...LOOK_TRIBUNAL, exposure: 0.88, bloom: 0.35 };

const camS11 = (f: number): Cam =>
  f < S11_ACCUSE
    ? vivante(camKeys(f, [[S11.from + 4, JURES], [DESIGNE_DEBUT + 4, ENSEMBLE, E.inOut], [S11_ACCUSE + 10, ENSEMBLE_FIN, E.out]]), f)
    : vivante(camKeys(f, [[S11_ACCUSE, ACCUSE], [S11.to, ACCUSE_FIN, E.inOut]]), f, 0.015);

const JUGE: Cam = CT.s12Juge;
const JUGE_FIN: Cam = { ...CT.s12Juge, fov: 40 };
const camS12 = (f: number): Cam => {
  if (f < S12_MARTEAU) return vivante(camKeys(f, [[S12.from, JUGE], [S12_MARTEAU, { ...JUGE, fov: 42 }]]), f);
  if (f < S12_JUGE2) return shake(vivante(camKeys(f, [[S12_MARTEAU, CT.s12Marteau], [S12_JUGE2, { ...CT.s12Marteau, fov: 35 }]]), f, 0.01), f, S12_IMPACT, 0.02, 8, 8);
  return vivante(camKeys(f, [[S12_JUGE2, { ...JUGE, fov: 42 }], [S12_TIRAGE, JUGE_FIN]]), f);
};

export const PlanS11: React.FC<{ f: number }> = ({ f }) => {
  const accuse = f >= S11_ACCUSE;
  return (
    <AbsoluteFill style={{ background: '#120b07' }}>
      <Stage width={W} height={H} cam={camS11(f)} look={LOOK_TRIBUNAL} frame={f} {...OMBRES_TRIBUNAL}>
        <Tribunal f={f} rais={accuse ? 0.6 : 1} />
        <Salle f={f} holmesLeve />
      </Stage>
    </AbsoluteFill>
  );
};

export const PlanS12: React.FC<{ f: number }> = ({ f }) => {
  if (f >= S12_TIRAGE) {
    const u = clamp01((f - S12_PIOCHE) / (PIOCHE_FIN - S12_PIOCHE));
    // insert imaginaire : exposition baissée (les papiers brûlaient), plan serré et court
    const look = { ...LOOK_TIRAGE, exposure: 0.92, bloom: 0.45 };
    return (
      <AbsoluteFill style={{ background: '#000' }}>
        <Stage width={W} height={H} cam={camKeys(f, [[S12_TIRAGE, TIRAGE], [PIOCHE_FIN, TIRAGE_FIN]])} look={look} frame={f} {...OMBRES_TIRAGE}>
          <ChapeauTirage pioche={u} f={f} />
        </Stage>
      </AbsoluteFill>
    );
  }

  const gros = f >= S12_MARTEAU && f < S12_JUGE2;
  const coup = clamp01((f - COUP_DEBUT) / COUP_DUREE);
  const look = gros ? LOOK_TRIBUNAL : LOOK_JUGE;
  return (
    <AbsoluteFill style={{ background: '#120b07' }}>
      <Stage width={W} height={H} cam={camS12(f)} look={look} frame={f} {...OMBRES_TRIBUNAL}>
        <Tribunal f={f} marteau={gros ? coup : 0} mainMarteau={gros} chandelles={gros ? 1 : 0.4} />
        <Salle f={f} jugeParle={f >= S12_JUGE2} />
      </Stage>
    </AbsoluteFill>
  );
};
