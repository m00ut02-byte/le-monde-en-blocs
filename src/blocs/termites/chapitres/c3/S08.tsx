import React from 'react';
import { AbsoluteFill } from 'remotion';
import { E } from '../../../../anim/motion';
import { Stage } from '../../../kit/Stage';
import { camKeys } from '../../../kit/camera';
import type { Cam, V3 } from '../../../kit/camera';
import { GESTES as G, LUMIERE_MONDO, MondoGuide, ancreEcran } from '../../../marque';
import type { MondoGuideProps } from '../../../marque';
import { ChampPyramides, FluxTerre, LOOK_CHAMP, REPERES_ECHELLE as RE, nombreVagues, ombresChamp } from '../../decors/index';
import { H, SHOTS, W, motAt, motDe } from '../../timing';
import { borne } from './commun';

// S08 — L08 « Additionnez tous ces tas : 10 km³ de terre. L'équivalent de 4 000 pyramides de Gizeh. »
// Échelle du champ : 1 u = 10 m. La terre des buttes s'envole en rubans et monte la pyramide héros assise par assise
// (« Additionnez… terre »), la caméra recule, les premières rangées se posent (« L'équivalent de 4 ») et sur
// « pyramides » le champ EXPLOSE jusqu'à l'horizon (4 000). Mondo (moment 3), en bas à gauche, hors de la bande des
// sous-titres : il compte sur sa lune (« Additionnez tous ces tas »), regarde la pyramide monter, recompte en vitesse
// quand les rangées se multiplient, abandonne (haussement) et reste bouche bée sur « pyramides ».

const S = SHOTS.S08;
const ADDITIONNEZ = motDe('L08', 'Additionnez');
const TERRE = motDe('L08', 'terre');
const EQUIVALENT = motDe('L08', 'quivalent');
const QUATRE = motAt('L08', 10);
const MILLE = motAt('L08', 11);
const PYRAMIDES = motDe('L08', 'pyramides');

/** la terre part des buttes (t 0 → 1) */
const FLUX_DEBUT = S.from + 4;
const FLUX_FIN = TERRE + 22;
/** premières rangées (juste avant « L'équivalent »), explosion sur « pyramides » */
const VAGUES = EQUIVALENT - 6;
const EXPLOSION = PYRAMIDES;
const PLEIN = PYRAMIDES + 22;
export const T8 = { flux: FLUX_DEBUT, vagues: VAGUES, explosion: EXPLOSION, plein: PLEIN };

const C = RE.cameras;
function camS08(f: number): Cam {
  return camKeys(f, [
    [S.from, { ...C.s08Debut, pos: [9, 5, 70], target: [0, 0.5, 0] }],
    [ADDITIONNEZ + 26, C.s08Flux, E.inOut],
    [VAGUES - 8, { ...C.s08Flux, pos: [15, 11, 60] }, E.linear],
    [PYRAMIDES - 4, C.s08Recul, E.in],
    [PLEIN + 2, C.s08Fin, E.out],
    [S.to + 6, { ...C.s08Fin, pos: [0, 206, 332] }, E.linear],
  ]);
}

/** u des vagues : lent jusqu'à « pyramides » (≈ 60 pyramides), puis explosion jusqu'aux 4 000 */
function nombreS08(f: number): number {
  if (f < VAGUES) return 1;
  const u = f < EXPLOSION ? 0.5 * borne((f - VAGUES) / (EXPLOSION - VAGUES)) : 0.5 + 0.5 * borne((f - EXPLOSION) / (PLEIN - EXPLOSION));
  return Math.max(1, nombreVagues(u));
}

// ——— Mondo : accroché en bas à gauche, devant tout (profondeur courte), sans ombre (à cette échelle elle ferait un disque géant) ———
const ECRAN = { x: 190, y: 1035, largeur: 235, distance: 11 };
const HEROS: V3 = [0, 8, 0];
const CHAMP: V3 = [0, 0, -300];

/** « doigt » qui compte : un point juste à droite de Mondo (côté du champ), un peu devant lui */
function doigt(cam: Cam): V3 {
  const a = ancreEcran(cam, ECRAN.x, ECRAN.y, { largeur: ECRAN.largeur, distance: ECRAN.distance });
  const d = 1.5 * a.taille; // diamètre monde
  const r = a.repere;
  return [
    a.centre[0] + r.droite[0] * d * 0.95 + r.haut[0] * d * 0.05 - r.avant[0] * d * 0.3,
    a.centre[1] + r.droite[1] * d * 0.95 + r.haut[1] * d * 0.05 - r.avant[1] * d * 0.3,
    a.centre[2] + r.droite[2] * d * 0.95 + r.haut[2] * d * 0.05 - r.avant[2] * d * 0.3,
  ];
}

function propsMondo(f: number): MondoGuideProps {
  const cam = camS08(f);
  const ici = doigt(cam);
  const recompte = EQUIVALENT + 2;
  const abandon = MILLE - 1;
  return {
    f,
    cam: camS08,
    depuis: S.from,
    ecran: ECRAN,
    retard: 0.6,
    lumiere: LUMIERE_MONDO.desert,
    ombre: false,
    expression: f < PYRAMIDES ? 'curieux' : 'choque',
    parole: f >= PYRAMIDES + 1 ? 3 : undefined,
    gestes: [
      G.regarder({ debut: S.from, fin: ADDITIONNEZ, vers: HEROS, tete: 0.7 }),
      // il compte les tas sur sa lune : un hochement par tas
      G.tapoter({ debut: ADDITIONNEZ + 4, cible: ici, coups: 4, periode: 8, hauteur: 0.35 }),
      G.hocher({ a: ADDITIONNEZ + 4, fois: 4, periode: 8, amplitude: 8 }),
      // la pyramide monte : il la regarde, ravi
      G.regarder({ debut: ADDITIONNEZ + 36, fin: recompte - 4, vers: HEROS, tete: 0.9 }),
      G.exprimer({ debut: TERRE - 6, fin: recompte - 4, expression: 'joie' }),
      // les rangées se multiplient : il recompte de plus en plus vite…
      G.tapoter({ debut: recompte, cible: ici, coups: 6, periode: 4, hauteur: 0.3 }),
      G.hocher({ a: recompte, fois: 6, periode: 4, amplitude: 7 }),
      // … et abandonne
      G.hausser({ a: abandon, fin: PYRAMIDES - 1, expression: 'inquiet' }),
      // bouche bée devant l'explosion du champ
      G.sursauter({ a: PYRAMIDES + 1, force: 0.8, duree: 12, expression: null }),
      G.exprimer({ debut: PYRAMIDES + 1, fin: S.to + 10, expression: 'choque', regard: undefined }),
      G.regarder({ debut: PYRAMIDES + 4, fin: S.to + 10, vers: CHAMP, tete: 0.6 }),
    ],
  };
}
void QUATRE;

export const PlanS08: React.FC<{ f: number }> = ({ f }) => {
  const cam = camS08(f);
  const t = borne((f - FLUX_DEBUT) / (FLUX_FIN - FLUX_DEBUT));
  const construction = borne((t - 0.12) / 0.88);
  return (
    <AbsoluteFill style={{ background: '#9cc3e4' }}>
      <Stage width={W} height={H} cam={cam} look={LOOK_CHAMP} frame={f} {...ombresChamp(cam)}>
        <ChampPyramides f={f} nombre={nombreS08(f)} construction={construction} buttes={1 - 0.85 * t} />
        <FluxTerre t={t} construction={construction} />
        <MondoGuide {...propsMondo(f)} />
      </Stage>
    </AbsoluteFill>
  );
};
