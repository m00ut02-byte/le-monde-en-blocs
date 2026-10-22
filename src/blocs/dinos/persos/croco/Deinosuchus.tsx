import React from 'react';
import * as THREE from 'three';
import type { V3 } from '../../../kit/camera';
import { kf, E, noise, blinkAt } from '../../../../anim/motion';
import { Pave, Uni, Peintre, pioche, rnd, clamp01, lisse, RAD, h1, graineNum } from './peau';

// Deinosuchus en blocs : 10 m, crâne de 1,5 m, dos olive sombre à écailles en blocs, liseré clair sur les flancs,
// ventre jaune pâle, yeux jaunes pixel à pupille fendue sous un sourcil lourd. Tout est fonction pure de `f`.
//
// Repère : `at` = point de la SURFACE DE L'EAU à l'aplomb des yeux ; il regarde +Z à yaw 0.
// En `affut`, seuls les yeux (12 cm) et les narines (6 cm) dépassent ; le reste est 7 cm ou plus sous l'eau.

export type ActionCroco = 'affut' | 'jaillit' | 'surface';
export type DeinosuchusProps = {
  f: number;
  at?: V3;
  yaw?: number;
  action?: ActionCroco;
  /** progression de `jaillit`, 0…1 ; absent = f / JAILLIT_DUREE */
  t?: number;
  /** alias de `t` */
  progres?: number;
  /** durée (images) du `jaillit` complet, sert aux gouttes et aux bulles (défaut JAILLIT_DUREE) */
  duree?: number;
  /** regard imposé −1…1 (x > 0 vers +X local) */
  regard?: [number, number];
  graine?: string;
  /** effets d'eau (bulles, rides, gerbes) ; défaut true */
  eau?: boolean;
  taille?: number;
};

export const JAILLIT_DUREE = 54;
/** repères de `jaillit` (en fraction de t) : sortie de l'eau, gueule grande ouverte, claquement, sous l'eau, de retour à l'affût */
export const JAILLIT = { sortie: 0.16, ouverte: 0.3, claque: 0.57, plonge: 0.62, affut: 0.88 };

const PAL = {
  dos: ['#3a4420', '#353f1d', '#40492a', '#323b1b'],
  ecaille: '#2f371a',
  ecailleClair: '#55602e',
  lisere: ['#7d8a48', '#74823f'],
  flanc: ['#47522a', '#434e27', '#4c582d'],
  ventre: ['#ddd49c', '#d6cc90', '#e2daa6'],
  ventreLigne: '#b9ae6c',
  bouche: ['#d9c88f', '#d2c084', '#ddcd98'],
  gorge: '#4a3020',
  langue: '#c9a56e',
  dent: '#d8d2bc',
  griffe: '#2a2414',
  iris: '#e8c22a',
  irisSombre: '#b08818',
  pupille: '#120e08',
  reflet: '#efe6c4',
  sourcil: '#262d14',
  narine: '#151a0a',
};

// ——— Peintres ———
/** Peau du corps : dos à écailles carrées, liseré clair, flanc, ventre jaune à bandes. `v` = part de ventre sur les côtés. */
const peauCorps = (cle: string, v = 0.3): Peintre => (face, x, y, w, h) => {
  const r = rnd(cle + face, x, y);
  if (face === 'py') {
    // écailles 4×4 : bord sombre, cœur un peu plus clair
    const ex = x % 4, ey = y % 4;
    if (ex === 0 || ey === 0) return PAL.ecaille;
    if (ex === 1 && ey === 1 && r > 0.5) return PAL.ecailleClair;
    return pioche(PAL.dos, rnd(cle + 'd', Math.floor(x / 4), Math.floor(y / 4)));
  }
  if (face === 'ny') return y % 3 === 0 ? PAL.ventreLigne : pioche(PAL.ventre, r);
  const duBas = (h - 1 - y) / Math.max(1, h - 1);
  if (duBas < v) return (x + (h - y)) % 3 === 0 ? PAL.ventreLigne : pioche(PAL.ventre, r);
  if (duBas < v + 0.12) return pioche(PAL.lisere, r);
  if (y < 2) return (x % 3 === 0 ? PAL.ecaille : pioche(PAL.dos, r));
  return r > 0.9 ? PAL.ecaille : pioche(PAL.flanc, rnd(cle + 'f', Math.floor(x / 2), Math.floor(y / 2)));
};
const peauTete: Peintre = (face, x, y, w, h) => {
  const r = rnd('tete' + face, x, y);
  if (face === 'py') return r > 0.86 ? PAL.ecaille : r < 0.08 ? PAL.ecailleClair : pioche(PAL.dos, rnd('td', Math.floor(x / 2), Math.floor(y / 2)));
  if (face === 'ny') return (x + y) % 5 === 0 ? '#c4b27a' : pioche(PAL.bouche, r); // palais crème
  if (face === 'pz' || face === 'nz' || face === 'px' || face === 'nx') {
    if (y === 0) return pioche(PAL.lisere, r);
    return r > 0.88 ? PAL.ecaille : pioche(PAL.flanc, r);
  }
  return pioche(PAL.dos, r);
};
const peauMachoire: Peintre = (face, x, y, w, h) => {
  const r = rnd('mach' + face, x, y);
  if (face === 'py') return x > w * 0.3 && x < w * 0.7 && y > h * 0.35 ? (r > 0.7 ? '#bf9a64' : PAL.langue) : pioche(PAL.bouche, r);
  if (face === 'ny') return pioche(PAL.ventre, r);
  if (y === 0) return pioche(PAL.lisere, r);
  if (y >= h - 1) return pioche(PAL.ventre, r);
  return r > 0.85 ? PAL.ecaille : pioche(PAL.flanc, r);
};
const peauNarine: Peintre = (face, x, y, w, h) => {
  if (face === 'py' && y >= 1 && y <= 2 && (x === 1 || x === w - 2)) return PAL.narine;
  if (face !== 'py' && y === 0) return PAL.lisere[0];
  return pioche(PAL.flanc, rnd('nar', x, y));
};
const peauGorge: Peintre = () => PAL.gorge;

/** Œil : iris jaune, pupille fendue verticale décalée de `dx` pixels, reflet, ombre du sourcil en haut. */
const peauOeil = (dx: number, cote: 1 | -1): Peintre => (face, x, y, w, h) => {
  const oeil = face === 'pz' || (cote === 1 ? face === 'px' : face === 'nx');
  if (!oeil) return face === 'py' ? pioche(PAL.dos, rnd('oe', x, y)) : y === 0 ? PAL.lisere[0] : pioche(PAL.flanc, rnd('oe', x, y));
  if (y < 2) return PAL.sourcil;
  if (y === h - 1 || x === 0 || x === w - 1) return pioche(PAL.flanc, rnd('oeb', x, y));
  const cx = Math.floor(w / 2) + (face === 'pz' ? dx : 0);
  if (x === cx || x === cx - 1) return y > 2 && y < h - 2 ? PAL.pupille : PAL.irisSombre;
  if (y === 3 && x === 2) return PAL.reflet;
  if (y === 4 && (x === 2 || x === 3)) return PAL.reflet;
  if (y === 2 || y === h - 2 || x === 1 || x === w - 2) return PAL.irisSombre;
  return PAL.iris;
};

// ——— Géométrie (mètres, repère du crâne : origine = dessus du crâne entre les yeux) ———
const TETE_ORIGINE_Y = -0.04; // en affût, le dessus du crâne est 4 cm sous l'eau

type Pose = {
  y: number; // décalage vertical du corps
  z: number; // avance
  tangage: number; // degrés, négatif = nez en l'air (pivot à l'arrière du torse)
  tete: number; // tangage propre de la tête
  gueule: number; // ouverture de la mâchoire (degrés)
  lacetTete: number;
  paupiere: number; // 0 ouvert … 1 fermé
  pupille: number; // −2…2 pixels
  queue: number; // amplitude du balancement
  pattes: number; // 0 = rangées le long du corps, 1 = écartées (sortie de l'eau)
};

function pose(p: DeinosuchusProps): Pose {
  const { f, action = 'affut', graine = 'croco' } = p;
  const s = graineNum(graine) % 97;
  const respire = Math.sin((f + s) / 30 * Math.PI * 0.7) * 0.012;
  // clignements lents, regard qui glisse
  const cl = Math.min(blinkAt(f, 34 + (s % 20)), blinkAt(f, 34 + (s % 20) + 97), blinkAt(f, 34 + (s % 20) + 194));
  const regardX = p.regard ? p.regard[0] : Math.max(-1, Math.min(1, noise(graine + 'r', (f + s) / 40) * 1.6));
  const base: Pose = {
    y: respire,
    z: 0,
    tangage: 0,
    tete: 0,
    gueule: 0,
    lacetTete: noise(graine + 'l', (f + s) / 60) * 3,
    paupiere: 0.22 + (1 - cl) * 0.78,
    pupille: Math.round(regardX * 2),
    queue: 1,
    pattes: 0,
  };
  if (action === 'surface') return { ...base, y: base.y + 0.2 };
  if (action !== 'jaillit') return base;
  const D = p.duree ?? JAILLIT_DUREE;
  const u = clamp01(p.t ?? p.progres ?? f / D);
  const J = JAILLIT;
  const y = kf(u, [[0, 0], [0.1, -0.08, E.inOut], [J.ouverte, 0.55, E.out], [0.48, 0.62, E.inOut], [J.plonge, -0.7, E.in], [0.72, -0.62, E.out], [J.affut, 0, E.inOut]]);
  const tangage = kf(u, [[0, 0], [0.1, 3], [J.ouverte, -24, E.out], [0.48, -26, E.inOut], [J.plonge, 7, E.in], [J.affut, 0, E.inOut]]);
  const zz = kf(u, [[0, 0], [0.1, -0.1], [J.ouverte, 0.7, E.out], [J.plonge, 0.9, E.inOut], [J.affut, 0, E.inOut]]);
  const gueule = kf(u, [[0, 0], [J.sortie, 4], [J.ouverte, 58, E.out], [0.5, 54, E.inOut], [J.claque, 0, E.in], [1, 0]]);
  const tete = kf(u, [[0, 0], [J.ouverte, -15, E.out], [0.5, -11], [J.claque, 6, E.in], [J.affut, 0]]) + Math.sin(u * 90) * 2.5 * (u > J.ouverte && u < 0.5 ? 1 : 0);
  const pattes = kf(u, [[0, 0], [J.ouverte, 1, E.out], [0.55, 1], [0.7, 0]]);
  return {
    ...base,
    y: y + (u > J.affut ? base.y : 0),
    z: zz,
    tangage,
    tete,
    gueule,
    paupiere: u > 0.12 && u < J.claque ? 0 : u >= J.claque && u < 0.7 ? 0.9 : base.paupiere,
    pupille: u > 0.12 && u < 0.6 ? 0 : base.pupille,
    queue: 1 + (u > 0.1 && u < 0.75 ? 2.2 : 0),
    pattes,
  };
}

// ——— Pièces ———
const Oeil: React.FC<{ cote: 1 | -1; pupille: number; paupiere: number }> = ({ cote, pupille, paupiere }) => {
  const x = 0.19 * cote;
  const hL = 0.21 * paupiere + 0.012;
  return (
    <group position={[x, 0, -0.06]}>
      <Pave taille={[0.17, 0.2, 0.2]} at={[0, 0.06, 0]} cle={`croco-oeil-${cote}-${pupille}`} peintre={peauOeil(pupille, cote)} densite={64} />
      {/* sourcil lourd, incliné vers l'intérieur : regard inquiétant */}
      <Uni taille={[0.22, 0.06, 0.15]} at={[0.01 * cote, 0.175, 0.04]} rot={[0, 0, -16 * RAD * cote]} couleur={PAL.sourcil} />
      {paupiere > 0.04 ? <Uni taille={[0.19, hL, 0.22]} at={[0, 0.177 - hL / 2, 0]} couleur={PAL.flanc[0]} /> : null}
    </group>
  );
};

const Dents: React.FC<{ bas?: boolean }> = ({ bas }) => {
  const out: React.ReactNode[] = [];
  // mâchoire du haut : le long du museau, demi-largeur qui se rétrécit
  const pas = 0.105;
  for (let i = 0; i < 9; i++) {
    const z = 0.3 + i * pas;
    const demi = z < 0.71 ? 0.255 : 0.225;
    const grand = i === 2 || i === 6;
    const hd = grand ? 0.12 : 0.085;
    for (const c of [1, -1]) {
      if (bas) out.push(<Uni key={`b${i}${c}`} taille={[0.045, hd, 0.045]} at={[c * 0.145, -0.04 + hd / 2, 0.42 + i * 0.085]} couleur={PAL.dent} ombre={false} />);
      else out.push(<Uni key={`h${i}${c}`} taille={[0.05, hd, 0.05]} at={[c * (demi - 0.035), (z < 0.71 ? -0.32 : -0.31) - hd / 2 + 0.02, z]} couleur={PAL.dent} ombre={false} />);
    }
  }
  return <>{out}</>;
};

const Patte: React.FC<{ at: V3; cote: 1 | -1; avant: boolean; f: number; ecarte: number; phase: number }> = ({ at, cote, avant, f, ecarte, phase }) => {
  const rame = Math.sin(f / 30 * Math.PI * 0.8 + phase) * 10;
  const ry = (avant ? 30 : -35) * cote * (1 - ecarte) + rame;
  const rz = (-10 + ecarte * 35) * cote;
  return (
    <group position={at} rotation={[0, ry * RAD, rz * RAD, 'YXZ']}>
      <Pave taille={[0.48, 0.22, 0.24]} at={[0.22 * cote, 0, 0]} cle="croco-bras" peintre={peauCorps('bras', 0.3)} />
      <group position={[0.44 * cote, 0, 0]} rotation={[0, 0, (-20 + ecarte * 40) * RAD * cote]}>
        <Pave taille={[0.2, 0.42, 0.21]} at={[0, -0.2, 0]} cle="croco-avbras" peintre={peauCorps('avbras', 0.15)} />
        <Pave taille={[0.3, 0.09, 0.36]} at={[0, -0.42, 0.07]} cle="croco-pied" peintre={peauCorps('pied', 0.4)} />
        {[-0.1, 0, 0.1].map((dx) => (
          <Uni key={dx} taille={[0.04, 0.04, 0.08]} at={[dx, -0.44, 0.27]} couleur={PAL.griffe} />
        ))}
      </group>
    </group>
  );
};

const EcaillesDos: React.FC = () => {
  const out: React.ReactNode[] = [];
  for (let z = -1.1; z > -4.05; z -= 0.3) {
    for (const x of [-0.46, -0.17, 0.17, 0.46]) {
      const k = Math.round(z * 10 + x * 7);
      out.push(<Uni key={`${z}${x}`} taille={[0.17, 0.07 + (Math.abs(x) < 0.2 ? 0.03 : 0), 0.22]} at={[x, -0.075, z]} couleur={k % 3 === 0 ? PAL.ecailleClair : PAL.ecaille} />);
    }
  }
  for (let z = -0.4; z > -0.95; z -= 0.27) for (const x of [-0.2, 0.2]) out.push(<Uni key={`c${z}${x}`} taille={[0.15, 0.07, 0.2]} at={[x, -0.055, z]} couleur={PAL.ecaille} />);
  return <>{out}</>;
};

const QUEUE = [
  { l: 1.2, w: 1.0, h: 0.6 },
  { l: 1.1, w: 0.78, h: 0.5 },
  { l: 1.0, w: 0.58, h: 0.4 },
  { l: 0.9, w: 0.42, h: 0.32 },
  { l: 0.9, w: 0.28, h: 0.24 },
];
const Queue: React.FC<{ i: number; f: number; amp: number; graine: string }> = ({ i, f, amp, graine }) => {
  if (i >= QUEUE.length) return null;
  const s = QUEUE[i];
  const balance = Math.sin(f / 30 * Math.PI * 0.55 - i * 0.8) * (3 + i * 1.5) * amp + noise(graine + 'q' + i, f / 50) * 2;
  return (
    <group rotation={[0, balance * RAD, 0]}>
      <Pave taille={[s.w, s.h, s.l]} at={[0, 0, -s.l / 2]} cle={`croco-queue${i}`} peintre={peauCorps('q' + i, 0.28)} />
      {/* crête de la queue : double rangée qui devient simple */}
      {Array.from({ length: Math.round(s.l / 0.25) }, (_, k) => {
        const z = -0.12 - k * 0.25;
        const hc = 0.1 - i * 0.012;
        return i < 2 ? (
          <React.Fragment key={k}>
            <Uni taille={[0.1, hc, 0.16]} at={[0.15 - i * 0.04, s.h / 2 + hc / 2 - 0.01, z]} couleur={PAL.ecaille} />
            <Uni taille={[0.1, hc, 0.16]} at={[-0.15 + i * 0.04, s.h / 2 + hc / 2 - 0.01, z]} couleur={PAL.ecaille} />
          </React.Fragment>
        ) : (
          <Uni key={k} taille={[0.09, hc, 0.16]} at={[0, s.h / 2 + hc / 2 - 0.01, z]} couleur={k % 2 ? PAL.ecaille : PAL.ecailleClair} />
        );
      })}
      <group position={[0, -0.02 * (i + 1) + 0.02, -s.l + 0.06]}>
        <Queue i={i + 1} f={f} amp={amp} graine={graine} />
      </group>
    </group>
  );
};

// ——— Effets d'eau (surface à y = 0 dans le repère de `at`) ———
const matRide = new Map<string, THREE.MeshBasicMaterial>();
function materiauRide(op: number): THREE.MeshBasicMaterial {
  const k = op.toFixed(2);
  let m = matRide.get(k);
  if (!m) {
    m = new THREE.MeshBasicMaterial({ color: '#cfc2a0', transparent: true, opacity: op, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, fog: true });
    matRide.set(k, m);
  }
  return m;
}
const geoRide = new THREE.RingGeometry(0.93, 1, 40, 1);
geoRide.rotateX(-Math.PI / 2);

/** Rides concentriques : liste de [centre x, centre z, âge en s]. */
const Rides: React.FC<{ rides: [number, number, number, number][] }> = ({ rides }) => (
  <>
    {rides.map(([x, z, age, force], i) => {
      if (age < 0 || age > 2.4) return null;
      const r = 0.25 + age * 1.5 * force;
      const op = Math.round(clamp01((1 - age / 2.4) * 0.55 * Math.min(1, force)) * 20) / 20;
      if (op <= 0) return null;
      return <mesh key={i} geometry={geoRide} material={materiauRide(op)} position={[x, 0.018 + i * 0.001, z]} scale={[r, 1, r]} renderOrder={3} />;
    })}
  </>
);

const COUL_GOUTTE = ['#5e6236', '#6b6a3c', '#556032', '#746c42'];
const ECUME = '#d2ccb4';
/** Gerbe : gouttes cubiques balistiques + nappe de blocs autour du point de sortie. */
const Gerbe: React.FC<{ age: number; centre: [number, number]; force: number; graine: number }> = ({ age, centre, force, graine }) => {
  if (age < 0 || age > 1.6) return null;
  const out: React.ReactNode[] = [];
  const N = 46;
  for (let i = 0; i < N; i++) {
    const a = h1(i, graine) * Math.PI * 2;
    const r0 = 0.35 + h1(i, graine + 1) * 0.6;
    const vh = (1.2 + h1(i, graine + 2) * 2.8) * force;
    const vv = (2.5 + h1(i, graine + 3) * 4.5) * force;
    const t = age - h1(i, graine + 4) * 0.12;
    if (t < 0) continue;
    const y = vv * t - 4.9 * t * t;
    if (y < -0.05) continue;
    const d = r0 + vh * t;
    const s = (0.06 + h1(i, graine + 5) * 0.14) * (1 - t * 0.25);
    const ec = i % 5 === 0 && t < 0.5; // écume claire sur les crêtes, en début de vol
    out.push(<Uni key={i} taille={[s, s, s]} at={[centre[0] + Math.cos(a) * d * 1.1, y + 0.05, centre[1] + Math.sin(a) * d * 0.8]} couleur={ec ? ECUME : COUL_GOUTTE[i % 4]} opacite={ec ? 0.85 : 0.62} ombre={false} />);
  }
  // nappe : blocs qui montent puis retombent autour du corps
  const hN = Math.sin(clamp01(age / 0.55) * Math.PI) * 0.6 * force;
  if (hN > 0.04)
    for (let k = 0; k < 22; k++) {
      const a = (k / 22) * Math.PI * 2 + h1(k, graine + 9) * 0.3;
      const hh = hN * (0.3 + h1(k, graine + 7) * 0.9);
      const rr = 0.9 + age * 1.6 + h1(k, graine + 8) * 0.3;
      {
        const px = centre[0] + Math.cos(a) * rr * 1.15, pz = centre[1] + Math.sin(a) * rr * 0.9;
        out.push(<Uni key={'n' + k} taille={[0.17, hh, 0.17]} at={[px, hh / 2 - 0.05, pz]} couleur={COUL_GOUTTE[k % 4]} opacite={0.58} ombre={false} />);
        out.push(<Uni key={'e' + k} taille={[0.2, 0.1, 0.2]} at={[px, hh - 0.02, pz]} couleur={ECUME} opacite={0.85} ombre={false} />);
      }
    }
  return <>{out}</>;
};

/** Bulles qui crèvent à la surface autour des narines / des yeux. */
const Bulles: React.FC<{ f: number; densite: number; graine: number }> = ({ f, densite, graine }) => {
  const out: React.ReactNode[] = [];
  const periode = Math.max(3, Math.round(14 / densite));
  const n0 = Math.floor(f / periode);
  for (let n = n0 - 3; n <= n0; n++) {
    if (n < 0) continue;
    const age = f - n * periode - h1(n, graine) * periode * 0.5;
    if (age < 0 || age > 14) continue;
    const s = age < 8 ? 0.03 + age * 0.008 : (14 - age) * 0.015;
    if (s <= 0.005) continue;
    const x = (h1(n, graine + 1) - 0.5) * 0.7;
    const z = 0.3 + h1(n, graine + 2) * 0.9;
    out.push(<Uni key={n} taille={[s, s * 0.8, s]} at={[x, s * 0.25 + 0.02, z]} couleur={n % 2 ? '#b3a682' : '#a3956f'} ombre={false} />);
  }
  return <>{out}</>;
};

export const Deinosuchus: React.FC<DeinosuchusProps> = (props) => {
  const { f, at = [0, -0.4, -15], yaw = 0, action = 'affut', graine = 'croco', eau = true, taille = 1 } = props;
  const P = pose(props);
  const D = props.duree ?? JAILLIT_DUREE;
  const u = action === 'jaillit' ? clamp01(props.t ?? props.progres ?? f / D) : 0;
  const gs = graineNum(graine);
  const pivot: V3 = [0, -0.5, -3.6];
  const sec = (uu: number) => ((u - uu) * D) / 30; // secondes depuis l'instant uu
  const rides: [number, number, number, number][] = [];
  if (eau) {
    // rides lentes de l'affût autour des yeux
    const per = 46;
    for (let k = 0; k < 3; k++) {
      const n = Math.floor(f / per) - k;
      rides.push([0, 0.2, (f - n * per) / 30, 0.45]);
    }
    if (action === 'jaillit') {
      for (const [uu, fo] of [[JAILLIT.sortie, 1.6], [JAILLIT.plonge - 0.03, 1.9]] as [number, number][])
        for (let k = 0; k < 3; k++) rides.push([0, 0.8, sec(uu) - k * 0.22, fo]);
    }
  }
  return (
    <group position={at} rotation={[0, yaw * RAD, 0]} scale={taille}>
      {/* corps */}
      <group position={[0, TETE_ORIGINE_Y + P.y, P.z]}>
        <group position={pivot} rotation={[P.tangage * RAD, 0, 0]}>
          <group position={[-pivot[0], -pivot[1], -pivot[2]]}>
            {/* tête */}
            <group rotation={[P.tete * RAD, P.lacetTete * RAD, 0]}>
              <Pave taille={[0.72, 0.36, 0.6]} at={[0, -0.21, -0.08]} cle="croco-crane" peintre={peauTete} />
              <Pave taille={[0.54, 0.25, 0.5]} at={[0, -0.195, 0.46]} cle="croco-museau" peintre={peauTete} />
              <Pave taille={[0.42, 0.22, 0.46]} at={[0, -0.2, 0.92]} cle="croco-bout" peintre={peauTete} />
              <Pave taille={[0.22, 0.2, 0.16]} at={[0, 0.0, 1.0]} cle="croco-narine" peintre={peauNarine} densite={32} />
              <Uni taille={[0.5, 0.2, 0.1]} at={[0, -0.36, -0.24]} couleur={PAL.gorge} />
              <Oeil cote={1} pupille={P.pupille} paupiere={P.paupiere} />
              <Oeil cote={-1} pupille={P.pupille} paupiere={P.paupiere} />
              <Dents />
              {/* mâchoire du bas */}
              <group position={[0, -0.3, -0.3]} rotation={[P.gueule * RAD, 0, 0]}>
                <Pave taille={[0.6, 0.14, 0.6]} at={[0, -0.1, 0.3]} cle="croco-mach-arr" peintre={peauMachoire} />
                <Pave taille={[0.34, 0.12, 0.9]} at={[0, -0.1, 1.02]} cle="croco-mach-av" peintre={peauMachoire} />
                <group position={[0, -0.04, 0]}>
                  <Dents bas />
                </group>
              </group>
            </group>
            {/* cou, torse, écailles */}
            <Pave taille={[0.9, 0.5, 0.7]} at={[0, -0.36, -0.65]} cle="croco-cou" peintre={peauCorps('cou', 0.32)} />
            <Pave taille={[1.5, 0.72, 3.2]} at={[0, -0.47, -2.55]} cle="croco-torse" peintre={peauCorps('torse', 0.3)} />
            <EcaillesDos />
            <Patte at={[0.7, -0.62, -1.3]} cote={1} avant f={f} ecarte={P.pattes} phase={0} />
            <Patte at={[-0.7, -0.62, -1.3]} cote={-1} avant f={f} ecarte={P.pattes} phase={Math.PI} />
            <Patte at={[0.68, -0.62, -3.7]} cote={1} avant={false} f={f} ecarte={P.pattes * 0.4} phase={Math.PI} />
            <Patte at={[-0.68, -0.62, -3.7]} cote={-1} avant={false} f={f} ecarte={P.pattes * 0.4} phase={0} />
            <group position={[0, -0.45, -4.1]}>
              <Queue i={0} f={f} amp={P.queue} graine={graine} />
            </group>
          </group>
        </group>
      </group>
      {/* eau : rides, bulles, gerbes (surface à y = 0 de ce repère) */}
      {eau ? (
        <>
          <Rides rides={rides} />
          {action !== 'jaillit' || u > JAILLIT.affut ? <Bulles f={f} densite={0.6} graine={gs} /> : u < JAILLIT.sortie ? <Bulles f={f} densite={3.5} graine={gs} /> : null}
          {action === 'jaillit' ? (
            <>
              <Gerbe age={sec(JAILLIT.sortie)} centre={[0, 0.2]} force={1} graine={gs % 50} />
              <Gerbe age={sec(JAILLIT.plonge - 0.03)} centre={[0, 1.0]} force={1.15} graine={(gs % 50) + 60} />
            </>
          ) : null}
        </>
      ) : null}
    </group>
  );
};

/** Position (monde) du bout du museau pour poser une étiquette « 10 M » ou viser une caméra. */
export function reperesDeinosuchus(p: DeinosuchusProps): { yeux: V3; museau: V3; dos: V3 } {
  const { at = [0, -0.4, -15], yaw = 0, taille = 1 } = p;
  const P = pose(p);
  const c = Math.cos(yaw * RAD), s = Math.sin(yaw * RAD);
  const loc = (x: number, y: number, z: number): V3 => {
    // tangage autour du pivot (0, -0.5, -3.6)
    const t = P.tangage * RAD;
    const py = y - -0.5, pz = z - -3.6;
    const y2 = py * Math.cos(t) - pz * Math.sin(t) + -0.5;
    const z2 = py * Math.sin(t) + pz * Math.cos(t) + -3.6;
    const yy = (y2 + TETE_ORIGINE_Y + P.y) * taille, zz = (z2 + P.z) * taille, xx = x * taille;
    return [at[0] + xx * c + zz * s, at[1] + yy, at[2] - xx * s + zz * c];
  };
  return { yeux: loc(0, 0.12, -0.06), museau: loc(0, -0.1, 1.1), dos: loc(0, -0.1, -2.5) };
}
