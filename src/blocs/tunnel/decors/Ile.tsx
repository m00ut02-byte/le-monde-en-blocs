import React, { useMemo } from 'react';
import * as THREE from 'three';
import { useCurrentFrame } from 'remotion';
import { Look } from '../../kit/Stage';
import { VoxelWorld } from '../../kit/World';
import { B, Grid } from '../../kit/voxel';
import { soleil } from '../../kit/saisons';
import { V3 } from '../../kit/camera';
import { hash2 } from '../../kit/noise';
import { pixelTexture } from '../../kit/textures';
import { Box, Joint } from '../../kit/rig';
import { LOOKS_BUSH } from '../../wombat/decors/bush/lumieres';
import { Tampon, matiereArizona } from '../../pont/decors/arizona/mailleur';
import { palmier } from '../../pont/decors/arizona/vegetal';
import { Couronne, Trou } from './commun';

// L'ÎLE (S09) : l'autre bout du monde, de nuit. Petite île de sable clair, deux palmiers sur une dune, mer du kit
// qui scintille, lune et étoiles, LE MÊME trou carré (margelle de pierre claire) et un crabe.
// Monde : origine = centre du trou, sable à y = 0, mer à y ≈ −1,1, +X = est, +Z = sud.

/** direction de la lune VISIBLE (nord-ouest, basse : dans le cadre de la caméra de S09) */
export const DIR_LUNE_ILE: V3 = soleil(222, 15);

/** Nuit de lune claire et bleutée (base : la nuit lisible du bush), lumière d'appoint venue du sud-est (triche : la lune visible est au nord-ouest), mer qui scintille. */
export const LOOK_ILE: Look = {
  ...LOOKS_BUSH.nuit,
  sunDir: soleil(60, 36),
  sunColor: '#c8d8ff',
  sunIntensity: 1.5,
  hemiIntensity: 1.0,
  horizon: '#2f4a84',
  zenith: '#0a1536',
  fog: '#27407a',
  fogNear: 50,
  fogFar: 520,
  etoiles: 1,
  eau: { peu: '#2f8fa8', profond: '#0b2450', lisiere: '#bfe6f2', ecumeForce: 0.7, scintille: 1 },
};

const N = 161, C = 80, Y0 = 4;
const DUNE: [number, number] = [-5.5, -3.2];
/** pieds des palmiers (x, y, z, hauteur) */
const PALMIERS: [number, number, number, number][] = [[-5.6, 1, -3.4, 5.6], [-3.4, 0, -5.6, 4.2]];

let grille: Grid | null = null;
function ile(): Grid {
  if (grille) return grille;
  const g = new Grid(N, 8, N);
  for (let z = 0; z < N; z++)
    for (let x = 0; x < N; x++) {
      const dx = x - C, dz = z - C, r = Math.hypot(dx, dz), a = Math.atan2(dz, dx);
      if (Math.abs(dx) <= 1 && Math.abs(dz) <= 1) continue; // le trou
      const R = 8.6 + 1.4 * Math.sin(3 * a + 1) + 0.9 * Math.sin(5 * a + 4);
      // sable : île (dessus à y = 0), plage (−1), hauts-fonds, large
      const top = r < R ? 3 : r < R + 2.5 ? 2 : r < R + 9 ? 1 : 0;
      g.fill(x, 0, z, x, top, z, B.sand);
      if (top < 2) g.fill(x, top + 1, z, x, 2, z, B.water);
      if (Math.hypot(dx - DUNE[0], dz - DUNE[1]) < 2.7) g.set(x, 4, z, B.sand);
    }
  // quelques rochers dans l'eau et sur la plage
  [[9, 5], [-11, 6], [12, -4], [-9, -9], [4, 12]].forEach(([rx, rz], i) => {
    g.fill(C + rx, 1, C + rz, C + rx + (i % 2), 2 + (i % 2), C + rz, B.stone);
  });
  grille = g;
  return g;
}

let texLune: THREE.CanvasTexture | null = null;
let texHalo: THREE.CanvasTexture | null = null;
const MERS: [number, number][] = [[2, 2], [3, 2], [2, 3], [5, 4], [5, 5], [6, 5], [3, 6], [1, 5]];
const Lune: React.FC = () => {
  texLune ??= pixelTexture(8, 8, (x, y) => (MERS.some(([a, b]) => a === x && b === y) ? '#c9cfdf' : hash2(x, y, 1201) > 0.8 ? '#e6e9f2' : '#f7f6ee'));
  if (!texHalo) {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const ctx = c.getContext('2d')!;
    const gr = ctx.createRadialGradient(32, 32, 4, 32, 32, 32);
    gr.addColorStop(0, 'rgba(190,210,255,0.6)');
    gr.addColorStop(0.35, 'rgba(150,180,255,0.22)');
    gr.addColorStop(1, 'rgba(120,150,255,0)');
    ctx.fillStyle = gr;
    ctx.fillRect(0, 0, 64, 64);
    texHalo = new THREE.CanvasTexture(c);
  }
  const D = 2300, d = DIR_LUNE_ILE;
  const yaw = Math.atan2(-d[0], -d[2]), pitch = Math.asin(d[1]);
  return (
    <group position={[d[0] * D, d[1] * D, d[2] * D]} rotation={new THREE.Euler(pitch, yaw, 0, 'YXZ')}>
      <mesh renderOrder={-0.5}>
        <planeGeometry args={[1000, 1000]} />
        <meshBasicMaterial map={texHalo} transparent depthWrite={false} fog={false} side={THREE.DoubleSide} blending={THREE.AdditiveBlending} toneMapped={false} />
      </mesh>
      <mesh position={[0, 0, 2]}>
        <planeGeometry args={[190, 190]} />
        <meshBasicMaterial map={texLune} color={new THREE.Color(1.55, 1.5, 1.38)} fog={false} side={THREE.DoubleSide} toneMapped={false} />
      </mesh>
    </group>
  );
};

// ——— Le crabe ———

export type PropsCrabe = {
  /** pied du crabe (au sol) */
  at: V3;
  /** lacet en degrés (0 = regarde +Z) ; il marche de côté, le long de son axe X */
  yaw?: number;
  /** image (clignements, souffle) */
  f: number;
  /** point du monde que ses yeux suivent */
  regard?: V3;
  /** pinces levées, 0 (au repos) → 1 (dressées, elles claquent) */
  pinces?: number;
  /** phase de marche en radians (les pattes pédalent quand elle avance) ; 0 fixe = pattes au repos */
  pas?: number;
  /** échelle (défaut 1,3 : carapace de 0,73 de large) */
  ech?: number;
};

const ROUGE = '#e2532e', ROUGE_F = '#b93a22', VENTRE = '#f3b48c';

export const Crabe: React.FC<PropsCrabe> = ({ at, yaw = 0, f, regard, pinces = 0, pas = 0, ech = 1.3 }) => {
  const souffle = 0.012 * Math.sin(f * 0.21) + 0.02 * Math.abs(Math.sin(pas));
  // regard dans le repère du crabe
  let px = 0, py = 0;
  if (regard) {
    const psi = (yaw * Math.PI) / 180;
    const wx = regard[0] - at[0], wy = regard[1] - (at[1] + 0.4 * ech), wz = regard[2] - at[2];
    const lx = wx * Math.cos(psi) - wz * Math.sin(psi);
    const d = Math.max(0.3, Math.hypot(wx, wy, wz));
    px = Math.max(-1, Math.min(1, (lx / d) * 1.6));
    py = Math.max(-1, Math.min(1, (wy / d) * 1.6));
  }
  const cligne = f % 83 < 3 || (f + 31) % 127 < 3;
  const claque = pinces * 0.035 * (0.5 + 0.5 * Math.sin(f * 0.9));
  return (
    <Joint at={at} rot={[0, yaw, 0]} scale={ech}>
      <Joint at={[0, 0.2 + souffle, 0]} rot={[-6 * pinces, 0, 3 * Math.sin(pas)]}>
        <Box size={[0.56, 0.2, 0.36]} color={ROUGE} />
        <Box size={[0.44, 0.05, 0.3]} at={[0, 0.115, -0.01]} color={ROUGE_F} />
        <Box size={[0.5, 0.06, 0.32]} at={[0, -0.12, 0]} color={VENTRE} />
        <Box size={[0.14, 0.03, 0.02]} at={[0, -0.04, 0.185]} color="#5a1a12" />
        {[-1, 1].map((s) => (
          <group key={`o${s}`}>
            <Box size={[0.05, 0.12, 0.05]} at={[s * 0.13, 0.15, 0.13]} color={ROUGE_F} />
            <Box size={[0.11, cligne ? 0.03 : 0.11, 0.1]} at={[s * 0.13, 0.26, 0.14]} color={cligne ? ROUGE : '#ffffff'} />
            {cligne ? null : <Box size={[0.05, 0.055, 0.03]} at={[s * 0.13 + px * 0.028, 0.26 + py * 0.026, 0.2]} color="#14161c" />}
          </group>
        ))}
        {[-1, 1].map((s) => (
          <Joint key={`p${s}`} at={[s * 0.27, 0, 0.14]} rot={[-12 - 68 * pinces + 5 * Math.sin(f * 0.17 + s), s * (24 - 10 * pinces), s * -12 * pinces]}>
            <Box size={[0.09, 0.09, 0.2]} at={[s * 0.03, 0, 0.1]} color={ROUGE_F} />
            <Box size={[0.17, 0.07, 0.2]} at={[s * 0.05, 0.045 + claque, 0.28]} color={ROUGE} />
            <Box size={[0.15, 0.05, 0.17]} at={[s * 0.05, -0.035 - claque, 0.27]} color={VENTRE} />
          </Joint>
        ))}
        {[-1, 1].flatMap((s) =>
          [0, 1, 2].map((k) => {
            const ph = pas + k * 2.1 + (s > 0 ? 0 : Math.PI);
            const leve = Math.max(0, Math.sin(ph)) * 14;
            return (
              <Joint key={`j${s}${k}`} at={[s * 0.26, -0.05, 0.08 - k * 0.12]} rot={[0, s * (10 - k * 14) + 8 * Math.cos(ph), s * (24 + leve)]}>
                <Box size={[0.22, 0.05, 0.05]} at={[s * 0.11, 0, 0]} color={ROUGE_F} />
                <Joint at={[s * 0.21, 0, 0]} rot={[0, 0, s * (-34 - leve * 0.6)]}>
                  <Box size={[0.05, 0.25, 0.05]} at={[0, -0.11, 0]} color={ROUGE} />
                </Joint>
              </Joint>
            );
          }),
        )}
      </Joint>
    </Joint>
  );
};

/** place de départ du crabe et jeu par défaut (va-et-vient de côté, pinces levées par moments). */
export const CRABE_PLACE: V3 = [-2.9, 0, -0.3];
export function crabeAuto(f: number, regard: V3): PropsCrabe {
  const yaw = 45, psi = (yaw * Math.PI) / 180;
  const u = f / 30;
  const s = 0.55 * Math.sin(u * 1.5) + 0.12 * Math.sin(u * 3.7);
  const vit = Math.abs(Math.cos(u * 1.5));
  return {
    at: [CRABE_PLACE[0] + Math.cos(psi) * s, 0, CRABE_PLACE[2] - Math.sin(psi) * s],
    yaw,
    f,
    regard,
    pas: vit > 0.25 ? f * 0.55 : 0,
    pinces: Math.pow(Math.max(0, Math.sin(u * 2.2 - 0.6)), 1.5),
  };
}

export type PropsIle = {
  /** image (crabe, eau) ; défaut : image courante */
  f?: number;
  /** le crabe : false = absent ; un objet = props imposées (fusionnées avec le jeu par défaut) */
  crabe?: false | Partial<PropsCrabe>;
  /** point que le crabe regarde (défaut : le bord sud du trou, là où sort le voyageur) */
  regard?: V3;
  /** la lune visible (défaut true) */
  lune?: boolean;
};

export const Ile: React.FC<PropsIle> = ({ f, crabe, regard = [0, 0.9, 1.4], lune = true }) => {
  const courant = useCurrentFrame();
  const t = f ?? courant;
  const g = ile();
  const geoPalmes = useMemo(() => {
    const tp = new Tampon();
    PALMIERS.forEach(([x, y, z, h], i) => palmier(tp, x, y, z, h, 40 + i * 7));
    return tp.geometrie();
  }, []);
  return (
    <group>
      <VoxelWorld grid={g} position={[-C - 0.5, -Y0, -C - 0.5]} />
      {/* la mer au-delà de la grille */}
      <Couronne demi={C + 0.4} y={-1.3} couleur="#12366c" rugosite={0.5} />
      <Trou pierre="sable" />
      <mesh geometry={geoPalmes} material={matiereArizona()} castShadow receiveShadow />
      {lune ? <Lune /> : null}
      {crabe === false ? null : <Crabe {...crabeAuto(t, regard)} {...crabe} />}
    </group>
  );
};
