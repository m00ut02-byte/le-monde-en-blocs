import React from 'react';
import { AbsoluteFill } from 'remotion';
import { Stage } from '../../../kit/Stage';
import { Cam, camKeys, shake, V3 } from '../../../kit/camera';
import { E } from '../../../../anim/motion';
import { AssiseTravail } from '../../decors/Pyramide';
import { FileSilhouettes, SILHOUETTE_VITESSE } from '../../../persos/Silhouettes';
import type { TypeSilhouette } from '../../../persos/Silhouettes';
import { Convoi, instantsConvoi } from '../../objets/Convoi';
import type { OptionsConvoi } from '../../objets/Convoi';
import { BADGE_PLAQUE, BadgeTexte, TEXTES } from '../../habillage/ui';
import { BlocPierre } from '../../objets';
import { H, SHOTS, W, motDe } from '../../timing';
import type { Cue } from '../../timing';
import sons from '../../sons.json';
import { LOOK_C1, R, TOCS_S02, Y, cadrer, celluleLogement } from './commun';

// S02 — LA CADENCE. Même assise, travelling le long de la rangée : trois équipes, trois blocs, trois « toc » RÉGULIERS
// (juste avant « 10 », dans la virgule avant « tous », après « jours. » : voir TOCS_S02). Chaque équipe qui a posé dégage son traîneau vide et sort du cadre.

const PLAN = SHOTS.S02;
/** trois logements espacés de 12 unités : un convoi fait 9,7 de long, le suivant doit tenir derrière lui */
export const LOGEMENTS_S02 = [0, 3, 6];

export const S02_CONVOIS: OptionsConvoi[] = LOGEMENTS_S02.map((k, i) => {
  const L = R.logements[k];
  const I = TOCS_S02[i];
  const duree = 10; // pose rapide, à une poussée : les « toc » sont rapprochés
  const dernier = I - duree - 8; // le dernier élan (7 images) finit quand la glisse commence
  return {
    de: L.approche,
    vers: L.arret,
    ancre: 'arrivee',
    aCoups: [dernier - 54, dernier - 36, dernier - 18, dernier],
    pas: 0.3,
    haleurs: 8,
    detailles: ['D3', 'G3'], // les deux haleurs de tête du cadre : les plus proches du traîneau
    leviersDetailles: 1,
    celluleBloc: celluleLogement(k),
    pose: { logement: L.sol, impact: I, poussees: 1, duree, anticipation: 5, graine: i + 1, poussiere: 2 },
    degage: I + 5, // sitôt le bloc calé, l'équipe repart avec son traîneau vide
    // (tour 2 : graines choisies pour que les trois hommes au levier et les haleurs détaillés n'aient pas le même
    // physique — carnation et coupe — d'une équipe à l'autre : on ne doit pas croire revoir la même équipe)
    graine: ['equipe20', 'equipe2d', 'equipe22'][i],
    contreJour: 0.2,
  } as OptionsConvoi;
});
export const INSTANTS_S02 = S02_CONVOIS.map((c) => instantsConvoi(c));

// ——— la caméra ———
// Même regard que la pose de S01 (de trois quarts, en légère plongée : on voit le logement, le bloc qui y glisse et les
// visages des hommes au levier), mais l'action est cadrée entre le badge et les sous-titres. Le travelling longe la
// rangée par BONDS : il est posé sur chaque logement à l'instant de son « toc » et file de l'un à l'autre entre deux.
const VUE = (k: number, dx: number): Cam => {
  const c = R.logements[k].centre;
  // (tour 2 : le logement glisse de 180 px vers la gauche et le cadre s'élargit, 12,3 → 14 : les deux haleurs détaillés
  // entrent avec leurs têtes ; avant, on ne voyait que deux hommes au levier « poser un bloc de 2,5 tonnes »)
  return cadrer([c[0] + dx, c[1], c[2]], [600, 880], -42, 13, 14, 40, 0.6);
};
const [K1, K2, K3] = LOGEMENTS_S02;
/**
 * Les deux bonds du travelling (images de départ et d'arrivée). Le premier est très bref : « 10 » et « jour, » ne sont
 * séparés que d'une demi-seconde, la caméra doit être arrivée quand le deuxième bloc bascule.
 */
export const BONDS_S02 = [
  { de: TOCS_S02[0] + 2, a: TOCS_S02[1] - 8 },
  { de: TOCS_S02[1] + 3, a: TOCS_S02[2] - 8 },
];
export function camS02(f: number): Cam {
  let cam = camKeys(f, [
    [PLAN.from, VUE(K1, -0.75)],
    [BONDS_S02[0].de, VUE(K1, 0.1), E.linear],
    [BONDS_S02[0].a, VUE(K2, -0.25), E.inOut],
    [BONDS_S02[1].de, VUE(K2, 0.1), E.linear],
    [BONDS_S02[1].a, VUE(K3, -0.45), E.inOut],
    [PLAN.to, VUE(K3, 0.4), E.linear],
  ]);
  for (const t of TOCS_S02) cam = shake(cam, f, t, 0.075, 10, 8);
  return cam;
}

// ——— des porteurs passent à droite de chaque arrêt de la caméra, HORS CHAMP : seules leurs ombres longues traversent
// les dalles du premier plan, sous les sous-titres (soleil rasant à l'est-sud-est, ombres de huit à neuf blocs).
// Un groupe n'est dessiné que tant que la caméra n'est pas passée à sa hauteur : elle ne les a jamais dans le champ.
const TYPES_PORTEURS: TypeSilhouette[][] = [['marcheur', 'jarre', 'marcheur'], ['panier', 'marcheur', 'jarre'], ['jarre', 'panier', 'marcheur']];
const PORTEURS = LOGEMENTS_S02.map((k) => {
  const x = VUE(k, 0).pos[0];
  return { de: [x + 0.6, Y, -50.7] as V3, vers: [x + 3.4, Y, -50.2] as V3, jusqua: x + 1.3 };
});

/** Point de la terrasse vu au pixel (x, y) de l'écran par la caméra `cam`. */
function auSol(cam: Cam, x: number, y: number): V3 {
  const F0: V3 = [cam.target[0] - cam.pos[0], cam.target[1] - cam.pos[1], cam.target[2] - cam.pos[2]];
  const n = Math.hypot(F0[0], F0[1], F0[2]);
  const F: V3 = [F0[0] / n, F0[1] / n, F0[2] / n];
  const d = Math.hypot(F[2], F[0]);
  const D: V3 = [-F[2] / d, 0, F[0] / d];
  const U: V3 = [D[1] * F[2] - D[2] * F[1], D[2] * F[0] - D[0] * F[2], D[0] * F[1] - D[1] * F[0]];
  const tv = Math.tan((cam.fov * Math.PI) / 360);
  const nx = ((x - W / 2) / (H / 2)) * tv, ny = ((H / 2 - y) / (H / 2)) * tv;
  const dir: V3 = [F[0] + nx * D[0] + ny * U[0], F[1] + nx * D[1] + ny * U[1], F[2] + nx * D[2] + ny * U[2]];
  const t = (Y - cam.pos[1]) / dir[1];
  return [cam.pos[0] + dir[0] * t, Y, cam.pos[2] + dir[2] * t];
}
/**
 * (Tour 1) À chaque arrêt de la caméra, un petit bloc et des éclats au PREMIER PLAN, en bas à gauche : le bas de l'image
 * n'est plus un dallage nu, et ils défilent pendant les bonds du travelling (profondeur).
 */
const ATTENTE_S02: { p: V3; lacet: number; cellule: V3; taille?: number }[] = LOGEMENTS_S02.flatMap((k, i) => {
  const cam = VUE(k, 0);
  // (si près de la caméra, un bloc entier d'une unité ferait 700 px de haut et cacherait l'action : ce sont des éclats
  // de taille et un petit bloc d'angle, tous SOUS la bande des sous-titres)
  const a = auSol(cam, 95, 1830), b = auSol(cam, 440, 1800), c = auSol(cam, 300, 1560);
  return [
    { p: a, lacet: 8 + 9 * i, cellule: [3 + i, 0, 1] as V3, taille: 0.4 },
    { p: b, lacet: 24 - 11 * i, cellule: [5, 0, 9 + i] as V3, taille: 0.2 },
    { p: c, lacet: -18 + 7 * i, cellule: [2 + i, 0, 6] as V3, taille: 0.13 },
  ];
});

const BADGE_DEBUT = motDe('L02', 'En') - BADGE_PLAQUE;

export const PlanS02: React.FC<{ f: number; camForcee?: Cam }> = ({ f, camForcee }) => {
  const cam = camForcee ?? camS02(f);
  return (
    <AbsoluteFill>
      <Stage width={W} height={H} cam={cam} look={LOOK_C1} shadowSize={22} frame={f}>
        <AssiseTravail cote="est" vides={LOGEMENTS_S02} />
        {S02_CONVOIS.map((c, i) => (
          <Convoi key={i} f={f} {...c} />
        ))}
        {ATTENTE_S02.map((b, i) => (
          <BlocPierre key={`att${i}`} position={b.p} rotation={[0, b.lacet, 0]} cellule={b.cellule} taille={b.taille} sol={Y} />
        ))}
        {PORTEURS.map((p, i) =>
          cam.pos[0] <= p.jusqua ? (
            <FileSilhouettes key={i} f={f} de={p.de} vers={p.vers} n={3} type={TYPES_PORTEURS[i]} yaw={90} glisse={(f - PLAN.from) * SILHOUETTE_VITESSE} decalage={5} desordre={0.2} graine={`porteurs2${i}`} contreJour={0.2} />
          ) : null,
        )}
      </Stage>
      <BadgeTexte f={f} debut={BADGE_DEBUT} surtitre={TEXTES.S02.surtitre} ligne={TEXTES.S02.ligne} accent={motDe('L02', 'tous')} />
    </AbsoluteFill>
  );
};

const im = (s: number) => Math.round(s * 30);
const TOCS_SONS = ['toc_a', 'toc_b', 'toc_c'];
/** gain d'un son du catalogue, baissé de `ecart` dB (les bruits d'effort de S02 passent sous la voix : L02 était la phrase la moins intelligible) */
const plusBas = (son: string, ecart: number) => Math.round((((sons as unknown as Record<string, { gain_db_conseille?: number }>)[son]?.gain_db_conseille ?? 0) - ecart) * 10) / 10;
export const CUES_S02: Cue[] = [
  { id: 's02_badge', image: BADGE_DEBUT + BADGE_PLAQUE, son: 'tampon_claque', gain_db: -12, note: 'le badge « HYPOTHÈSE DE CALCUL » se plaque' },
  { id: 's02_bond0', image: BONDS_S02[0].a - im(sons.whoosh_bond_a.repere_s.arret), son: 'whoosh_bond_a', gain_db: -16, note: 'le travelling file au logement suivant : le « tup » du fichier tombe sur l’arrivée' },
  { id: 's02_bond1', image: BONDS_S02[1].a - im(sons.whoosh_bond_c.repere_s.arret), son: 'whoosh_bond_c', gain_db: -17, note: 'le travelling file au dernier logement : le « tup » tombe sur l’arrivée' },
  ...INSTANTS_S02.flatMap((ins, i): Cue[] => [
    // (tour 2 : plus aucun bruit d'effort — à-coups, traîneaux qui repartent — sous la voix, continue de « En » à « jour, » :
    // L02 était la phrase la moins dégagée ; il reste le métronome : glisse → toc, et les deux bonds de caméra)
    { id: `s02_glisse${i}`, image: TOCS_S02[i] - im(sons.glisse_bloc.duree_s), son: 'glisse_bloc', gain_db: plusBas('glisse_bloc', 4), note: 'finit pile sur le toc' },
    { id: `s02_toc${i}`, image: TOCS_S02[i], son: TOCS_SONS[i], note: `LEITMOTIV : toc ${i + 1} sur 3` },
    ...(i === 2 ? [{ id: `s02_degage${i}`, image: ins.degage ?? TOCS_S02[i] + 5, son: 'bois_frotte', gain_db: -14, note: 'le dernier traîneau vide repart (après la voix)' } as Cue] : []),
  ]),
  // (le troisième « toc » tombe 7 images avant la coupe : ce qui viendrait après la coupe n'est pas joué)
].filter((c) => c.image < PLAN.to);
