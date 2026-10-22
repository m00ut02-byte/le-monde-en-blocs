import React from 'react';
import * as THREE from 'three';
import { AbsoluteFill } from 'remotion';
import type { V3 } from '../../kit/camera';
import { hash2 } from '../../kit/noise';
import { pixelTexture } from '../../kit/textures';
import { cubeUnite, mat, memoTex } from '../../pont/objets/outils';
import { Halo } from '../../tunnel/objets/outils';
import { clamp, lerp } from './glace/outils';

// Effets de la vidéo 10 : explosion de dynamite (poussière en cubes + rochers qui roulent, sans flamme ni
// blessé), air chaud qui tremble (calque 2D de distorsion), étincelles qui scintillent sur le béton.
// Le thermomètre est celui de la vidéo 6, réexporté tel quel. Notice : notices/objets-hoover.md.

export { Thermometre, SEUIL_ECLAT } from '../../tunnel/objets/index';
export type { PropsThermometre } from '../../tunnel/objets/index';

// ——————————————————— Explosion ———————————————————

/** Durée (s) représentée par `t` de 0 à 1. */
export const DUREE_EXPLOSION = 3;
export const COULEURS_POUSSIERE_ROCHE = ['#b9a58e', '#a89580', '#cbb89f', '#9c8a76', '#c4ae94', '#d8c8b0'];
export const COULEURS_ROCHERS = ['#6e4a36', '#7c5440', '#5c3e30', '#8a5e44', '#694536'];

export type PropsExplosion = {
  /** 0…1 : déroulé de l'explosion (0 = rien, 1 = tout est retombé), sur DUREE_EXPLOSION = 3 s */
  t: number;
  /** point de la charge (sur la paroi) */
  position?: V3;
  /** normale de la paroi, vers l'air (défaut [0, 0, 1]) */
  normale?: V3;
  /** 1 = rochers de 0,3 à 0,9 m, nuage d'environ 6 m */
  echelle?: number;
  /** y du sol où les rochers rebondissent et roulent ; absent = ils tombent hors champ (falaise) */
  sol?: number;
  /** nombre de rochers (défaut 8) */
  rochers?: number;
  graine?: number;
  couleursPoussiere?: string[];
  couleursRochers?: string[];
};

type Rocher = { p: V3; r: V3; s: number; c: string };
type Impact = { t: number; p: V3 };
const memoRochers = new Map<string, { pos: V3[]; rot: V3[]; impacts: Impact[] }[]>();

/** Trajectoires des rochers simulées une fois (pas de 1/60 s) : chute, rebonds amortis sur `sol`, roulement. */
function trajets(n: number, echelle: number, normale: V3, sol: number | undefined, y0: number, graine: number) {
  const cle = `${n}/${echelle}/${normale.join(',')}/${sol}/${y0}/${graine}`;
  const deja = memoRochers.get(cle);
  if (deja) return deja;
  const nz = new THREE.Vector3(...normale).normalize();
  const tx = new THREE.Vector3(0, 1, 0).cross(nz);
  if (tx.lengthSq() < 1e-4) tx.set(1, 0, 0);
  tx.normalize();
  const res: { pos: V3[]; rot: V3[]; impacts: Impact[] }[] = [];
  const dt = 1 / 60, N = Math.ceil(DUREE_EXPLOSION / dt) + 1;
  for (let k = 0; k < n; k++) {
    const r = (i: number) => hash2(k * 7 + i, graine, 820 + i);
    const vn = (2.2 + 3.2 * r(0)) * Math.sqrt(echelle), vt = (r(1) - 0.5) * 4.5 * Math.sqrt(echelle), vy = (0.5 + 3.5 * r(2)) * Math.sqrt(echelle);
    const v = new THREE.Vector3().addScaledVector(nz, vn).addScaledVector(tx, vt);
    v.y += vy;
    const p = new THREE.Vector3().addScaledVector(tx, (r(3) - 0.5) * 0.8 * echelle);
    const taille = (0.3 + 0.6 * r(4)) * echelle;
    const ang: V3 = [r(5) * 6, r(6) * 6, r(7) * 6];
    const w: V3 = [(r(8) - 0.5) * 10, (r(9) - 0.5) * 6, (r(10) - 0.5) * 10];
    const pos: V3[] = [], rot: V3[] = [], impacts: Impact[] = [];
    let auSol = false;
    for (let i = 0; i < N; i++) {
      pos.push([p.x, p.y, p.z]);
      rot.push([ang[0], ang[1], ang[2]]);
      if (!auSol) v.y -= 9.8 * dt;
      p.addScaledVector(v, dt);
      if (sol !== undefined && y0 + p.y - taille / 2 < sol && v.y < 0) {
        p.y = sol - y0 + taille / 2;
        if (Math.abs(v.y) > 1.2) {
          impacts.push({ t: (i + 1) * dt, p: [p.x, p.y - taille / 2, p.z] });
          v.y = -v.y * 0.38;
          v.x *= 0.7; v.z *= 0.7;
        } else {
          v.y = 0; auSol = true;
        }
      }
      if (auSol) {
        // roulement : frottement, la rotation suit la distance parcourue
        const vh = Math.hypot(v.x, v.z), nv = Math.max(0, vh - 2.6 * dt);
        if (vh > 0) { v.x *= nv / vh; v.z *= nv / vh; }
        ang[0] += (v.z / (taille / 2)) * dt;
        ang[2] -= (v.x / (taille / 2)) * dt;
      } else {
        ang[0] += w[0] * dt; ang[1] += w[1] * dt; ang[2] += w[2] * dt;
      }
    }
    res.push({ pos, rot, impacts });
  }
  memoRochers.set(cle, res);
  return res;
}

/**
 * Tir de dynamite contre une paroi : petit éclair blanc (3 images, pas de flamme), bouffée de poussière en
 * cubes qui jaillit, gonfle, monte et se dissipe ; graviers ; rochers qui tombent, rebondissent sur `sol` et
 * roulent en soulevant de petites bouffées. Fonction pure de `t`.
 */
export const Explosion: React.FC<PropsExplosion> = ({
  t, position = [0, 0, 0], normale = [0, 0, 1], echelle = 1, sol, rochers = 8, graine = 0, couleursPoussiere = COULEURS_POUSSIERE_ROCHE, couleursRochers = COULEURS_ROCHERS,
}) => {
  const u = clamp(t);
  if (u <= 0) return null;
  const T = u * DUREE_EXPLOSION;
  const nz = new THREE.Vector3(...normale).normalize();
  const tx = new THREE.Vector3(0, 1, 0).cross(nz);
  if (tx.lengthSq() < 1e-4) tx.set(1, 0, 0);
  tx.normalize();
  const ty = new THREE.Vector3().crossVectors(nz, tx).normalize();
  const cubes: React.ReactNode[] = [];
  const e = echelle;
  // poussière : 104 cubes opaques + 26 grands cubes de voile
  for (let k = 0; k < 130; k++) {
    const voile = k >= 104;
    const r = (i: number) => hash2(k * 5 + i, graine + 3, 800 + i);
    const retard = r(0) * (voile ? 0.35 : 0.18);
    const a = T - retard;
    if (a <= 0) continue;
    const vie = (voile ? 2.0 : 1.3) + 1.4 * r(1);
    if (a > vie) continue;
    const ang = r(2) * Math.PI * 2, ouv = (voile ? 0.9 : 0.75) * Math.sqrt(r(3));
    const dir = new THREE.Vector3().addScaledVector(nz, Math.cos(ouv)).addScaledVector(tx, Math.sin(ouv) * Math.cos(ang)).addScaledVector(ty, Math.sin(ouv) * Math.sin(ang)).normalize();
    const v0 = (voile ? 5 + 3 * r(4) : 6 + 10 * r(4)) * e;
    const frein = 2.4;
    const d = (v0 * (1 - Math.exp(-frein * a))) / frein;
    const p = new THREE.Vector3(...position).addScaledVector(dir, d);
    p.y += 0.55 * e * a - (voile ? 0 : 0.25 * e * a * a); // ça monte doucement, les grains lourds retombent un peu
    if (sol !== undefined) p.y = Math.max(p.y, sol + 0.1);
    const v = a / vie;
    const s = e * (voile ? 1.4 + 2.6 * v : 0.15 + 0.75 * Math.sqrt(v)) * (0.7 + 0.6 * r(5)) * Math.min(1, a / 0.08) * (voile ? 1 : 1 - clamp((v - 0.6) / 0.4));
    if (s < 0.01) continue;
    const c = couleursPoussiere[Math.floor(r(6) * couleursPoussiere.length) % couleursPoussiere.length];
    const op = voile ? Math.round(0.34 * (1 - v) * Math.min(1, a / 0.2) * 20) / 20 : 1;
    if (op <= 0) continue;
    cubes.push(<mesh key={`p${k}`} geometry={cubeUnite()} material={mat(c, { rugosite: 1, opacite: op, lueur: 0.04, env: 0.2 })} position={[p.x, p.y, p.z]} scale={s} rotation={[r(7) * 3 + a, r(8) * 3 + a * 0.7, 0]} castShadow={!voile} renderOrder={voile ? 5 : 0} />);
  }
  // graviers rapides
  for (let k = 0; k < 22; k++) {
    const r = (i: number) => hash2(k * 3 + i, graine + 9, 810 + i);
    const ang = r(0) * Math.PI * 2, ouv = 1.0 * Math.sqrt(r(1));
    const dir = new THREE.Vector3().addScaledVector(nz, Math.cos(ouv)).addScaledVector(tx, Math.sin(ouv) * Math.cos(ang)).addScaledVector(ty, Math.sin(ouv) * Math.sin(ang)).normalize();
    const v0 = (6 + 7 * r(2)) * Math.sqrt(e);
    const p = new THREE.Vector3(...position).addScaledVector(dir, v0 * T);
    p.y -= 4.9 * T * T;
    if (sol !== undefined && p.y < sol) continue;
    if (T > 1.6) continue;
    const s = (0.08 + 0.12 * r(3)) * e;
    cubes.push(<mesh key={`g${k}`} geometry={cubeUnite()} material={mat(couleursRochers[k % couleursRochers.length], { rugosite: 0.95 })} position={[p.x, p.y, p.z]} scale={s} rotation={[T * 9 + k, T * 7, 0]} castShadow />);
  }
  // rochers
  const tr = trajets(rochers, e, normale, sol, position[1], graine);
  const roches: Rocher[] = [];
  const bouffees: React.ReactNode[] = [];
  tr.forEach((traj, k) => {
    const r = (i: number) => hash2(k * 11 + i, graine + 5, 830 + i);
    const retard = 0.05 + 0.2 * r(0);
    const j = Math.max(0, Math.min(traj.pos.length - 1, Math.floor((T - retard) * 60)));
    if (T < retard) return;
    const q = traj.pos[j], ro = traj.rot[j];
    const s = (0.3 + 0.6 * hash2(k * 7 + 4, graine, 824)) * e;
    roches.push({ p: [position[0] + q[0], position[1] + q[1], position[2] + q[2]], r: ro, s, c: couleursRochers[Math.floor(r(1) * couleursRochers.length) % couleursRochers.length] });
    // petites bouffées aux rebonds
    traj.impacts.forEach((im, n) => {
      const a = T - retard - im.t;
      if (a < 0 || a > 0.9) return;
      for (let m = 0; m < 6; m++) {
        const rr = (i: number) => hash2(k * 31 + n * 7 + m, i, 840 + i);
        const an = rr(0) * Math.PI * 2, d = (0.4 + 0.9 * rr(1)) * e * (1 - Math.exp(-4 * a));
        const sz = s * (0.35 + 0.5 * rr(2)) * (1 - a / 0.9) * Math.min(1, a / 0.06);
        if (sz < 0.01) continue;
        bouffees.push(<mesh key={`b${k}/${n}/${m}`} geometry={cubeUnite()} material={mat(couleursPoussiere[m % couleursPoussiere.length], { rugosite: 1, env: 0.2 })} position={[position[0] + im.p[0] + Math.cos(an) * d, position[1] + im.p[1] + 0.15 * e + 0.3 * a * e, position[2] + im.p[2] + Math.sin(an) * d]} scale={sz} rotation={[rr(3) * 3, rr(4) * 3, 0]} />);
      }
    });
  });
  const eclair = T < 0.1 ? 1 - T / 0.1 : 0;
  return (
    <>
      {eclair > 0 ? <Halo at={[position[0] + nz.x * 0.5 * e, position[1] + nz.y * 0.5 * e, position[2] + nz.z * 0.5 * e]} taille={4 * e} couleur="#fff1d6" opacite={Math.round(eclair * 0.8 * 10) / 10} /> : null}
      {cubes}
      {roches.map((ro, k) => (
        <mesh key={`r${k}`} geometry={cubeUnite()} material={mat(ro.c, { rugosite: 0.95 })} position={ro.p} rotation={ro.r} scale={[ro.s, ro.s * 0.82, ro.s * 0.9]} castShadow receiveShadow />
      ))}
      {bouffees}
    </>
  );
};

// ——————————————————— Étincelles ———————————————————

const texEtoile = () =>
  memoTex('hv:etoile', () =>
    pixelTexture(15, 15, (x, y) => {
      const dx = Math.abs(x - 7), dy = Math.abs(y - 7);
      if (dx === 0 && dy === 0) return '#ffffff';
      if ((dx === 0 && dy <= 6) || (dy === 0 && dx <= 6)) return dx + dy <= 2 ? '#ffffff' : dx + dy <= 4 ? '#c8c8c8' : '#707070';
      if (dx === 1 && dy === 1) return '#909090';
      return '#000000';
    }),
  );
const etoiles = new Map<string, THREE.SpriteMaterial>();
function matEtoile(c: string): THREE.SpriteMaterial {
  let m = etoiles.get(c);
  if (!m) {
    m = new THREE.SpriteMaterial({ map: texEtoile(), color: new THREE.Color(c).multiplyScalar(1.6), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, toneMapped: false, fog: false });
    etoiles.set(c, m);
  }
  return m;
}

export type PropsEtincelles = {
  f: number;
  /** centre de la zone (posée sur ou juste devant la surface) */
  centre: V3;
  /** demi-dimensions de la zone (défaut [2, 2, 0.05]) */
  etendue?: V3;
  /** étincelles allumées en même temps au plus fort (défaut 12) */
  n?: number;
  /** 0…1 : part des étincelles qui s'allument (défaut 1) */
  force?: number;
  /** côté d'une étincelle, m (défaut 0,35 ; vue large d'un barrage : 3 à 6) */
  taille?: number;
  /** durée d'une étincelle, images (défaut 14) */
  vie?: number;
  couleur?: string;
  graine?: number;
};

/** Petites étoiles en croix qui scintillent au hasard sur une surface (« ça durcit encore »). Lutins additifs. */
export const Etincelles: React.FC<PropsEtincelles> = ({ f, centre, etendue = [2, 2, 0.05], n = 12, force = 1, taille = 0.35, vie = 14, couleur = '#fff4d0', graine = 0 }) => {
  if (force <= 0) return null;
  const pas = vie / n;
  const i0 = Math.floor(f / pas);
  const out: React.ReactNode[] = [];
  for (let j = 0; j < n; j++) {
    const i = i0 - j;
    const age = f - i * pas;
    if (age < 0 || age >= vie) continue;
    const r = (k: number) => hash2(i * 3 + k * 19, graine + 1, 850 + k);
    if (r(0) > force) continue;
    const u = age / vie;
    const s = taille * (0.6 + 0.7 * r(4)) * Math.pow(Math.sin(Math.PI * u), 0.8) * (u < 0.2 ? 1 + 0.4 * (1 - u / 0.2) : 1);
    if (s < 0.005) continue;
    const p: V3 = [centre[0] + (r(1) - 0.5) * 2 * etendue[0], centre[1] + (r(2) - 0.5) * 2 * etendue[1], centre[2] + (r(3) - 0.5) * 2 * etendue[2]];
    out.push(<sprite key={i} material={matEtoile(couleur)} position={p} scale={[s, s, 1]} renderOrder={7} />);
    if (r(5) > 0.5) out.push(<Halo key={`h${i}`} at={p} taille={s * 1.6} couleur={couleur} opacite={0.35} />);
  }
  return <>{out}</>;
};

// ——————————————————— Air chaud (calque 2D) ———————————————————

export type ZoneEcran = { x: number; y: number; largeur: number; hauteur: number };
export type PropsAirChaud = {
  /** image courante (l'air monte) */
  f: number;
  /** 0…1 : force de la distorsion (1 ≈ 12 px de décalage ; 0 = rien, le contenu est rendu tel quel) */
  force: number;
  /** zone de l'écran qui tremble, en pixels (défaut : tout l'écran 1080 × 1920) ; bords fondus */
  zone?: ZoneEcran;
  /** largeur du fondu des bords, px (défaut 90) */
  fondu?: number;
  /** vitesse de montée, px/s (défaut 140) */
  vitesse?: number;
  /** finesse des ondes : 1 = défaut, 2 = deux fois plus fines */
  finesse?: number;
  largeur?: number;
  hauteur?: number;
  /** ce qui tremble : en général le <Stage> du plan */
  children: React.ReactNode;
};

/**
 * Air chaud qui tremble : calque de distorsion (filtre SVG de turbulence qui monte) posé SUR ses enfants,
 * limité à une zone de l'écran à bords fondus. À envelopper autour du <Stage> (pas dedans).
 */
export const AirChaud: React.FC<PropsAirChaud> = ({ f, force, zone, fondu = 90, vitesse = 140, finesse = 1, largeur = 1080, hauteur = 1920, children }) => {
  const id = 'airchaud' + React.useId().replace(/[^a-zA-Z0-9]/g, '');
  const k = clamp(force);
  if (k <= 0) return <AbsoluteFill>{children}</AbsoluteFill>;
  const z = zone ?? { x: 0, y: 0, largeur, hauteur };
  const P = 400;
  const phase = (f * vitesse) / 30;
  const m = ((phase % P) + P) % P;
  const wA = 1 - Math.abs((2 * m) / P - 1);
  const mB = (m + P / 2) % P;
  const yT = z.y - fondu, hT = z.hauteur + 2 * fondu + P;
  const bf = `${(0.0045 * finesse).toFixed(4)} ${(0.03 * finesse).toFixed(4)}`;
  return (
    <AbsoluteFill>
      <svg width={0} height={0} style={{ position: 'absolute' }}>
        <defs>
          <filter id={id} x={0} y={0} width={largeur} height={hauteur} filterUnits="userSpaceOnUse" primitiveUnits="userSpaceOnUse" colorInterpolationFilters="sRGB">
            <feTurbulence type="fractalNoise" baseFrequency={bf} numOctaves={2} seed={7} x={z.x - fondu} y={yT} width={z.largeur + 2 * fondu} height={hT} result="ta" />
            <feOffset in="ta" dy={-m} result="oa" />
            <feTurbulence type="fractalNoise" baseFrequency={bf} numOctaves={2} seed={23} x={z.x - fondu} y={yT} width={z.largeur + 2 * fondu} height={hT} result="tb" />
            <feOffset in="tb" dy={-mB} result="ob" />
            <feComposite in="oa" in2="ob" operator="arithmetic" k1={0} k2={wA} k3={1 - wA} k4={0} result="carte" />
            <feDisplacementMap in="SourceGraphic" in2="carte" scale={lerp(0, 24, k)} xChannelSelector="R" yChannelSelector="G" result="tremble" />
            <feFlood floodColor="#ffffff" floodOpacity={1} x={z.x + fondu * 0.5} y={z.y + fondu * 0.5} width={Math.max(1, z.largeur - fondu)} height={Math.max(1, z.hauteur - fondu)} result="plein" />
            <feGaussianBlur in="plein" stdDeviation={fondu / 2.5} result="masque" />
            <feComposite in="tremble" in2="masque" operator="in" result="morceau" />
            <feMerge>
              <feMergeNode in="SourceGraphic" />
              <feMergeNode in="morceau" />
            </feMerge>
          </filter>
        </defs>
      </svg>
      <AbsoluteFill style={{ filter: `url(#${id})` }}>{children}</AbsoluteFill>
    </AbsoluteFill>
  );
};
