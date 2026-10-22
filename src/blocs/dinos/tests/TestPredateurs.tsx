import React from 'react';
import { AbsoluteFill, getInputProps, random, useCurrentFrame, useVideoConfig } from 'remotion';
import { Stage, GOLDEN_HOUR } from '../../kit/Stage';
import type { Look } from '../../kit/Stage';
import { NUIT } from '../../kit/saisons';
import type { Cam, V3 } from '../../kit/camera';
import { noise } from '../../../anim/motion';
import { Cubes } from '../../pyramide/objets/pave';
import type { Cube } from '../../pyramide/objets/pave';
import { Humain } from '../../persos/Humain';
import { Lezard, Raptor, Trex } from '../persos/index';

// Banc d'essai de la brique « prédateurs » (vidéo 16) : chaque action du T-rex, du raptor et du lézard sur un sol
// neutre de fougères bouche-trous (le vrai décor est la brique forêt). Une seule action : --props='{"essai":"seDresse","l":120}'.

type Essai = 'marche' | 'idle' | 'rugit' | 'seDresse' | 'seDresseLarge' | 'silhouette' | 'rIdle' | 'aguet' | 'bond' | 'recule' | 'yeuxNuit' | 'lIdle' | 'detale';
type Seg = { essai: Essai; d: number; vitesse?: number };
const SEGS: Seg[] = [
  { essai: 'marche', d: 30 },
  { essai: 'idle', d: 20 },
  { essai: 'rugit', d: 40, vitesse: 1.6 },
  { essai: 'seDresse', d: 80, vitesse: 2 },
  { essai: 'seDresseLarge', d: 0 },
  { essai: 'silhouette', d: 15 },
  { essai: 'rIdle', d: 15 },
  { essai: 'aguet', d: 20 },
  { essai: 'bond', d: 30, vitesse: 1.45 },
  { essai: 'recule', d: 20, vitesse: 1.5 },
  { essai: 'yeuxNuit', d: 12 },
  { essai: 'lIdle', d: 8 },
  { essai: 'detale', d: 10 },
];

const JOUR: Look = { ...GOLDEN_HOUR, sunDir: [0.45, 0.6, 0.55], sunColor: '#ffe0b0', sunIntensity: 2.6, fog: '#b9c49c', fogNear: 30, fogFar: 260, horizon: '#cdd3ac', zenith: '#6f9ccc', exposure: 0.95 };
const BRUME: Look = { ...JOUR, fogNear: 8, fogFar: 110 };

// ——— Sol neutre + fougères bouche-trous (le sol est à y = 0 ; les fougères posées au-dessus) ———
const fougere = (c: V3, h: number, graine: string): Cube[] => {
  const out: Cube[] = [];
  const n = 7;
  const verts = ['#3f6a2c', '#4b7a32', '#36602a', '#55843a'];
  for (let k = 0; k < n; k++) {
    const a = (k / n) * 360 + random(graine + k) * 30;
    const r = (a * Math.PI) / 180;
    out.push({ p: [c[0] + Math.sin(r) * h * 0.38, c[1] + h * 0.42, c[2] + Math.cos(r) * h * 0.38], t: [h * 0.22, 0.03, h * 0.85], r: [-38 - random(graine + 'i' + k) * 15, a, 0], couleur: verts[k % 4] });
  }
  return out;
};
const FOUGERES: Cube[] = (() => {
  const out: Cube[] = [];
  for (let i = 0; i < 90; i++) {
    const a = random('fa' + i) * Math.PI * 2, r = 6 + 40 * random('fr' + i);
    const p: V3 = [Math.cos(a) * r, 0.02, Math.sin(a) * r - 10];
    if (Math.abs(p[2] + 4) < 4 && Math.abs(p[0]) < 12) continue;
    if (p[2] > 4) continue;
    if (Math.abs(p[0] - 15) < 7 && p[2] > -10) continue;
    out.push(...fougere(p, 0.9 + 1.5 * random('fh' + i), 'f' + i));
  }
  // massif devant le T-rex qui se dresse (il s'y cache accroupi)
  for (let i = 0; i < 6; i++) out.push(...fougere([-2.4 + i * 0.95, 0.02, -1.6 - 0.4 * (i % 2)], 1.5 + 0.3 * (i % 3), 'm' + i));
  // litière : quelques pavés bruns
  for (let i = 0; i < 160; i++) {
    const a = random('la' + i) * Math.PI * 2, r = 1 + 30 * Math.sqrt(random('lr' + i));
    const t = 0.15 + 0.3 * random('lt' + i);
    out.push({ p: [Math.cos(a) * r, 0.03, Math.sin(a) * r - 4], t: [t, 0.04, t * 0.7], r: [0, random('ly' + i) * 180, 0], couleur: ['#6a5634', '#5a4a2e', '#4f6a2e', '#7a6440'][i % 4] });
  }
  return out;
})();
const Sol: React.FC = () => (
  <>
    <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
      <planeGeometry args={[400, 400]} />
      <meshStandardMaterial color="#4a4630" roughness={1} />
    </mesh>
    <Cubes cubes={FOUGERES} />
  </>
);

const cam = (pos: V3, target: V3, fov = 40, bokeh = 0): Cam => ({ pos, target, fov, bokeh });

export const DinosTestPredateurs: React.FC<{ essai?: Essai; l?: number }> = (props) => {
  const g = useCurrentFrame();
  const { width, height } = useVideoConfig();
  const ip = { ...(getInputProps() as { essai?: Essai; l?: number }), ...props };
  let seg: Seg = SEGS[0];
  let l = 0;
  if (ip.essai) {
    seg = SEGS.find((s) => s.essai === ip.essai) ?? SEGS[0];
    l = ip.l ?? g;
  } else {
    let t = g;
    for (const s of SEGS) {
      seg = s;
      if (t < s.d) break;
      t -= s.d;
    }
    l = Math.round(t * (seg.vitesse ?? 1));
  }
  const bouge = (k: string) => 0.04 * noise(k, l / 40);
  const petit = ['rIdle', 'aguet', 'bond', 'recule', 'yeuxNuit', 'lIdle', 'detale'].includes(seg.essai);
  let c: Cam = cam([6, 4, 12], [0, 3.5, -4]);
  let look = JOUR;
  let scene: React.ReactNode = null;
  switch (seg.essai) {
    case 'marche': {
      const x = -4 + 0.055 * l;
      scene = <Trex f={l} action="marche" at={[-4, 0, -4]} yaw={90} />;
      c = cam([x + 7, 4.5, 14], [x + 1, 3.5, -4], 46);
      break;
    }
    case 'idle':
      scene = <Trex f={l + 30} action="idle" at={[0, 0, -4]} yaw={25} />;
      c = cam([8, 5.5, 10], [1, 4.6, -2], 42);
      break;
    case 'rugit':
      scene = <Trex f={l} action="rugit" at={[0, 0, -4]} yaw={20} />;
      c = cam([7, 3.8, 9], [0.6, 5, -1.5], 44);
      break;
    case 'seDresse':
    case 'seDresseLarge':
      scene = (
        <>
          <Trex f={l} action="seDresse" at={[0, 0, -4.5]} yaw={0} />
          <Humain f={l} tenue="voyageur" at={[0.9, 0, 3.2]} yaw={20} graine="v" />
        </>
      );
      c = seg.essai === 'seDresse' ? cam([5.5 + bouge('sx'), 1.2, 10.5], [0, 4.0, -2.5], 44) : cam([12, 2.2, 20], [-0.5, 3.2, -4], 40);
      break;
    case 'silhouette':
      look = BRUME;
      scene = <Trex f={l + 10} action="silhouette" at={[-12, 0, -60]} yaw={90} />;
      c = cam([0, 5, 12], [0, 5, -60], 30);
      break;
    case 'rIdle':
      scene = <Raptor f={l + 20} action="idle" at={[0, 0, 0]} yaw={65} />;
      c = cam([1.0, 1.2, 3.3], [0.25, 0.8, 0], 40);
      break;
    case 'aguet':
      scene = <Raptor f={l} action="aguet" at={[0, 0, 0]} yaw={55} />;
      c = cam([1.0, 0.6, 3.2], [0.3, 0.65, 0.1], 40);
      break;
    case 'bond':
      scene = (
        <>
          <Raptor f={l} action="bond" at={[-2.5, 0, -1]} yaw={90} />
          <Lezard f={l + 20} action="detale" at={[0.5, 0.02, -0.6]} yaw={90} />
        </>
      );
      c = cam([0, 1.2, 6.2], [0, 0.85, -1], 50);
      break;
    case 'recule':
      scene = (
        <>
          <Raptor f={l} action="recule" at={[0, 0, 0]} yaw={200} />
          <pointLight position={[-0.6, 0.6, -2.4]} color="#ff9a40" intensity={6} distance={8} decay={1.5} />
        </>
      );
      c = cam([-1.6, 1.0, -2.9], [0, 0.85, 0], 42);
      break;
    case 'yeuxNuit':
      look = NUIT;
      scene = (
        <>
          <Raptor f={l} action="yeuxNuit" at={[0, 0, -5]} />
          <Raptor f={l + 23} action="yeuxNuit" at={[1.6, 0, -6.5]} graine="r2" eclat={0.8} />
          <Raptor f={l + 41} action="yeuxNuit" at={[-1.9, -0.1, -7]} graine="r3" eclat={0.7} />
        </>
      );
      c = cam([0, 1.1, 2], [0, 1, -5], 40);
      break;
    case 'lIdle':
      scene = <Lezard f={l + 5} action="idle" at={[0, 0.02, 0]} yaw={35} />;
      c = cam([0.32, 0.08, 0.42], [0, 0.04, 0], 35);
      break;
    case 'detale': {
      const x = -0.6 + 0.1 * l;
      scene = <Lezard f={l} action="detale" at={[-0.6, 0.02, 0]} yaw={90} />;
      c = cam([x + 0.1, 0.14, 0.62], [x + 0.12, 0.03, 0], 40);
      break;
    }
  }
  if (petit) c = { ...c, pos: [c.pos[0] + 15, c.pos[1], c.pos[2]], target: [c.target[0] + 15, c.target[1], c.target[2]] };
  return (
    <AbsoluteFill style={{ background: '#222' }}>
      <Stage width={width} height={height} cam={c} look={look} shadowCenter={c.target}>
        <Sol />
        <group position={[petit ? 15 : 0, 0, 0]}>{scene}</group>
      </Stage>
    </AbsoluteFill>
  );
};
