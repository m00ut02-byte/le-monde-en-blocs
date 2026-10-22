import React from 'react';
import { AbsoluteFill } from 'remotion';
import { Stage } from '../../../kit/Stage';
import type { Cam, V3 } from '../../../kit/camera';
import { Fusee, LOOKS_SITE, Paratonnerres, REPERES_EQUIPEMENTS as RE, SolPasDeTir, TourOmbilicale } from '../../decors/index';
import type { EtatFusee } from '../../decors/index';
import { EclairPasDeTir, flashEclair } from '../../objets/index';
import { H, SHOTS, W, motDe } from '../../timing';
import { FUSEE_C3, SOL_C3, cam, camEntre, entre, lineaire } from './commun';

// S07 — L07 « Mais une fusée, c'est une grande tige de métal : la foudre adore. Alors tu l'entoures de paratonnerres. »
// Plan large sous l'orage, de trois quarts. La caméra s'approche doucement de la fusée (la « tige de métal »),
// un premier éclair FRÔLE la coiffe sur « foudre » ; sur « Alors » elle recule en grand, les 3 paratonnerres sortent
// du sol en télescope (de « entoures » à « paratonnerres »), et l'éclair suivant frappe le mât (40, 0, −50).

const S = SHOTS.S07;
const FOUDRE = motDe('L07', 'foudre');
const ALORS = motDe('L07', 'Alors');
const ENTOURES = motDe('L07', 'entoures');
const PARA = motDe('L07', 'paratonnerres');
/** image où l'éclair 1 touche (t = 0,1), sur « foudre » */
const E1 = FOUDRE - 2;
/** image où l'éclair 2 touche le mât, juste après le dernier mât calé */
const E2 = PARA + 7;
const DUREE_ECLAIR = 26; // t 0 → 1 en 26 images (frappe visible ~9 images)
export const T07 = { foudre: FOUDRE, alors: ALORS, entoures: ENTOURES, para: PARA, impact1: E1, impact2: E2 };

const t1 = (f: number) => (f - E1) / DUREE_ECLAIR + 0.1;
const t2 = (f: number) => (f - E2) / DUREE_ECLAIR + 0.1;
export const sortieS07 = (f: number) => lineaire(f, ENTOURES - 2, PARA + 5);
/** la pointe de la coiffe est en (0, 62, −10) : on vise un peu à côté, il frôle */
const FROLE: V3 = [-3.2, 60.5, -8.6];

const PROCHE: Cam = cam([-42, 27, 80], [3, 35, -14], 52);
const PROCHE2: Cam = cam([-36, 26, 71], [2, 35, -13], 52);
const LARGE: Cam = cam([26, 62, 196], [2, 46, -48], 47);
export const camS07 = (f: number): Cam => {
  const approche = camEntre(PROCHE, PROCHE2, entre(f, S.from, ALORS));
  return camEntre(approche, LARGE, entre(f, ALORS - 4, ENTOURES + 14));
};

export const PlanS07: React.FC<{ f: number }> = ({ f }) => {
  const etat: EtatFusee = { f };
  const fl = Math.max(flashEclair(t1(f)), flashEclair(t2(f)));
  const look = { ...LOOKS_SITE.orage, exposure: LOOKS_SITE.orage.exposure + 0.22 * fl };
  const frappe = f >= E2 - 3 ? 0.6 * lineaire(f, E2 - 3, E2 + 30) : 0;
  return (
    <AbsoluteFill style={{ background: '#3a4152' }}>
      <Stage width={W} height={H} cam={camS07(f)} look={look} shadowSize={150} shadowCenter={[0, 20, -40]} frame={f}>
        <SolPasDeTir f={f} {...SOL_C3} look="orage" />
        <Fusee f={f} etat={etat} {...FUSEE_C3} />
        <TourOmbilicale f={f} monte={1} bras={1} retrait={0} etat={etat} />
        <Paratonnerres f={f} sortie={sortieS07(f)} frappe={frappe} />
        <EclairPasDeTir t={t1(f)} cible={FROLE} depart={[-60, 250, -24]} graine={3} />
        <EclairPasDeTir t={t2(f)} cible={RE.points.cibleFoudre} depart={[70, 260, -70]} graine={7} />
      </Stage>
    </AbsoluteFill>
  );
};
