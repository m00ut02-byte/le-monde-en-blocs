import React, { useMemo } from 'react';
import * as THREE from 'three';
import { AbsoluteFill, getInputProps, useCurrentFrame, useVideoConfig } from 'remotion';
import { GOLDEN_HOUR, Look, Stage } from '../../kit/Stage';
import { VoxelWorld } from '../../kit/World';
import { B, Grid } from '../../kit/voxel';
import { hash2 } from '../../kit/noise';
import { Cam, camKeys, shake, V3 } from '../../kit/camera';
import { Box, Joint } from '../../kit/rig';
import { pixelTexture, rnd } from '../../kit/textures';
import { noise } from '../../../anim/motion';
import {
  ASSISE_Y,
  ASSISE_Z,
  BUREAU,
  CLAVIER,
  ECRAN,
  Humain,
  Moustiques,
  PATAUGE_EAU_Y,
  SURPRIS_SAUT,
  VICTOIRE_ATTERRIT,
  deplacementHumain,
} from '../../persos/Humain';
import type { ActionHumain, Tenue } from '../../persos/Humain';

// Banc d'essai de l'humain (10 s) : le chercheur à son bureau (heure dorée puis nuit, lampe + écran),
// puis l'explorateur dans le marais (patauge, moustiques) et sur le barrage (victoire).
// Essai d'une seule action sur toute la durée : --props='{"essai":"patauge","tenue":"explorateur"}' (+ "nuit":true).

/** Nuit : lune froide, ciel bleu nuit ; la lampe et l'écran éclairent le chercheur. */
const NUIT: Look = {
  sunDir: [0.45, 0.55, 0.55],
  sunColor: '#7f95d4',
  sunIntensity: 0.32,
  skyLight: '#33457a',
  groundLight: '#120e16',
  hemiIntensity: 0.3,
  horizon: '#1d2a4c',
  zenith: '#050916',
  fog: '#131a2e',
  fogNear: 25,
  fogFar: 160,
  exposure: 1.05,
  bloom: 0.75,
  vignette: 0.55,
  saturation: 0.06,
  contrast: 0.08,
};

const SOL = 3; // dessus du plateau du bureau
const BUREAU_POS: V3 = [6.5, SOL, 5.5]; // pivot du chercheur (assis)
const EAU_HAUT = 3 - 0.125; // surface de l'eau du marais
const MARAIS: V3 = [17.5, EAU_HAUT - PATAUGE_EAU_Y, 3.2];
const BARRAGE: V3 = [17.5, 4, 16.5];

let grilleCache: Grid | null = null;
function decor(): Grid {
  if (grilleCache) return grilleCache;
  const g = new Grid(26, 14, 26);
  for (let z = 0; z < 26; z++)
    for (let x = 0; x < 26; x++) {
      g.fill(x, 0, z, x, 0, z, B.stone);
      if (x < 12) {
        // plateau herbeux du campement du chercheur
        g.fill(x, 1, z, x, 1, z, B.dirt);
        g.set(x, 2, z, hash2(x, z, 2) > 0.92 ? B.coarse : B.grass);
      } else {
        // marais : vase + eau ; barrage en travers (z 15..17)
        g.set(x, 1, z, B.mud);
        if (z >= 15 && z <= 17) {
          g.fill(x, 2, z, x, 3, z, B.dam);
          if (hash2(x, z, 9) > 0.75) g.set(x, 3, z, B.mud);
          if (z === 16 && hash2(x, z, 10) > 0.8) g.set(x, 4, z, B.branches);
        } else {
          g.set(x, 2, z, B.water);
          if (hash2(x, z, 3) > 0.9 && (x > 21 || x < 14)) g.set(x, 2, z, B.reeds);
        }
      }
    }
  // arbres autour (épicéas, trembles)
  const arbres: [number, number, number][] = [[1, 12, 0], [3, 18, 1], [9, 22, 0], [1, 6, 1], [24, 21, 0], [21, 24, 1], [14, 24, 0], [10, 14, 0], [24, 8, 0], [24, 2, 1]];
  for (const [x, z, k] of arbres) {
    const base = g.top(x, z) + 1;
    const h = 4 + Math.floor(hash2(x, z, 4) * 3);
    g.fill(x, base, z, x, base + h, z, k ? B.birch : B.log);
    for (let dy = 2; dy <= h + 1; dy++) {
      const r = Math.max(0, Math.floor((h + 2 - dy) / 2));
      for (let dz = -r; dz <= r; dz++)
        for (let dx = -r; dx <= r; dx++)
          if (Math.abs(dx) + Math.abs(dz) <= r + 0.5 && (dx || dz || dy > h) && !g.get(x + dx, base + dy, z + dz)) g.set(x + dx, base + dy, z + dz, k ? B.aspen : B.spruce);
    }
  }
  grilleCache = g;
  return g;
}

// ——— Mobilier de test (le vrai bureau est fait par l'agent décors) ———
const ecranTex = () =>
  pixelTexture(20, 15, (x, y) => {
    // « image satellite » : forêt, lac bleu, barrage en arc ; cadre d'interface en haut
    if (y === 0) return x < 3 ? '#d84a3a' : '#c9ced6';
    const arc = Math.abs(x - (6 + 0.18 * (y - 8) ** 2)) < 0.8;
    if (arc) return '#6b4a2a';
    if (x > 6 + 0.18 * (y - 8) ** 2) return rnd('ec', x, y) > 0.85 ? '#3f78b0' : '#2f6aa3';
    return ['#2f5a2a', '#3d6b2e', '#5a7a2c', '#c9a227'][Math.floor(rnd('ef', x, y) * 4)];
  });
let ecranCache: THREE.MeshBasicMaterial | null = null;
const ecranMat = () => (ecranCache ??= new THREE.MeshBasicMaterial({ map: ecranTex(), color: new THREE.Color(1.6, 1.6, 1.6), toneMapped: true }));

const Mobilier: React.FC<{ nuit: boolean }> = ({ nuit }) => {
  const bois = '#8a6440', boisF = '#6e4e32', beige = '#d8d0bc';
  const zB = BUREAU.bordZ;
  const prof = 0.8;
  return (
    <Joint at={BUREAU_POS}>
      {/* chaise */}
      <Box size={[0.6, 0.08, 0.6]} at={[0, ASSISE_Y - 0.04, ASSISE_Z]} color="#3c4a5a" />
      {[[-0.26, -0.2], [0.26, -0.2], [-0.26, 0.32], [0.26, 0.32]].map(([x, z], i) => (
        <Box key={i} size={[0.06, ASSISE_Y - 0.08, 0.06]} at={[x, (ASSISE_Y - 0.08) / 2, z]} color="#2a2f36" />
      ))}
      <Box size={[0.56, 0.62, 0.07]} at={[0, ASSISE_Y + 0.42, ASSISE_Z - 0.3]} color="#3c4a5a" />
      {/* bureau */}
      <Box size={[1.9, 0.06, prof]} at={[0.25, BUREAU.y - 0.03, zB + prof / 2]} color={bois} />
      {[[-0.65, zB + 0.05], [1.15, zB + 0.05], [-0.65, zB + prof - 0.05], [1.15, zB + prof - 0.05]].map(([x, z], i) => (
        <Box key={i} size={[0.07, BUREAU.y - 0.06, 0.07]} at={[x, (BUREAU.y - 0.06) / 2, z]} color={boisF} />
      ))}
      {/* clavier */}
      <Box size={[CLAVIER.largeur, CLAVIER.y - BUREAU.y, 0.18]} at={[0, (CLAVIER.y + BUREAU.y) / 2, CLAVIER.z]} color="#e4ddca" />
      {/* écran plat sur pied */}
      <Box size={[0.24, 0.03, 0.18]} at={[0, BUREAU.y + 0.015, ECRAN[2] + 0.12]} color="#2a2d33" />
      <Box size={[0.06, ECRAN[1] - BUREAU.y - 0.1, 0.05]} at={[0, (ECRAN[1] + BUREAU.y - 0.1) / 2, ECRAN[2] + 0.1]} color="#2a2d33" />
      <Box size={[0.66, 0.44, 0.05]} at={[0, ECRAN[1], ECRAN[2] + 0.03]} color="#22252b" />
      <mesh position={[0, ECRAN[1], ECRAN[2] - 0.001]} rotation={[0, Math.PI, 0]} material={ecranMat()}>
        <planeGeometry args={[0.6, 0.38]} />
      </mesh>
      {/* lampe de bureau */}
      <Box size={[0.2, 0.04, 0.2]} at={[-0.75, BUREAU.y + 0.02, 0.85]} color="#2c3a2e" />
      <Joint at={[-0.75, BUREAU.y + 0.04, 0.85]} rot={[18, 150, 0]}>
        <Box size={[0.04, 0.5, 0.04]} at={[0, 0.25, 0]} color="#2c3a2e" />
        <Joint at={[0, 0.5, 0]} rot={[-110, 0, 0]}>
          <Box size={[0.04, 0.32, 0.04]} at={[0, 0.16, 0]} color="#2c3a2e" />
          <Box size={[0.2, 0.14, 0.2]} at={[0, 0.34, 0]} color="#3d6a46" />
          {nuit ? (
            <mesh position={[0, 0.27, 0]}>
              <boxGeometry args={[0.12, 0.02, 0.12]} />
              <meshBasicMaterial color={new THREE.Color(3, 2.4, 1.6)} toneMapped={false} />
            </mesh>
          ) : null}
        </Joint>
      </Joint>
      {/* tasse */}
      <Box size={[0.1, 0.12, 0.1]} at={[0.55, BUREAU.y + 0.06, 0.5]} color="#e9e4da" />
      {nuit ? (
        <>
          <pointLight position={[-0.62, BUREAU.y + 0.55, 0.55]} color="#ffb46a" intensity={0.9} distance={7} decay={2} castShadow shadow-mapSize-width={1024} shadow-mapSize-height={1024} shadow-bias={-0.002} />
          <pointLight position={[0, ECRAN[1] + 0.05, ECRAN[2] - 0.12]} color="#9cc8ff" intensity={0.22} distance={4} decay={2} />
        </>
      ) : null}
    </Joint>
  );
};

type Seg = { from: number; to: number; action: ActionHumain; tenue: Tenue; nuit?: boolean };
const SEGS: Seg[] = [
  { from: 0, to: 40, action: 'assisTape', tenue: 'chercheur' },
  { from: 40, to: 88, action: 'scrute', tenue: 'chercheur', nuit: true },
  { from: 88, to: 128, action: 'surpris', tenue: 'chercheur', nuit: true },
  { from: 128, to: 172, action: 'pointe', tenue: 'chercheur', nuit: true },
  { from: 172, to: 222, action: 'patauge', tenue: 'explorateur' },
  { from: 222, to: 270, action: 'chasseMoustique', tenue: 'explorateur' },
  { from: 270, to: 300, action: 'victoire', tenue: 'explorateur' },
];

const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const assisAction = (a: ActionHumain) => a === 'assisTape' || a === 'scrute' || a === 'surpris' || a === 'pointe';
function lieu(a: ActionHumain): V3 {
  if (assisAction(a)) return BUREAU_POS;
  if (a === 'victoire' || a === 'idle') return BARRAGE;
  return MARAIS;
}

function camera(l: number, a: ActionHumain): Cam {
  const P = lieu(a);
  const vit: V3 = [0.025 * noise('cx', l / 40), 0.02 * noise('cy', l / 50), 0.02 * noise('cz', l / 45)];
  const c = (pos: V3, target: V3, fov: number, bokeh = 2.5): Cam => ({ pos: add(add(P, pos), vit), target: add(add(P, target), vit), fov, bokeh });
  switch (a) {
    case 'assisTape':
      return camKeys(l, [
        [0, c([2.4, 2.0, 3.0], [0, 1.1, 0.35], 38)],
        [40, c([2.1, 1.95, 2.8], [0, 1.15, 0.35], 38)],
      ]);
    case 'scrute':
      return camKeys(l, [
        [0, c([1.5, 2.05, 3.3], [0, 1.2, 0.4], 36)],
        [48, c([1.15, 1.95, 2.85], [0, 1.3, 0.45], 34, 3)],
      ]);
    case 'surpris':
      return shake(c([1.4, 2.0, 3.2], [0, 1.2, 0.3], 38), l, SURPRIS_SAUT + 2, 0.03, 10, 8);
    case 'pointe':
      return camKeys(l, [
        [0, c([1.6, 1.95, 3.2], [0, 1.15, 0.4], 38)],
        [44, c([1.35, 1.9, 2.8], [0, 1.25, 0.35], 36, 3)],
      ]);
    case 'patauge': {
      const z = deplacementHumain('patauge', l);
      return c([2.2, 1.6, z + 4.6], [0, 0.95, z + 0.3], 40);
    }
    case 'chasseMoustique':
      return c([1.6, 1.8, 3.2], [0, 1.3, 0.1], 36, 3);
    case 'victoire':
      return shake(c([1.8, 0.9, 4.4], [0, 1.3, 0], 42), l, VICTOIRE_ATTERRIT, 0.03, 10, 8);
    default:
      return c([1.3, 1.5, 3], [0, 1.1, 0], 40);
  }
}

export const BarrageTestHumain: React.FC = () => {
  const f = useCurrentFrame();
  const { width, height } = useVideoConfig();
  const grid = useMemo(decor, []);
  const props = getInputProps() as { essai?: ActionHumain; tenue?: Tenue; nuit?: boolean; raw?: boolean; vue?: 'face' | 'profil' | 'proche'; lieu?: 'bureau' | 'marais' | 'barrage'; filet?: number };
  const seg: Seg = props.essai
    ? { from: 0, to: 300, action: props.essai, tenue: props.tenue ?? (assisAction(props.essai) ? 'chercheur' : 'explorateur'), nuit: props.nuit }
    : SEGS.find((s) => f >= s.from && f < s.to) ?? SEGS[SEGS.length - 1];
  const l = f - seg.from;
  const P = props.lieu === 'bureau' ? BUREAU_POS : props.lieu === 'marais' ? MARAIS : props.lieu === 'barrage' ? BARRAGE : lieu(seg.action);
  // vues de contrôle du design (essais) : face, profil, gros plan du visage
  const vues: Record<string, Cam> = {
    face: { pos: add(P, [0, 1.35, 4.2]), target: add(P, [0, 1.05, 0]), fov: 36 },
    profil: { pos: add(P, [4.2, 1.35, 0.3]), target: add(P, [0, 1.05, 0]), fov: 36 },
    proche: { pos: add(P, [0.35, 1.7, 1.7]), target: add(P, [0, 1.55, 0]), fov: 34 },
  };
  const cam = props.vue ? vues[props.vue] : camera(l, seg.action);
  const avance = deplacementHumain(seg.action, l);
  // 'pointe' : il se tourne vers la caméra (angle calculé depuis la position de la caméra)
  const tourne = (Math.atan2(cam.pos[0] - P[0], cam.pos[2] - P[2]) * 180) / Math.PI;
  const tete: V3 = [P[0], P[1] + 1.75, P[2] + avance + 0.1];
  const moustiques = seg.action === 'patauge' || seg.action === 'chasseMoustique';
  return (
    <AbsoluteFill>
      <Stage width={width} height={height} cam={cam} look={seg.nuit ? NUIT : GOLDEN_HOUR} shadowSize={4} shadowCenter={add(P, [0, 1, avance])} raw={Boolean(props.raw)}>
        <VoxelWorld grid={grid} />
        <Mobilier nuit={Boolean(seg.nuit)} />
        <Humain f={l} action={seg.action} tenue={seg.tenue} at={P} graine={seg.tenue} tourne={tourne} filet={props.filet ?? 0} />
        {moustiques ? <Moustiques f={f} centre={tete} rayon={0.5} nombre={6} /> : null}
      </Stage>
    </AbsoluteFill>
  );
};
