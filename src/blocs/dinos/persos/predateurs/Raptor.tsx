import React from 'react';
import { random } from 'remotion';
import type { V3 } from '../../../kit/camera';
import { blinkAt, kf, noise, wobble, E } from '../../../../anim/motion';
import { Bouffees, J, Os, Pav, POUSSIERE, ik2 } from './outils';
import type { Bouffee, Faces } from './outils';
import { PAL_RAPTOR, oeilTex, plumeTex } from './textures';
import type { FormeOeil } from './textures';

// Raptor à plumes type Deinonychus (vidéo 16) : 3 m de long, hanches à 0,9 m. Plumage roux à chevrons, ventre
// crème, plumes d'ailes et de queue plus soutenues à pointes claires, crête et collerette qui se hérissent, griffe en
// faucille relevée, grands yeux pixel ambrés. Repère : regarde +Z, `at` = sol sous les hanches, +X = son flanc gauche.

export type ActionRaptor = 'idle' | 'aguet' | 'bond' | 'recule' | 'yeuxNuit';
export type RaptorProps = {
  f: number;
  action?: ActionRaptor;
  at?: V3;
  yaw?: number;
  regard?: [number, number];
  taille?: number;
  graine?: string;
  /** bond : longueur du saut (défaut 4,5 m) */
  distance?: number;
  /** yeuxNuit : intensité 0…1 (défaut 1) */
  eclat?: number;
  effets?: boolean;
};

export const RAPTOR = {
  hanches: 0.9,
  /** bond : décollage, réception (images locales), longueur par défaut */
  bond: { decolle: 9, recoit: 27, fin: 42, distance: 4.5, hauteur: 1.25 },
  recule: { vitesse: 0.022, cycle: 22 },
  /** yeuxNuit : hauteur des yeux */
  yeuxY: 0.95,
};

type Pose = {
  adv: number;
  hb: number;
  tronc: number;
  roulis: number;
  lacet: number;
  ecrase: number;
  respire: number;
  cou: V3;
  tete: V3;
  machoire: number;
  oeil: { forme: FormeOeil; ouv: number; gx: number; gy: number; iris: string };
  sourcil: number;
  herisse: number;
  aile: number;
  queue: number;
  queuePhase: number;
  queueLeve: number;
  pieds: [V3, V3];
  levePied: [number, number];
  poussiere: Bouffee[];
};
const PX = 0.15;

/** Regard d'oiseau : tenu puis changé d'un coup (2 images). */
function saccade(f: number, cle: string, periode = 17) {
  const k = Math.floor(f / periode);
  const u = Math.min(1, (f - k * periode) / 2.5);
  const a = (random(`${cle}${k - 1}`) - 0.5) * 2, b = (random(`${cle}${k}`) - 0.5) * 2;
  return a + (b - a) * E.out(u);
}

export function poseRaptor(p: RaptorProps): Pose {
  const { f, action = 'idle', graine = 'r', effets = true } = p;
  const s = Math.sin((2 * Math.PI * f) / 40);
  const sac = saccade(f, graine + 'y');
  const base: Pose = {
    adv: 0,
    hb: RAPTOR.hanches - 0.03 + 0.01 * s,
    tronc: 2 - 1.5 * s,
    roulis: 2 * noise(graine + 'R', f / 50),
    lacet: 0,
    ecrase: 0,
    respire: 1 + 0.04 * (0.5 + 0.5 * s),
    cou: [-40 + 3 * s, 8 * sac, 0],
    tete: [10 - 3 * s + 6 * saccade(f, graine + 'p', 23), 22 * sac, 14 * Math.max(0, saccade(f, graine + 'c', 41))],
    machoire: 0,
    oeil: { forme: 'rond', ouv: 3 * blinkAt(f, 25 + Math.floor(f / 61) * 61), gx: Math.round(sac), gy: 0, iris: '#d89a1c' },
    sourcil: 0,
    herisse: 0,
    aile: 6 * noise(graine + 'a', f / 30),
    queue: 5,
    queuePhase: f / 13,
    queueLeve: 4,
    pieds: [[PX, 0, 0.08], [-PX, 0, -0.08]],
    levePied: [0, 0],
    poussiere: [],
  };
  let q = base;
  if (action === 'aguet') {
    const tw = Math.sin(f * 0.9) * (Math.sin(f / 9) > 0.6 ? 1 : 0);
    q = {
      ...base,
      hb: 0.66 + 0.01 * s,
      tronc: 12,
      lacet: 4 * Math.sin(f / 22),
      cou: [16 + 2 * s, 6 * Math.sin(f / 22 + 1), 0],
      tete: [-10 + 4 * saccade(f, graine + 'g', 30), 10 * saccade(f, graine + 'h', 26), 0],
      machoire: 6 + 4 * Math.max(0, Math.sin(f / 7)),
      oeil: { ...base.oeil, forme: 'plisse', ouv: 3, gx: 0, gy: 0 },
      sourcil: -16,
      herisse: 1,
      aile: 18,
      queue: 2,
      queueLeve: 14 + 6 * tw,
      pieds: [[PX + 0.06, 0, 0.18], [-PX - 0.06, 0, -0.12]],
    };
  }
  if (action === 'bond') {
    const B = RAPTOR.bond;
    const D = p.distance ?? B.distance;
    const u = Math.max(0, Math.min(1, (f - B.decolle) / (B.recoit - B.decolle)));
    const vol = f >= B.decolle && f < B.recoit;
    const apres = f >= B.recoit;
    const glisse = apres ? 0.45 * E.out(Math.min(1, (f - B.recoit) / 12)) : 0;
    const saut = vol ? B.hauteur * 4 * u * (1 - u) : 0;
    const ecr = (f < B.decolle ? kf(f, [[0, 0], [B.decolle - 1, 0.1]]) : 0) + (apres ? 0.14 * Math.exp(-(f - B.recoit) / 3.5) : 0);
    const posePied = (sx: number): V3 => {
      if (!vol) return [sx * (PX + 0.06), 0, sx * 0.12 + (apres ? 0.15 : 0)];
      // jambes repliées puis lancées en avant, griffes devant
      return [sx * (PX + 0.04), saut + kf(u, [[0, 0.1], [0.5, 0.42], [1, 0.12]]), kf(u, [[0, -0.2], [0.5, 0.25], [1, 0.45]])];
    };
    q = {
      ...base,
      adv: (vol ? D * u : apres ? D : 0) + glisse,
      hb: (f < B.decolle ? kf(f, [[0, 0.66], [B.decolle - 1, 0.52, E.inOut]]) : apres ? kf(f, [[B.recoit, 0.5], [B.recoit + 5, 0.56], [B.fin, 0.64]]) : 0.75) + saut,
      tronc: f < B.decolle ? 14 : vol ? kf(u, [[0, -14], [0.6, 4], [1, 18]]) : kf(f, [[B.recoit, 18], [B.fin, 12]]),
      lacet: 0,
      cou: [f < B.decolle ? 18 : vol ? kf(u, [[0, -4], [1, 14]]) : kf(f, [[B.recoit, 24], [B.fin, 18]]), 0, 0],
      tete: [vol ? -6 : -12, 0, 0],
      machoire: f < B.decolle ? 8 : vol ? 22 : kf(f, [[B.recoit, 22], [B.recoit + 8, 10]]),
      oeil: { ...base.oeil, forme: vol ? 'grand' : 'plisse', ouv: 3, gx: 0, gy: -0.5 },
      sourcil: -14,
      herisse: 1,
      aile: f < B.decolle ? 18 : vol ? kf(u, [[0, 30], [0.4, 85], [1, 70]]) : kf(f, [[B.recoit, 70], [B.fin, 25]]),
      queue: 1.5,
      queuePhase: f / 5,
      queueLeve: vol ? kf(u, [[0, 18], [1, -4]]) : 10,
      pieds: [posePied(1), posePied(-1)],
      levePied: vol ? [1, 1] : [0, 0],
      ecrase: ecr,
      poussiere: effets
        ? [
            { t0: B.decolle, p: [0, 0.02, 0.0], force: 0.55 },
            { t0: B.recoit, p: [0, 0.02, D + 0.2], force: 0.75 },
            { t0: B.recoit + 5, p: [0, 0.02, D + 0.45], force: 0.45 },
          ]
        : [],
    };
  }
  if (action === 'recule') {
    const R = RAPTOR.recule;
    const Ds = R.vitesse * R.cycle * 0.6;
    const pied = (ph: number): [V3, number] => {
      const x = ((ph % 1) + 1) % 1;
      if (x < 0.6) return [[0, 0, -Ds / 2 + Ds * (x / 0.6)], 0];
      const t = (x - 0.6) / 0.4;
      return [[0, 0.12 * Math.sin(Math.PI * t), Ds / 2 - Ds * E.inOut(t)], Math.sin(Math.PI * t)];
    };
    const ph = f / R.cycle;
    const [pg, lg] = pied(ph);
    const [pd, ld] = pied(ph + 0.5);
    const sursaut = [0, 30, 58, 88, 118, 150].reduce((acc, t0) => acc + wobble(f, t0, 1, 2.2, 5), 0);
    const poussiere: Bouffee[] = [];
    if (effets) for (let k = Math.max(0, Math.floor((f - 20) / (R.cycle / 2))); k <= Math.floor(f / (R.cycle / 2)); k++) poussiere.push({ t0: (k * R.cycle) / 2, p: [k % 2 ? -PX : PX, 0.01, (-R.vitesse * k * R.cycle) / 2 - Ds / 2], force: 0.3 });
    q = {
      ...base,
      adv: -R.vitesse * f,
      hb: 0.8 + 0.02 * Math.cos(4 * Math.PI * ph),
      tronc: -10 - 4 * sursaut,
      roulis: 3 * Math.sin(2 * Math.PI * ph),
      cou: [-48 - 8 * sursaut, 10 * Math.sin(f / 15), 0],
      tete: [18 + 10 * sursaut, 12 * Math.sin(f / 15 + 0.5), 0],
      machoire: 12 + 14 * Math.abs(sursaut),
      oeil: { forme: 'grand', ouv: 3, gx: 0, gy: -0.3, iris: '#e8a020' },
      sourcil: 14,
      herisse: 0.8 + 0.4 * Math.abs(sursaut),
      aile: 30 + 25 * Math.abs(sursaut),
      queue: 4,
      queuePhase: f / 8,
      queueLeve: 12,
      pieds: [[PX + 0.04, pg[1], pg[2]], [-PX - 0.04, pd[1], pd[2]]],
      levePied: [lg, ld],
      poussiere,
    };
  }
  if (p.regard) {
    q.oeil = { ...q.oeil, gx: p.regard[0], gy: p.regard[1] };
    q.tete = [q.tete[0] - 12 * p.regard[1], q.tete[1] + 20 * p.regard[0], q.tete[2]];
  }
  return q;
}

const TX = {
  corps: () => plumeTex('c', 'corps', 8, 8),
  flanc: () => plumeTex('fl', 'flanc', 8, 8),
  ventre: () => plumeTex('v', 'ventre', 4, 4),
  aile: () => plumeTex('a', 'aile', 8, 8),
  peau: () => plumeTex('p', 'peau', 4, 4),
  bec: () => plumeTex('b', 'bec', 4, 4),
};
const facesCorps = (): Faces => ({ py: TX.corps(), ny: TX.ventre(), px: TX.flanc(), nx: TX.flanc(), pz: TX.flanc(), nz: TX.corps() });

/** Plume longue (pavé fin) avec pointe claire. */
const Plume: React.FC<{ at: V3; rot: V3; l: number; w?: number }> = ({ at, rot, l, w = 0.05 }) => (
  <J at={at} rot={rot}>
    <Pav t={[w, 0.014, l]} at={[0, 0, -l / 2]} tex={TX.aile()} />
  </J>
);

const QUEUE = [
  { l: 0.3, w: 0.24, h: 0.22 },
  { l: 0.3, w: 0.19, h: 0.17 },
  { l: 0.28, w: 0.15, h: 0.13 },
  { l: 0.26, w: 0.12, h: 0.1 },
  { l: 0.24, w: 0.1, h: 0.08 },
  { l: 0.22, w: 0.08, h: 0.06 },
];
const Queue: React.FC<{ q: Pose }> = ({ q }) => {
  const fc = facesCorps();
  const ev = 1 + 0.5 * q.herisse;
  let enfant: React.ReactNode = null;
  for (let i = QUEUE.length - 1; i >= 0; i--) {
    const s = QUEUE[i];
    const yawI = q.queue * (0.3 + i / 4) * Math.sin(q.queuePhase - i * 0.5);
    const pitchI = i === 0 ? q.queueLeve - q.tronc * 0.6 : 0.5;
    enfant = (
      <J at={i === 0 ? [0, 0.03, -0.2] : [0, 0, -QUEUE[i - 1].l]} rot={[pitchI, yawI, 0]}>
        <Pav t={[s.w, s.h, s.l + 0.03]} at={[0, 0, -s.l / 2]} tex={fc.px} faces={fc} />
        {i >= 2
          ? [1, -1].map((sx) => <Plume key={sx} at={[sx * s.w * 0.4, s.h * 0.3, -s.l * 0.3]} rot={[0, sx * (-28 - 14 * (i - 2)) * ev * 0.8 , 0]} l={0.18 + 0.05 * i} w={0.06} />)
          : null}
        {i === QUEUE.length - 1 ? [-1, 0, 1].map((k) => <Plume key={k} at={[0, 0, -s.l]} rot={[0, k * 16 * ev, 0]} l={0.3} w={0.07} />) : null}
        {enfant}
      </J>
    );
  }
  return <>{enfant}</>;
};

const Aile: React.FC<{ sx: number; q: Pose; f: number }> = ({ sx, q, f }) => {
  const a = q.aile + 4 * Math.sin(f / 6 + sx);
  return (
    <J at={[sx * 0.19, -0.1, 0.56]} rot={[30 - a * 0.4, 0, sx * (8 + a * 0.9)]}>
      <Pav t={[0.07, 0.22, 0.08]} at={[0, -0.1, 0]} tex={TX.corps()} />
      <J at={[0, -0.2, 0]} rot={[-80 + a * 0.5, 0, 0]}>
        <Pav t={[0.06, 0.22, 0.06]} at={[0, -0.1, 0]} tex={TX.corps()} />
        {/* rémiges : rangée de plumes qui pendent vers l'arrière */}
        {[0, 1, 2, 3].map((k) => (
          <J key={k} at={[sx * 0.012, -0.03 - k * 0.055, 0.02]} rot={[0, 0, 0]}>
            <Pav t={[0.016, 0.06, 0.2 + 0.03 * k]} at={[0, -0.02, -0.1 - 0.015 * k]} tex={TX.aile()} />
          </J>
        ))}
        {/* main à trois griffes */}
        <J at={[0, -0.22, 0]} rot={[30, 0, 0]}>
          {[-1, 0, 1].map((k) => (
            <Pav key={k} t={[0.016, 0.08, 0.02]} at={[k * 0.02, -0.04, 0.01]} couleur={PAL_RAPTOR.griffe} />
          ))}
        </J>
      </J>
    </J>
  );
};

const Jambe: React.FC<{ sx: number; q: Pose; i: 0 | 1 }> = ({ sx, q, i }) => {
  const fc = facesCorps();
  const pied = q.pieds[i];
  const leve = q.levePied[i];
  const hanche: V3 = [sx * PX, q.hb - 0.04, 0];
  const cheville: V3 = [pied[0], pied[1] + 0.24, pied[2] - 0.08 - 0.06 * leve];
  const genou = ik2(hanche, cheville, 0.42, 0.44, true);
  const bout: V3 = [pied[0], pied[1] + 0.035, pied[2]];
  return (
    <group>
      <Os p={hanche} q={genou} l={0.17} e={0.24} tex={fc.px} faces={fc}>
        <Pav t={[0.16, 0.26, 0.26]} at={[0, -0.08, 0]} tex={fc.px} faces={fc} />
      </Os>
      <Os p={genou} q={cheville} l={0.08} e={0.09} tex={TX.peau()} />
      <Os p={cheville} q={bout} l={0.06} e={0.07} tex={TX.peau()} />
      <J at={bout} rot={[30 * leve, 0, 0]}>
        {[-1, 1].map((k) => (
          <Pav key={k} t={[0.035, 0.04, 0.16]} at={[k * 0.025, -0.01, 0.06]} tex={TX.peau()} />
        ))}
        {/* griffe en faucille relevée (doigt intérieur) */}
        <J at={[-sx * 0.045, 0.01, 0.03]} rot={[-50, 0, 0]}>
          <Pav t={[0.026, 0.07, 0.03]} at={[0, 0.035, 0]} couleur={PAL_RAPTOR.griffe} />
          <Pav t={[0.022, 0.025, 0.05]} at={[0, 0.07, 0.025]} couleur={PAL_RAPTOR.griffe} />
        </J>
      </J>
    </group>
  );
};

const Tete: React.FC<{ q: Pose }> = ({ q }) => {
  const fc = facesCorps();
  const o = q.oeil;
  const paup = PAL_RAPTOR.corps[0];
  const face = oeilTex(o.forme, o.ouv, o.gx, o.gy, o.iris, paup, true);
  const ev = 1 + 0.6 * q.herisse;
  return (
    <J at={[0, 0.34, 0.1]} rot={q.tete} scale={1.3}>
      <Pav t={[0.2, 0.2, 0.2]} at={[0, 0.05, 0.08]} tex={fc.px} faces={fc} />
      <Pav t={[0.15, 0.12, 0.26]} at={[0, 0.0, 0.3]} tex={TX.corps()} faces={{ ny: TX.ventre(), pz: TX.corps(), py: TX.corps(), px: TX.corps(), nx: TX.corps() }} />
      <Pav t={[0.1, 0.05, 0.03]} at={[0, 0.03, 0.43]} tex={TX.bec()} />
      {/* narines */}
      {[1, -1].map((sx) => <Pav key={sx} t={[0.016, 0.014, 0.02]} at={[sx * 0.04, 0.062, 0.4]} couleur="#2a160c" ombre={false} />)}
      {[1, -1].map((sx) => {
        const cote = oeilTex(o.forme, o.ouv, sx > 0 ? -0.8 : 0.8, o.gy, o.iris, paup, true);
        return (
          <group key={sx}>
            <Pav t={[0.07, 0.08, 0.08]} at={[sx * 0.087, 0.09, 0.15]} tex={face} faces={{ px: cote, nx: cote, pz: face }} rough={0.4} />
            <J at={[sx * 0.088, 0.142, 0.15]} rot={[0, 0, -sx * q.sourcil]}>
              <Pav t={[0.085, 0.022, 0.1]} couleur={PAL_RAPTOR.sourcil} />
            </J>
          </group>
        );
      })}
      {/* crête de plumes (se hérisse) */}
      {[0, 1, 2, 3].map((k) => (
        <J key={k} at={[0, 0.15, 0.1 - k * 0.055]} rot={[-60 + 25 * q.herisse + k * 6, 0, 0]}>
          <Pav t={[0.03, 0.12 * ev * (1 - k * 0.12), 0.02]} at={[0, 0.06 * ev, 0]} couleur={PAL_RAPTOR.aile[k % 3]} />
        </J>
      ))}
      {/* mâchoire */}
      <J at={[0, -0.055, 0.06]} rot={[q.machoire, 0, 0]}>
        <Pav t={[0.14, 0.045, 0.3]} at={[0, -0.02, 0.17]} tex={TX.ventre()} faces={{ py: plumeTex('pal', 'peau', 2, 2), pz: TX.bec() }} />
        <Pav t={[0.07, 0.02, 0.18]} at={[0, 0.008, 0.16]} couleur="#a85a5a" ombre={false} />
      </J>
    </J>
  );
};

/** Collerette de plumes autour du cou (se hérisse). */
const Collerette: React.FC<{ q: Pose }> = ({ q }) => (
  <>
    {Array.from({ length: 7 }, (_, k) => {
      const a = -90 + k * 30;
      const ev = 1 + 0.7 * q.herisse;
      return (
        <J key={k} at={[0.09 * Math.sin((a * Math.PI) / 180), 0.06 + 0.06 * Math.cos((a * Math.PI) / 180), 0.02]} rot={[-110 + 30 * q.herisse, 0, -a * 0.6]}>
          <Pav t={[0.06, 0.13 * ev, 0.02]} at={[0, 0.06 * ev, 0]} couleur={k % 2 ? PAL_RAPTOR.aile[0] : PAL_RAPTOR.corps[2]} />
        </J>
      );
    })}
  </>
);

/** Deux yeux qui brillent dans le noir, rien d'autre. */
const YeuxNuit: React.FC<{ f: number; eclat: number; graine: string }> = ({ f, eclat, graine }) => {
  const ouv = blinkAt(f, 18 + Math.floor(f / 53) * 53) * blinkAt(f, 40 + Math.floor(f / 97) * 97);
  const dx = 0.03 * noise(graine + 'x', f / 25), dy = 0.02 * noise(graine + 'y', f / 30);
  const tilt = 8 * noise(graine + 't', f / 35);
  if (ouv <= 0.05 || eclat <= 0) return null;
  return (
    <J at={[dx, RAPTOR.yeuxY + dy, 0]} rot={[0, 0, tilt]}>
      {[1, -1].map((sx) => (
        <Pav key={sx} t={[0.055 * (0.7 + 0.3 * eclat), 0.04 * ouv * (0.7 + 0.3 * eclat), 0.02]} at={[sx * 0.085, 0, 0]} couleur="#e8c040" lueur={3.2 * eclat} ombre={false} />
      ))}
    </J>
  );
};

export const Raptor: React.FC<RaptorProps> = (props) => {
  const { f, at = [0, 0, 0], yaw = 0, taille = 1, action = 'idle', graine = 'r' } = props;
  const corps = () => {
    const q = poseRaptor(props);
    const fc = facesCorps();
    return (
      <>
        <group position={[0, 0, q.adv]}>
          <Jambe sx={1} q={q} i={0} />
          <Jambe sx={-1} q={q} i={1} />
          <J at={[0, q.hb, 0]} rot={[q.tronc, q.lacet, q.roulis]}>
            <group scale={[1 + q.ecrase * 0.5, 1 - q.ecrase, 1 + q.ecrase * 0.5]}>
              <Pav t={[0.34, 0.32, 0.42]} at={[0, 0.02, -0.04]} tex={fc.px} faces={fc} />
              <group scale={[q.respire, q.respire, 1]}>
                <Pav t={[0.4, 0.4, 0.56]} at={[0, -0.04, 0.3]} tex={fc.px} faces={fc} />
                <Pav t={[0.34, 0.46, 0.5]} at={[0, -0.05, 0.3]} tex={fc.px} faces={fc} />
                <Pav t={[0.36, 0.38, 0.26]} at={[0, -0.04, 0.6]} tex={fc.px} faces={fc} />
              </group>
              <Aile sx={1} q={q} f={f} />
              <Aile sx={-1} q={q} f={f} />
              <Queue q={q} />
              <J at={[0, 0.06, 0.7]} rot={q.cou}>
                <Pav t={[0.17, 0.42, 0.19]} at={[0, 0.17, 0.04]} tex={fc.px} faces={fc} />
                <Collerette q={q} />
                <Tete q={q} />
              </J>
            </group>
          </J>
        </group>
        <Bouffees f={f} liste={q.poussiere} couleurs={POUSSIERE} n={7} duree={20} taille={0.16} monte={0.25} graine={graine + 'pd'} />
      </>
    );
  };
  return (
    <group position={at} rotation={[0, (yaw * Math.PI) / 180, 0]} scale={taille}>
      {action === 'yeuxNuit' ? <YeuxNuit f={f} eclat={props.eclat ?? 1} graine={graine} /> : corps()}
    </group>
  );
};

