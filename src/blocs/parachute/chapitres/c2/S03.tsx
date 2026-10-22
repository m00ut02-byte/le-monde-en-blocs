import React from 'react';
import { AbsoluteFill } from 'remotion';
import { Stage } from '../../../kit/Stage';
import { Cam, camKeys, project, V3 } from '../../../kit/camera';
import { E, kf } from '../../../../anim/motion';
import { GESTES as G, LUMIERE_MONDO, MondoGuide } from '../../../marque';
import type { MondoGuideProps } from '../../../marque';
import { Castor, FIER, TASSE_BOUE_COUPS, TASSE_BOUE_CYCLE } from '../../../castor/Castor';
import { Humain, PATAUGE_PAS, PATAUGE_PLOUFS } from '../../../persos/Humain';
import { ChaletInonde, REPERES_CHALET as RC } from '../../decors/Chalet';
import { ETIQUETTE_IMPACT, EtiquetteSurtitre, TEXTES } from '../../habillage/index';
import { ligne, motDe, SHOTS } from '../../timing';
import { H, W } from './commun';

// S03 — POURQUOI ? (L03 « Pourquoi ? Près des maisons, ils inondaient tout. »)
//   1. à la coupe : le chalet les pieds dans l'eau, l'habitant patauge affolé devant sa porte ; Mondo surgit du bord
//      gauche sur « Pourquoi ? », la lune sous le menton ;
//   2. « Près des maisons » : sa lune désigne le chalet, l'étiquette « McCALL, IDAHO » tombe sur le toit ;
//   3. « ils inondaient » : l'eau monte d'un cran contre la porte (les objets flottants montent avec elle), puis la
//      caméra file par-dessus le ponton jusqu'au coupable : le castor, sur son barrage, donne son dernier coup de
//      queue dans la boue et se redresse, fier (il occupe plus du quart de la largeur).

const S = SHOTS.S03;
const L03 = ligne('L03');

// ——— la partition (images GLOBALES) ———
const POURQUOI = motDe('L03', 'Pourquoi');
const PRES = motDe('L03', 'Près');
const ILS = motDe('L03', 'ils');
const INONDAIENT = motDe('L03', 'inondaient');
const TOUT = motDe('L03', 'tout');
/** l'eau monte d'un cran sur « inondaient » */
const MONTE: [number, number] = [INONDAIENT - 8, INONDAIENT + 5];
/** la caméra part vers le castor quand l'eau a presque fini de monter, et se pose sur lui juste avant « tout » */
const TRAVELLING: [number, number] = [INONDAIENT + 1, TOUT - 3];
/** la caméra arrive sur un dernier coup dans la boue, puis le castor se redresse, fier */
const FIER_A = TRAVELLING[1] + 1;
const ETIQUETTE = PRES + 2;

const niveauEau = (f: number) => kf(f, [[MONTE[0], 0], [MONTE[1], 1, E.inOut]]);

// ——— le castor (sur la crête du barrage, tourné vers le chalet et la caméra) ———
const CASTOR: V3 = RC.castor;
const CASTOR_LACET = 28;
/** les coups dans la boue pendant le plan large, comptés depuis la coupe (images globales) : pour le son */
const coupsBoue = (): number[] => {
  const out: number[] = [];
  for (let c = S.from - 4; c < FIER_A; c += TASSE_BOUE_CYCLE) for (const k of TASSE_BOUE_COUPS) if (c + k >= S.from && c + k < FIER_A) out.push(c + k);
  return out;
};

// ——— l'habitant : il patauge devant sa porte, bras au ciel, vers la caméra ———
const HABITANT: V3 = [2.2, -0.2, 2.6];
const HABITANT_LACET = 38;
/** il patauge déjà depuis un moment à la coupe */
const HABITANT_AVANCE = 14;

export const S03_INSTANTS = {
  surgit: POURQUOI - 2,
  pointe: PRES + 1,
  etiquette: ETIQUETTE,
  monte: MONTE,
  travelling: TRAVELLING,
  fier: FIER_A,
  torse: FIER_A + FIER.pose,
  coupsBoue: coupsBoue(),
  ploufs: [0, 1, 2, 3, 4].flatMap((k) => PATAUGE_PLOUFS.map((p) => S.from - HABITANT_AVANCE + k * 2 * PATAUGE_PAS + p)).filter((t) => t >= S.from && t < TRAVELLING[0] + 4),
};

// ——— caméras ———
/** le chalet de trois quarts : pignon au soleil, mur est à l'ombre ; l'habitant devant la porte ; le barrage derrière à droite */
const C_DEBUT: Cam = { pos: [8.2, 2.9, 14.5], target: [1.2, 1.3, -3], fov: 44 };
/** lente avancée pendant que Mondo parle */
const C_PORTE: Cam = { pos: [7.6, 2.7, 12.4], target: [1.3, 1.2, -3], fov: 44 };
/** le coupable : au ras du barrage, le castor de trois quarts face, le lac et les sommets derrière lui */
const C_CASTOR: Cam = { pos: [10.4, 3.4, -4.2], target: [CASTOR[0] - 0.4, CASTOR[1] + 0.62, CASTOR[2]], fov: 25 };
const C_CASTOR2: Cam = { pos: [10.2, 3.35, -4.7], target: [CASTOR[0] - 0.4, CASTOR[1] + 0.64, CASTOR[2]], fov: 24.5 };

export function camS03(f: number): Cam {
  return camKeys(f, [[S.from, C_DEBUT], [TRAVELLING[0], C_PORTE, E.linear], [TRAVELLING[1], C_CASTOR, E.inOut], [S.to, C_CASTOR2, E.linear]]);
}

// ——— Mondo ———
const CHALET_CIBLE: V3 = [0, 3.2, -1];
export const propsMondoS03 = (f: number): MondoGuideProps => ({
  f,
  cam: camS03,
  depuis: S.from,
  // tout près de la caméra : il passe devant le ponton et le chalet pendant le travelling, sans jamais y entrer
  ecran: { x: 205, y: 640, largeur: 236, distance: 3.2 },
  voix: L03,
  lumiere: LUMIERE_MONDO.desert,
  ombre: false,
  expression: f < PRES ? 'curieux' : f >= TRAVELLING[1] - 4 ? 'surpris' : 'neutre',
  gestes: [
    G.surgir({ a: POURQUOI - 2, de: [-1.5, 0, 0] }),
    G.menton({ debut: POURQUOI + 5, fin: PRES - 4 }),
    G.pointer({ a: PRES + 1, fin: INONDAIENT - 2, cible: CHALET_CIBLE, grossit: 1.6 }),
    G.sursauter({ a: MONTE[0] + 4, force: 0.7, duree: 9, expression: null }),
    G.regarder({ debut: TRAVELLING[0] + 4, fin: S.to + 1, vers: CASTOR }),
  ],
});

export const PlanS03: React.FC<{ f: number; camEssai?: Cam }> = ({ f, camEssai }) => {
  const cam = camEssai ?? camS03(f);
  const niveau = niveauEau(f);
  const l = f - S.from;
  const toit = project(cam, RC.etiquette, W, H);
  return (
    <AbsoluteFill>
      <Stage width={W} height={H} cam={cam} look={RC.look} frame={f} {...RC.ombres}>
        <ChaletInonde niveau={niveau} f={f} />
        {f < FIER_A ? (
          <Castor f={l + 4} action="tasseBoue" at={CASTOR} yaw={CASTOR_LACET} graine="coupable" />
        ) : (
          <Castor f={f - FIER_A} action="fier" at={CASTOR} yaw={CASTOR_LACET} graine="coupable" />
        )}
        <Humain f={l + HABITANT_AVANCE} action="pataugeAffole" tenue="habitant" graine="voisin" at={HABITANT} yaw={HABITANT_LACET} />
        <MondoGuide {...propsMondoS03(f)} />
      </Stage>
      <EtiquetteSurtitre f={f} x={toit.x} y={toit.y} lignes={TEXTES.S03.texte} debut={ETIQUETTE - ETIQUETTE_IMPACT} fin={TRAVELLING[0] - 2} />
    </AbsoluteFill>
  );
};
