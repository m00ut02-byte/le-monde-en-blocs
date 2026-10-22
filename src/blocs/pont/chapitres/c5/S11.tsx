import React from 'react';
import { AbsoluteFill } from 'remotion';
import { Stage } from '../../../kit/Stage';
import type { Cam, V3 } from '../../../kit/camera';
import { camKeys } from '../../../kit/camera';
import { E, kf } from '../../../../anim/motion';
import { GESTES as G, LUMIERE_MONDO, MondoGuide } from '../../../marque';
import type { MondoGuideProps } from '../../../marque';
import { Poussiere } from '../../../pyramide/objets';
import { Arizona, REPERES_ARIZONA as RA } from '../../decors/Arizona';
import { Pont, REPERES_PONT as RP } from '../../decors/Pont';
import sons from '../../sons.json';
import { H, SHOTS, W, ligne, motDe } from '../../timing';
import { Appoint, Belvedere, CAM_ESSAI, LOOK_S11, lookPour } from './commun';
import { TraitsLointains } from './Traits';

// S11 — LA CHUTE (L11 « Un monument, au fond, c'est juste des blocs bien rangés. »).
// Très gros plan sur le bloc vedette du parapet (n° 3118) : son numéro peint réapparaît. Puis recul lent et large :
// la vague des numéros gagne tout le pont, comme une construction en blocs. Mondo (moment 4) dit la phrase, regarde ses
// propres blocs, puis le pont, puis nous : clin d'œil. Il reste, souriant, jusqu'à la dernière image (fin de marque).

const S = SHOTS.S11;
const L11 = ligne('L11');
const V = RP.blocVedette;
/** granit plus sombre et plus froid qu'en S10 : le numéro blanc doit trancher sous le soleil rasant */
const TEINTE_PONT_S11 = '#c4cddd';

// ——— les instants (images GLOBALES) ———
/** le numéro du bloc vedette réapparaît */
export const NUMERO = S.from + 9;
/** début du recul, sur « au fond » */
export const RECUL = motDe('L11', 'au') - 4;
/** la vague des numéros : elle part avec le recul et finit sur « rangés » (dernier toc de la rafale) */
const DERNIER = Math.round(sons.toc_rafale.repere_s.dernier * 30);
export const VAGUE_FIN = motDe('L11', 'rangés') + 9;
export const RAFALE = VAGUE_FIN - DERNIER;
/** fin du recul : la caméra finit de se poser juste après la voix */
const RECUL_FIN = L11.to + 8;
/** le clin d'œil de Mondo */
export const CLIN = Math.min(L11.to + 9, S.to - 14);
/** Mondo surgit par la gauche */
export const MONDO_ENTRE = S.from + 5;

// ——— la caméra ———
// (1) très gros plan : à 5,2 du bloc, SOUS la corniche (y = 5,5) et un peu de biais : on ne voit pas le dessus de la
//     corniche (son liseré bleu), le soleil rase la pierre, le ciel du couchant passe au-dessus du parapet.
const GROS_0: Cam = { pos: [1.5, 5.45, 7.55], target: [V.faceSud[0] + 0.02, V.faceSud[1] - 0.13, V.faceSud[2]], fov: 26, bokeh: 0.3 };
const GROS_1: Cam = { pos: [1.3, 5.5, 7.75], target: [V.faceSud[0] + 0.02, V.faceSud[1] - 0.13, V.faceSud[2]], fov: 26, bokeh: 0.3 };
// (2) le recul : on passe par un plan moyen (l'arche centrale, les numéros lisibles) et on finit loin au sud-ouest,
//     en légère plongée : TOUT le pont en enfilade, l'eau turquoise, les palmiers de la rive ouest au premier plan.
const MOYEN: Cam = { pos: [-7, 7.6, 21], target: [0.4, 5.2, 1.5], fov: 34, bokeh: 0.3 };
const LARGE: Cam = { pos: [-40, 19.5, 26], target: [2, 1.4, -0.5], fov: 50, bokeh: 0 };
const T_MOYEN = RECUL + Math.round((RECUL_FIN - RECUL) * 0.4);
const camBrute = (f: number): Cam =>
  camKeys(f, [
    [S.from, GROS_0],
    [RECUL, GROS_1, E.out],
    [T_MOYEN, MOYEN, E.in],
    [RECUL_FIN, LARGE, E.out],
  ]);
export const camS11 = (f: number): Cam => {
  const c = camBrute(f);
  const vie = 0.012 + 0.05 * kf(f, [[RECUL, 0], [RECUL_FIN, 1]]);
  return { ...c, pos: [c.pos[0] + vie * Math.sin(f / 15), c.pos[1] + vie * Math.sin(f / 11), c.pos[2]] };
};

/**
 * Le bloc vedette SEUL. La notice de la brique donne 0,02, mais à cette valeur son numéro n'est opaque qu'à 32 % ;
 * 0,035 est la plus grande valeur avant que les voisins n'apparaissent (numéro à 56 %, avec l'éclat du front : il brille).
 */
const SEUL = 0.035;
/** numéros : 0 → le bloc vedette seul → la vague (1) */
const numeros = (f: number) => kf(f, [[NUMERO - 1, 0], [NUMERO + 5, SEUL, E.out], [RECUL + 4, SEUL], [RAFALE + 14, 0.08, E.in], [VAGUE_FIN, 1, E.in]]);

// ——— Mondo : accroché à l'écran, en haut à gauche, au-dessus du parapet ———
const propsMondo = (f: number): MondoGuideProps => ({
  f,
  cam: camS11,
  depuis: S.from,
  ecran: { x: 268, y: 470, largeur: 236, tailleMax: 0.5 },
  voix: L11,
  lumiere: LUMIERE_MONDO.soir,
  ombre: false,
  verve: 0.85,
  gestes: [
    G.surgir({ a: MONDO_ENTRE, de: [-1.7, 0.25, 0], coucou: false }),
    // « Un monument » : il montre le numéro peint
    G.pointer({ a: motDe('L11', 'monument') - 1, fin: motDe('L11', 'au') - 3, cible: V.faceSud, grossit: 1.5 }),
    // « c'est juste » : il regarde ses propres blocs (lui aussi est en blocs)…
    G.pencher({ debut: motDe('L11', "c'est") - 2, fin: motDe('L11', 'des') - 2, angle: 18, avance: 0.05, regard: [0, -1] }),
    // … « des blocs bien rangés » : puis le pont, que la vague des numéros gagne…
    G.regarder({ debut: motDe('L11', 'des'), fin: CLIN - 7, vers: [1, -1] }),
    G.hocher({ a: motDe('L11', 'rangés') + 1, fois: 1 }),
    // … puis nous : clin d'œil ; les yeux ouverts et le sourire jusqu'à la dernière image (et au-delà)
    G.exprimer({ debut: CLIN - 6, fin: S.to + 60, expression: 'joie', paupiere: 0 }),
    G.clin({ a: CLIN, duree: 10 }),
  ],
});

export const PlanS11: React.FC<{ f: number }> = ({ f }) => {
  const cam = CAM_ESSAI ?? camS11(f);
  const pres = f < RECUL + 24;
  return (
    <AbsoluteFill>
      <Stage width={W} height={H} cam={cam} look={lookPour(LOOK_S11, cam)} frame={f} {...RA.ombres(cam)}>
        <Arizona cartePostale f={f} nuages={false} />
        <Pont progres={1} numeros={numeros(f)} lampes={1} maree={0.2} patine={0.35} poussiere={0} teinte={TEINTE_PONT_S11} />
        {/* de loin, la brique efface ses numéros : un trait blanc par bloc prend le relais, sur la même vague */}
        <TraitsLointains numeros={numeros(f)} force={kf(f, [[T_MOYEN + 4, 0], [RECUL_FIN - 4, 1, E.inOut]])} />
        <Belvedere />
        <Appoint depuis={[-10, 14, 40]} couleur="#e6ebf6" force={kf(f, [[RECUL, 1.5], [RECUL + 40, 0.6]])} />
        {/* un petit nuage de poussière de pierre quand le numéro réapparaît (gros plan seulement) */}
        {pres ? <Poussiere f={f} origine={[V.faceSud[0], V.faceSud[1] - 0.2, V.faceSud[2] + 0.06] as V3} depart={NUMERO} anneau={0.3} quantite={12} taille={0.2} force={0.35} vie={16} couleur={['#f4efe4', '#e6dfd0', '#ffffff']} /> : null}
        <MondoGuide {...propsMondo(f)} />
      </Stage>
    </AbsoluteFill>
  );
};
