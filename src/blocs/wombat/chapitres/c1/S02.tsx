import React from 'react';
import { AbsoluteFill } from 'remotion';
import { Stage } from '../../../kit/Stage';
import type { Look } from '../../../kit/Stage';
import { Cam, V3, dist, mixCam, project } from '../../../kit/camera';
import { hash2 } from '../../../kit/noise';
import { TROT_VITESSE, Wombat } from '../../../persos/Wombat';
import { Bush, REPERES_BUSH as RB } from '../../decors/Bush';
import { COTE_CUBE, Cube, DUREE_POP, PileCubes } from '../../objets/index';
import type { Disposition } from '../../objets/index';
import { CompteurCubes, RegleCm } from '../../habillage/index';
import { H, SHOTS, W, motDe } from '../../timing';
import type { Cue } from '../../timing';
import sons from '../../sons.json';
import { GRAINES_RANGEE, LACETS_RANGEE } from './S01';
import { Caillou, Etincelle, Touffe, cadrer, crepusculeCubes, doux, im, mel, pose, sat } from './commun';

// S02 — DE VRAIS CUBES. Très gros plan sur UN cube de la rangée (le dernier, au bout de la pierre) : il tourne
// lentement comme en vitrine, une étincelle court sur ses arêtes, la règle « 2 CM » se déroule à côté. Sur « près de
// 100 » la caméra recule d'un coup en s'élevant : la pierre plate et sa rangée au premier plan, puis le sentier qui
// file vers l'est ; les piles de cubes surgissent en rafale, de proche en proche, sur la souche, les pierres et le
// long du sentier, pendant que le wombat revient vers nous en trottinant, l'air de rien. Le compteur monte à « ≈ 100 »
// (ding), « PAR JOUR ».

const PLAN = SHOTS.S02;

// ——— le minutage ———
/** le recul part juste avant « près » */
const RECUL = motDe('L02', 'près') - 6;
const RECUL_FIN = RECUL + 20;
/** le compteur claque sur « 100 » */
export const DING_S02 = motDe('L02', '100') + 3;
const COMPTEUR_DEBUT = RECUL + 3;
/** la règle : posée dès que le plan est lu, rangée avant le recul */
const REGLE_DEBUT = PLAN.from + 5;
const REGLE_FIN = RECUL - 5;
/** début du FICHIER de la rafale de pops : son premier pop tombe quand la pierre plate entre en entier dans le cadre */
const RAFALE = RECUL + 5 - im(sons.pop_rafale.repere_s.pops[0]);
const POPS = sons.pop_rafale.repere_s.pops.map((s) => RAFALE + im(s));

// ——— la rangée et le cube en vitrine ———
const RANGEE = RB.vedette.rangee;
const VITRINE = 3;
const CUBE: V3 = RANGEE[VITRINE];
const CENTRE_CUBE: V3 = [CUBE[0], CUBE[1] + COTE_CUBE / 2, CUBE[2]];
/** il tourne d'un demi-tour en ralentissant, et s'arrête exactement dans l'axe de la rangée quand la caméra part */
const TOUR_FIN = RECUL + 8;
const lacetVitrine = (f: number) => LACETS_RANGEE[VITRINE] + 180 * (pose((f - PLAN.from + 6) / (TOUR_FIN - PLAN.from + 6), 1.5) - 1);
/** petit sursaut élastique à la coupe (il vient d'arriver sous l'objectif) */
const ecraseVitrine = (f: number) => 1 + 0.14 * Math.exp(-(f - PLAN.from) / 5) * Math.cos((f - PLAN.from) * 0.9);

// ——— la caméra ———
// Vitrine : longue focale à 1,3 m, légère plongée (on voit trois faces), elle tourne un peu autour du cube en avançant.
// Recul : elle part en arrière vers le sud-ouest en s'élevant et pivote vers l'est ; la pierre plate reste au premier plan.
const CAM_V0 = cadrer(CENTRE_CUBE, [452, 800], 4, 13, 1.34, 26, 2);
const CAM_V1 = cadrer(CENTRE_CUBE, [446, 792], 13, 12, 1.24, 26, 2);
const PIERRE: V3 = [0.15, RB.vedette.yDessus, 0];
const CAM_R0 = cadrer(PIERRE, [215, 1470], 83, 9, 5.6, 50, 0);
const CAM_R1 = cadrer(PIERRE, [200, 1484], 84.5, 8.6, 5.9, 50, 0);
export function camS02(f: number): Cam {
  if (f <= RECUL) return mixCam(CAM_V0, CAM_V1, doux((f - PLAN.from) / (RECUL - PLAN.from)));
  const fin = mixCam(CAM_R0, CAM_R1, sat((f - RECUL_FIN + 6) / (PLAN.to - RECUL_FIN + 6)));
  if (f >= RECUL_FIN) return fin;
  // le recul : part d'un coup (anticipation d'une image), se pose en douceur
  const k = pose((f - RECUL) / (RECUL_FIN - RECUL), 3.2);
  const m = mixCam(CAM_V1, fin, k);
  return { ...m, bokeh: mel(CAM_V1.bokeh ?? 0, 0, sat(k * 1.6)), focus: mel(CAM_V1.focus ?? 1.3, dist(fin.pos, fin.target), k) };
}

/** en vitrine le cube remplit l'écran : soleil encore plus pâle et image moins saturée, sinon son brun vire à l'orange */
function lookS02(f: number, cam: Cam): Look {
  const base = crepusculeCubes(RB.look('crepuscule', cam));
  const k = 1 - sat((f - RECUL) / (RECUL_FIN - RECUL));
  return { ...base, sunIntensity: mel(base.sunIntensity, 2.5, k), saturation: mel(base.saturation, -0.08, k), sunColor: k > 0.5 ? '#ffe2c6' : base.sunColor };
}

// ——— les piles de cubes du sentier ———
type Pile = { at: V3; n: number; disposition: Disposition; lacet: number; cote: number; graine: number; pop: number };
/** triche de perspective : au loin les cubes grossissent (à leur vraie taille ils feraient 10 px) */
const coteLoin = (p: V3) => COTE_CUBE * Math.min(2.8, 1 + 0.05 * Math.max(0, dist(p, CAM_R1.pos) - 6));
type Semis = { x: number; z: number; n: number; d: Disposition };
/** au sol, de part et d'autre du sentier, de la pierre plate à la pierre bombée */
const AU_SOL: Semis[] = [
  { x: 1.25, z: 0.5, n: 3, d: 'rangee' },
  { x: 1.9, z: 2.95, n: 3, d: 'pile' },
  { x: 2.7, z: 0.55, n: 4, d: 'pile' },
  { x: 3.5, z: 3.05, n: 3, d: 'rangee' },
  { x: 4.2, z: 0.45, n: 3, d: 'pile' },
  { x: 5.0, z: 3.1, n: 4, d: 'pile' },
  { x: 6.6, z: 0.35, n: 3, d: 'rangee' },
  { x: 7.3, z: 3.0, n: 3, d: 'pile' },
  { x: 9.9, z: 2.9, n: 4, d: 'pile' },
  { x: 10.6, z: 0.3, n: 3, d: 'pile' },
  { x: 12.0, z: 2.6, n: 3, d: 'rangee' },
  { x: 14.6, z: 0.6, n: 4, d: 'pile' },
];
const PILES: Pile[] = (() => {
  const brut: Omit<Pile, 'pop'>[] = [];
  RB.piedestaux.forEach((p, i) => {
    const loin = i >= 3;
    brut.push({ at: p.dessus, n: p.type === 'souche' ? 3 : loin ? 6 : 4, disposition: 'pile', lacet: (hash2(i, 1, 1330) - 0.5) * 50, cote: Math.min(coteLoin(p.dessus), (p.demi * 2) / 2.4), graine: i });
  });
  AU_SOL.forEach((s, i) => brut.push({ at: [s.x, 0, s.z], n: s.n, disposition: s.d, lacet: (hash2(i, 2, 1330) - 0.5) * 70, cote: coteLoin([s.x, 0, s.z]), graine: 10 + i }));
  // plus loin : de petites piles au bord du sentier, entre les piédestaux
  for (let k = 0; k < 9; k++) {
    const s = 1.5 + k * 3.1, c = RB.sentier.point(s), cap = (RB.sentier.cap(s) * Math.PI) / 180;
    const ecart = (k % 2 ? 1 : -1) * (1.25 + 0.4 * hash2(k, 3, 1330));
    const at: V3 = [c[0] + Math.cos(cap) * ecart, 0, c[2] - Math.sin(cap) * ecart];
    if (RB.piedestaux.some((p) => Math.hypot(p.dessus[0] - at[0], p.dessus[2] - at[2]) < 1)) continue;
    brut.push({ at, n: 3, disposition: 'pile', lacet: (hash2(k, 4, 1330) - 0.5) * 70, cote: coteLoin(at), graine: 30 + k });
  }
  // la vague part de la pierre plate et s'éloigne : chaque pile surgit sur un pop de la rafale (de plus en plus serrés)
  const tri = brut.map((b) => ({ b, d: dist(b.at, PIERRE) })).sort((a, b) => a.d - b.d);
  return tri.map(({ b }, i) => ({ ...b, pop: POPS[Math.min(POPS.length - 1, Math.floor((i / tri.length) * POPS.length))] + (i % 2) }));
})();
/** nombre de cubes du plan (la rangée comprise) : autour de 100 */
export const CUBES_S02 = 4 + PILES.reduce((a, p) => a + p.n, 0);
/** intervalle entre deux cubes d'une même pile */
const CADENCE = 2;

// ——— le wombat : il revient vers nous le long du sentier, pendant que les cubes surgissent derrière lui ———
const WOMBAT_Z = 1.95;
const WOMBAT_X_RECUL = 7.6;
const WOMBAT_AT: V3 = [WOMBAT_X_RECUL + TROT_VITESSE * (RECUL - PLAN.from), 0, WOMBAT_Z];

// ——— le premier plan du grand recul : herbe sèche et caillou au pied de la pierre plate ———
const HERBES: { at: V3; h: number; n: number }[] = [
  { at: [-0.95, 0, 0.75], h: 0.3, n: 13 },
  { at: [-0.55, 0, 1.25], h: 0.24, n: 11 },
  { at: [0.75, 0, 0.9], h: 0.26, n: 12 },
  { at: [-1.5, 0, 1.7], h: 0.32, n: 13 },
  { at: [0.1, 0, 1.75], h: 0.22, n: 10 },
  { at: [-1.25, 0, -0.1], h: 0.28, n: 12 },
  { at: [1.3, 0, 1.8], h: 0.2, n: 9 },
];

/** herbe au pied de la pierre plate, sous le cube en vitrine : elle habille la face de granit (floue au premier plan) */
const PIED: { at: V3; h: number; n: number }[] = [
  { at: [0.3, 0, 0.42], h: 0.27, n: 12 },
  { at: [0.52, 0, 0.5], h: 0.2, n: 10 },
  { at: [0.72, 0, 0.4], h: 0.29, n: 12 },
  { at: [0.1, 0, 0.5], h: 0.22, n: 10 },
];

export const PlanS02: React.FC<{ f: number }> = ({ f }) => {
  const cam = camS02(f);
  const vitrine = f < RECUL;
  // la règle mesure la HAUTEUR du cube (constante pendant qu'il tourne), à droite de sa silhouette la plus large
  const haut = project(cam, [CUBE[0], CUBE[1] + COTE_CUBE, CUBE[2]], W, H), bas = project(cam, CUBE, W, H);
  const centre = project(cam, CENTRE_CUBE, W, H);
  const demiDiagonale = (Math.abs(haut.y - bas.y) / Math.cos((13 * Math.PI) / 180)) * 0.7071;
  // étincelles : sur le coin haut du cube, deux fois pendant la vitrine
  const coin = project(cam, [CUBE[0] - COTE_CUBE * 0.42, CUBE[1] + COTE_CUBE, CUBE[2] + COTE_CUBE * 0.42], W, H);
  const coin2 = project(cam, [CUBE[0] + COTE_CUBE * 0.45, CUBE[1] + COTE_CUBE * 0.96, CUBE[2] + COTE_CUBE * 0.3], W, H);
  return (
    <AbsoluteFill>
      <Stage width={W} height={H} cam={cam} look={lookS02(f, cam)} frame={f} {...RB.ombres(vitrine ? CAM_V0 : CAM_R1)}>
        <Bush lumiere="crepuscule" />
        {RANGEE.map((p, i) =>
          i === VITRINE ? (
            <Cube key={i} position={p} lacet={lacetVitrine(f)} graine={GRAINES_RANGEE[i]} ecrase={ecraseVitrine(f)} />
          ) : (
            <Cube key={i} position={p} lacet={LACETS_RANGEE[i]} graine={GRAINES_RANGEE[i]} />
          ),
        )}
        {f >= RECUL
          ? PILES.map((p, i) => (f >= p.pop ? <PileCubes key={i} position={p.at} lacet={p.lacet} n={p.n} disposition={p.disposition} cote={p.cote} graine={p.graine} apparition={(f - p.pop) / CADENCE + 0.001} chevauche={DUREE_POP / CADENCE} /> : null))
          : null}
        {f >= RECUL ? <Wombat f={f - PLAN.from} action="trottine" at={WOMBAT_AT} yaw={-90} graine="vedette" /> : null}
        {PIED.map((h, i) => <Touffe key={`p${i}`} f={f} at={h.at} h={h.h} n={h.n} graine={60 + i} rayon={0.08} />)}
        {f >= RECUL ? HERBES.map((h, i) => <Touffe key={i} f={f} at={h.at} h={h.h} n={h.n} graine={40 + i} rayon={0.09} brin={0.024} />) : null}
        {f >= RECUL ? <Caillou at={[-0.6, 0, 1.9]} lx={0.45} lz={0.3} haut={0.1} graine={33} lacet={20} /> : null}
      </Stage>
      {vitrine ? <Etincelle f={f} depart={PLAN.from + 5} x={coin.x} y={coin.y} taille={84} duree={13} /> : null}
      {vitrine ? <Etincelle f={f} depart={PLAN.from + 22} x={coin2.x} y={coin2.y} taille={58} duree={11} /> : null}
      <RegleCm f={f} x={centre.x + demiDiagonale + 6} y={(haut.y + bas.y) / 2} longueur={Math.abs(haut.y - bas.y)} orientation="verticale" debut={REGLE_DEBUT} fin={REGLE_FIN} />
      <CompteurCubes f={f} debut={COMPTEUR_DEBUT} fin={DING_S02} />
    </AbsoluteFill>
  );
};

// ——— les repères sonores ———
const TICS: number[] = [];
for (let t = COMPTEUR_DEBUT + 2; t <= DING_S02 - 3; t += 3) TICS.push(t);
export const CUES_S02: Cue[] = [
  { id: 's02_brillance', image: PLAN.from + 2, son: 'brillance_vitrine', note: 'le cube en vitrine (la première étincelle s’allume à +5)' },
  { id: 's02_regle', image: REGLE_DEBUT + 7, son: 'tic_compteur_a', note: 'la règle « 2 CM » est posée' },
  { id: 's02_recul', image: RECUL_FIN - 4 - im(sons.whoosh_recul.repere_s.sommet), son: 'whoosh_recul', gain_db: -17, note: `le sommet du souffle (1,3 s) tombe sur la fin du recul (image ${RECUL_FIN - 4}) ; il monte pendant la fin de la vitrine` },
  { id: 's02_rafale', image: RAFALE, son: 'pop_rafale', note: `LEITMOTIV : les piles surgissent en rafale, une vague par pop du fichier (premier pop image ${POPS[0]}, dernier image ${POPS[POPS.length - 1]})` },
  ...TICS.map((t, i): Cue => ({ id: `s02_tic${i}`, image: t, son: i % 2 ? 'tic_compteur_b' : 'tic_compteur_a', note: 'le compteur de cubes monte' })),
  { id: 's02_ding', image: DING_S02 - im(sons.ding_compteur.repere_s.ding), son: 'ding_compteur', note: 'le compteur claque à « ≈ 100 » (sur « 100 »)' },
  { id: 's02_trot', image: RECUL_FIN, son: 'trottine_wombat', gain_db: -15, note: 'le wombat revient en trottinant, au milieu du sentier (lointain)' },
];
