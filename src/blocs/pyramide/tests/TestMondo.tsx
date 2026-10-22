import React from 'react';
import { AbsoluteFill, getInputProps, useCurrentFrame } from 'remotion';
import { E, kf, wobbleCos } from '../../../anim/motion';
import { Cam, V3, camKeys, shake } from '../../kit/camera';
import { Box } from '../../kit/rig';
import { DESERT_AUBE, DESERT_SOIR } from '../../kit/saisons';
import { GOLDEN_HOUR, Look, Stage } from '../../kit/Stage';
import { B, Grid } from '../../kit/voxel';
import { VoxelWorld } from '../../kit/World';
import { FILIGRANE, FinDeVideo, GESTES as G, LUMIERE_MONDO, LigneVoix, LumiereMondo, MondoGuide, MondoGuideProps, ancreEcran, avanceCorde, extraitVoix, imageMot, poseMondoGuide, zonesTouchees } from '../../marque';
import { ligne } from '../timing';

// TEST DE MONDO GUIDE (composition PyramideTestMondo, 300 images, 1080 × 1920) sur un petit décor de calcaire.
//   A   0 → 125  DESERT_AUBE : il dit toute la phrase L01 (lèvres), pointe le logement vide sur « bloc », rebondit à
//                l'impact du bloc sur « posé », puis reste accroché à l'écran pendant le recul de la caméra ;
//   B 126 → 231  DESERT_SOIR : il guette puis surgit de derrière le bord de la fosse, dit L07, la lune sous le menton
//                sur « rythme » ; sur « Une carrière » il se tasse, pivote, sa lune part en flèche et entraîne le
//                panoramique ; il se retourne et hoche sur « juste à côté » ;
//   C 232 → 299  look studio : il tire une corde à sec (il peine, joues rouges), retire d'un trait (sable « mouillé »),
//                part trop vite et manque de basculer ; puis « On en débat encore » (L11) : la lune penche d'un côté,
//                de l'autre, et hausse.
// Variante --props='{"variante":"tapote"}' (plan C, images 232 → 299) : Mondo posé LIBREMENT dans le monde (prop
// `monde`), il tapote le sable, fait un clin d'œil, se penche vers le traîneau et sursaute.
// Variante --props='{"variante":"realisateur"}' (rendre les images 0 → 221) : l'API essayée COMME UN RÉALISATEUR, sur
// les deux plans les plus chargés du storyboard, à leur vrai minutage (phrases entières de voix.json) :
//   D   0 → 125  S08 en entier (L08) : il tire à sec, lâche et tapote le sable sur « mouillant », reprend la corde de
//                l'autre couloir, tire d'un trait sur « divisé », manque de basculer, joie sur « deux », clin sur « environ » ;
//   E 126 → 221  la fin de S11 (L11 à partir de « Comment ») : il guette puis monte de derrière la rangée sur
//                « montaient », se penche sur le logement vide, dit « On en débat encore. » (extraitVoix) avec les
//                « deux avis » et le haussement, sursaute au « ? », se penche de nouveau sur le trou.
// Variante --props='{"variante":"fin","guides":false}' : à partir de l'image 258 la fin de marque (FinDeVideo) est posée
// PAR-DESSUS le plan C, où Mondo guide reste monté : l'image doit être identique, au pixel près, à MarqueTest
// (image 108 + f − 258). C'est la preuve que la lumière propre de Mondo guide ne déteint pas sur la mascotte de la marque.
// Les calques 2D (--props='{"guides":false}' pour les enlever) montrent la bande des sous-titres et le coin du
// filigrane, où Mondo ne doit jamais entrer, et le mot en cours (pour juger les lèvres sur une image fixe).
// --props='{"lumiere":"brut"}' : Mondo sans sa lumière propre, pour comparer ; '{"essai":{"propre":0.5}}' : régler la lumière.

const W = 1080, H = 1920;
const A = { from: 0, to: 126 }, PB = { from: 126, to: 232 }, C = { from: 232, to: 300 };

/** Image (base du test) du premier mot de la phrase qui contient `fragment`. */
const mot = (l: LigneVoix, fragment: string, occurrence = 0): number => {
  let vu = 0;
  for (const m of l.mots) if (m.mot.toLowerCase().includes(fragment.toLowerCase()) && vu++ === occurrence) return l.from + Math.round(m.debut_s * 30);
  throw new Error(`mot « ${fragment} » introuvable`);
};

// ---------------------------------------------------------------------------------------------
// A — l'assise de travail à l'aube (L01)
// ---------------------------------------------------------------------------------------------

const L01 = ligne('L01'); // minutage réel de la vidéo : la phrase commence à l'image 3
export const LOGEMENT: V3 = [24.5, 4.5, 20.5];

let grilleA: Grid | null = null;
function mondeA(): Grid {
  if (grilleA) return grilleA;
  const g = new Grid(48, 8, 42);
  g.fill(0, 0, 0, 47, 3, 41, B.calcaire); // la terrasse
  g.fill(0, 4, 0, 47, 4, 20, B.calcaire); // l'assise en cours, côté nord
  g.fill(0, 5, 0, 47, 5, 7, B.calcaire);
  for (let x = 0; x < 48; x++) {
    if (x % 5 === 2) g.set(x, 4, 20, B.calcaireClair);
    if (x > 39) g.set(x, 4, 20, B.air); // la rangée n'est pas finie
    if (x % 7 === 3) g.set(x, 5, 7, B.air);
  }
  g.set(24, 4, 20, B.air); // LE logement vide
  for (let x = 0; x < 48; x++) for (let z = 21; z < 42; z++) if ((x * 7 + z * 13) % 11 === 0) g.set(x, 3, z, B.calcaireClair);
  grilleA = g;
  return g;
}
let grilleBloc: Grid | null = null;
function bloc(): Grid {
  if (!grilleBloc) {
    grilleBloc = new Grid(1, 1, 1);
    grilleBloc.set(0, 0, 0, B.calcaireClair);
  }
  return grilleBloc;
}

const IMPACT = mot(L01, 'posé') + 5;
const RECUL = mot(L01, 'toutes');
export function camA(f: number): Cam {
  const serre: Cam = { pos: [19.6, 7.3, 32.0], target: [24.3, 4.7, 20.6], fov: 30, bokeh: 1.0 };
  const pousse: Cam = { pos: [20.0, 7.1, 31.1], target: [24.3, 4.7, 20.6], fov: 30, bokeh: 1.0 };
  const large: Cam = { pos: [13.5, 13.5, 43], target: [26, 3.2, 17], fov: 34, bokeh: 0 };
  return shake(camKeys(f, [[A.from, serre], [RECUL, pousse, E.linear], [A.to - 2, large, E.inOut]]), f, IMPACT, 0.06, 10, 10);
}

export const propsA = (f: number, lumiere: LumiereMondo): MondoGuideProps => ({
  f,
  cam: camA,
  depuis: A.from,
  ecran: { x: 232, y: 860, largeur: 216, sol: 5, tailleMax: 0.9 },
  voix: L01,
  lumiere,
  gestes: [
    G.pointer({ a: mot(L01, 'bloc') - 2, fin: IMPACT + 1, cible: LOGEMENT }),
    G.rebondir({ a: IMPACT }),
  ],
});

const PlanA: React.FC<{ f: number; lumiere: LumiereMondo }> = ({ f, lumiere }) => {
  const z = kf(f, [[0, 21.75], [mot(L01, 'environ'), 21.62, E.out], [mot(L01, 'bloc'), 21.55], [mot(L01, 'bloc') + 4, 21.32, E.out], [IMPACT - 4, 21.28], [IMPACT, 20, E.in]]);
  const tasse = 1 + wobbleCos(f, IMPACT, -0.15, 3.2, 7);
  return (
    <Stage width={W} height={H} cam={camA(f)} look={DESERT_AUBE} shadowSize={22} shadowCenter={[24, 4, 22]} frame={f}>
      <VoxelWorld grid={mondeA()} />
      <group position={[24, 4, z]} scale={[1 / Math.sqrt(tasse), tasse, 1 / Math.sqrt(tasse)]}>
        <VoxelWorld grid={bloc()} />
      </group>
      <MondoGuide {...propsA(f, lumiere)} />
    </Stage>
  );
};

// ---------------------------------------------------------------------------------------------
// B — la fosse au soir (L07)
// ---------------------------------------------------------------------------------------------

const L07: LigneVoix = { ...ligne('L07'), from: PB.from + 6 };
export const SOMMET: V3 = [58, 22, 14];

let grilleB: Grid | null = null;
function mondeB(): Grid {
  if (grilleB) return grilleB;
  const g = new Grid(84, 30, 70);
  g.fill(0, 0, 0, 83, 9, 69, B.calcaire); // le plateau (dessus à y = 10)
  g.fill(20, 4, 30, 44, 9, 56, B.air); // la fosse (fond à y = 4)
  for (let k = 0; k < 3; k++) g.fill(20, 4 + 2 * k, 30, 21 + k, 5 + 2 * k, 56, B.calcaire); // gradins du flanc ouest
  for (let x = 20; x <= 44; x++) for (let z = 30; z <= 56; z++) if ((x * 5 + z * 3) % 13 === 0) g.set(x, 3, z, B.sand);
  for (let x = 0; x < 84; x++) for (let z = 0; z < 70; z++) if (g.get(x, 9, z) && (x * 7 + z * 11) % 9 === 0) g.set(x, 9, z, (x + z) % 2 ? B.sand : B.calcaireClair);
  // un massif en gradins au nord-est (le chantier, tout près) : 5 de montée pour 4 de retrait
  for (let k = 0; k < 4; k++) g.fill(46 + 4 * k, 10 + 5 * k, 2 + 4 * k, 70 - 4 * k, 14 + 5 * k, 26 - 4 * k, k % 2 ? B.calcaire : B.calcaireClair);
  grilleB = g;
  return g;
}

const PAN = mot(L07, 'Une') + 3;
export function camB(f: number): Cam {
  const fosse: Cam = { pos: [31, 6.0, 46], target: [28, 8.9, 30], fov: 32 };
  const fosse2: Cam = { pos: [31.3, 6.1, 45.4], target: [28.1, 8.9, 30], fov: 32 };
  const dehors: Cam = { pos: [33, 13.5, 50], target: [48, 13.5, 14], fov: 34 };
  return camKeys(f, [[PB.from, fosse], [PAN, fosse2, E.linear], [PAN + 22, dehors, E.inOut], [PB.to, { ...dehors, pos: [33.4, 13.6, 49.2] }, E.linear]]);
}

export const propsB = (f: number, lumiere: LumiereMondo): MondoGuideProps => ({
  f,
  cam: camB,
  depuis: PB.from,
  ecran: { x: 262, y: 575, largeur: 250, distance: 20 },
  voix: L07,
  lumiere,
  expression: f < mot(L07, 'Une') ? 'curieux' : 'neutre',
  gestes: [
    G.surgir({ a: mot(L07, 'Alors') - 2, de: [0, -1.45, 0] }),
    G.menton({ debut: mot(L07, 'rythme'), fin: mot(L07, 'Une') - 6 }),
    G.demiTour({ a: mot(L07, 'Une') - 1, retour: mot(L07, 'juste') + 1, angle: 50 }),
    G.pointer({ a: mot(L07, 'Une') + 1, fin: mot(L07, 'juste') - 2, cible: SOMMET, fleche: true }),
    G.exprimer({ debut: mot(L07, 'juste') + 3, fin: PB.to, expression: 'joie' }),
    G.hocher({ a: mot(L07, 'côté') }),
  ],
});

const PlanB: React.FC<{ f: number; lumiere: LumiereMondo }> = ({ f, lumiere }) => (
  <Stage width={W} height={H} cam={camB(f)} look={DESERT_SOIR} shadowSize={46} shadowCenter={[36, 10, 34]} frame={f}>
    <VoxelWorld grid={mondeB()} />
    <MondoGuide {...propsB(f, lumiere)} />
  </Stage>
);

// ---------------------------------------------------------------------------------------------
// C — la maquette en look studio (L08 mimé, puis L11)
// ---------------------------------------------------------------------------------------------

const LOOK_LABO: Look = {
  ...GOLDEN_HOUR,
  sunDir: [-0.42, 0.62, 0.66],
  sunColor: '#ffe6c2',
  sunIntensity: 1.7,
  skyLight: '#aab8ee',
  groundLight: '#4a5088',
  hemiIntensity: 0.85,
  horizon: '#2b3152',
  zenith: '#0d1226',
  fog: '#151a30',
  fogNear: 60,
  fogFar: 200,
  exposure: 1.0,
  bloom: 0.12,
  vignette: 0.42,
  saturation: 0.12,
  contrast: 0.06,
};

/** La maquette : des blocs au cinquième de leur taille (1 cellule = 0,2 bloc). */
const MINI = 0.2;
let grilleC: Grid | null = null;
function mondeC(): Grid {
  if (grilleC) return grilleC;
  const g = new Grid(30, 4, 24);
  g.fill(0, 0, 0, 29, 0, 23, B.log); // la table
  g.fill(9, 1, 8, 20, 2, 15, B.calcaire); // le bac
  g.fill(10, 1, 9, 19, 2, 14, B.air);
  g.fill(10, 1, 9, 19, 1, 11, B.sand); // couloir sec
  g.fill(10, 1, 12, 19, 1, 14, B.sableMouille); // couloir mouillé
  grilleC = g;
  return g;
}
const ORIGINE_C: V3 = [-15 * MINI, 0, -12 * MINI];
/** Dessus du sable (monde) et axe du couloir sec. */
const SABLE_Y = 2 * MINI;
const COULOIR_Z = ORIGINE_C[2] + 10.5 * MINI;

export const camC = (f: number): Cam => camKeys(f, [[C.from, { pos: [0.2, 4.4, 9.2], target: [0.1, 0.75, 0], fov: 30 }], [C.to, { pos: [-0.1, 4.25, 8.9], target: [0, 0.8, 0], fov: 30 }, E.linear]]);

// à sec : un coup long et pénible ; puis (le sable est « mouillé ») un coup vif : il part trop vite et manque de basculer
const COUPS = [C.from + 5, C.from + 20], EFFORTS = [1, 0], CRANS = [0.12, 0.55];
const FIN_CORDE = C.from + 31;
const dit = ligne('L11');
/** Dans ce test il ne dit que la fin de L11, « On en débat encore. », à partir de C + 40. */
const L11: LigneVoix = { ...dit, from: C.from + 40 - Math.round(dit.mots[10].debut_s * 30), mots: dit.mots.slice(10) };
const traineauX = (f: number) => -0.75 + avanceCorde(f, COUPS, EFFORTS).reduce((s, v, i) => s + v * CRANS[i], 0);
/** Point (fixe) où la lune tient la corde : la corde monte du traîneau vers Mondo. */
const PRISE: V3 = [0.62, SABLE_Y + 0.62, COULOIR_Z + 0.1];
const TIRE: V3 = [0.9, 0.42, 0.08];
const variante = (getInputProps() as { variante?: string }).variante;

export const propsC = (f: number, lumiere: LumiereMondo): MondoGuideProps => ({
  f,
  cam: camC,
  depuis: C.from,
  // la variante « tapote » essaie aussi la pose LIBRE dans le monde (prop `monde`) au lieu de l'accroche à l'écran
  ...(variante === 'tapote' ? { monde: { at: [0.18, 1.7, 0.16] as V3, taille: 0.67 } } : { ecran: { x: 570, y: 650, largeur: 380, distance: 9.4 } }),
  voix: L11,
  lumiere,
  gestes:
    variante === 'tapote'
      ? [G.tapoter({ debut: C.from + 12, cible: [0.2, SABLE_Y, COULOIR_Z], coups: 3, periode: 5 }), G.clin({ a: C.from + 28 }), G.pencher({ debut: C.from + 40, fin: C.from + 80, vers: [-0.6, SABLE_Y, COULOIR_Z], expression: 'curieux' }), G.sursauter({ a: C.from + 56 })]
      : [
          G.tirer({ debut: C.from - 3, fin: FIN_CORDE, prise: PRISE, coups: COUPS, course: [0.14, 0.5], vers: TIRE, effort: EFFORTS }),
          G.basculer({ a: COUPS[1] + 2, vers: [1, 0, 0] }),
          G.balancer({ debut: mot(L11, 'On'), milieu: mot(L11, 'débat'), fin: mot(L11, 'encore') }),
          G.hausser({ a: mot(L11, 'encore'), fin: C.to + 20 }),
        ],
});

/** Une corde tendue : une chaîne de petits pavés entre deux points. */
const Corde: React.FC<{ de: V3; a: V3 }> = ({ de, a }) => {
  const n = Math.max(2, Math.round(Math.hypot(a[0] - de[0], a[1] - de[1], a[2] - de[2]) / 0.045));
  return (
    <>
      {Array.from({ length: n + 1 }, (_, i) => {
        const t = i / n;
        return <Box key={i} size={[0.036, 0.036, 0.036]} at={[de[0] + (a[0] - de[0]) * t, de[1] + (a[1] - de[1]) * t, de[2] + (a[2] - de[2]) * t]} color={i % 2 ? '#c9a66b' : '#a8844c'} />;
      })}
    </>
  );
};

const PlanC: React.FC<{ f: number; lumiere: LumiereMondo }> = ({ f, lumiere }) => {
  const props = propsC(f, lumiere);
  const pose = poseMondoGuide(props);
  const x = traineauX(f);
  const tient = variante !== 'tapote' && f <= FIN_CORDE + 1;
  const crochet: V3 = [x + 0.19, SABLE_Y + 0.08, COULOIR_Z];
  return (
    <Stage width={W} height={H} cam={camC(f)} look={LOOK_LABO} shadowSize={6} shadowCenter={[0, 1, 0]} frame={f}>
      <group position={ORIGINE_C} scale={MINI}>
        <VoxelWorld grid={mondeC()} />
      </group>
      {/* le mini-traîneau et son mini-bloc */}
      <Box size={[0.36, 0.035, 0.04]} at={[x, SABLE_Y + 0.018, COULOIR_Z - 0.09]} color="#8a5a35" />
      <Box size={[0.36, 0.035, 0.04]} at={[x, SABLE_Y + 0.018, COULOIR_Z + 0.09]} color="#8a5a35" />
      <Box size={[0.3, 0.03, 0.24]} at={[x, SABLE_Y + 0.05, COULOIR_Z]} color="#a06c3f" />
      <group position={[x - 0.11, SABLE_Y + 0.065, COULOIR_Z - 0.11]} scale={0.22}>
        <VoxelWorld grid={bloc()} />
      </group>
      {/* la corde : du traîneau à la lune tant qu'elle la tient, posée sur le sable sinon */}
      <Corde de={crochet} a={tient ? pose.lune : [x + 0.75, SABLE_Y + 0.02, COULOIR_Z + 0.03]} />
      <MondoGuide {...props} />
    </Stage>
  );
};

// ---------------------------------------------------------------------------------------------
// Variante « realisateur » — D : S08 en entier ; E : la fin de S11. Écrit comme dans un chapitre : tout est calé
// sur les mots (imageMot), rien n'est compté à la main.
// ---------------------------------------------------------------------------------------------

const D = { from: 0, to: 126 }, PE = { from: 126, to: 222 };
/** La phrase commence 6 images après la coupe, comme dans la vidéo (AVANCE_COUPE). */
const L08: LigneVoix = { ...ligne('L08'), from: D.from + 6 };
const m8 = (q: string | [string, number], fin = false) => imageMot(L08, q, fin);
const COULOIR_SEC = ORIGINE_C[2] + 10.5 * MINI, COULOIR_MOUILLE = ORIGINE_C[2] + 13.5 * MINI;

export const camD = (f: number): Cam =>
  camKeys(f, [
    [D.from, { pos: [0.3, 4.4, 9.2], target: [0.1, 0.7, -0.1], fov: 30 }],
    [m8('mouillant'), { pos: [0.25, 4.4, 9.2], target: [0.1, 0.72, 0], fov: 30 }, E.linear],
    [m8('labo'), { pos: [-0.1, 4.3, 9.0], target: [0, 0.8, 0.25], fov: 30 }, E.inOut],
    [D.to, { pos: [-0.2, 4.25, 8.9], target: [0, 0.8, 0.3], fov: 30 }, E.linear],
  ]);

const PLACE_D = { x: 600, y: 590, largeur: 340, distance: 9.4 };
/** Où est Mondo (monde) au début du plan : sert à placer les deux prises de corde sous lui, à sa gauche. */
const MONDO_D = ancreEcran(camD(D.from), PLACE_D.x, PLACE_D.y, PLACE_D);
const DIAM_D = 1.5 * MONDO_D.taille;
const PRISE_SEC: V3 = [MONDO_D.centre[0] - 0.42 * DIAM_D, MONDO_D.centre[1] - 0.62 * DIAM_D, MONDO_D.centre[2] + 0.25 * DIAM_D];
const PRISE_MOUILLE: V3 = [PRISE_SEC[0] + 0.1, PRISE_SEC[1], PRISE_SEC[2] + 0.3];
const X0_TRAINEAU = -0.8;
const crochetDe = (x: number, z: number): V3 => [x + 0.19, SABLE_Y + 0.08, z];
const versDe = (de: V3, a: V3): V3 => [a[0] - de[0], a[1] - de[1], a[2] - de[2]];
// à sec : un seul coup, long (10 images), dès la coupe ; mouillé : un trait vif sur « divisé »
const COUP_SEC = [D.from + 4], COUP_MOUILLE = [m8('divisé') + 1];
const LACHE_SEC = m8('mouillant') - 2, REPREND = m8("l'effort") - 3, LACHE_MOUILLE = m8('par') + 2;
const TAPES = m8('mouillant') + 4;
const xSec = (f: number) => X0_TRAINEAU + 0.1 * avanceCorde(f, COUP_SEC, 1)[0];
const xMouille = (f: number) => X0_TRAINEAU + 0.6 * avanceCorde(f, COUP_MOUILLE, 0)[0];

export const propsD = (f: number, lumiere: LumiereMondo): MondoGuideProps => ({
  f,
  cam: camD,
  depuis: D.from,
  ecran: PLACE_D,
  voix: L08,
  lumiere,
  gestes: [
    // il tient déjà la corde à la coupe ; un coup à sec, pénible
    G.tirer({ debut: D.from - 8, fin: LACHE_SEC, prise: PRISE_SEC, coups: COUP_SEC, course: 0.16, vers: versDe(crochetDe(X0_TRAINEAU, COULOIR_SEC), PRISE_SEC), effort: 1 }),
    // « mouillant » : la lune lâche la corde et tapote le sable du second couloir (les gouttes tombent aux contacts)
    G.tapoter({ debut: TAPES, cible: [-0.25, SABLE_Y, COULOIR_MOUILLE], coups: 3, periode: 5, hauteur: 0.22 }),
    // « l'effort est divisé » : il reprend la corde de l'autre traîneau et tire d'un trait
    G.tirer({ debut: REPREND, fin: LACHE_MOUILLE, prise: PRISE_MOUILLE, coups: COUP_MOUILLE, course: 0.55, vers: versDe(crochetDe(X0_TRAINEAU, COULOIR_MOUILLE), PRISE_MOUILLE), effort: 0 }),
    // ça part trop vite : il manque de basculer
    G.basculer({ a: COUP_MOUILLE[0] + 2, vers: [1, 0, 0] }),
    G.exprimer({ debut: m8('deux'), fin: m8('environ') + 2, expression: 'joie', joues: true }),
    G.clin({ a: m8('environ') + 2, duree: 14 }),
  ],
});

const MiniTraineau: React.FC<{ x: number; z: number }> = ({ x, z }) => (
  <>
    <Box size={[0.36, 0.035, 0.04]} at={[x, SABLE_Y + 0.018, z - 0.09]} color="#8a5a35" />
    <Box size={[0.36, 0.035, 0.04]} at={[x, SABLE_Y + 0.018, z + 0.09]} color="#8a5a35" />
    <Box size={[0.3, 0.03, 0.24]} at={[x, SABLE_Y + 0.05, z]} color="#a06c3f" />
    <group position={[x - 0.11, SABLE_Y + 0.065, z - 0.11]} scale={0.22}>
      <VoxelWorld grid={bloc()} />
    </group>
  </>
);

const PlanD: React.FC<{ f: number; lumiere: LumiereMondo }> = ({ f, lumiere }) => {
  const props = propsD(f, lumiere);
  // la corde s'attache à la lune : sa position MONDE vient de la pose
  const pose = poseMondoGuide(props);
  const xs = xSec(f), xm = xMouille(f);
  const tientSec = f <= LACHE_SEC + 1, tientMouille = f >= REPREND - 1 && f <= LACHE_MOUILLE + 1;
  return (
    <Stage width={W} height={H} cam={camD(f)} look={LOOK_LABO} shadowSize={6} shadowCenter={[0, 1, 0]} frame={f}>
      <group position={ORIGINE_C} scale={MINI}>
        <VoxelWorld grid={mondeC()} />
      </group>
      <MiniTraineau x={xs} z={COULOIR_SEC} />
      <MiniTraineau x={xm} z={COULOIR_MOUILLE} />
      <Corde de={crochetDe(xs, COULOIR_SEC)} a={tientSec ? pose.lune : [xs + 0.8, SABLE_Y + 0.02, COULOIR_SEC + 0.03]} />
      <Corde de={crochetDe(xm, COULOIR_MOUILLE)} a={tientMouille ? pose.lune : [xm + 0.8, SABLE_Y + 0.02, COULOIR_MOUILLE - 0.03]} />
      {/* les gouttes : trois cubes bleus qui tombent aux contacts du tapotement */}
      {[0, 1, 2].map((i) => {
        const t = f - (TAPES + 5 * i);
        return t >= 0 && t < 7 ? <Box key={i} size={[0.05, 0.05, 0.05]} at={[-0.25 + 0.09 * (i - 1), SABLE_Y + 0.3 - 0.045 * t, COULOIR_MOUILLE + 0.04 * (i - 1)]} color="#5aa9ff" /> : null;
      })}
      <MondoGuide {...props} />
    </Stage>
  );
};

/** La phrase L11 calée pour que « Comment » tombe 6 images après le début du plan E. */
const L11E: LigneVoix = (() => {
  const l = ligne('L11');
  return { ...l, from: PE.from + 6 - Math.round(l.mots[7].debut_s * 30) };
})();
const m11 = (q: string | [string, number], fin = false) => imageMot(L11E, q, fin);
/** Mondo ne dit que « On en débat encore. » : le reste de la phrase est dit hors champ. */
const DIT_E = extraitVoix(L11E, ['On', 1]);
const MONTE = m11('montaient') + 1;
const POINT_INTERRO = m11('débat') + 1;

export function camE(f: number): Cam {
  const arrive: Cam = { pos: [25.9, 6.1, 38], target: [24.8, 4.9, 20.5], fov: 30, bokeh: 0.5 };
  const pose: Cam = { pos: [25.4, 5.9, 36.5], target: [24.8, 4.74, 20.5], fov: 30, bokeh: 0.5 };
  return camKeys(f, [[PE.from, arrive], [MONTE, pose, E.out], [PE.to, { ...pose, pos: [25.2, 5.87, 36.1] }, E.linear]]);
}

export const propsE = (f: number, lumiere: LumiereMondo): MondoGuideProps => ({
  f,
  cam: camE,
  depuis: PE.from,
  // il flotte juste DEVANT la rangée (sa face est à 15,5 blocs de la caméra), jamais dans la pierre : c'est la ligne
  // de coupe de G.surgir (`bord`, l'arête haute de la rangée) qui le fait monter « de derrière » elle
  ecran: { x: 770, y: 640, largeur: 250, distance: 14.5 },
  voix: DIT_E,
  lumiere,
  gestes: [
    // `bord` = l'arête haute de la rangée (deux points) : il monte de derrière elle, même si la caméra plonge
    G.surgir({ a: MONTE, de: [0, -1.5, 0], bord: [[20, 5, 21], [30, 5, 21]] }),
    G.pencher({ debut: MONTE + 8, fin: m11(['On', 1]) - 4, vers: LOGEMENT, expression: 'inquiet' }),
    G.balancer({ debut: m11(['On', 1]), milieu: m11('débat'), fin: m11('encore') }),
    G.hausser({ a: m11('encore'), fin: m11('encore', true) + 5 }),
    G.sursauter({ a: POINT_INTERRO, force: 0.7, duree: 8 }),
    G.pencher({ debut: m11('encore', true) + 9, fin: PE.to + 30, vers: LOGEMENT, expression: 'curieux' }),
  ],
});

const PlanE: React.FC<{ f: number; lumiere: LumiereMondo }> = ({ f, lumiere }) => (
  <Stage width={W} height={H} cam={camE(f)} look={DESERT_SOIR} shadowSize={22} shadowCenter={[24, 4, 22]} frame={f}>
    <VoxelWorld grid={mondeA()} />
    <MondoGuide {...propsE(f, lumiere)} />
  </Stage>
);

// ---------------------------------------------------------------------------------------------
// Les calques de contrôle
// ---------------------------------------------------------------------------------------------

/** Contrôle des zones interdites sur les 300 images (bande des sous-titres, coin du filigrane, bord du cadre). */
let fautesTest: string | null = null;
function fautes(): string {
  if (fautesTest === null) {
    const vues: string[] = [];
    const fin = variante === 'realisateur' ? PE.to : C.to;
    for (let f = 0; f < fin; f++) {
      const props = variante === 'realisateur' ? (f < D.to ? propsD(f, LUMIERE_MONDO.studio) : propsE(f, LUMIERE_MONDO.soir)) : f < A.to ? propsA(f, LUMIERE_MONDO.desert) : f < PB.to ? propsB(f, LUMIERE_MONDO.soir) : propsC(f, LUMIERE_MONDO.studio);
      const z = zonesTouchees(poseMondoGuide(props));
      if (z.length) vues.push(`${f}:${z.join('+')}`);
    }
    fautesTest = vues.length ? `ZONES TOUCHÉES ${vues.slice(0, 6).join(' ')}${vues.length > 6 ? ` … (${vues.length} images)` : ''}` : `zones interdites : aucune sur ${fin} images`;
  }
  return fautesTest;
}

const Guides: React.FC<{ f: number; plan: string; pose: { x: number; y: number; largeur: number } | null; ligneVoix: LigneVoix | null }> = ({ f, plan, pose, ligneVoix }) => {
  const z = FILIGRANE.zone;
  const enCours = ligneVoix?.mots.find((m) => f >= ligneVoix.from + m.debut_s * 30 - 0.5 && f < ligneVoix.from + m.fin_s * 30 - 0.5);
  return (
    <AbsoluteFill style={{ fontFamily: 'monospace', color: '#fff' }}>
      <div style={{ position: 'absolute', left: 0, top: 1180, width: W, height: 240, boxSizing: 'border-box', borderTop: '3px dashed rgba(255,80,110,0.8)', borderBottom: '3px dashed rgba(255,80,110,0.8)' }} />
      <div style={{ position: 'absolute', left: z.x0, top: z.y0, width: z.x1 - z.x0, height: z.y1 - z.y0, boxSizing: 'border-box', border: '3px dashed rgba(255,80,110,0.8)' }} />
      <div style={{ position: 'absolute', left: 0, top: 1262, width: W, textAlign: 'center', fontSize: 64, fontWeight: 700, textShadow: '0 0 12px #000, 0 4px 0 #000' }}>{enCours ? enCours.mot.toUpperCase() : ''}</div>
      <div style={{ position: 'absolute', left: 40, top: 1800, fontSize: 28, opacity: 0.85, textShadow: '0 0 8px #000' }}>
        {plan} · image {f}
        {pose ? ` · Mondo ${Math.round(pose.x)}, ${Math.round(pose.y)} ⌀ ${Math.round(pose.largeur)} px` : ''}
        <br />
        {fautes()}
      </div>
    </AbsoluteFill>
  );
};

export const PyramideTestMondo: React.FC = () => {
  const f = useCurrentFrame();
  const entree = getInputProps() as { guides?: boolean; lumiere?: keyof typeof LUMIERE_MONDO; essai?: Partial<LumiereMondo> };
  const force = entree.lumiere ? LUMIERE_MONDO[entree.lumiere] : null;
  const reel = variante === 'realisateur';
  const g = reel ? Math.min(f, PE.to - 1) : f;
  const plan = reel ? (g < D.to ? 'D' : 'E') : f < A.to ? 'A' : f < PB.to ? 'B' : 'C';
  const base = force ?? (plan === 'A' ? LUMIERE_MONDO.desert : plan === 'B' || plan === 'E' ? LUMIERE_MONDO.soir : LUMIERE_MONDO.studio);
  const lumiere = React.useMemo(() => (entree.essai ? { ...base, ...entree.essai } : base), [base]);
  const props = plan === 'A' ? propsA(g, lumiere) : plan === 'B' ? propsB(g, lumiere) : plan === 'C' ? propsC(g, lumiere) : plan === 'D' ? propsD(g, lumiere) : propsE(g, lumiere);
  const pose = poseMondoGuide(props);
  const titre = { A: 'A · DESERT_AUBE · L01', B: 'B · DESERT_SOIR · L07', C: 'C · studio · corde puis L11', D: 'D · studio · S08 entier (L08)', E: 'E · DESERT_SOIR · fin de S11 (L11)' }[plan];
  const dite = { A: L01, B: L07, C: L11, D: L08, E: L11E }[plan];
  return (
    <AbsoluteFill style={{ background: '#0d1226' }}>
      {plan === 'A' ? <PlanA f={g} lumiere={props.lumiere!} /> : plan === 'B' ? <PlanB f={g} lumiere={props.lumiere!} /> : plan === 'C' ? <PlanC f={g} lumiere={props.lumiere!} /> : plan === 'D' ? <PlanD f={g} lumiere={props.lumiere!} /> : <PlanE f={g} lumiere={props.lumiere!} />}
      {entree.guides === false ? null : <Guides f={g} plan={titre} pose={pose.visible ? pose.ecran : null} ligneVoix={dite} />}
      {variante === 'fin' && f >= 258 ? <FinDeVideo f={f - 258} /> : null}
      {plan === 'E' && g >= POINT_INTERRO && entree.guides !== false ? <div style={{ position: 'absolute', left: 430, top: 560, fontSize: 200, fontWeight: 900, fontFamily: 'monospace', color: '#ffd23f', textShadow: '0 8px 0 #000' }}>?</div> : null}
    </AbsoluteFill>
  );
};
