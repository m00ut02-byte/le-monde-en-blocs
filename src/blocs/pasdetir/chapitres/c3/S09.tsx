import React from 'react';
import { AbsoluteFill } from 'remotion';
import { Stage } from '../../../kit/Stage';
import type { Cam, V3 } from '../../../kit/camera';
import { GESTES as G, LUMIERE_MONDO, MondoGuide } from '../../../marque';
import type { MondoGuideProps } from '../../../marque';
import { Cierges, Fusee, LOOKS_SITE, Paratonnerres, Pinces, REPERES_EQUIPEMENTS as RE, SolPasDeTir, TourOmbilicale } from '../../decors/index';
import type { EtatFusee } from '../../decors/index';
import { Hydrogene } from '../../objets/index';
import { H, SHOTS, W, motDe } from '../../timing';
import { FUSEE_C3, SOL_C3, cam, camEntre, entre } from './commun';
import { AutourAxe } from './S08';

// S09 — L09 « Mais l'hydrogène qui s'échappe peut exploser sous la fusée. Alors tu allumes des cierges magiques géants
//            qui le brûlent avant le départ. »
// Très serré sous les tuyères, au ras de la table, de trois quarts avant gauche (comme la caméra « cierges » de la brique :
// de face, les pinces et les ailerons cachent les cierges, posés en z = −13,5 derrière l'axe) ; l'écorché en bas du cadre.
// Le halo d'hydrogène gonfle et ondule sur « hydrogène » ; les 2 cierges crachent leurs gerbes sur « cierges » ;
// l'hydrogène brûle en petites flammes sur « brûlent » ; lueur des tuyères sur « départ ». Mondo 3 émerveillé.

const S = SHOTS.S09;
const HYD = motDe('L09', 'hydrog');
const EXPLOSER = motDe('L09', 'exploser');
const ALORS = motDe('L09', 'Alors');
const CIERGES = motDe('L09', 'cierges');
const BRULENT = motDe('L09', 'brûlent');
const DEPART = motDe('L09', 'départ');
export const T09 = { hydrogene: HYD, exploser: EXPLOSER, alors: ALORS, cierges: CIERGES, brulent: BRULENT, depart: DEPART };

const DEBUT: Cam = cam([-10, 6, 8], [-2, 0.6, -12], 48);
const FIN: Cam = cam([-9, 5.4, 6.6], [-2, 0.6, -12], 48);
export const camS09 = (f: number): Cam => camEntre(DEBUT, FIN, entre(f, S.from, S.to));

const SOUS_TUYERES: V3 = [0, 0.6, -10];

export function propsMondoS09(f: number): MondoGuideProps {
  return {
    f,
    cam: camS09,
    depuis: S.from,
    ecran: { x: 600, y: 1590, largeur: 210, sol: 0.02 },
    lumiere: LUMIERE_MONDO.desert,
    expression: 'curieux',
    verve: 0,
    gestes: [
      G.surgir({ a: HYD + 6, coucou: false }),
      G.regarder({ debut: HYD + 10, fin: CIERGES - 2, vers: SOUS_TUYERES }),
      G.exprimer({ debut: EXPLOSER, fin: ALORS, expression: 'inquiet' }),
      G.sursauter({ a: CIERGES + 2, force: 0.8, expression: 'surpris' }),
      G.regarder({ debut: CIERGES + 3, fin: S.to + 10, vers: RE.points.buses[0] }),
      G.exprimer({ debut: CIERGES + 14, fin: S.to + 10, expression: 'joie', joues: true }),
      G.hocher({ a: BRULENT + 4, fois: 2, periode: 8, amplitude: 9 }),
    ],
  };
}

export const PlanS09: React.FC<{ f: number }> = ({ f }) => {
  const etat: EtatFusee = { f };
  const fuite = entre(f, HYD - 4, HYD + 22);
  const allume = entre(f, CIERGES - 3, CIERGES + 4);
  const brule = entre(f, BRULENT - 4, BRULENT + 20);
  const moteurs = 0.35 * entre(f, DEPART - 4, S.to);
  return (
    <AbsoluteFill style={{ background: '#9fc2e4' }}>
      <Stage width={W} height={H} cam={camS09(f)} look={LOOKS_SITE.jour} shadowSize={40} shadowCenter={[-2, 1, -10]} frame={f}>
        <SolPasDeTir f={f} {...SOL_C3} look="jour" sansOcean />
        <Fusee f={f} etat={etat} {...FUSEE_C3} moteurs={moteurs} />
        <TourOmbilicale f={f} monte={1} bras={1} retrait={1} etat={etat} />
        <Paratonnerres f={f} sortie={1} />
        <AutourAxe>
          <Pinces f={f} ferme={1} ouvre={0} etat={etat} />
        </AutourAxe>
        <Cierges f={f} allume={allume} />
        <Hydrogene f={f} fuite={fuite} brule={brule} etat={etat} />
        <MondoGuide {...propsMondoS09(f)} />
      </Stage>
    </AbsoluteFill>
  );
};
