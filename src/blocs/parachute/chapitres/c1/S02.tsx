import React from 'react';
import { AbsoluteFill } from 'remotion';
import { Stage } from '../../../kit/Stage';
import { Cam, V3, mixCam, shake } from '../../../kit/camera';
import { E } from '../../../../anim/motion';
import { Box, Joint } from '../../../kit/rig';
import { hash2 } from '../../../kit/noise';
import { Castor, SORT_CAISSE } from '../../../castor/Castor';
import { Poussiere } from '../../../pyramide/objets';
import { Vallee, REPERES_VALLEE as RV } from '../../decors/Vallee';
import { Avion, CaisseParachute, OptionsDescente, OptionsPassage, ParachuteLoin, etatDescente, instantsDescente, passageAvion, ribambelle } from '../../objets';
import { CompteurCastors } from '../../habillage/index';
import { H, SHOTS, W, motDe } from '../../timing';
import type { Cue } from '../../timing';
import { CASTOR_CAISSE, cadrer, mel, sat } from './commun';

// S02 — LE GRAND RECUL. La vallée à l'heure dorée : une ribambelle de parachutes blancs descend en diagonale depuis
// l'avion (minuscule, en haut à droite) jusqu'à la prairie ; le compteur monte à 76 et claque sur la fin de « 76 ».
// Puis la caméra descend comme une grue jusqu'au ras de l'herbe pour accueillir le premier parachute : contact,
// rebond, « clac », la caisse s'ouvre comme une valise, la toile s'affaisse, le castor en sort d'un bond, un peu sonné.

const PLAN = SHOTS.S02;

// ——— le minutage ———
/** le compteur claque sur la fin de « 76 » (« seize ») */
export const DING_S02 = motDe('L02', '76') + 11;
/** le premier parachute touche l'herbe à la fin de « lâchés », juste avant « en pleine montagne » */
const CONTACT = motDe('L02', 'pleine') - 6;
/** la grue part quand le « 76 » a été lu, et se pose juste avant le contact */
const GRUE = DING_S02 + 9;
const GRUE_FIN = CONTACT - 7;
/** le compteur s'efface quand la caméra arrive dans l'herbe (la toile du premier plan prend sa place) */
const COMPTEUR_SORT = DING_S02 + 20;

// ——— le premier parachute (premier plan) ———
const POSE: V3 = [-4.5, 0, 22];
const LACET_PREMIER = 6;
const PREMIER: OptionsDescente = { depart: [POSE[0] + 6, 20, POSE[2] - 3], arrivee: POSE, debut: CONTACT - 150, contact: CONTACT, amplitude: 7, phase: 12, graine: 3 };
const INS = instantsDescente(PREMIER);
/** le castor bondit hors de la caisse dès que les flancs sont à plat */
const SORT = INS.aPlat + 2;

// ——— la ribambelle ———
// Deux passages de l'avion : deux files de parachutes qui descendent en diagonale, du haut à droite du cadre vers la
// prairie (les plus anciens sont les plus bas et les plus près). Aucun ne touche le sol pendant le plan : le PREMIER
// à se poser est celui du premier plan.
/** échelle des parachutes lointains (trichée : à sa vraie taille une toile ferait 45 px dans le grand recul) */
const ECHELLE_LOIN = 1.5;
const DUREE = 420;
type File = { nombre: number; intervalle: number; de: V3; a: V3; solDe: V3; solA: V3; retard: number; graine: number };
const FILES: File[] = [
  { nombre: 20, intervalle: 20, de: [-52, 115, -60], a: [118, 125, -130], solDe: [6, 0, -28], solA: [50, 0, -90], retard: 60, graine: 4 },
  { nombre: 20, intervalle: 20, de: [-14, 140, -160], a: [176, 150, -230], solDe: [28, 0, -70], solA: [72, 0, -124], retard: 100, graine: 9 },
];
const debutFile = (l: File) => PLAN.from - Math.round(0.8 * DUREE) + l.retard;
const RIBAMBELLE: OptionsDescente[] = FILES.flatMap((l) =>
  ribambelle({ nombre: l.nombre, de: l.de, a: l.a, solDe: l.solDe, solA: l.solA, debut: debutFile(l), intervalle: l.intervalle, duree: DUREE, dispersion: 3.5, graine: l.graine }).map((o) => ({ ...o, ouvre: false })),
);
/** l'avion, en tête de la première file (il vient de lâcher la dernière caisse) */
const F0 = FILES[0];
const AVION_LOIN: OptionsPassage = { de: [F0.de[0], F0.de[1] + 3, F0.de[2]], a: [F0.a[0], F0.a[1] + 3, F0.a[2]], debut: debutFile(F0), fin: debutFile(F0) + F0.intervalle * (F0.nombre - 1), echelle: 2.2, graine: 5 };
/** ceux de la ribambelle qui toucheraient l'herbe pendant le plan (aucun avec ces réglages ; gardé pour la poussière et le son) */
const POSES_LOIN = RIBAMBELLE.filter((o) => o.contact >= PLAN.from && o.contact < PLAN.to - 4);
/** les toiles qui s'ouvrent pendant le plan (près de l'avion) */
const POPS_LOIN = RIBAMBELLE.filter((o) => (o.pop ?? 0) >= PLAN.from + 4 && (o.pop ?? 0) < GRUE_FIN).sort((a, b) => (a.pop ?? 0) - (b.pop ?? 0)).filter((_, i) => i % 2 === 0);

// ——— la caméra ———
// Grand recul (repère du décor), puis une grue : elle file vers la prairie en gardant de la hauteur, et ne plonge
// qu'à la fin, jusqu'au ras de l'herbe (fleurs floues au premier plan, la caisse nette, la forêt et les sommets derrière).
const CAM_RECUL_0 = RV.cameras.s02Debut;
const CAM_RECUL_1: Cam = { pos: [-13.5, 87, 162], target: [4, 28.5, -70], fov: 58 };
const CAM_HERBE_0 = cadrer([POSE[0], 0.7, POSE[2]], [585, 1050], 5, 1.5, 13.5, 52, 1);
const CAM_HERBE_1 = cadrer([POSE[0], 0.7, POSE[2]], [570, 1045], 8, 1.2, 11.4, 52, 1.2);
export function camS02(f: number): Cam {
  let cam: Cam;
  if (f <= GRUE) cam = mixCam(CAM_RECUL_0, CAM_RECUL_1, (f - PLAN.from) / (GRUE - PLAN.from));
  else if (f <= GRUE_FIN) {
    const u = E.inOut((f - GRUE) / (GRUE_FIN - GRUE));
    const m = mixCam(CAM_RECUL_1, CAM_HERBE_0, u);
    // la hauteur traîne : on survole le ruisseau et les arbres du bord, puis on plonge
    cam = { ...m, pos: [m.pos[0], mel(CAM_RECUL_1.pos[1], CAM_HERBE_0.pos[1], Math.pow(u, 1.8)), m.pos[2]], bokeh: mel(0, CAM_HERBE_0.bokeh ?? 0, sat((u - 0.8) / 0.2)) };
  } else cam = mixCam(CAM_HERBE_0, CAM_HERBE_1, E.out((f - GRUE_FIN) / (PLAN.to - GRUE_FIN)));
  return shake(cam, f, INS.contact, 0.09, 9, 8);
}

const HERBE = ['#9fb45e', '#86a04a', '#c2c184', '#b3a56c'];

// ——— le premier plan de la caméra posée dans l'herbe : fleurs et brins tout près de l'objectif (flous), qui ploient au vent ———
// Placés dans le repère de la caméra d'arrivée : de 2,1 à 3,6 unités devant elle, leurs têtes restent sous la bande
// des sous-titres. Le souffle de l'atterrissage les couche un instant.
type Tige = { at: V3; h: number; tete: string | null; ph: number; brins: number };
const TETES = ['#f4c61f', '#f6f2e4', '#f4c61f', '#c39be8', '#f6f2e4', '#ef8f3a'];
const TIGES: Tige[] = (() => {
  const c = CAM_HERBE_1;
  const d = Math.hypot(c.target[0] - c.pos[0], c.target[2] - c.pos[2]);
  const av: [number, number] = [(c.target[0] - c.pos[0]) / d, (c.target[2] - c.pos[2]) / d];
  const dr: [number, number] = [-av[1], av[0]];
  const out: Tige[] = [];
  for (let i = 0; i < 18; i++) {
    const r = (k: number) => hash2(i * 5 + k, k * 3 + 1, 733);
    const loin = 2.1 + 1.5 * r(1);
    // on dégage le milieu : les fleurs encadrent le bas du cadre, à gauche et à droite
    const cote = (i % 2 ? 1 : -1) * (0.22 + 0.78 * r(2));
    const x = cote * 0.3 * loin;
    const fleur = i % 3 !== 2;
    // la tête reste sous la bande des sous-titres (15° sous l'horizontale de la caméra)
    const hMax = c.pos[1] - 0.27 * loin - 0.2;
    out.push({ at: [c.pos[0] + av[0] * loin + dr[0] * x, 0, c.pos[2] + av[1] * loin + dr[1] * x], h: Math.min(hMax, fleur ? 0.42 + 0.3 * r(3) : 0.3 + 0.35 * r(3)), tete: fleur ? TETES[i % TETES.length] : null, ph: r(4) * 6.28, brins: fleur ? 1 : 3 });
  }
  return out;
})();
const FleursPremierPlan: React.FC<{ f: number }> = ({ f }) => {
  // souffle de l'atterrissage : tout se couche vers la caméra puis se redresse en oscillant
  const t = f - INS.contact;
  const souffle = t >= 0 ? 24 * Math.exp(-t / 9) * Math.cos(t * 0.5) : 0;
  return (
    <>
      {TIGES.map((g, i) => {
        const vent = 7 * Math.sin(f * 0.13 + g.ph) + 3 * Math.sin(f * 0.31 + g.ph * 2);
        return (
          <Joint key={i} at={g.at} rot={[souffle * 0.8 + vent * 0.4, g.ph * 57, vent + souffle * 0.3]}>
            {Array.from({ length: g.brins }, (_, b) => (
              <Box key={b} size={[0.05, g.h * (1 - 0.22 * b), 0.05]} at={[(b - (g.brins - 1) / 2) * 0.09, (g.h * (1 - 0.22 * b)) / 2, b * 0.05]} color={b % 2 ? '#6aa63a' : '#588f30'} />
            ))}
            {g.tete ? <Box size={[0.14, 0.12, 0.14]} at={[0, g.h + 0.04, 0]} color={g.tete} /> : null}
          </Joint>
        );
      })}
    </>
  );
};

export const PlanS02: React.FC<{ f: number }> = ({ f }) => {
  const cam = camS02(f);
  const e = etatDescente(f, PREMIER);
  const sorti = f >= SORT;
  return (
    <AbsoluteFill>
      <Stage width={W} height={H} cam={cam} look={RV.look('doree', cam)} frame={f} {...RV.ombres(cam)}>
        <Vallee />
        <Avion {...passageAvion(f, AVION_LOIN)} />
        {RIBAMBELLE.map((o, i) => (f >= o.debut ? <ParachuteLoin key={i} {...etatDescente(f, o).props} f={f} echelle={ECHELLE_LOIN} epaisseurSuspentes={0.07} /> : null))}
        {POSES_LOIN.map((o, i) => (
          <Poussiere key={i} f={f} origine={[o.arrivee[0], 0.05, o.arrivee[2]]} depart={o.contact} anneau={1.2} quantite={40} taille={2.4} force={2} vie={26} sol={0} couleur={HERBE} />
        ))}
        <FleursPremierPlan f={f} />
        {/* le premier : la vraie caisse, le castor dedans */}
        <CaisseParachute {...e.props} f={f} lacet={LACET_PREMIER}>
          {sorti ? (
            <Castor f={f - SORT} action="sortCaisse" niveau={1} taille={CASTOR_CAISSE.taille} graine="premier" />
          ) : (
            <Castor f={f - PLAN.from + 20} action="caisseVent" vent={e.auSol ? 0.15 : 0.7} at={CASTOR_CAISSE.at} taille={CASTOR_CAISSE.taille} bord={CASTOR_CAISSE.bord} graine="premier" />
          )}
        </CaisseParachute>
        <Poussiere f={f} origine={[POSE[0], 0.04, POSE[2]]} depart={INS.contact} anneau={0.62} quantite={60} taille={1} force={1.5} vie={26} sol={0} couleur={HERBE} />
        <Poussiere f={f} origine={[POSE[0], 0.04, POSE[2]]} depart={INS.contact} anneau={0.62} quantite={18} taille={2.6} force={0.7} voile={0.16} sol={0} couleur="#d9d4a6" />
        {[-1, 1].map((sx) => (
          <Poussiere key={sx} f={f} origine={[POSE[0] + sx * 1.6, 0.05, POSE[2]]} depart={INS.aPlat + (sx > 0 ? 2 : 0)} direction={[sx, 0.5, 0.2]} etendue={[0.3, 0, 0.5]} quantite={26} taille={0.85} force={1.2} vie={22} sol={0} couleur={HERBE} />
        ))}
      </Stage>
      <CompteurCastors f={f} debut={PLAN.from + 2} fin={DING_S02} sortie={COMPTEUR_SORT} />
    </AbsoluteFill>
  );
};

// ——— les repères sonores ———
const TICS: number[] = [];
for (let t = PLAN.from + 3; t <= DING_S02 - 3; t += 3) TICS.push(t);
export const CUES_S02: Cue[] = [
  { id: 's02_coupe', image: PLAN.from - 10, son: 'whoosh_coupe_a', note: 'le « tup » du fichier (0,34 s) tombe sur la coupe : grand recul' },
  { id: 's02_vallee', image: PLAN.from, son: 'ambiance_vallee', note: 'fond très bas, en boucle jusqu’à la coupe' },
  { id: 's02_avion', image: PLAN.from, son: 'avion_loin', note: 'l’avion s’éloigne, en boucle jusqu’à la coupe' },
  ...TICS.map((t, i): Cue => ({ id: `s02_tic${i}`, image: t, son: i % 2 ? 'tic_compteur_b' : 'tic_compteur_a', note: 'le compteur de castors monte' })),
  { id: 's02_ding', image: DING_S02, son: 'ding_final', note: 'le compteur claque à 76 (fin de « 76 »)' },
  ...POPS_LOIN.map((o, i): Cue => ({ id: `s02_pop${i}`, image: o.pop ?? o.debut, son: 'toile_pop', gain_db: -20, note: 'une toile s’ouvre au loin, près de l’avion' })),
  { id: 's02_grue', image: GRUE - 6, son: 'whoosh_recul', gain_db: -18, note: 'la caméra descend vers la prairie' },
  { id: 's02_toile', image: CONTACT - 26, son: 'toile_claque', gain_db: -12, note: 'la toile du premier parachute, tout près' },
  { id: 's02_contact', image: INS.contact, son: 'caisse_sol_herbe', note: 'le premier parachute touche l’herbe' },
  { id: 's02_clac', image: INS.clac, son: 'caisse_clac_a', note: 'LEITMOTIV : la caisse s’ouvre (première fois)' },
  { id: 's02_affaisse', image: INS.debutAffaissement + 4, son: 'toile_affaisse', note: 'la toile s’affaisse sur l’herbe' },
  { id: 's02_castor', image: SORT + SORT_CAISSE.envol, son: 'cri_castor', gain_db: -20, note: 'le castor bondit hors de la caisse' },
  ...POSES_LOIN.map((o, i): Cue => ({ id: `s02_pose${i}`, image: o.contact, son: 'caisse_sol_herbe', gain_db: -18, note: 'un autre parachute se pose plus loin' })),
];
