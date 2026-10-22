import React, { useMemo } from 'react';
import * as THREE from 'three';
import { Box, Joint, squash } from '../../../kit/rig';
import type { V3 } from '../../../kit/camera';
import { G } from '../../../persos/humain/poses';
import type { BrasPose, Pose } from '../../../persos/humain/poses';
import { Particules } from '../../../persos/Humain';
import {
  avantBrasTex,
  bassinTex,
  bordChapeauDessousTex,
  bordChapeauTex,
  calotteCoteTex,
  calotteDessusTex,
  chaussureTex,
  cuisseTex,
  duvetBoutTex,
  duvetTex,
  faceTex,
  filetTex,
  mainTex,
  mancheTex,
  nezTex,
  sacTex,
  teteArriereTex,
  teteCoteTex,
  teteDessousTex,
  teteDessusTex,
  tibiaTex,
  torseArriereTex,
  torseAvantTex,
  torseCoteTex,
  torseDessusTex,
} from '../../../persos/humain/textures';
import type { Paupiere } from '../../../persos/humain/textures';

// Explorateur rendu à partir d'une POSE déjà calculée (au lieu d'une action) : permet de MÉLANGER deux
// actions de persos/humain (ex. : jambes de 'patauge' + haut du corps de 'chasseMoustique' = il se claque
// la joue sans s'arrêter de marcher). Le dessin reprend celui de persos/Humain.tsx (tenue 'explorateur'
// seulement, filet relevé, sans lunettes) ; seul le point d'entrée change.

const T = G.tete;
const [TW, TH, TD] = G.torse;
const [JW, JD] = G.jambe;
const TENUE = 'explorateur' as const;

// ——— Mélange de poses ———
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const lerp3 = (a: V3, b: V3, t: number): V3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
const qa = new THREE.Quaternion(), qb = new THREE.Quaternion();
function melBras(a: BrasPose, b: BrasPose, t: number): BrasPose {
  qa.set(...a.q);
  qb.set(...b.q);
  qa.slerp(qb, t);
  return { q: [qa.x, qa.y, qa.z, qa.w], coude: lerp(a.coude, b.coude, t), doigt: t > 0.5 ? b.doigt : a.doigt };
}

/**
 * Bas du corps (jambes, hanches, bonds, roulis, écrasement global) de `bas` ;
 * haut du corps (buste, cou, bras, visage, chapeau) mélangé de `bas` vers `haut` selon w (0..1).
 * Les particules de `haut` sont décalées de `decalHaut` (repère de l'action).
 */
export function melangePose(bas: Pose, haut: Pose, w: number, decalHaut: V3 = [0, 0, 0]): Pose {
  if (w <= 0) return bas;
  return {
    ...bas,
    torse: lerp3(bas.torse, haut.torse, w),
    sT: lerp(bas.sT, haut.sT, w),
    respire: lerp(bas.respire, haut.respire, w),
    couAvance: lerp(bas.couAvance, haut.couAvance, w),
    cou: lerp3(bas.cou, haut.cou, w),
    bras: [melBras(bas.bras[0], haut.bras[0], w), melBras(bas.bras[1], haut.bras[1], w)],
    expr: w > 0.4 ? haut.expr : bas.expr,
    paupiere: w > 0.4 ? haut.paupiere : bas.paupiere,
    regard: w > 0.4 ? haut.regard : bas.regard,
    bouche: w > 0.4 ? haut.bouche : bas.bouche,
    chapeau: { dy: lerp(bas.chapeau.dy, haut.chapeau.dy, w), rx: lerp(bas.chapeau.rx, haut.chapeau.rx, w), rz: lerp(bas.chapeau.rz, haut.chapeau.rz, w) },
    sac: lerp(bas.sac, haut.sac, w),
    particules: [...bas.particules, ...haut.particules.map((q) => ({ ...q, p: [q.p[0] + decalHaut[0], q.p[1] + decalHaut[1], q.p[2] + decalHaut[2]] as V3 }))],
    anneaux: bas.anneaux,
  };
}

// ——— Peaux (créées une fois) ———
let peaux: ReturnType<typeof faitPeaux> | null = null;
function faitPeaux() {
  const t = TENUE;
  const cote = torseCoteTex(t);
  const chausDessus = chaussureTex(t, true), chausCote = chaussureTex(t, false);
  const main = mainTex(t), paume = mainTex(t, true);
  const ft = filetTex().clone();
  ft.needsUpdate = true;
  ft.wrapS = ft.wrapT = THREE.RepeatWrapping;
  ft.repeat.set(3, 3);
  return {
    nez: nezTex(t),
    tete: { px: teteCoteTex(t, true), nx: teteCoteTex(t, false), py: teteDessusTex(t), ny: teteDessousTex(t), nz: teteArriereTex(t) },
    torse: { pz: torseAvantTex(t), nz: torseArriereTex(t), px: cote, nx: cote, py: torseDessusTex(t), ny: bassinTex(t) },
    manche: mancheTex(t),
    avantBras: avantBrasTex(t),
    main: { px: main, nx: main, pz: main, nz: main, py: main, ny: paume },
    cuisse: { py: bassinTex(t), px: cuisseTex(t), nx: cuisseTex(t), pz: cuisseTex(t), nz: cuisseTex(t), ny: cuisseTex(t) },
    tibia: tibiaTex(t),
    chaussure: { py: chausDessus, px: chausCote, nx: chausCote, pz: chausCote, nz: chausCote, ny: chausCote },
    calotte: { py: calotteDessusTex(), px: calotteCoteTex(), nx: calotteCoteTex(), pz: calotteCoteTex(), nz: calotteCoteTex(), ny: calotteCoteTex() },
    bord: { py: bordChapeauTex(), ny: bordChapeauDessousTex(), px: bordChapeauDessousTex(), nx: bordChapeauDessousTex(), pz: bordChapeauDessousTex(), nz: bordChapeauDessousTex() },
    sac: { nz: sacTex('dos'), px: sacTex('cote'), nx: sacTex('cote'), py: sacTex('dessus'), ny: sacTex('dessus'), pz: sacTex('cote') },
    duvet: { px: duvetBoutTex(), nx: duvetBoutTex(), py: duvetTex(), ny: duvetTex(), pz: duvetTex(), nz: duvetTex() },
    filet: new THREE.MeshStandardMaterial({ map: ft, transparent: true, alphaTest: 0.35, opacity: 0.85, roughness: 0.9, side: THREE.DoubleSide, depthWrite: false }),
  };
}
const lesPeaux = () => (peaux ??= faitPeaux());
type Peaux = ReturnType<typeof faitPeaux>;

const Bras: React.FC<{ b: BrasPose; sx: number; sk: Peaux }> = ({ b, sx, sk }) => (
  <group position={[sx * G.epaule[0], G.epaule[1], G.epaule[2]]} quaternion={b.q}>
    <Box size={[0.2, 0.33, 0.22]} at={[0, -0.12, 0]} fallback={sk.manche} />
    <Joint at={[0, -G.bras1, 0]} rot={[b.coude, 0, 0]}>
      <Box size={[0.19, 0.2, 0.21]} at={[0, -0.1, 0]} fallback={sk.avantBras} />
      <Box size={[0.17, 0.12, 0.19]} at={[0, -G.bras2, 0]} skin={sk.main} />
    </Joint>
  </group>
);

const Jambe: React.FC<{ r: V3; genou: number; sx: number; sk: Peaux }> = ({ r, genou, sx, sk }) => (
  <Joint at={[sx * G.hancheX, 0, 0]} rot={r}>
    <Box size={[JW, G.cuisse, JD]} at={[0, -G.cuisse / 2, 0]} skin={sk.cuisse} />
    <Joint at={[0, -G.cuisse, 0]} rot={[genou, 0, 0]}>
      <Box size={[JW - 0.005, 0.22, JD - 0.005]} at={[0, -0.11, 0]} fallback={sk.tibia} />
      <Box size={[JW + 0.01, 0.08, JD + 0.07]} at={[0, -0.26, 0.035]} skin={sk.chaussure} />
    </Joint>
  </Joint>
);

const Chapeau: React.FC<{ p: Pose; sk: Peaux }> = ({ p, sk }) => {
  const c = p.chapeau;
  return (
    <Joint at={[0, T / 2 - 0.05 + c.dy, 0]} rot={[c.rx - 3, 0, c.rz]}>
      <Box size={[0.68, 0.22, 0.68]} at={[0, 0.11, 0]} skin={sk.calotte} />
      <Box size={[0.56, 0.08, 0.5]} at={[0, 0.25, 0]} skin={sk.calotte} />
      <Box size={[0.98, 0.05, 0.98]} at={[0, 0.02, 0]} skin={sk.bord} />
      {/* filet relevé (roulé autour de la calotte) */}
      <mesh material={sk.filet} position={[0, 0.075, 0]} renderOrder={3}>
        <boxGeometry args={[0.72, 0.08, 0.72]} />
      </mesh>
    </Joint>
  );
};

const Sac: React.FC<{ p: Pose; sk: Peaux }> = ({ p, sk }) => (
  <Joint at={[0, TH - 0.04, -TD / 2]} rot={[p.sac, 0, 0]}>
    <Box size={[0.46, 0.54, 0.22]} at={[0, -0.28, -0.11]} skin={sk.sac} />
    <Box size={[0.56, 0.13, 0.15]} at={[0, 0.03, -0.12]} skin={sk.duvet} />
  </Joint>
);

const Corps: React.FC<{ p: Pose; sk: Peaux; face: THREE.Texture }> = ({ p, sk, face }) => {
  const headSkin = useMemo(() => ({ ...sk.tete, pz: face }), [sk, face]);
  const a = squash(p.s), b = squash(p.sT);
  const teteScale: V3 = [(a[0] * b[0]) ** -0.6, (a[1] * b[1]) ** -0.6, (a[2] * b[2]) ** -0.6];
  const r = p.respire;
  return (
    <>
      <Joint at={[0, p.hanche, 0]}>
        <Jambe r={p.jambes[0].r} genou={p.jambes[0].genou} sx={1} sk={sk} />
        <Jambe r={p.jambes[1].r} genou={p.jambes[1].genou} sx={-1} sk={sk} />
      </Joint>
      <Joint at={[0, p.hanche, 0]} rot={p.torse} scale={squash(p.sT)}>
        <Joint scale={[1 + 0.012 * r, 1 + 0.012 * r, 1 + 0.03 * r]}>
          <Box size={[TW, TH, TD]} at={[0, TH / 2, 0]} skin={sk.torse} />
        </Joint>
        <Bras b={p.bras[0]} sx={1} sk={sk} />
        <Bras b={p.bras[1]} sx={-1} sk={sk} />
        <Sac p={p} sk={sk} />
        <Joint at={[G.cou[0], G.cou[1] + 0.008 * r, G.cou[2] + p.couAvance]} rot={p.cou}>
          <Joint scale={teteScale}>
            <Joint at={[0, T / 2, 0]}>
              <Box size={[T, T, T]} skin={headSkin} />
              <Box size={[0.08, 0.07, 0.045]} at={[0, -0.065, T / 2 + 0.02]} skin={sk.nez} />
              <Chapeau p={p} sk={sk} />
            </Joint>
          </Joint>
        </Joint>
      </Joint>
    </>
  );
};

/** L'explorateur dessiné à partir d'une pose (repère de l'action : `avance` = déplacement le long de +Z local). */
export const ExplorateurPose: React.FC<{ p: Pose; at: V3; yaw: number; avance?: number }> = ({ p, at, yaw, avance = 0 }) => {
  const sk = lesPeaux();
  const gx = Math.round(Math.max(-1, Math.min(1, p.regard[0])));
  const gy = Math.round(Math.max(-1, Math.min(1, p.regard[1])));
  const face = faceTex(TENUE, p.expr, p.paupiere as Paupiere, gx, gy, p.bouche);
  return (
    <Joint at={at} rot={[0, yaw, 0]}>
      <group position={[0, 0, avance]}>
        <Joint at={p.pos} rot={p.rot} scale={squash(p.s)}>
          <Corps p={p} sk={sk} face={face} />
        </Joint>
      </group>
      {/* (revue v4) ronds dans l'eau deux fois plus discrets : en carrés blancs francs, ils faisaient « viseur de jeu » */}
      <Particules parts={p.particules} anneaux={p.anneaux.map((a) => ({ ...a, a: a.a * 0.5 }))} />
    </Joint>
  );
};
