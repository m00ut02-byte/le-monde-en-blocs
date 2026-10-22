import React, { useMemo } from 'react';
import * as THREE from 'three';
import { AbsoluteFill, getInputProps, useCurrentFrame, useVideoConfig } from 'remotion';
import { GOLDEN_HOUR, Stage } from '../../kit/Stage';
import { VoxelWorld } from '../../kit/World';
import { B, Grid } from '../../kit/voxel';
import { hash2 } from '../../kit/noise';
import { Cam, camKeys, shake, V3 } from '../../kit/camera';
import { Box } from '../../kit/rig';
import { E, noise } from '../../../anim/motion';
import { ArbreRonge, avanceSousEau, Castor, chevauchement, ecarterCastors, imagesRonge, MONTRE_DENTS } from '../../castor/Castor';
import type { ActionCastor, Occupant } from '../../castor/Castor';

// Banc d'essai des actions ajoutées au castor (10 s) :
// ronge + arbre qui tombe (deux plans), montreDents (gros plan), mangeBrindille, perplexe (« ? »),
// dortHutte (hutte en coupe), nageSousEau (aquarium), grandit (avec deux castors placés par ecarterCastors).
// Essai d'un seul segment : --props='{"seg":"F"}'.

// ——— Décor : rive basse (y = 4) devant, barrage, lac, rive boisée au fond ———
let grilleTest: Grid | null = null;
function decor(): Grid {
  if (grilleTest) return grilleTest;
  const g = new Grid(48, 16, 44);
  for (let z = 0; z < 44; z++)
    for (let x = 0; x < 48; x++) {
      g.fill(x, 0, z, x, 1, z, B.stone);
      g.set(x, 2, z, B.dirt);
      if (z <= 15) {
        g.set(x, 3, z, hash2(x, z, 4) > 0.93 ? B.coarse : B.grass);
      } else if (z <= 19) {
        // barrage : bâtons, boue, quelques pierres
        g.fill(x, 3, z, x, z === 16 || z === 19 ? 5 : 6, z, B.dam);
        const h = hash2(x, z, 9);
        if (h > 0.88) g.set(x, z === 16 || z === 19 ? 5 : 6, z, B.mud);
        else if (h > 0.8) g.set(x, z === 16 || z === 19 ? 5 : 6, z, B.gravel);
        if (z === 17 && hash2(x, z, 6) > 0.7) g.set(x, 7, z, B.branches);
      } else if (z <= 35) {
        g.set(x, 2, z, z < 23 ? B.mud : B.gravel);
        g.fill(x, 3, z, x, 5, z, B.water);
      } else {
        g.fill(x, 3, z, x, 5, z, B.dirt);
        g.set(x, 6, z, hash2(x, z, 8) > 0.9 ? B.coarse : B.grass);
      }
    }
  // roseaux au bord de l'eau
  for (let x = 0; x < 48; x++) if (hash2(x, 3, 11) > 0.7) g.set(x, 4, 15, B.reeds);
  // arbres : rive du fond + quelques-uns sur la rive basse, à gauche (loin des actions)
  const arbre = (x: number, y: number, z: number, h: number, i: number) => {
    g.fill(x, y, z, x, y + h, z, i % 3 && i % 2 ? B.birch : B.log);
    for (let k = 2; k <= h + 1; k++) {
      const r = Math.max(0, Math.floor((h + 2 - k) / 2));
      for (let dz = -r; dz <= r; dz++)
        for (let dx = -r; dx <= r; dx++) if (Math.abs(dx) + Math.abs(dz) <= r + 0.5 && (dx || dz || k > h)) g.set(x + dx, y + k, z + dz, i % 3 ? B.spruce : B.aspen);
    }
  };
  for (let i = 0; i < 22; i++) arbre(1 + Math.floor(hash2(i, 1, 3) * 46), 7, 37 + Math.floor(hash2(i, 2, 3) * 6), 4 + Math.floor(hash2(i, 3, 3) * 5), i);
  for (let i = 0; i < 3; i++) arbre(1 + i * 2, 4, 12 + (i % 2), 4 + i, i + 1);
  // hutte en coupe (pour dortHutte) : demi-dôme de branches et de boue, ouvert vers la caméra (−Z)
  const [hx, hz] = [38, 10];
  for (let y = 4; y <= 8; y++) {
    const r = [3.4, 3.3, 3.0, 2.5, 1.7][y - 4];
    for (let z = hz - 4; z <= hz + 4; z++)
      for (let x = hx - 4; x <= hx + 4; x++) {
        const d = Math.hypot(x - hx, z - hz);
        if (d > r || z < hz) continue;
        if (d > r - 1.2 || y === 8) g.set(x, y, z, hash2(x, z, y) > 0.75 ? B.mud : B.dam);
      }
  }
  for (let x = hx - 3; x <= hx + 3; x++) for (let z = hz - 2; z <= hz + 2; z++) if (Math.hypot(x - hx, z - hz) < 3) g.set(x, 3, z, B.mud);
  grilleTest = g;
  return g;
}

// ——— Aquarium (coupe d'eau) pour nageSousEau ———
const AQ = { x: 7, y: 4, z: 3.5, w: 3.6, h: 1.9, d: 1.7 };
const SURFACE_AQ = AQ.y + 0.15 + 1.55;
let eauMat: THREE.MeshStandardMaterial | null = null;
let surfMat: THREE.MeshStandardMaterial | null = null;
const Aquarium: React.FC<{ f: number }> = ({ f }) => {
  eauMat ??= new THREE.MeshStandardMaterial({ color: '#2a9ab0', transparent: true, opacity: 0.24, roughness: 0.08, metalness: 0, depthWrite: false, envMapIntensity: 0.4 });
  surfMat ??= new THREE.MeshStandardMaterial({ color: '#9fe0f0', transparent: true, opacity: 0.55, roughness: 0.05, metalness: 0.1, depthWrite: false, envMapIntensity: 1.4 });
  const fond = AQ.y + 0.15;
  const hEau = SURFACE_AQ - fond;
  return (
    <group position={[AQ.x, 0, AQ.z]}>
      {/* socle et fond de vase */}
      <Box size={[AQ.w + 0.2, 0.15, AQ.d + 0.2]} at={[0, AQ.y + 0.075, 0]} color="#3a2a1c" />
      <Box size={[AQ.w, 0.06, AQ.d]} at={[0, fond + 0.03, 0]} color="#4a3a28" />
      {/* paroi du fond (terre) + montants en bois */}
      <Box size={[AQ.w + 0.2, AQ.h, 0.1]} at={[0, AQ.y + AQ.h / 2, AQ.d / 2 + 0.05]} color="#5a4630" />
      {[-1, 1].map((sx) =>
        [-1, 1].map((sz) => <Box key={`${sx}${sz}`} size={[0.1, AQ.h, 0.1]} at={[sx * (AQ.w / 2 + 0.05), AQ.y + AQ.h / 2, sz * (AQ.d / 2 + 0.05)]} color="#6b4a2a" />),
      )}
      <Box size={[AQ.w + 0.3, 0.08, 0.1]} at={[0, AQ.y + AQ.h, -AQ.d / 2 - 0.05]} color="#6b4a2a" />
      {/* galets et herbes aquatiques */}
      {[[-1.3, 0.3], [-0.4, 0.55], [0.6, 0.2], [1.4, 0.5], [0.1, -0.5]].map(([x, z], i) => (
        <Box key={i} size={[0.18 + 0.05 * (i % 2), 0.1, 0.16]} at={[x, fond + 0.08, z]} color={['#8a8576', '#6e6a5e', '#9a9484'][i % 3]} />
      ))}
      {[[-1.5, 0.6], [-1.1, 0.65], [1.2, 0.62], [1.55, 0.4], [0.3, 0.7]].map(([x, z], i) => {
        const h = 0.5 + 0.25 * (i % 3);
        const ond = 6 * Math.sin(f * 0.12 + i);
        return (
          <group key={i} position={[x, fond, z]} rotation={[0, 0, (ond * Math.PI) / 180]}>
            <Box size={[0.05, h, 0.05]} at={[0, h / 2, 0]} color={i % 2 ? '#4f7a26' : '#5f8a2c'} />
          </group>
        );
      })}
      {/* eau : volume translucide + surface claire */}
      <mesh position={[0, fond + hEau / 2, 0]} material={eauMat} renderOrder={5}>
        <boxGeometry args={[AQ.w, hEau, AQ.d]} />
      </mesh>
      <mesh position={[0, SURFACE_AQ, 0]} rotation={[-Math.PI / 2, 0, 0]} material={surfMat} renderOrder={6}>
        <planeGeometry args={[AQ.w, AQ.d]} />
      </mesh>
    </group>
  );
};

// ——— Segments ———
type SegId = 'A1' | 'A2' | 'B' | 'C' | 'D' | 'E' | 'F' | 'G';
type Seg = { id: SegId; from: number; to: number; action: ActionCastor; at: V3; yaw: number; debut: number };
/** Le castor qui ronge : même action sur A1 et A2 (le plan change au craquement). */
const RONGE_AT: V3 = [14, 4, 8];
const RONGE_YAW = 120;
const RONGE_COTE = -1 as const;
const CHUTE_A = 50;
const IR = imagesRonge(CHUTE_A);
const SEGS: Seg[] = [
  { id: 'A1', from: 0, to: IR.crac + 3, action: 'ronge', at: RONGE_AT, yaw: RONGE_YAW, debut: 0 },
  { id: 'A2', from: IR.crac + 3, to: 92, action: 'ronge', at: RONGE_AT, yaw: RONGE_YAW, debut: 0 },
  { id: 'B', from: 92, to: 134, action: 'montreDents', at: [21, 4, 6.5], yaw: 180, debut: 92 },
  { id: 'C', from: 134, to: 170, action: 'mangeBrindille', at: [25, 4, 7.5], yaw: 196, debut: 134 },
  { id: 'D', from: 170, to: 206, action: 'perplexe', at: [30, 4, 7.5], yaw: 166, debut: 170 },
  { id: 'E', from: 206, to: 236, action: 'dortHutte', at: [38, 4, 10.0], yaw: 128, debut: 206 },
  { id: 'F', from: 236, to: 270, action: 'nageSousEau', at: [AQ.x - 1.0, AQ.y + 0.62, AQ.z - 0.1], yaw: 90, debut: 230 },
  { id: 'G', from: 270, to: 300, action: 'grandit', at: [21, 4, 7], yaw: 185, debut: 266 },
];
const segAt = (f: number) => SEGS.find((s) => f >= s.from && f < s.to) ?? SEGS[SEGS.length - 1];

/** Famille du segment G : positions de départ volontairement trop serrées, écartées par ecarterCastors. */
const FAMILLE_G: (Occupant & { graine: string })[] = ecarterCastors(
  [
    { at: [21, 4, 7], yaw: 185, taille: 1, action: 'grandit', graine: 'heros' },
    { at: [21.5, 4, 7.4], yaw: 210, taille: 1, action: 'idle', graine: 'pere' },
    { at: [20.6, 4, 7.5], yaw: 160, taille: 0.8, action: 'idle', graine: 'mere' },
  ],
  { fixes: [0] },
);

const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];

function camera(f: number, s: Seg): Cam {
  const l = f - s.from;
  const vit: V3 = [0.025 * noise('cx', f / 40), 0.018 * noise('cy', f / 50), 0];
  let c: Cam;
  switch (s.id) {
    case 'A1':
      // plan rapproché 3/4 : le castor se dresse et ronge (le tronc à sa gauche à l'écran)
      c = camKeys(l, [
        [0, { pos: [13.7, 5.15, 3.7], target: [14.25, 4.6, 7.9], fov: 40, bokeh: 2.5 }],
        [s.to - s.from, { pos: [13.75, 5.25, 4.05], target: [14.27, 4.75, 7.9], fov: 40, bokeh: 2.5 }],
      ]);
      break;
    case 'A2': {
      // plan large de côté : l'arbre craque, bascule, tombe ; secousse à l'impact
      c = camKeys(f, [
        [s.from, { pos: [15.2, 5.3, 1.3], target: [14.1, 6.0, 9.0], fov: 42, bokeh: 0.6 }],
        [IR.impact, { pos: [15.4, 5.4, 1.6], target: [14.25, 4.9, 9.2], fov: 42, bokeh: 0.6 }, E.inOut],
        [92, { pos: [14.7, 5.1, 3.4], target: [13.9, 4.7, 8.8], fov: 40, bokeh: 1 }],
      ]);
      c = shake(c, f, IR.impact, 0.09, 9, 7);
      break;
    }
    case 'B':
      // gros plan face caméra : sourire, reflet, étincelle (léger travelling avant)
      c = camKeys(l, [
        [0, { pos: [21.0, 4.85, 4.1], target: [21.0, 4.66, 6.8], fov: 36, bokeh: 3.5 }],
        [s.to - s.from, { pos: [21.04, 4.8, 4.5], target: [21.02, 4.64, 6.8], fov: 34, bokeh: 4 }],
      ]);
      c = shake(c, f, s.debut + MONTRE_DENTS.etincelle, 0.012, 10, 9);
      break;
    case 'C':
      c = camKeys(l, [
        [0, { pos: [25.9, 5.0, 4.7], target: [25.1, 4.65, 7.5], fov: 38, bokeh: 3 }],
        [36, { pos: [25.75, 4.95, 4.95], target: [25.1, 4.65, 7.5], fov: 37, bokeh: 3 }],
      ]);
      break;
    case 'D':
      c = camKeys(l, [
        [0, { pos: [30.7, 5.1, 4.6], target: [30.05, 4.95, 7.6], fov: 40, bokeh: 3 }],
        [36, { pos: [30.6, 5.1, 4.85], target: [30.05, 4.95, 7.6], fov: 39, bokeh: 3 }],
      ]);
      break;
    case 'E':
      c = camKeys(l, [
        [0, { pos: [37.45, 5.25, 6.75], target: [38.05, 4.4, 9.95], fov: 40, bokeh: 2.5 }],
        [30, { pos: [37.5, 5.2, 7.0], target: [38.05, 4.4, 9.95], fov: 39, bokeh: 2.5 }],
      ]);
      break;
    case 'F': {
      const x = s.at[0] + avanceSousEau(f - s.debut);
      c = { pos: [x + 1.3, 4.95, AQ.z - 2.9], target: [x + 0.35, 4.92, AQ.z - 0.1], fov: 40, bokeh: 1.5 };
      break;
    }
    default:
      c = camKeys(l, [
        [0, { pos: [21.0, 5.7, 3.0], target: [21.0, 4.6, 7.4], fov: 42, bokeh: 1.5 }],
        [30, { pos: [21.0, 5.7, 3.3], target: [21.0, 4.6, 7.4], fov: 42, bokeh: 1.5 }],
      ]);
  }
  return { ...c, pos: add(c.pos, vit), target: add(c.target, vit) };
}

export const BarrageTestCastor: React.FC = () => {
  const frame = useCurrentFrame();
  const { width, height } = useVideoConfig();
  const grid = useMemo(decor, []);
  const props = getInputProps() as { seg?: SegId; raw?: boolean };
  const seule = props.seg ? SEGS.find((s) => s.id === props.seg) : undefined;
  const f = seule ? seule.from + (frame % (seule.to - seule.from)) : frame;
  const s = segAt(f);
  const l = f - s.debut;
  const cam = camera(f, s);
  const ronge = s.id === 'A1' || s.id === 'A2';
  return (
    <AbsoluteFill>
      <Stage width={width} height={height} cam={cam} look={GOLDEN_HOUR} shadowSize={s.id === 'A2' ? 9 : 5} shadowCenter={s.id === 'A2' ? [15.5, 4, 9] : s.at} raw={Boolean(props.raw)}>
        <VoxelWorld grid={grid} />
        <Aquarium f={f} />
        {/* l'arbre reste couché après la scène */}
        <ArbreRonge f={ronge ? l : 200} chuteA={CHUTE_A} at={RONGE_AT} yaw={RONGE_YAW} cote={RONGE_COTE} />
        {s.id === 'G' ? (
          FAMILLE_G.map((m) => <Castor key={m.graine} f={f - s.debut} action={m.action ?? 'idle'} at={m.at} yaw={m.yaw} taille={m.taille} graine={m.graine} duree={30} />)
        ) : s.id === 'F' ? (
          <Castor f={l} action="nageSousEau" at={s.at} yaw={s.yaw} graine="nageur" surface={SURFACE_AQ} />
        ) : (
          <Castor
            f={l}
            action={s.action}
            at={s.at}
            yaw={s.yaw}
            graine="heros"
            chuteA={CHUTE_A}
            cote={RONGE_COTE}
            signe={s.action === 'perplexe' ? '?' : undefined}
            cible={s.action === 'perplexe' ? [28.6, 4.9, 5.6] : undefined}
          />
        )}
      </Stage>
    </AbsoluteFill>
  );
};

/** Contrôle (pour le rapport) : la famille du segment G ne se chevauche plus. */
export const CHEVAUCHEMENT_G = Math.max(...FAMILLE_G.flatMap((a, i) => FAMILLE_G.slice(i + 1).map((b) => chevauchement(a, b, 0))));
