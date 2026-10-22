import React from 'react';
import type { V3 } from '../../../kit/camera';
import { blinkAt, kf, noise, E } from '../../../../anim/motion';
import { Bouffees, J, Os, Pav, POUSSIERE, Unie, VAPEUR, ik2, lisse } from './outils';
import type { Bouffee, Faces } from './outils';
import { PAL_TREX, oeilTex, peauTex } from './textures';
import type { FormeOeil } from './textures';

// T-rex en blocs (vidéo 16) : 12 m, hanches à 3,8 m, tête énorme à grands yeux pixel, petits bras comiques, peau à
// motifs (dos brun-olive rayé, flancs ocre, ventre crème), filaments sur la nuque. Fonction pure de f.
// Repère : il regarde +Z à yaw 0, `at` = le sol sous ses hanches, +X = son flanc gauche. 1 unité = 1 m.

export type ActionTrex = 'marche' | 'idle' | 'seDresse' | 'rugit' | 'silhouette';
export type TrexProps = {
  f: number;
  action?: ActionTrex;
  at?: V3;
  yaw?: number;
  /** regard imposé [x, y] −1…1 (x > 0 vers son flanc gauche +X, y > 0 vers le haut) : pupilles + un peu la tête */
  regard?: [number, number];
  taille?: number;
  /** seDresse : images pour se redresser (défaut 90) */
  duree?: number;
  /** silhouette : teinte unie (défaut gris-bleu de brume) */
  teinte?: string;
  /** poussière aux pas (défaut true) */
  effets?: boolean;
};

export const TREX = {
  hanches: 3.8,
  /** marche : unités par image (≈ 1,65 m/s) et cycle de pas */
  vitesse: 0.055,
  cycle: 44,
  dureeDresse: 90,
  /** hauteur de la tête (dessus du crâne) une fois dressé, à 1 près */
  teteDresse: 6.6,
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
  oeil: { forme: FormeOeil; ouv: number; gx: number; gy: number };
  sourcil: number;
  bras: number;
  queueAmp: number;
  queuePhase: number;
  queueLeve: number;
  pieds: [V3, V3];
  levePied: [number, number];
  narine: number;
  poussiere: Bouffee[];
  vapeur: Bouffee[];
};

const T = TREX.cycle;
const PIED_X = 0.95;

function ouvDe(f: number, decal: number, periode = 76) {
  const k = Math.floor((f + decal) / periode);
  const t0 = k * periode - decal + 20;
  return 3 * blinkAt(f, t0);
}

function marche(f: number, effets: boolean): Partial<Pose> {
  const v = TREX.vitesse;
  const Ds = v * T * 0.6;
  const pied = (ph: number): [V3, number] => {
    const p = ((ph % 1) + 1) % 1;
    if (p < 0.6) return [[0, 0, Ds / 2 - Ds * (p / 0.6)], 0];
    const s = (p - 0.6) / 0.4;
    const z = -Ds / 2 + Ds * E.inOut(s);
    return [[0, 0.55 * Math.sin(Math.PI * s), z], Math.sin(Math.PI * s)];
  };
  const ph = f / T;
  const [pg, lg] = pied(ph);
  const [pd, ld] = pied(ph + 0.5);
  const demi = T / 2;
  const poussiere: Bouffee[] = [];
  if (effets) {
    for (let k = Math.floor((f - 26) / demi); k <= Math.floor(f / demi); k++) {
      if (k < 0) continue;
      const t0 = k * demi;
      const sx = k % 2 === 0 ? 1 : -1;
      poussiere.push({ t0, p: [sx * PIED_X, 0.02, v * t0 + Ds / 2 + 0.3], force: 1.1 });
    }
  }
  // choc à chaque pas : la masse s'écrase un peu puis rebondit
  const depuis = f - Math.floor(f / demi) * demi;
  const choc = Math.exp(-depuis / 5) * (f >= 0 ? 1 : 0);
  const b = Math.cos(4 * Math.PI * ph);
  return {
    adv: v * f,
    hb: TREX.hanches - 0.06 - 0.06 * b - 0.05 * choc,
    tronc: 4 + 1.2 * b,
    roulis: 3 * Math.sin(2 * Math.PI * ph),
    lacet: 3 * Math.sin(2 * Math.PI * ph + 0.6),
    ecrase: 0.035 * choc,
    cou: [-14 - 2 * b, -2 * Math.sin(2 * Math.PI * ph), 0],
    tete: [6 + 3 * Math.cos(4 * Math.PI * ph - 0.8), -2 * Math.sin(2 * Math.PI * ph - 0.4), -2 * Math.sin(2 * Math.PI * ph)],
    bras: 10 * Math.sin(2 * Math.PI * ph * 2),
    queueAmp: 7,
    queuePhase: 2 * Math.PI * ph,
    pieds: [[PIED_X, pg[1], pg[2]], [-PIED_X, pd[1], pd[2]]],
    levePied: [lg, ld],
    poussiere,
  };
}

export function poseTrex(p: TrexProps): Pose {
  const { f, action = 'idle', effets = true } = p;
  const duree = p.duree ?? TREX.dureeDresse;
  const souffle = Math.sin((2 * Math.PI * f) / 72);
  const base: Pose = {
    adv: 0,
    hb: TREX.hanches - 0.05 + 0.03 * souffle,
    tronc: 3 - 1.2 * souffle,
    roulis: 1.5 * noise('trR', f / 60),
    lacet: 2 * noise('trL', f / 70),
    ecrase: 0,
    respire: 1 + 0.035 * (0.5 + 0.5 * souffle),
    cou: [-14 - 2 * souffle, 6 * noise('trC', f / 45), 0],
    tete: [5 + 3 * noise('trT', f / 40), 10 * noise('trY', f / 38), 4 * noise('trZ', f / 55)],
    machoire: 2 + 2 * (0.5 - 0.5 * souffle),
    oeil: { forme: 'rond', ouv: ouvDe(f, 7), gx: Math.round(noise('trG', f / 22) * 1.3), gy: 0 },
    sourcil: 0,
    bras: 6 * Math.sin(f / 9) + 8 * noise('trB', f / 20),
    queueAmp: 4,
    queuePhase: f / 14,
    queueLeve: 0,
    pieds: [[PIED_X, 0, 0.35], [-PIED_X, 0, -0.3]],
    levePied: [0, 0],
    narine: 1,
    poussiere: [],
    vapeur: [],
  };
  let q: Pose = base;
  if (action === 'marche' || action === 'silhouette') q = { ...base, ...marche(f, effets && action === 'marche') };
  if (action === 'rugit') {
    const ouvre = kf(f, [[0, 3], [14, 12, E.out], [22, 44, E.outBack], [56, 40], [72, 3]]);
    const sec = f >= 22 && f <= 60 ? Math.sin(f * 2.3) * (1 - (f - 22) / 40) : 0;
    q = {
      ...base,
      hb: base.hb + kf(f, [[0, 0], [14, 0.12], [24, -0.12], [70, 0]]),
      tronc: kf(f, [[0, 3], [14, -5], [24, 9, E.out], [72, 3]]),
      cou: [kf(f, [[0, -14], [14, -32], [24, -4, E.out], [72, -14]]), 4 * sec, 0],
      tete: [kf(f, [[0, 5], [14, -20], [24, 14, E.out], [72, 5]]) + 2 * sec, 5 * sec, 3 * sec],
      machoire: ouvre,
      oeil: { forme: f >= 12 && f <= 64 ? 'feroce' : 'rond', ouv: f >= 12 && f <= 64 ? 3 : ouvDe(f, 30), gx: 0, gy: f > 14 ? -0.4 : 0.6 },
      sourcil: kf(f, [[0, 0], [14, -18], [64, -18], [74, 0]]),
      bras: 25 * Math.sin(f * 1.4) * (f > 18 && f < 62 ? 1 : 0.2),
      queueAmp: 4 + 6 * (f > 22 && f < 60 ? 1 : 0),
      queuePhase: f / 6,
      queueLeve: kf(f, [[0, 0], [24, 8], [70, 0]]),
      pieds: [[PIED_X + 0.1, 0, 0.55], [-PIED_X - 0.1, 0, -0.45]],
      vapeur: [24, 28, 32, 36, 42].map((t0, i) => ({ t0, p: [(i % 2 ? 1 : -1) * 0.15, -0.15, 2.8] as V3, force: 0.9, dir: [0, 0.2, 1.6] as V3 })),
    };
  }
  if (action === 'seDresse') {
    const D = duree;
    const lev = kf(f, [[0, 0], [D * 0.3, 0.12, E.inQuad], [D * 0.72, 0.78], [D, 1, E.out]]);
    const penche = lisse((f - D * 0.85) / 45);
    const curieux = kf(f, [[D + 15, 0], [D + 40, 1], [D + 80, 1], [D + 110, 0.4]]);
    const puffs: number[] = [];
    for (let t0 = D + 18; t0 <= f; t0 += 34) puffs.push(t0);
    const dernier = puffs.length ? puffs[puffs.length - 1] : -100;
    const narine = 1 + 0.6 * Math.exp(-Math.max(0, f - dernier) / 4) * (f >= dernier ? 1 : 0);
    const tronc = 12 - 38 * lev - 1.5 * souffle;
    const cou = -6 - 2 * lev + 20 * penche - 2 * souffle;
    // angle de la tête dans le monde : museau bas (il renifle), à l'horizontale en montant, puis penché vers le voyageur
    const monde = kf(f, [[0, 12], [D * 0.5, 2], [D * 0.85, -4], [D * 0.85 + 45, 40]]);
    const hoche = 2 * Math.sin((f - dernier) / 3) * Math.exp(-Math.max(0, f - dernier) / 8) * (f >= dernier ? 1 : 0);
    q = {
      ...base,
      hb: 2.25 + 1.3 * lev + 0.03 * souffle,
      tronc,
      cou: [cou, 3 * noise('tdC', f / 50) * (1 - penche), 0],
      tete: [monde - tronc - cou + hoche, 4 * noise('tdY', f / 60), 11 * curieux],
      machoire: 3 + 2 * (narine - 1),
      oeil: {
        forme: lev < 0.7 ? 'plisse' : 'rond',
        ouv: 3 * blinkAt(f, D + 6) * blinkAt(f, D + 70) * blinkAt(f, D + 140),
        gx: Math.round(0.6 * noise('tdG', f / 40)),
        gy: lev < 0.7 ? 0 : -1,
      },
      sourcil: kf(f, [[0, -10], [D * 0.8, -10], [D + 30, 12]]),
      bras: 8 * Math.sin(f / 7) * lev,
      queueAmp: 3 + 2 * lev,
      queuePhase: f / 18,
      queueLeve: -4 + 16 * lev,
      pieds: [[PIED_X + 0.1, 0, 1.25], [-PIED_X - 0.12, 0, -0.75]],
      narine,
      vapeur: puffs.flatMap((t0) => [1, -1].map((s) => ({ t0, p: [s * 0.25, 0.45, 2.55] as V3, force: 0.55, dir: [s * 0.15, -0.35, 0.9] as V3 }))),
    };
  }
  if (p.regard) {
    q.oeil = { ...q.oeil, gx: p.regard[0], gy: p.regard[1] };
    q.tete = [q.tete[0] - 10 * p.regard[1], q.tete[1] + 14 * p.regard[0], q.tete[2]];
  }
  return q;
}

// ——— Textures (cache) ———
const TX = {
  dos: () => peauTex('d', 'dos', 12, 12),
  flanc: () => peauTex('f', 'flanc', 12, 12),
  flancQ: () => peauTex('fq', 'flanc', 8, 8),
  ventre: () => peauTex('v', 'ventre', 8, 8),
  museau: () => peauTex('m', 'museau', 8, 8),
};
const facesCorps = (): Faces => ({ py: TX.dos(), ny: peauTex('ds', 'dessous', 12, 12), px: TX.flanc(), nx: TX.flanc(), pz: TX.flanc(), nz: TX.flanc() });
/** Poitrine et gorge : face avant crème en dégradé horizontal (ocre sur les bords), identique d'un pavé à l'autre : pas de bandes. */
const facesPoitrail = (): Faces => ({ ...facesCorps(), pz: peauTex('pt', 'poitrail', 12, 8) });
const facesQueue = (): Faces => ({ py: TX.dos(), ny: TX.ventre(), px: TX.flancQ(), nx: TX.flancQ(), pz: TX.flancQ(), nz: TX.flancQ() });

const QUEUE = [
  { l: 0.9, w: 1.35, h: 1.4 },
  { l: 0.85, w: 1.15, h: 1.2 },
  { l: 0.8, w: 0.98, h: 1.02 },
  { l: 0.75, w: 0.82, h: 0.86 },
  { l: 0.72, w: 0.68, h: 0.7 },
  { l: 0.68, w: 0.55, h: 0.56 },
  { l: 0.64, w: 0.42, h: 0.44 },
  { l: 0.6, w: 0.3, h: 0.32 },
];
const Queue: React.FC<{ q: Pose; f: number }> = ({ q }) => {
  const faces = facesQueue();
  let enfant: React.ReactNode = null;
  for (let i = QUEUE.length - 1; i >= 0; i--) {
    const s = QUEUE[i];
    const yawI = q.queueAmp * (0.4 + i / 5) * Math.sin(q.queuePhase - i * 0.55);
    const pitchI = (i === 0 ? q.queueLeve - q.tronc * 0.55 : 0) + 2.5 - 0.6 * i + 1.2 * Math.sin(q.queuePhase * 0.7 - i * 0.5);
    enfant = (
      <J at={i === 0 ? [0, 0.05, -1.0] : [0, 0, -QUEUE[i - 1].l]} rot={[pitchI, yawI, 0]}>
        <Pav t={[s.w, s.h, s.l + 0.08]} at={[0, 0, -s.l / 2]} tex={faces.px} faces={faces} />
        {i < 5 ? <Pav t={[0.18, 0.1, s.l * 0.4]} at={[0, s.h / 2 + 0.03, -s.l / 2]} couleur={PAL_TREX.raie[0]} /> : null}
        {enfant}
      </J>
    );
  }
  return <>{enfant}</>;
};

const Oeil: React.FC<{ sx: number; q: Pose }> = ({ sx, q }) => {
  const o = q.oeil;
  const paup = PAL_TREX.dos[1];
  const cote = oeilTex(o.forme, o.ouv, sx > 0 ? -0.8 : 0.8, o.gy, '#d08a22', paup);
  const face = oeilTex(o.forme, o.ouv, o.gx, o.gy, '#d08a22', paup);
  return (
    <group>
      <Pav t={[0.3, 0.34, 0.32]} at={[sx * 0.56, 0.55, 0.85]} tex={face} faces={{ px: cote, nx: cote, pz: face, py: TX.dos() }} rough={0.4} />
      {/* arcade sourcilière lourde + petite corne au-dessus de l'œil */}
      <J at={[sx * 0.56, 0.8, 0.82]} rot={[0, 0, -sx * q.sourcil]}>
        <Pav t={[0.44, 0.16, 0.5]} couleur={PAL_TREX.sourcil} />
        <J at={[0, 0.1, -0.08]} rot={[-25, 0, -sx * 12]}>
          <Pav t={[0.15, 0.22, 0.17]} at={[0, 0.09, 0]} couleur={PAL_TREX.raie[1]} />
        </J>
      </J>
    </group>
  );
};

const Tete: React.FC<{ q: Pose; f: number }> = ({ q, f }) => {
  const fc = facesCorps();
  const mz = TX.museau();
  const dents = (sx: number) =>
    [0, 1, 2, 3, 4, 5].map((k) => <Pav key={k} t={[0.05, 0.14 - (k % 2) * 0.04, 0.07]} at={[sx, -0.3, 1.25 + k * 0.25]} couleur={PAL_TREX.dent} ombre={false} rough={0.5} />);
  return (
    <J at={[0, 0.35, 0.95]} rot={q.tete}>
      {/* crâne arrière massif, puis coin qui s'effile vers le museau allongé */}
      <Pav t={[1.3, 1.25, 1.2]} at={[0, 0.3, 0.35]} tex={fc.px} faces={fc} />
      <Pav t={[1.12, 1.36, 1.0]} at={[0, 0.3, 0.3]} tex={fc.px} faces={fc} />
      <Pav t={[1.08, 0.95, 0.95]} at={[0, 0.18, 1.2]} tex={fc.px} faces={{ ...fc, pz: mz }} />
      <Pav t={[0.95, 0.72, 1.35]} at={[0, 0.06, 2.0]} tex={mz} faces={{ py: TX.dos(), px: mz, nx: mz, pz: mz, ny: TX.ventre() }} />
      <Pav t={[0.82, 0.02, 2.0]} at={[0, -0.335, 1.6]} couleur={PAL_TREX.palais} ombre={false} />
      {[1, -1].map((sx) => (
        <Pav key={sx} t={[0.11 * q.narine, 0.06, 0.11 * q.narine]} at={[sx * 0.25, 0.43, 2.5]} couleur={PAL_TREX.narine} ombre={false} />
      ))}
      {/* crête rugueuse sur le museau */}
      <Pav t={[0.42, 0.08, 1.3]} at={[0, 0.47, 1.85]} couleur={PAL_TREX.dos[2]} />
      {dents(0.5)}
      {dents(-0.5)}
      <Oeil sx={1} q={q} />
      <Oeil sx={-1} q={q} />
      {/* mâchoire inférieure profonde */}
      <J at={[0, -0.26, 0.1]} rot={[q.machoire, 0, 0]}>
        <Pav t={[1.02, 0.55, 2.55]} at={[0, -0.2, 1.25]} tex={fc.px} faces={{ ...fc, py: peauTex('pal', 'ventre', 4, 4), pz: mz }} />
        <Pav t={[0.65, 0.06, 1.8]} at={[0, 0.1, 1.15]} couleur={PAL_TREX.langue} ombre={false} />
        {[0.38, -0.38].map((sx) => [0, 1, 2, 3, 4].map((k) => <Pav key={`${sx}${k}`} t={[0.05, 0.11, 0.07]} at={[sx, 0.12, 1.2 + k * 0.28]} couleur={PAL_TREX.dent} ombre={false} />))}
        {/* gorge crème */}
        <Pav t={[0.88, 0.3, 0.9]} at={[0, -0.4, 0.55]} tex={TX.ventre()} />
      </J>
      <Bouffees f={f} liste={q.vapeur} couleurs={VAPEUR} n={5} duree={20} taille={0.16} monte={0.15} graine="trv" />
    </J>
  );
};

const Bras: React.FC<{ sx: number; q: Pose; f: number }> = ({ sx, q, f }) => {
  const w = q.bras * (sx > 0 ? 1 : -0.8) + 6 * Math.sin(f / 5 + sx);
  const fc = facesCorps();
  return (
    <J at={[sx * 0.66, -0.95, 3.25]} rot={[20 + w * 0.5, 0, sx * 14]}>
      <Pav t={[0.22, 0.62, 0.24]} at={[0, -0.28, 0]} tex={fc.px} />
      <J at={[0, -0.55, 0]} rot={[-75 + w, 0, 0]}>
        <Pav t={[0.18, 0.5, 0.18]} at={[0, -0.22, 0]} tex={fc.px} />
        {[0.05, -0.05].map((dx, k) => (
          <J key={k} at={[dx, -0.47, 0]} rot={[-20 + w * 0.6 * (k ? -1 : 1), 0, 0]}>
            <Pav t={[0.05, 0.14, 0.05]} at={[0, -0.07, 0]} couleur={PAL_TREX.flanc[2]} />
            <Pav t={[0.04, 0.06, 0.05]} at={[0, -0.16, 0.01]} couleur={PAL_TREX.griffe} />
          </J>
        ))}
      </J>
    </J>
  );
};

const Jambe: React.FC<{ sx: number; q: Pose; i: 0 | 1 }> = ({ sx, q, i }) => {
  const fc = facesCorps();
  const pied = q.pieds[i];
  const hanche: V3 = [sx * PIED_X, q.hb - 0.15, 0];
  const leve = q.levePied[i];
  const cheville: V3 = [pied[0], pied[1] + 0.85, pied[2] - 0.25 - 0.2 * leve];
  const genou = ik2(hanche, cheville, 1.75, 1.65, true);
  const bout: V3 = [pied[0], pied[1] + 0.12, pied[2]];
  return (
    <group>
      {/* cuisse en pilon */}
      <Os p={hanche} q={genou} l={0.78} e={1.05} tex={fc.px} faces={fc}>
        <Pav t={[1.0, 1.9, 1.75]} at={[0, -0.5, 0.1]} tex={fc.px} faces={fc} />
        <Pav t={[0.86, 1.2, 1.95]} at={[0, -0.6, 0.12]} tex={fc.px} faces={fc} />
      </Os>
      <Os p={genou} q={cheville} l={0.48} e={0.58} tex={fc.px} faces={fc} />
      <Os p={cheville} q={bout} l={0.38} e={0.42} tex={fc.px} faces={fc} />
      {/* pied : talon + 3 doigts griffus (le pied pique du nez quand il se lève) */}
      <J at={bout} rot={[22 * leve, 0, 0]}>
        <Pav t={[0.5, 0.24, 0.42]} at={[0, 0, 0]} tex={fc.px} faces={fc} />
        {[-1, 0, 1].map((k) => (
          <J key={k} at={[k * 0.17, -0.02, 0.1]} rot={[0, k * 14, 0]}>
            <Pav t={[0.16, 0.18, 0.62]} at={[0, 0, 0.28]} tex={TX.museau()} />
            <Pav t={[0.1, 0.12, 0.16]} at={[0, -0.01, 0.64]} couleur={PAL_TREX.griffe} />
          </J>
        ))}
      </J>
    </group>
  );
};

/** Filaments fins sur la nuque (plumes de duvet roux). */
const Nuque: React.FC<{ f: number }> = ({ f }) => (
  <>
    {Array.from({ length: 9 }, (_, k) => {
      const x = ((k % 3) - 1) * 0.28;
      const z = 0.0 + Math.floor(k / 3) * 0.45;
      return (
        <J key={k} at={[x, 0.98, z * 0.6]} rot={[-55 + 6 * Math.sin(f / 11 + k), x * 40, 0]}>
          <Pav t={[0.05, 0.42, 0.04]} at={[0, 0.2, 0]} couleur={PAL_TREX.plume[k % 3]} ombre={false} />
        </J>
      );
    })}
  </>
);

export const Trex: React.FC<TrexProps> = (props) => {
  const { f, at = [0, 0, 0], yaw = 0, taille = 1, action = 'idle' } = props;
  const q = poseTrex(props);
  const fc = facesCorps();
  const corps = (
    <group>
      <group position={[0, 0, q.adv]}>
        <Jambe sx={1} q={q} i={0} />
        <Jambe sx={-1} q={q} i={1} />
        <J at={[0, q.hb, 0]} rot={[q.tronc, q.lacet, q.roulis]}>
          <group scale={[1 + q.ecrase * 0.5, 1 - q.ecrase, 1 + q.ecrase * 0.5]}>
            {/* sections qui s'affinent : poitrail profond (marches) → ventre → bassin étroit ; pavés croisés pour arrondir */}
            {([
              [1.5, 1.5, 1.6, -0.02, -0.3],
              [1.3, 1.72, 1.4, -0.03, -0.32],
            ] as const).map(([w, h, d, y, z], k) => <Pav key={'b' + k} t={[w, h, d]} at={[0, y, z]} tex={fc.px} faces={fc} />)}
            <group scale={[q.respire, q.respire, 1]}>
              {([
                [1.85, 1.95, 1.2, -0.27, 1.05, 0],
                [2.05, 1.55, 1.0, -0.31, 1.07, 0],
                [1.5, 2.17, 1.02, -0.29, 1.03, 0],
                [2.0, 2.25, 1.0, -0.38, 2.15, 1],
                [2.2, 1.72, 0.86, -0.42, 2.16, 1],
                [1.56, 2.47, 0.84, -0.41, 2.14, 1],
                [1.75, 1.9, 0.7, -0.3, 2.95, 1],
                [1.95, 1.42, 0.56, -0.33, 2.96, 1],
                [1.4, 1.35, 0.42, -0.24, 3.45, 1],
              ] as const).map(([w, h, d, y, z, pt], k) => <Pav key={'p' + k} t={[w, h, d]} at={[0, y, z]} tex={fc.px} faces={pt ? facesPoitrail() : fc} />)}
            </group>
            {/* crête d'écailles le long du dos */}
            {[-0.6, -0.1, 0.4, 0.9, 1.4, 1.9, 2.4].map((z, k) => (
              <Pav key={k} t={[0.26, 0.14, 0.3]} at={[0, (z < 0.2 ? 0.72 : 0.78) + 0.04, z]} couleur={PAL_TREX.raie[k % 2]} />
            ))}
            <Bras sx={1} q={q} f={f} />
            <Bras sx={-1} q={q} f={f} />
            <Queue q={q} f={f} />
            {/* cou + tête */}
            <J at={[0, 0.0, 3.35]} rot={q.cou}>
              <J rot={[-28, 0, 0]}>
                <Pav t={[1.55, 1.75, 1.0]} at={[0, 0.1, 0.3]} tex={fc.px} faces={facesPoitrail()} />
                <J at={[0, 0.55, 0.6]} rot={[52, 0, 0]}>
                  <Pav t={[1.38, 1.5, 0.95]} at={[0, -0.05, 0.3]} tex={fc.px} faces={facesPoitrail()} />
                  <J at={[0, -0.25, 0.25]} rot={[-24, 0, 0]}>
              <Nuque f={f} />
              <Tete q={q} f={f} />
                  </J>
                </J>
              </J>
            </J>
          </group>
        </J>
      </group>
      <Bouffees f={f} liste={q.poussiere} couleurs={POUSSIERE} n={8} duree={26} taille={0.42} monte={0.5} graine="trp" />
    </group>
  );
  return (
    <group position={at} rotation={[0, (yaw * Math.PI) / 180, 0]} scale={taille}>
      {action === 'silhouette' ? <Unie.Provider value={props.teinte ?? '#4a5660'}>{corps}</Unie.Provider> : corps}
    </group>
  );
};
