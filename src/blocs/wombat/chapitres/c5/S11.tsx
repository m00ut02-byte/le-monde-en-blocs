import React from 'react';
import { Stage } from '../../../kit/Stage';
import type { Cam, V3 } from '../../../kit/camera';
import { mixCam } from '../../../kit/camera';
import { E, kf } from '../../../../anim/motion';
import { BAILLE, Wombat } from '../../../persos/Wombat';
import type { EtapeWombat } from '../../../persos/Wombat';
import { GESTES as G, LUMIERE_MONDO, MondoGuide } from '../../../marque';
import type { MondoGuideProps } from '../../../marque';
import { Cubes, Poussiere } from '../../../pyramide/objets';
import { Bush, REPERES_BUSH as RB } from '../../decors/Bush';
import { COTE_CUBE, Cube, DUREE_POP, PileCubes } from '../../objets/index';
import sons from '../../sons.json';
import { H, SHOTS, W, ligne, motDe } from '../../timing';
import { CAM_ESSAI, sat, touffesBlondes } from './commun';

// S11 — LA CHUTE, en deux temps, dans le bush à l'aube :
//  (1) LE GRAND RECUL : le sentier du wombat file vers le soleil levant ; une pile de cubes surgit sur chaque piédestal,
//      du plus proche au plus lointain (rafale de « pops ») : un monde en blocs miniature. Mondo dit la phrase.
//  (2) LE PREMIER PLAN, sur « fabrique des blocs » : écho de l'image 0. La pierre plate et sa rangée de trois cubes, le
//      wombat le nez en l'air ; sur « blocs » le QUATRIÈME cube surgit (« pop ») ; il bâille à s'en décrocher la mâchoire,
//      fait demi-tour et s'éloigne vers son terrier. Mondo regarde ses propres blocs, puis le cube, puis nous : clin d'œil.
//      Il reste en place : la fin de marque s'enchaîne en coupe franche.

const S = SHOTS.S11;
const L11 = ligne('L11');

// ——— les instants ———
/** coupe grand recul → premier plan, juste avant « fabrique » */
export const COUPE_PREMIER = motDe('L11', 'fabrique') - 3;
/** LE pop : le dernier cube, sur « blocs » */
export const POP = motDe('L11', 'blocs');
/** début du recul (la caméra part dès la coupe) et instants des piles */
const RAFALE = S.from + 5;
const POPS = sons.pop_rafale.repere_s.pops;
export const DEBUT_RAFALE = RAFALE;

// ════════════════════════ (1) LE GRAND RECUL ════════════════════════
// La caméra est SUR le sentier, basse, tournée vers l'est : le wombat et sa pierre au premier plan à gauche, le
// sentier et ses piédestaux qui filent vers le soleil levant. Elle part près de lui et recule.
const RECUL_0: Cam = { pos: [-3.3, 1.02, 1.55], target: [13, -1.1, 0.5], fov: 41, bokeh: 0.5, focus: 5 };
const RECUL_1: Cam = { pos: [-5.5, 1.32, 1.5], target: [13, -2.0, 0.35], fov: 41, bokeh: 0.45, focus: 7 };
const camRecul = (f: number): Cam => {
  const k = kf(f, [[S.from, 0], [COUPE_PREMIER, 1, E.out]]);
  const c = mixCam(RECUL_0, RECUL_1, k);
  return { ...c, pos: [c.pos[0], c.pos[1] + 0.03 * Math.sin(f / 11), c.pos[2]] };
};

/** les piles : une par piédestal, d'ouest en est ; les lointaines sont grossies (sinon elles font trois pixels) */
const PILES = RB.piedestaux.map((p, i) => {
  const d = Math.hypot(p.dessus[0] - RECUL_1.pos[0], p.dessus[2] - RECUL_1.pos[2]);
  return { at: p.dessus, n: i % 3 === 1 ? 4 : 3, cote: COTE_CUBE * Math.max(1.15, Math.min(3.4, d / 6.5)), lacet: 20 + i * 37, quand: RAFALE + Math.round(POPS[Math.min(i, POPS.length - 1)] * 30) + i };
});
/** quelques cubes au bord du sentier, entre les piédestaux (le sentier « jalonné ») */
const JALONS: { at: V3; quand: number; lacet: number; cote: number }[] = [
  [2.6, 1.9], [3.9, 0.2], [7.1, 2.1], [10.4, 0.1], [11.8, 1.7], [15.6, -0.4], [16.8, 1.2], [21.5, 1.6], [25.5, -0.6],
].map(([x, z], i) => ({ at: [x, 0, z] as V3, quand: RAFALE + 4 + i * 4, lacet: i * 53, cote: COTE_CUBE * Math.max(1, Math.min(3, (x + 5.5) / 6.5)) }));
export const POPS_PILES = PILES.map((p) => p.quand);

const Piles: React.FC<{ f: number }> = ({ f }) => (
  <>
    {PILES.map((p, i) => (
      <PileCubes key={i} position={p.at} lacet={p.lacet} n={p.n} disposition="pile" cote={p.cote} graine={i} apparition={(f - p.quand) / 3} chevauche={DUREE_POP / 3} />
    ))}
    {JALONS.map((j, i) => (
      <Cube key={`j${i}`} position={j.at} lacet={j.lacet} cote={j.cote} graine={i % 7} apparition={(f - j.quand) / DUREE_POP} />
    ))}
  </>
);

// ——— le wombat : une seule horloge pour les deux temps du plan ———
const WOMBAT_AT = RB.vedette.wombat;
const WOMBAT_LACET = RB.vedette.wombatLacet;
/** il bâille à s'en décrocher la mâchoire, les yeux fermés : le cube surgit derrière lui 2 images avant le sommet (il n'a rien vu, bien sûr) */
export const BAILLE_DEBUT = Math.max(COUPE_PREMIER + 2, POP + 2 - BAILLE.sommet);
const L_BAILLE = BAILLE_DEBUT - S.from;
/** il repart en trottinant dès que la gueule se referme */
const L_DEPART = L_BAILLE + BAILLE.ferme - 5;
/** le départ est joué un peu plus vite que la brique (la queue du plan est courte) */
const ALLURE = 1.2;
/** horloge du wombat : au rythme de l'image jusqu'au départ, un peu plus vite ensuite */
const horloge = (f: number) => {
  const l = f - S.from;
  return l <= L_DEPART ? l : L_DEPART + (l - L_DEPART) * ALLURE;
};
/** sommet du bâillement et départ (images globales) */
export const BAILLE_SOMMET = BAILLE_DEBUT + BAILLE.sommet;
export const DEPART = S.from + L_DEPART;
/**
 * Il s'en va vers la gauche du cadre, côté terrier, en trottinant de PROFIL (la brique 'terrier' fait un demi-tour sur
 * place de 22 images qui, vu d'ici, présente la croupe en gros plan : on l'évite). Le virage est fait sur `yaw`.
 */
const VIRAGE = -44;
const lacetWombat = (f: number) => WOMBAT_LACET + kf(f, [[DEPART - 1, 0], [DEPART + 11, VIRAGE, E.inOut]]);
const SUITE: EtapeWombat[] = [
  [0, 'innocent', { epaule: Infinity }],
  [L_BAILLE, 'baille'],
  [L_DEPART, 'trottine'],
];

// ════════════════════════ (2) LE PREMIER PLAN ════════════════════════
const RANGEE = RB.vedette.rangee;
/** écho de l'image 0 (caméra s01 du décor) ; quand il s'en va, elle glisse vers la rangée et s'en approche */
const PREMIER_0: Cam = { ...RB.cameras.s01, pos: [0.3, 0.74, 7.2], target: [-0.46, 0.36, 0.3], fov: 37, bokeh: 0.9, focus: 6.6 };
const PREMIER_1: Cam = { ...PREMIER_0, pos: [0.26, 0.76, 6.9], target: [-0.46, 0.37, 0.3] };
const PREMIER_2: Cam = { ...PREMIER_1, pos: [0.42, 0.8, 6.3], target: [-0.1, 0.4, 0.3], fov: 36 };
const camPremier = (f: number): Cam => {
  const k = kf(f, [[COUPE_PREMIER, 0], [POP + 6, 1, E.out]]);
  const k2 = kf(f, [[DEPART + 2, 0], [S.to + 4, 1, E.inOut]]);
  return mixCam(mixCam(PREMIER_0, PREMIER_1, k), PREMIER_2, k2);
};
export const camS11 = (f: number): Cam => (f < COUPE_PREMIER ? camRecul(f) : camPremier(f));

/** touffes blondes et cubes égarés au premier plan des deux cadrages : le bas du cadre est tenu */
const TOUFFES = touffesBlondes(
  [
    // devant la caméra du premier plan (elle regarde le nord)
    [-1.5, 2.7, 0.3], [-0.6, 3.3, 0.24], [0.5, 3.0, 0.34], [1.35, 2.5, 0.28], [1.0, 3.7, 0.22], [-0.1, 4.0, 0.2], [-1.9, 3.6, 0.26], [1.7, 1.4, 0.3], [0.75, 1.75, 0.2],
    // devant la caméra du recul (elle regarde l'est, depuis le sentier)
    [-2.5, 0.75, 0.3], [-3.0, 2.2, 0.34], [-3.5, 1.1, 0.26], [-3.9, 1.9, 0.3], [-2.1, 2.5, 0.28], [-4.2, 0.9, 0.24], [-1.6, 0.35, 0.26], [-3.3, 0.55, 0.3],
  ],
  11,
);
const EGARES: { at: V3; lacet: number; graine: number }[] = [
  { at: [0.95, 0, 2.15], lacet: 24, graine: 2 },
  { at: [1.2, 0, 2.3], lacet: -18, graine: 5 },
  { at: [-0.25, 0, 3.1], lacet: 40, graine: 1 },
  { at: [-2.7, 0, 1.75], lacet: 15, graine: 3 },
  { at: [-2.95, 0, 1.55], lacet: -30, graine: 6 },
  { at: [-3.6, 0, 1.45], lacet: 52, graine: 4 },
];

// ——— Mondo : accroché à l'écran, en haut à gauche, au-dessus du wombat ———
const MONDO_RECUL = { x: 250, y: 590, largeur: 220 };
const MONDO_PREMIER = { x: 300, y: 520, largeur: 230 };
const CLIN = Math.min(POP + 24, S.to - 14);
export const CLIN_MONDO = CLIN;
const propsMondo = (f: number): MondoGuideProps => {
  const premier = f >= COUPE_PREMIER;
  const cube: V3 = [RANGEE[3][0], RANGEE[3][1] + COTE_CUBE / 2, RANGEE[3][2]];
  return {
    f,
    cam: camS11,
    depuis: premier ? COUPE_PREMIER : S.from,
    ecran: premier ? { ...MONDO_PREMIER, distance: 4.6 } : { ...MONDO_RECUL, tailleMax: 0.9 },
    voix: L11,
    lumiere: LUMIERE_MONDO.desert,
    ombre: false,
    verve: 0.8,
    gestes: premier
      ? [
          // il regarde ses propres blocs (lui aussi est en blocs)…
          G.pencher({ debut: COUPE_PREMIER + 2, fin: POP - 3, angle: 16, avance: 0.05, regard: [0, -1], expression: 'curieux' }),
          // … puis le cube qui vient d'apparaître…
          G.sursauter({ a: POP + 1, force: 0.6, duree: 8 }),
          G.pointer({ a: POP + 3, fin: CLIN - 8, cible: cube, grossit: 1.5 }),
          // … puis nous : clin d'œil ; les yeux ouverts et le sourire sur la dernière image
          G.exprimer({ debut: CLIN - 6, fin: S.to + 60, expression: 'joie', paupiere: 0 }),
          G.clin({ a: CLIN, duree: 9 }),
        ]
      : [G.regarder({ debut: S.from + 2, fin: motDe('L11', 'Dans') + 1, vers: [1, 0] }), G.hocher({ a: motDe('L11', 'aussi') + 2, fois: 1 })],
  };
};

export const PlanS11: React.FC<{ f: number }> = ({ f }) => {
  const premier = f >= COUPE_PREMIER;
  const cam = CAM_ESSAI ?? camS11(f);
  const l = horloge(f);
  return (
    <Stage width={W} height={H} cam={cam} look={RB.look('aube', cam)} frame={f} {...RB.ombres(cam)}>
      <Bush lumiere="aube" />
      <Piles f={f} />
      {/* la rangée de la pierre plate : trois cubes, puis LE quatrième */}
      {RANGEE.map((p, i) => (
        <Cube key={i} position={p} lacet={[8, -6, 5, -9][i]} graine={i + 1} apparition={i < 3 ? 1 : (f - POP) / DUREE_POP} />
      ))}
      <Wombat f={l} suite={SUITE} at={WOMBAT_AT} yaw={lacetWombat(f)} graine="wombat" cubeSur={RB.vedette.yDessus} />
      <Cubes cubes={TOUFFES} />
      {EGARES.map((c, i) => (
        <Cube key={`e${i}`} position={c.at} lacet={c.lacet} graine={c.graine} />
      ))}
      {premier ? <Poussiere f={f} origine={[RANGEE[3][0], RANGEE[3][1] + 0.02, RANGEE[3][2]]} depart={POP + 4} anneau={0.09} quantite={14} taille={0.32} force={0.5} vie={14} couleur={['#d9cdb4', '#c9bda2', '#e6dcc6']} /> : null}
      <MondoGuide {...propsMondo(f)} />
    </Stage>
  );
};

void sat;
