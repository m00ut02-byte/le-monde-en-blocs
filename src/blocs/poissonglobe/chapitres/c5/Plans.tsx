import React from 'react';
import * as THREE from 'three';
import { AbsoluteFill } from 'remotion';
import { Stage } from '../../../kit/Stage';
import type { Cam, V3 } from '../../../kit/camera';
import { E, kf, noise } from '../../../../anim/motion';
import { GESTES as G, LUMIERE_MONDO, MondoGuide } from '../../../marque';
import type { MondoGuideProps } from '../../../marque';
import { Oeufs, PoissonGlobe, Y_NAGE, capVers, deplacementPoisson, departCercle, reperesPoisson } from '../../../persos/PoissonGlobe';
import type { EtapePoisson, PoissonGlobeProps } from '../../../persos/PoissonGlobe';
import { Crabe, FondMarin, LOOK_MER_DORE, LOOK_MER_JOUR, REPERES_FOND, mixJourNuit } from '../../decors/index';
import { H, SHOTS, W, motDe } from '../../timing';

// C5 — S14 (garde, crabe chassé, éclosion), S15 (il s'en va, la mer efface le cercle), S16 (sable lisse, il revient,
// fixe la caméra, premier coup de nageoire d'un nouveau cercle ; Mondo moment 4 jusqu'à la fin de marque).
// f = image GLOBALE partout ; tout est calé sur SHOTS / motDe.

const rad = (d: number) => (d * Math.PI) / 180;
const lerp3 = (a: V3, b: V3, t: number): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
/** caméra qui respire (dérive douce, jamais figée) */
const vit = (c: Cam, f: number, g: string, a = 0.05): Cam => ({
  ...c,
  pos: [c.pos[0] + a * noise(g + 'x', f / 45), c.pos[1] + a * 0.7 * noise(g + 'y', f / 55), c.pos[2] + a * noise(g + 'z', f / 50)],
});
/** lumière chaude d'appoint conseillée par la notice du poisson (le brun reste brun sous l'eau) */
const Chaude: React.FC<{ cam: Cam; cible: V3; force?: number }> = ({ cam, cible, force = 0.9 }) => {
  const t = React.useMemo(() => new THREE.Object3D(), []);
  t.position.set(cible[0], cible[1], cible[2]);
  t.updateMatrixWorld();
  return (
    <>
      <primitive object={t} />
      <directionalLight position={cam.pos} color="#ffc98f" intensity={force} target={t} />
    </>
  );
};

// ═════════════════════════════════ S14 — la garde, le crabe, l'éclosion ═════════════════════════════════
const S14 = SHOTS.S14;
/** le sprint « ouste » part 4 images avant « garde » (bout du sprint à + CHASSE.bout) */
export const T_CHASSE = motDe('L14', 'garde') - 4;
/** le crabe détale dès que le museau arrive */
export const T_FUITE = T_CHASSE + 11;
/** la première coquille craque juste avant « l'éclosion » */
export const T_ECLOSION = motDe('L14', 'jusqu') - 2;
const R_GARDE = 0.72;
const V_GARDE = 0.018;
// angle de départ pour qu'il passe devant les œufs (angle 0, cap +X, vers le crabe) pile au début du sprint
const tG = T_CHASSE - S14.from;
const sG = V_GARDE * (tG - 6 * (1 - Math.exp(-tG / 6)));
const DEP14 = departCercle([0, Y_NAGE, 0], R_GARDE, 90 - ((sG / R_GARDE) * 180) / Math.PI);
const SUITE14: EtapePoisson[] = [
  [0, 'garde', { rayon: R_GARDE, vitesse: V_GARDE }],
  [tG, 'chasser'],
];
const propsS14 = (f: number): PoissonGlobeProps => ({ f: f - S14.from, at: DEP14.at, yaw: DEP14.yaw, variante: 'male', suite: SUITE14, graine: 'pere' });
const camS14 = (f: number): Cam => {
  const u = kf(f, [[S14.from, 0], [S14.to, 1, E.linear]]);
  return vit({ pos: [0.3, 1.3 - 0.15 * u, 3.8 - 0.35 * u], target: [0.3, 0.12, -0.25], fov: 40, bokeh: 1.6, focus: 3.9 - 0.35 * u }, f, 's14', 0.03);
};
const crabeX = (f: number) => (f < T_FUITE ? kf(f, [[S14.from, 2.3], [T_CHASSE + 6, 0.95, E.out]]) : kf(f, [[T_FUITE, 0.95], [T_FUITE + 24, 3.2, E.in]]));

export const PlanS14: React.FC<{ f: number }> = ({ f }) => {
  const cam = camS14(f);
  const p = propsS14(f);
  const r = reperesPoisson(p);
  const fuit = f >= T_FUITE;
  const cx = crabeX(f);
  const saut = fuit ? 0.06 * Math.abs(Math.sin((f - T_FUITE) * 0.7)) : 0;
  const eclo = kf(f, [[T_ECLOSION, 0], [S14.to - 2, 1, E.linear]]);
  return (
    <AbsoluteFill>
      <Stage width={W} height={H} cam={cam} look={LOOK_MER_DORE} frame={f} shadowSize={7} shadowCenter={[0.6, 0, 0.4]}>
        <FondMarin f={f} cercles={[{ progres: 1, deco: 1 }]} />
        <Chaude cam={cam} cible={[0.4, 0.3, 0.4]} />
        {/* plan de détail : la grappe grossie ×1,25, un rai chaud au-dessus où montent les larves */}
        <group scale={1.25}>
          <Oeufs f={f} at={[0, 0, 0]} eclosion={eclo} n={28} rayon={0.24} />
        </group>
        <pointLight position={[0.1, 1.3, 0.5]} color="#fff1c4" intensity={2.2} distance={3.5} decay={1.5} />
        <PoissonGlobe {...p} />
        {cx < 3.1 ? (
          <Crabe
            f={f}
            at={[cx, saut, -1.75]}
            yaw={fuit ? -8 : 6}
            ech={0.4}
            regard={r.centre}
            pinces={fuit ? 1 : kf(f, [[S14.from, 0.3], [T_CHASSE, 0.8]])}
            pas={fuit ? f * 1.2 : f < T_CHASSE + 6 ? f * 0.55 : 0}
          />
        ) : null}
      </Stage>
    </AbsoluteFill>
  );
};

// ═════════════════════════════════ S15 — il s'en va, la mer efface ═════════════════════════════════
const S15 = SHOTS.S15;
/** il démarre sur « s'en va » */
export const T_DEPART = motDe('L15', "s'en") - 8;
/** l'accéléré commence 4 images avant « effacer » */
export const T_EFFACE = motDe('L15', 'effacer') - 4;
const FIN_GRUE = T_EFFACE + 4;
const CAM15A: Cam = { pos: [3.0, 1.35, 2.7], target: [0.3, 0.42, -0.7], fov: 40, bokeh: 1.2 };
const CAM15B = REPERES_FOND.cameras.s15;
const camS15 = (f: number): Cam => {
  const u = kf(f, [[S15.from, 0], [T_DEPART + 6, 0.06, E.linear], [FIN_GRUE, 1, E.inOut]]);
  // la grue monte « en arc » (distance qui grandit vite), puis plane au-dessus du cercle
  const v = 1 - Math.pow(1 - u, 1.6);
  const c: Cam = { pos: lerp3(CAM15A.pos, CAM15B.pos, v), target: lerp3(CAM15A.target, CAM15B.target, u), fov: CAM15A.fov + (CAM15B.fov - CAM15A.fov) * u, bokeh: 1.2 * (1 - u) };
  const z = kf(f, [[FIN_GRUE, 0], [S15.to, 1, E.linear]]);
  return vit({ ...c, pos: [c.pos[0], c.pos[1] - 3 * z, c.pos[2] - 1 * z] }, f, 's15', 0.06 + 0.3 * u);
};
const propsS15 = (f: number): PoissonGlobeProps => ({
  f: f - S15.from,
  at: [0.5, Y_NAGE, -0.2],
  yaw: 196,
  variante: 'male',
  suite: [[0, 'stationnaire'], [T_DEPART - S15.from, 'eloigner', { rayon: -9 }]],
  graine: 'pere',
});

export const PlanS15: React.FC<{ f: number }> = ({ f }) => {
  const cam = camS15(f);
  const e = kf(f, [[T_EFFACE, 0], [S15.to - 8, 1, E.inOut]]);
  // accéléré : le temps du fond file (algues, particules, caustiques) quand la mer efface
  const acc = f + 3.5 * Math.max(0, f - T_EFFACE);
  const nuit = kf(f, [[T_EFFACE, 0], [S15.to, 0.3]]);
  const p = propsS15(f);
  const grue = kf(f, [[T_DEPART, 1], [FIN_GRUE, 0]]);
  return (
    <AbsoluteFill>
      <Stage width={W} height={H} cam={cam} look={nuit > 0 ? mixJourNuit(nuit) : LOOK_MER_JOUR} frame={f} shadowSize={6 + 22 * (1 - grue)} shadowCenter={cam.target}>
        <FondMarin f={acc} nuit={nuit} cercles={[{ progres: 1, deco: 1, efface: e }]} />
        {grue > 0 ? <Chaude cam={cam} cible={[0.3, 0.4, -0.6]} force={0.85 * grue} /> : null}
        <PoissonGlobe {...p} />
      </Stage>
    </AbsoluteFill>
  );
};

// ═════════════════════════════════ S16 — à zéro ═════════════════════════════════
const S16 = SHOTS.S16;
/** le premier coup de nageoire tombe sur « zéro » */
export const T_ZERO = motDe('L16', 'zéro');
/** deuxième poussée (il continue : un nouveau cercle commence) */
export const T_ZERO2 = T_ZERO + 30;
/** Mondo surgit sur « recommencera » */
export const T_MONDO = motDe('L16', 'recommencera') - 2;
/** plus près que REPERES_FOND.cameras.s16 : le poisson fait 35 % de la largeur de face */
const CAM16: Cam = { pos: [-0.3, 1.0, 4.3], target: [-0.3, 0.36, 0], fov: 40, bokeh: 1.8 };
const camS16 = (f: number): Cam => {
  const u = kf(f, [[S16.from, 0], [S16.to, 1, E.linear]]);
  const x = kf(f, [[S16.from, -0.45], [T_ZERO - 4, -0.3], [S16.to, 0.15]]);
  return vit({ ...CAM16, pos: [x, CAM16.pos[1], CAM16.pos[2] - 0.25 * u], target: [x, 0.3, 0] }, f, 's16', 0.03);
};
// phase 1 : il arrive de la gauche (cap +X) et se tourne vers nous ; phase 2 (même pose « décidée ») : il se remet de profil et laboure
const T2 = T_ZERO - 12;
const T1 = T2 - 44; // 44 = la pose 'camera' est déjà « décidée » : phase 1 et phase 2 se raccordent sans saut
const AT1: V3 = [-1.4, Y_NAGE, 0.05];
const base16: PoissonGlobeProps = { f: 0, at: AT1, yaw: 90, variante: 'male', graine: 'pere', bulles: false };
const CAP16 = capVers({ ...base16, f: T1 - S16.from, suite: [[0, 'nager', { vitesse: 0.045 }]] }, CAM16.pos);
const SUITE1: EtapePoisson[] = [
  [0, 'nager', { vitesse: 0.045 }],
  [T1 - S16.from, 'camera', { cap: CAP16 }],
];
const dep1 = deplacementPoisson(SUITE1, T2 - S16.from, {});
const AT2: V3 = [AT1[0] + Math.sin(rad(90)) * dep1.pos[2] + Math.cos(rad(90)) * dep1.pos[0], Y_NAGE, AT1[2] + Math.cos(rad(90)) * dep1.pos[2] - Math.sin(rad(90)) * dep1.pos[0]];
const YAW2 = 90 + dep1.lacet;
const SUITE2: EtapePoisson[] = [
  [0, 'camera', { cap: 0 }],
  [56, 'labourer', { pas: 0.3 }],
  [72, 'stationnaire'],
  [56 + (T_ZERO2 - T_ZERO), 'labourer', { pas: 0.3 }],
  [72 + (T_ZERO2 - T_ZERO), 'stationnaire'],
];
const propsS16 = (f: number): PoissonGlobeProps => {
  if (f < T2) return { ...base16, f: f - S16.from, suite: SUITE1 };
  // il se remet de profil (cap +X) en 10 images, avec un petit dépassement
  const k = kf(f, [[T2, 0], [T2 + 10, 1, E.outBack]]);
  return { ...base16, f: f - T2 + 44, at: AT2, yaw: YAW2 + (90 - YAW2) * k, suite: SUITE2 };
};
// le nouveau sillon : il part de l'endroit où sa queue touche le sable au premier coup, vers +X (sillon n° 0 du cercle)
const S0 = reperesPoisson({ ...propsS16(T_ZERO), yaw: 90 }).sillon;
const TH0 = (0.5 / 28) * 360;
const YAW_C = 90 - (Math.atan2(Math.cos(rad(TH0)), Math.sin(rad(TH0))) * 180) / Math.PI;
const CENTRE16: V3 = [S0[0] - 4, 0, S0[2]];
const progresS16 = (f: number) => {
  if (f < T_ZERO) return 0;
  const L = Math.max(0, reperesPoisson(propsS16(f)).sillon[0] - S0[0]) + 0.25;
  return 0.03 * (0.08 + (0.84 * Math.min(6.6, L)) / 6.6);
};

const ECRAN_MONDO = { x: 812, y: 600, largeur: 230, sol: 0 };
const propsMondoS16 = (f: number): MondoGuideProps => {
  const fin = S16.to + 30;
  const tete = reperesPoisson(propsS16(Math.min(f, S16.to))).centre;
  return {
    f,
    cam: camS16,
    depuis: S16.from,
    ecran: ECRAN_MONDO,
    lumiere: LUMIERE_MONDO.desert,
    ombre: false,
    retard: 0.6,
    visible: f >= T_MONDO - 14,
    gestes: [
      G.surgir({ a: T_MONDO, de: [1.5, -0.3, 0], coucou: false }),
      G.regarder({ debut: T_MONDO, fin, vers: tete, tete: 0.7 }),
      G.exprimer({ debut: T_MONDO + 2, fin: T_ZERO, expression: 'curieux', paupiere: 1 }),
      G.hocher({ a: T_ZERO + 3, fois: 2 }),
      G.exprimer({ debut: T_ZERO, fin, expression: 'joie', joues: true, paupiere: 2 }),
    ],
  };
};

export const PlanS16: React.FC<{ f: number }> = ({ f }) => {
  const cam = camS16(f);
  return (
    <AbsoluteFill>
      <Stage width={W} height={H} cam={cam} look={LOOK_MER_JOUR} frame={f} shadowSize={REPERES_FOND.ombres.s16} shadowCenter={[0, 0, 0]}>
        <FondMarin f={f} cercles={[{ at: CENTRE16, yaw: YAW_C, progres: progresS16(f) }]} />
        <Chaude cam={cam} cible={[0, 0.4, 0]} />
        <PoissonGlobe {...propsS16(f)} />
        <MondoGuide {...propsMondoS16(f)} />
      </Stage>
    </AbsoluteFill>
  );
};
