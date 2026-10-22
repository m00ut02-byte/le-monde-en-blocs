import React from 'react';
import { AbsoluteFill } from 'remotion';
import { Stage } from '../../../kit/Stage';
import type { Cam, V3 } from '../../../kit/camera';
import { GESTES as G, MondoGuide, poseMondoGuide } from '../../../marque';
import type { LumiereMondo, MondoGuideProps } from '../../../marque';
import { BureauSommet, Pendule, SolVille, TourGratteCiel, deformePoint, dxFlexion } from '../../decors/index';
import type { EtatDeformation } from '../../decors/index';
import { EtoilesMalDeMer } from '../../objets';
import { H, SHOTS, W, motDe } from '../../timing';
import { LOOK_C3_COUPE, TOUR_C3, entre } from './commun';

// S08 — L08 « Mais tout là-haut, ça balance encore, et les gens ont le mal de mer. »
// Coupe du bureau du sommet, serrée sur l'étage 95 (deux employés, la tasse, la chaise) avec l'employé de l'étage 96
// au-dessus : tout tangue sur « balance » (la caméra suit la tour aux trois quarts : le reste du roulis se voit),
// la tasse se renverse ; Mondo 2, teint vert, en bas à gauche, spirales de mal de mer sur « mal ».

const S = SHOTS.S08;
const BALANCE = motDe('L08', 'balance');
const GENS = motDe('L08', 'gens');
const MAL = motDe('L08', 'mal');
const MER = motDe('L08', 'mer');
export const T08 = { balance: BALANCE, gens: GENS, mal: MAL, mer: MER };

export const etatS08 = (f: number): EtatDeformation => ({ f, balance: 1 });
export const tangueS08 = (f: number) => entre(f, BALANCE - 8, BALANCE + 14);

// caméra serrée sur l'étage 95, qui suit 70 % du balancement de la tour à cette hauteur
const BASE: Cam = { pos: [1.2, 382.4, 16.5], target: [-1.9, 381.3, -4], fov: 40, near: 0.3, far: 6000 };
export const camS08 = (f: number): Cam => {
  const dx = 0.7 * dxFlexion(381, etatS08(f));
  return { ...BASE, pos: [BASE.pos[0] + dx, BASE.pos[1], BASE.pos[2]], target: [BASE.target[0] + dx, BASE.target[1], BASE.target[2]] };
};

/** Mondo verdâtre : sa lumière propre tire au vert (réglage FIXE du plan). */
export const LUMIERE_MAL_DE_MER: LumiereMondo = { propre: 1.25, couleur: '#5ee03c', reponse: '#7cc05c', lune: 0.3, reponseLune: '#b4c8b4', reflets: 0.2, blancs: 0.82 };

export function propsMondoS08(f: number): MondoGuideProps {
  return {
    f,
    cam: camS08,
    depuis: S.from,
    ecran: { x: 900, y: 580, largeur: 200, distance: 9 },
    retard: 0.6,
    lumiere: LUMIERE_MAL_DE_MER,
    expression: 'inquiet',
    verve: 0.4,
    gestes: [
      // il tangue avec le bureau : penche d'un côté, de l'autre
      G.pencher({ debut: BALANCE - 2, fin: BALANCE + 16, vers: [-30, 381, -4] as V3, angle: 18, expression: 'inquiet' }),
      G.pencher({ debut: BALANCE + 18, fin: MAL - 2, vers: [30, 381, -4] as V3, angle: 18, expression: 'inquiet' }),
      // mal de mer : joues gonflées, yeux tristes
      G.exprimer({ debut: MAL - 2, fin: S.to + 10, expression: 'triste', joues: true }),
      G.hocher({ a: MER, fois: 2, periode: 9, amplitude: 9 }),
    ],
  };
}

export const PlanS08: React.FC<{ f: number }> = ({ f }) => {
  const etat = etatS08(f);
  const pm = propsMondoS08(f);
  const pose = poseMondoGuide(pm);
  const tete: V3 = [pose.centre[0], pose.centre[1] + pose.diametre * 0.62, pose.centre[2]];
  return (
    <AbsoluteFill style={{ background: '#9fc2e4' }}>
      <Stage width={W} height={H} cam={camS08(f)} look={LOOK_C3_COUPE} shadowSize={14} shadowCenter={deformePoint([-2, 381, -8], etat)} frame={f}>
        <SolVille f={f} pieux={1} radier={1} look="jour" deformation={etat} />
        <TourGratteCiel f={f} deformation={etat} {...TOUR_C3} forme={1} coupe={1} />
        <BureauSommet f={f} deformation={etat} tangue={tangueS08(f)} />
        <Pendule f={f} deformation={etat} pose={0} />
        <MondoGuide {...pm} />
        <EtoilesMalDeMer f={f} at={tete} intensite={entre(f, MAL - 3, MAL + 5)} taille={1.4} />
      </Stage>
    </AbsoluteFill>
  );
};
