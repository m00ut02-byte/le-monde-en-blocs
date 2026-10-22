import React from 'react';
import { Stage } from '../../../kit/Stage';
import { mixCam, shake } from '../../../kit/camera';
import type { Cam, V3 } from '../../../kit/camera';
import { GESTES as G, LUMIERE_MONDO, MondoGuide } from '../../../marque/index';
import type { MondoGuideProps } from '../../../marque/index';
import { Humain, repereHumain } from '../../../persos/Humain';
import {
  Canot, Chaloupe, Glacon, Iceberg, LOOK_MER_NUIT, Mer, PLACES_CANOT, PLACES_CHALOUPE, REPERES_MER as RM, TroisMats,
  masqueCanot, poseGlacon,
} from '../../decors/index';
import type { Place } from '../../decors/index';
import { FouleChaloupe, Lanterne } from '../../objets/index';
import type { ConsignePlace } from '../../objets/index';
import { valeurCompteur } from '../../habillage/index';
import { CALQUES_GLOBAUX } from '../../Habillage';
import { H, SHOTS, W, motDe } from '../../timing';
import { add, doux, h01, lerp3, sat, vit } from './outils';

const S1 = SHOTS.S01, S2 = SHOTS.S02, S3 = SHOTS.S03;

// ———————————————————————— le second et sa lanterne (seule lumière chaude) ————————————————————————
const SECOND = PLACES_CHALOUPE[0];
const yawDeg = (q: Place) => (q.yaw * 180) / Math.PI;
const consigneSecond = (balaye: number): ConsignePlace => ({ action: 'lanterne', balaye, expr: 'determine' });
/** même personnage que celui de FouleChaloupe (place 0, consigne minutée : pas de retard) → repère de la lanterne */
function lanterneSecond(f: number, balaye: number): V3 {
  const r = repereHumain('lanterne', {
    f, action: 'leveLanterne', at: [SECOND.x, SECOND.y, SECOND.z], yaw: yawDeg(SECOND), posture: 'debout', graine: 'fc0', balaye,
  } as Parameters<typeof repereHumain>[1]);
  return r ?? [SECOND.x + 0.4, SECOND.y + 1.6, SECOND.z + 0.3];
}

// ———————————————————————————— S01 : la chaloupe trop pleine (hook) ————————————————————————————
export const FORCE_S01 = 0.6;
/** vague 1 : déjà à mi-chemin à l'image 0 (l'eau passe par-dessus le plat-bord dès la première image) */
const VAGUE1_DEBUT = -14;
const VAGUE1_DUREE = 40;
/** vague 2 : sur « passer par-dessus bord » */
export const VAGUE2 = motDe('L01', 'passer') - 8;
const VAGUE2_DUREE = 36;
export const RETOMBEE_V1 = VAGUE1_DEBUT + Math.round(VAGUE1_DUREE * 0.45);
export const RETOMBEE_V2 = VAGUE2 + Math.round(VAGUE2_DUREE * 0.45);

const S01_A: Cam = { pos: [-3.9, 7.7, 10.6], target: [0.3, 0.75, -0.4], fov: 41 };
const S01_B: Cam = { pos: [-3.5, 7.0, 9.6], target: [0.3, 0.8, -0.35], fov: 40 };
export function camS01(f: number): Cam {
  const u = doux((f - S1.from) / (S1.to - S1.from));
  let c = mixCam(S01_A, S01_B, u);
  c = shake(c, f, RETOMBEE_V2, 0.05, 8, 8);
  return vit(c, f, 1, 's01');
}

/** quelques passagers réagissent à la vague (rentrent la tête, se cachent), les autres grelottent ou serrent leur enfant */
const ACTIONS_S01: Partial<Record<number, ConsignePlace>> = {
  0: consigneSecond(14),
  1: { action: 'assis', expr: 'determine' },
  9: 'grelotte', 13: 'grelotte', 22: 'grelotte', 29: 'grelotte', 35: 'grelotte',
  16: { action: 'cache', de: VAGUE2 - 6 }, 19: { action: 'detourne', de: VAGUE2 - 4 },
};

export const PlanS01: React.FC<{ f: number }> = ({ f }) => {
  const c = camS01(f);
  const v1 = sat((f - VAGUE1_DEBUT) / VAGUE1_DUREE);
  const v2 = sat((f - VAGUE2) / VAGUE2_DUREE);
  const vague = v1 > 0 && v1 < 1 ? v1 : v2;
  // l'eau embarquée monte un peu à chaque vague
  const eau = 0.16 + 0.06 * doux((f - RETOMBEE_V1) / 20) + 0.06 * doux((f - RETOMBEE_V2) / 20);
  const balaye = 14;
  return (
    <Stage width={W} height={H} cam={c} look={LOOK_MER_NUIT} frame={f} shadowSize={9} shadowCenter={[0, 0.8, 0]}>
      <Mer f={f} look="nuit" force={FORCE_S01} centre={[0, 0]} voile={0.5} />
      <Chaloupe f={f} force={FORCE_S01} charge={1} vague={vague} eauDedans={eau}>
        <FouleChaloupe places={PLACES_CHALOUPE} f={f} humeur={0.72} action={ACTIONS_S01} />
        <Lanterne f={f} position={lanterneSecond(f, balaye)} tremble={0.35} intensite={1.25} />
      </Chaloupe>
      <AppointLune cam={c} />
    </Stage>
  );
};

/** rebond froid de la lune sur les visages (sans lui, les têtes vues de dos à la lune restent bouchées) */
const AppointLune: React.FC<{ cam: Cam; force?: number }> = ({ cam, force = 1 }) => (
  <pointLight position={add(lerp3(cam.pos, cam.target, 0.35), [0, 2.5, 0])} color="#a9bde6" intensity={1.6 * force} distance={22} decay={1.2} />
);

// ———————————————————————————— S02 : le trois-mâts percute l'iceberg ————————————————————————————
export const FORCE_MER = 0.55;
export const CHOC = motDe('L02', 'percute') + 1;
const CAP = (RM.troisMats.lacet * Math.PI) / 180;
const DIR_CAP: V3 = [Math.cos(CAP), 0, -Math.sin(CAP)];
/** avance du trois-mâts le long de son cap (m) : 2,6 m/s jusqu'au choc, puis il s'arrête net (le recul est dans `choc`) */
function avanceNavire(f: number): number {
  const t = Math.min(f, CHOC) - CHOC;
  return 10 + (2.6 * t) / 30;
}
const navireAt = (f: number): V3 => add(RM.troisMats.at, [DIR_CAP[0] * avanceNavire(f), 0, DIR_CAP[2] * avanceNavire(f)]);

const S02_A: Cam = { pos: [87.75, 1.05, -8.7], target: [9, 2.0, -78], fov: 50 };
const S02_B: Cam = { pos: [87.15, 1.05, -9.25], target: [9, 2.1, -78], fov: 50 };
export function camS02(f: number): Cam {
  const u = doux((f - S2.from) / (S2.to - S2.from));
  let c = mixCam(S02_A, S02_B, u);
  // la caméra flotte avec la houle du glaçon (Mondo reste posé à l'image, l'horizon tangue)
  const dy = 0.8 * (poseGlacon(GLACON_AT, f, FORCE_MER, 1).pied[1] - 0.28);
  c = { ...c, pos: add(c.pos, [0, dy, 0]), target: add(c.target, [0, dy, 0]) };
  c = shake(c, f, CHOC, 0.09, 9, 7);
  return vit(c, f, 0.7, 's02');
}

/** le glaçon de Mondo : au premier plan à gauche, Mondo au-dessus de la bande des sous-titres */
export const GLACON_AT: V3 = [80.96, 0, -13.08];
const TAILLE_MONDO = 0.6;
export const SURGIT = motDe('L02', 'William') - 4;
function propsMondo(f: number): MondoGuideProps {
  const p = poseGlacon(GLACON_AT, f, FORCE_MER, 1);
  // il grelotte : petit tremblement rapide dès qu'il est sorti (plus fort au choc)
  const froid = sat((f - SURGIT - 6) / 6);
  const tr = froid * (0.012 + 0.012 * Math.exp(-Math.max(0, f - CHOC) / 10) * (f >= CHOC ? 1 : 0));
  const at: V3 = [p.pied[0] + tr * Math.sin(f * 2.9), p.pied[1] + (1.5 * TAILLE_MONDO) / 2 + 0.6 * tr * Math.sin(f * 3.7 + 1), p.pied[2]];
  const iceberg: V3 = [RM.iceberg.at[0], 14, RM.iceberg.at[2]];
  const navire = add(navireAt(f), [0, 8, 0]);
  return {
    f,
    cam: camS02,
    depuis: S2.from,
    monde: { at, taille: TAILLE_MONDO },
    lumiere: LUMIERE_MONDO.studio,
    expression: 'inquiet',
    gestes: [
      G.surgir({ a: SURGIT, de: [0, -1.2, 0], bord: [add(GLACON_AT, [-0.75, p.pied[1], 0.6]), add(GLACON_AT, [0.75, p.pied[1], 0.6])], expression: 'surpris' }),
      G.exprimer({ debut: SURGIT + 10, fin: CHOC - 1, expression: 'inquiet' }),
      G.regarder({ debut: SURGIT + 14, fin: CHOC + 30, vers: iceberg }),
      G.sursauter({ a: CHOC, force: 1, duree: 14, expression: 'surpris' }),
      G.regarder({ debut: CHOC + 30, fin: S2.to + 10, vers: navire }),
      G.exprimer({ debut: CHOC + 16, fin: S2.to + 10, expression: 'choque' }),
    ],
  };
}

export const PlanS02: React.FC<{ f: number }> = ({ f }) => {
  const c = camS02(f);
  const choc = f >= CHOC ? sat((f - CHOC) / 48) : 0;
  const coule = 0.1 * doux((f - CHOC - 4) / 26);
  const at = navireAt(f);
  return (
    <Stage width={W} height={H} cam={c} look={LOOK_MER_NUIT} frame={f} shadowSize={70} shadowCenter={[at[0], 10, at[2]]}>
      <Mer f={f} look="nuit" force={FORCE_MER} centre={[30, -50]} />
      <TroisMats f={f} at={at} lacet={RM.troisMats.lacet} force={FORCE_MER} choc={choc} coule={coule} agitation={f >= CHOC ? 1 : 0.2} />
      <Iceberg at={RM.iceberg.at} lacet={RM.iceberg.lacet} />
      <Glacon at={GLACON_AT} f={f} force={FORCE_MER} />
      {f >= SURGIT - 14 ? <MondoGuide {...propsMondo(f)} /> : null}
    </Stage>
  );
};

// ———————————————————————————— S03 : le canot file, la chaloupe se remplit ————————————————————————————
/** coupe sur la chaloupe : un souffle avant « Quarante » (le compteur part) */
export const COUPE_S03 = motDe('L03', 'Quarante') - 6;
/** le trois-mâts sombre pendant tout le plan (gîte déjà prise en S02) */
const couleS03 = (f: number) => 0.24 + 0.36 * doux((f - S3.from) / (S3.to - S3.from));

// — S03a : le canot du capitaine s'éloigne du navire, à la rame, dans la brume —
const CANOT_DE: V3 = [5.5, 0, -20];
const CANOT_A: V3 = [1.0, 0, -19];
const LACET_CANOT = (Math.atan2(-(CANOT_A[2] - CANOT_DE[2]), CANOT_A[0] - CANOT_DE[0]) * 180) / Math.PI;
const canotAt = (f: number) => lerp3(CANOT_DE, CANOT_A, (f - S3.from) / (COUPE_S03 - S3.from + 30));
const S03A_A: Cam = { pos: [3.4, 1.25, -3.5], target: [2.6, 0.95, -60], fov: 44 };
const S03A_B: Cam = { pos: [3.0, 1.25, -4.2], target: [1.8, 0.95, -60], fov: 43 };
export function camS03a(f: number): Cam {
  return vit(mixCam(S03A_A, S03A_B, doux((f - S3.from) / (COUPE_S03 - S3.from))), f, 0.8, 's03a');
}
const TENUES_CANOT = [
  { tenue: 'capitaine' as const, variante: undefined, action: 'assisRoulis' as const, expr: 'peur' as const },
  { tenue: 'marin1841' as const, variante: '0', action: 'rame' as const, expr: 'peur' as const },
  { tenue: 'marin1841' as const, variante: '1', action: 'rame' as const, expr: 'froid' as const },
  { tenue: 'marin1841' as const, variante: '1', action: 'assisRoulis' as const, expr: 'peur' as const },
];

const PlanS03a: React.FC<{ f: number }> = ({ f }) => {
  const c = camS03a(f);
  const ca = canotAt(f);
  const T = RM.troisMats;
  const nav: V3 = [3, 0, -66];
  return (
    <Stage width={W} height={H} cam={c} look={LOOK_MER_NUIT} frame={f} shadowSize={12} shadowCenter={add(ca, [0, 0.8, 0])}>
      <Mer f={f} look="nuit" force={FORCE_MER} centre={[ca[0], ca[2]]} masques={[masqueCanot(ca[0], ca[2], LACET_CANOT)]} />
      <TroisMats f={f} at={nav} lacet={T.lacet} force={FORCE_MER} coule={couleS03(f)} choc={1} agitation={1} />
      <Iceberg at={RM.iceberg.at} lacet={RM.iceberg.lacet} />
      <AppointLune cam={c} force={0.5} />
      <Canot f={f} x={ca[0]} z={ca[2]} lacet={LACET_CANOT} force={FORCE_MER} rame={1}>
        {PLACES_CANOT.map((q, i) => {
          const t = TENUES_CANOT[i];
          return (
            <Humain
              key={i}
              f={f}
              tenue={t.tenue}
              variante={t.variante}
              action={t.action}
              posture="assis"
              at={[q.x, q.y, q.z]}
              yaw={yawDeg(q)}
              graine={`canot${i}`}
              retard={i * 3}
              expr={t.expr}
              // le capitaine regarde droit devant, il ne se retourne pas ; le marin de proue jette un œil au navire
              regard={i === 0 ? [0.3, 0.05] : undefined}
            />
          );
        })}
        <Lanterne f={f} position={[-2.05, 1.25, 0.05]} tremble={0.5} intensite={0.9} portee={5} />
      </Canot>
    </Stage>
  );
};

// — S03b : la chaloupe se remplit (synchronisée sur le compteur « 41 »), le navire sombre derrière —
const P41 = CALQUES_GLOBAUX.p41;
/** ordre d'arrivée : le second et les marins d'abord, puis les passagers dans un ordre fixe « au hasard » */
const ORDRE = (() => {
  const reste = PLACES_CHALOUPE.map((_, i) => i).filter((i) => ![0, 1, 5, 6].includes(i));
  reste.sort((a, b) => h01(a, 7) - h01(b, 7));
  return [0, 5, 1, 6, ...reste];
})();
/** image où la k-ième personne arrive (calée sur la valeur du compteur) */
const ARRIVEE: number[] = (() => {
  const out: number[] = new Array(41).fill(P41.fin);
  let k = 0;
  for (let g = P41.debut - 8; g <= P41.fin && k < 41; g++) {
    const n = Math.floor(valeurCompteur(g, P41.debut, P41.fin, 41) + 1e-6);
    while (k < n && k < 41) out[ORDRE[k++]] = g;
  }
  return out;
})();
const CHUTE = 7;
/** les places en cours d'arrivée tombent de 0,55 m dans la chaloupe (petit rebond) */
function placesS03(f: number): { places: Place[]; vides: number[] } {
  const vides: number[] = [];
  const places = PLACES_CHALOUPE.map((q, i) => {
    const t = f - ARRIVEE[i];
    if (t < 0) {
      vides.push(i);
      return q;
    }
    if (t >= CHUTE + 6) return q;
    const k = t / CHUTE;
    const dy = t < CHUTE ? 0.55 * (1 - k * k) : -0.05 * Math.sin(((t - CHUTE) / 6) * Math.PI);
    return { ...q, y: q.y + dy };
  });
  return { places, vides };
}
export const nombreS03 = (f: number) => ARRIVEE.filter((a) => a <= f).length;

const S03B_A: Cam = { pos: [-10.2, 2.8, 9.2], target: [-1.0, 0.45, -0.3], fov: 38 };
const S03B_B: Cam = { pos: [-9.6, 2.65, 8.6], target: [-1.0, 0.5, -0.3], fov: 37 };
export function camS03b(f: number): Cam {
  return vit(mixCam(S03B_A, S03B_B, doux((f - COUPE_S03) / (S3.to - COUPE_S03))), f, 0.9, 's03b');
}
/** le trois-mâts derrière la chaloupe, dans l'axe de la caméra (contre-jour, nord-nord-est) */
const NAVIRE_S03B: V3 = [27.5, 0, -23.9];

const PlanS03b: React.FC<{ f: number }> = ({ f }) => {
  const c = camS03b(f);
  const { places, vides } = placesS03(f);
  const n = 41 - vides.length;
  const charge = 0.3 + 0.7 * doux(n / 41);
  const balaye = 10;
  return (
    <Stage width={W} height={H} cam={c} look={LOOK_MER_NUIT} frame={f} shadowSize={9} shadowCenter={[0, 0.8, 0]}>
      <Mer f={f} look="nuit" force={FORCE_MER} centre={[4, -6]} />
      <TroisMats f={f} at={NAVIRE_S03B} lacet={46} force={FORCE_MER} coule={couleS03(f)} choc={1} agitation={1} />
      <Chaloupe f={f} force={FORCE_MER} charge={charge} eauDedans={0.08}>
        <FouleChaloupe places={places} f={f} vides={vides} humeur={0.7} action={{ 0: consigneSecond(balaye), 1: { action: 'assis', expr: 'determine' } }} />
        {vides.includes(0) ? null : <Lanterne f={f} position={add(lanterneSecond(f, balaye), [0, places[0].y - SECOND.y, 0])} tremble={0.35} intensite={1.25} />}
      </Chaloupe>
      <AppointLune cam={c} />
    </Stage>
  );
};

export const PlanS03: React.FC<{ f: number }> = ({ f }) => (f < COUPE_S03 ? <PlanS03a f={f} /> : <PlanS03b f={f} />);
export const camS03 = (f: number) => (f < COUPE_S03 ? camS03a(f) : camS03b(f));
