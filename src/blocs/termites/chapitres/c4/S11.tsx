import React from 'react';
import { AbsoluteFill } from 'remotion';
import { Stage } from '../../../kit/Stage';
import type { Cam, V3 } from '../../../kit/camera';
import { mixCam } from '../../../kit/camera';
import { Humain } from '../../../persos/Humain';
import { MARCHE_VITESSE } from '../../../persos/humain/ouvrier';
import { Plaine, Poussiere, lookPaysage } from '../../decors/index';
import { H, SHOTS, W, motDe } from '../../timing';
import { lerp, rampe, vivante } from './commun';

// S11 — L11 « Pourtant, la science ne l'a découvert qu'en 2018… quand la forêt a été défrichée pour faire des pâturages. »
// A (début → juste avant « 2018 ») : plan rasant (≈ 21°) au soleil doré, regard vers −Z. Les arbustes de la caatinga
//   disparaissent par BANDES qui avancent de gauche à droite (front vers +X) et révèlent les buttes alignées ; le chercheur
//   sort des broussailles et marche vers nous (repère d'échelle).
// B (« 2018 » → fin) : plan moyen du chercheur à hauteur d'homme, 3/4 face : ébahi sur « 2018 » (recule, retient son
//   chapeau), puis il note dans son carnet ; derrière lui, les bandes continuent de tomber sur la plaine aux buttes.
// Le tampon « 2018 » est posé par l'habillage (en haut, y ≈ 400) : le visage reste entre y ≈ 650 et 900.

const S = SHOTS.S11;
export const S11_2018 = motDe('L11', '2018');
export const S11_DEFRICHEE = motDe('L11', 'défrichée');
/** coupe A → B : 4 images avant « 2018 », la réaction tombe sur le mot */
export const S11_COUPE = S11_2018 - 4;
const EBAHI = S11_2018 - 4;
const NOTE = S11_DEFRICHEE + 8;

/** défrichage, mesuré sur image : la bande z ∈ [40, 68] (haie 34-40) tombe la dernière (bascule ≈ 0,48-0,56 près de x = 0).
 *  En A, la caméra la regarde : son front traverse le cadre de gauche à droite (terre nue rousse à gauche, arbustes gris à
 *  droite), les bandes du fond sont déjà nues. En B, le reste suit jusqu'à « défrichée ». */
export const defricheS11 = (f: number) =>
  f < S11_COUPE ? lerp(0.47, 0.565, rampe(f, S.from, S11_COUPE)) : lerp(0.565, 0.8, rampe(f, S11_COUPE, S11_DEFRICHEE + 14));

// ——— le chercheur : il marche vers nous (lacet −12°), s'arrête sur « 2018 » ———
const YAW = -12;
const DIR: V3 = [Math.sin((YAW * Math.PI) / 180), 0, Math.cos((YAW * Math.PI) / 180)];
const DEPART: V3 = [-1.1, 0, 17.1]; // entre les buttes (−12,4 ; 17,3) et (9,3 ; 18,4) : aucune ne touche le cadre B
const MARCHE = EBAHI - S.from;
/** où il s'arrête (le pas de recul de l'ébahi part de là vers −Z local) */
export const ARRET_CHERCHEUR: V3 = [DEPART[0] + DIR[0] * MARCHE_VITESSE * MARCHE, 0, DEPART[2] + DIR[2] * MARCHE_VITESSE * MARCHE];
const SEQUENCE = [
  { de: S.from, action: 'marche' as const },
  { de: EBAHI, action: 'ebahi' as const, tourne: -18, fondu: 5 },
  { de: NOTE, action: 'noteCarnet' as const, tourne: -25, fondu: 10 },
];

// ——— caméras ———
/** A : ≈ 30° de plongée, à ≈ 19 m du chercheur (il fait ≈ 11 % de la hauteur) ; un AUTRE coin de la plaine que B (coupe) */
const A0: Cam = { pos: [-3.8, 9.6, 64.5], target: [-1.2, 0, 47.6], fov: 46 };
const A1: Cam = { pos: [-3.0, 9.3, 63.4], target: [-0.8, 0, 47.4], fov: 46 };
/** départ du chercheur en A : entre les buttes de la rangée z ≈ 52, il sort des arbustes et marche vers nous */
const DEPART_A: V3 = [-1.0, 0, 45.4];
const B0: Cam = { pos: [ARRET_CHERCHEUR[0] - 2.2, 2.35, ARRET_CHERCHEUR[2] + 6.3], target: [ARRET_CHERCHEUR[0] + 0.05, 1.22, ARRET_CHERCHEUR[2] - 0.4], fov: 38 };
const B1: Cam = { pos: [ARRET_CHERCHEUR[0] - 1.95, 2.25, ARRET_CHERCHEUR[2] + 5.8], target: [ARRET_CHERCHEUR[0] + 0.05, 1.2, ARRET_CHERCHEUR[2] - 0.4], fov: 38 };
export const camS11 = (f: number): Cam =>
  f < S11_COUPE ? vivante(mixCam(A0, A1, rampe(f, S.from, S11_COUPE + 10)), f, 0.08) : vivante(mixCam(B0, B1, rampe(f, S11_COUPE, S.to)), f, 0.02);

/** couloirs sans arbuste : le chemin du chercheur et l'axe de la caméra B */
const DEGAGER: [number, number, number][] = [
  [DEPART[0], DEPART[2] - 1, 3.2],
  [ARRET_CHERCHEUR[0], ARRET_CHERCHEUR[2] + 1, 3.2],
  [B0.pos[0], B0.pos[2], 3],
  [DEPART_A[0], DEPART_A[2] + 1, 3.2],
];

export const PlanS11: React.FC<{ f: number }> = ({ f }) => {
  const cam = camS11(f);
  const b = f >= S11_COUPE;
  return (
    <AbsoluteFill style={{ background: '#c99a64' }}>
      <Stage width={W} height={H} cam={cam} look={lookPaysage('dore')} frame={f} shadowSize={b ? 22 : 60} shadowCenter={b ? ARRET_CHERCHEUR : [-1, 0, 44]}>
        <Plaine f={f} look="dore" densite={0.85} defriche={defricheS11(f)} degager={DEGAGER} centre={b ? ARRET_CHERCHEUR : [-1, 0, 42]} />
        <Humain f={f} tenue="chercheurTerrain" sequence={SEQUENCE} at={b ? DEPART : DEPART_A} yaw={YAW} graine="chercheurS11" />
        <Poussiere f={f} centre={b ? [ARRET_CHERCHEUR[0] - 0.8, 0, ARRET_CHERCHEUR[2] + 2.2] : [-2.5, 0, 56]} rayon={b ? 3.5 : 6} hauteur={b ? 2.6 : 5} />
      </Stage>
    </AbsoluteFill>
  );
};
