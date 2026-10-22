import React, { useMemo } from 'react';
import * as THREE from 'three';
import { AbsoluteFill, getInputProps, random, useCurrentFrame, useVideoConfig } from 'remotion';
import { Stage, GOLDEN_HOUR } from '../../kit/Stage';
import type { Look } from '../../kit/Stage';
import { pixelTexture, rnd } from '../../kit/textures';
import type { Cam, V3 } from '../../kit/camera';
import { noise } from '../../../anim/motion';
import { Cubes } from '../../pyramide/objets/pave';
import type { Cube } from '../../pyramide/objets/pave';
import { Humain } from '../../persos/Humain';
import { FileTermites, Termite, capVersTermite, reperesTermite } from '../persos/index';
import type { ActionTermite, TermiteProps } from '../persos/index';

// Banc d'essai de la brique « persos » de la vidéo 12 : le termite dans chaque action en gros plan (sol macro témoin,
// 1 unité = 1 cm, profondeur de champ courte), une file de 8 porteurs sur un chemin qui monte, puis le chercheur de
// terrain (échelle 1 unité = 1 m) qui mesure une butte témoin. Une seule action : --props='{"essai":"fier"}' ;
// le chercheur : --props='{"essai":"mesure"}' (ou 'noteCarnet', 'ebahi') ; image locale imposée : "l": 40.

type Essai = ActionTermite | 'file' | 'mesure' | 'noteCarnet' | 'ebahi';
type Seg = { essai: Essai; d: number; f0?: number; az: number; w?: Partial<TermiteProps> };
const SEGS: Seg[] = [
  { essai: 'marche', d: 20, az: 60 },
  { essai: 'creuse', d: 22, f0: 4, az: 35 },
  { essai: 'porte', d: 20, az: 55 },
  { essai: 'depose', d: 56, f0: 6, az: 40 },
  { essai: 'tireFeuille', d: 24, f0: 10, az: 120 },
  { essai: 'fier', d: 36, f0: 4, az: 20 },
  { essai: 'regardeCamera', d: 32, az: 70 },
  { essai: 'file', d: 30, az: 0 },
  { essai: 'mesure', d: 60, az: 0 },
];

// ——— Sol macro témoin (terre rousse, grains en relief, cailloux, brins d'herbe sèche) ———
const LOOK_MACRO: Look = { ...GOLDEN_HOUR, sunDir: [-0.7, 0.28, -0.35], fogNear: 25, fogFar: 260, exposure: 1.0, bloom: 0.3 };
const LOOK_TERRAIN: Look = { ...GOLDEN_HOUR, sunDir: [-0.6, 0.35, -0.4], fogNear: 60, fogFar: 600 };
let solTex: THREE.CanvasTexture | null = null;
const terreSol = () => {
  if (!solTex) {
    const pal = ['#b8693c', '#ad6236', '#c27446', '#a45a32', '#c98050'];
    solTex = pixelTexture(16, 16, (x, y) => pal[Math.floor(rnd('solm', x, y) * pal.length)]);
    solTex.wrapS = solTex.wrapT = THREE.RepeatWrapping;
    solTex.magFilter = THREE.NearestFilter;
  }
  return solTex;
};
const SolPlan: React.FC<{ taille: number; rep: number }> = ({ taille, rep }) => {
  const map = useMemo(() => {
    const t = terreSol().clone();
    t.needsUpdate = true;
    t.repeat.set(rep, rep);
    return t;
  }, [rep]);
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
      <planeGeometry args={[taille, taille]} />
      <meshStandardMaterial map={map} roughness={1} />
    </mesh>
  );
};
const GRAINS: Cube[] = (() => {
  const out: Cube[] = [];
  const pal = ['#b5663a', '#a85c34', '#c27444', '#9a5230', '#cf8452', '#8e4a2a'];
  for (let i = 0; i < 520; i++) {
    const r = 1.1 + 14 * Math.sqrt(random('gr' + i));
    const a = random('ga' + i) * Math.PI * 2;
    const t = 0.06 + 0.14 * random('gt' + i) ** 2;
    out.push({ p: [Math.cos(a) * r, t * 0.35, Math.sin(a) * r], t: [t, t * 0.8, t], r: [0, random('gy' + i) * 90, 0], couleur: pal[Math.floor(random('gc' + i) * pal.length)] });
  }
  // cailloux et brins d'herbe sèche à l'arrière-plan
  for (let i = 0; i < 14; i++) {
    const a = random('ca' + i) * Math.PI * 2, r = 3 + 9 * random('cr' + i);
    const t = 0.4 + 0.9 * random('ct' + i);
    out.push({ p: [Math.cos(a) * r, t * 0.3, Math.sin(a) * r], t: [t, t * 0.6, t * 0.8], r: [0, random('cy' + i) * 90, 0], couleur: ['#9a8a78', '#8a7a6a', '#b0a08a'][i % 3] });
  }
  for (let i = 0; i < 40; i++) {
    const a = random('ha' + i) * Math.PI * 2, r = 4 + 10 * random('hr' + i);
    const h = 2 + 4 * random('hh' + i);
    out.push({ p: [Math.cos(a) * r, h / 2, Math.sin(a) * r], t: [0.12, h, 0.12], r: [12 * (random('hx' + i) - 0.5), 0, 18 * (random('hz' + i) - 0.5)], couleur: ['#d8c088', '#cdb27a', '#e2cc96'][i % 3] });
  }
  return out;
})();
const SolMacro: React.FC = () => (
  <>
    <SolPlan taille={200} rep={60} />
    <Cubes cubes={GRAINS} />
  </>
);

/** Feuille morte provisoire (la vraie est `FeuilleMorte` de l'agent sous-sol) : 4 cm, accrochée à la prise. */
const FeuilleTemoin: React.FC<{ prise: V3; cap: number; f: number }> = ({ prise, cap, f }) => (
  <group position={[prise[0], 0.03, prise[2]]} rotation={[0, (cap * Math.PI) / 180, 0]}>
    <group rotation={[0.04 * Math.sin(f / 3), 0, 0.05 * Math.sin(f / 5)]}>
      <mesh position={[0, 0, 2.05]} castShadow receiveShadow>
        <boxGeometry args={[2.2, 0.04, 3.9]} />
        <meshStandardMaterial color="#a4703c" roughness={0.9} />
      </mesh>
      <mesh position={[0, 0.03, 2.05]}>
        <boxGeometry args={[0.1, 0.04, 3.9]} />
        <meshStandardMaterial color="#7a4e28" roughness={0.9} />
      </mesh>
      <mesh position={[0, 0, 0.1]}>
        <boxGeometry args={[0.08, 0.06, 0.3]} />
        <meshStandardMaterial color="#6a4222" />
      </mesh>
    </group>
  </group>
);

function camMacro(f: number, c: V3, az: number, d = 4.6, el = 9, bokeh = 7): Cam {
  const a = (az * Math.PI) / 180, e = (el * Math.PI) / 180;
  const t: V3 = [c[0] + 0.03 * noise('cx', f / 40), c[1] + 0.02 * noise('cy', f / 50), c[2]];
  return { pos: [t[0] + d * Math.sin(a) * Math.cos(e), t[1] + d * Math.sin(e), t[2] + d * Math.cos(a) * Math.cos(e)], target: t, fov: 30, bokeh };
}

// ——— Butte témoin (échelle 1 m) : dôme en assises de 0,25 m ———
const ButteTemoin: React.FC<{ at: V3 }> = ({ at }) => (
  <group position={at}>
    {Array.from({ length: 10 }, (_, k) => {
      const h = 0.25 * k;
      const r = 4.5 * Math.sqrt(Math.max(0, 1 - (h / 2.5) ** 1.6));
      return (
        <mesh key={k} position={[0, h + 0.125, 0]} castShadow receiveShadow>
          <boxGeometry args={[r * 2, 0.25, r * 2]} />
          <meshStandardMaterial color={k % 2 ? '#b8693c' : '#ae6236'} roughness={1} />
        </mesh>
      );
    })}
  </group>
);

export const TermitesTestPersos: React.FC = () => {
  const g = useCurrentFrame();
  const { width, height } = useVideoConfig();
  const ip = getInputProps() as { essai?: Essai; l?: number; az?: number };
  let seg: Seg;
  let l: number;
  if (ip.essai) {
    seg = SEGS.find((s) => s.essai === ip.essai) ?? { essai: ip.essai, d: 300, az: 20 };
    l = ip.l ?? g;
  } else {
    let t = g, i = 0;
    while (i < SEGS.length - 1 && t >= SEGS[i].d) t -= SEGS[i++].d;
    seg = SEGS[i];
    l = t + (seg.f0 ?? 0);
    if (seg.essai === 'mesure') l = t * 2; // en accéléré dans la planche
  }
  const az = ip.az ?? seg.az;

  // ——— le chercheur (échelle 1 m) ———
  if (seg.essai === 'mesure' || seg.essai === 'noteCarnet' || seg.essai === 'ebahi') {
    const cam: Cam = { pos: [3.4, 1.7, 6.4], target: [0.2, 1.25, 0], fov: 34 };
    return (
      <AbsoluteFill style={{ background: '#000' }}>
        <Stage width={width} height={height} cam={cam} look={LOOK_TERRAIN} shadowSize={12} shadowCenter={[0, 0, 0]}>
          <SolPlan taille={400} rep={140} />
          <ButteTemoin at={[-5.2, 0, -1.5]} />
          <Humain f={l} tenue="chercheurTerrain" action={seg.essai} at={[0, 0, 0]} yaw={25} graine="cherch" tourne={seg.essai === 'noteCarnet' ? -50 : 0} />
        </Stage>
      </AbsoluteFill>
    );
  }

  // ——— la file de porteurs ———
  if (seg.essai === 'file') {
    const chemin: V3[] = [
      [-9, 0, 4],
      [-5, 0.3, 2.5],
      [-1.5, 1.2, 0.5],
      [1.5, 2.3, -0.6],
      [5, 3.2, -1.5],
      [9, 3.6, -2],
    ];
    const rampe = chemin.slice(0, -1).map((a, k) => {
      const b = chemin[k + 1];
      const L = Math.hypot(b[0] - a[0], b[2] - a[2]);
      return { c: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - 0.1, (a[2] + b[2]) / 2] as V3, L: Math.hypot(L, b[1] - a[1]), yaw: Math.atan2(b[0] - a[0], b[2] - a[2]), p: Math.atan2(b[1] - a[1], L) };
    });
    const cam = camMacro(l, [0, 1.6, 0.4], 10, 10.5, 14, 4);
    return (
      <AbsoluteFill style={{ background: '#000' }}>
        <Stage width={width} height={height} cam={cam} look={LOOK_MACRO} shadowSize={12} shadowCenter={[0, 1.5, 0]}>
          <SolMacro />
          {/* pente témoin sous le chemin */}
          {rampe.map((r, k) => (
            <mesh key={k} position={r.c} rotation={[-r.p, r.yaw, 0, 'YXZ']} receiveShadow castShadow>
              <boxGeometry args={[2.2, 0.2, r.L + 0.3]} />
              <meshStandardMaterial color="#b06438" roughness={1} />
            </mesh>
          ))}
          <FileTermites chemin={chemin} nombre={8} f={l + 40} espacement={1.9} />
        </Stage>
      </AbsoluteFill>
    );
  }

  // ——— le termite en gros plan ———
  const action = seg.essai as ActionTermite;
  const camPos0 = camMacro(l, [0, 0.3, 0], az);
  const base: TermiteProps = { f: l, action, at: [0, 0, action === 'marche' || action === 'porte' ? -0.4 : 0], graine: 'vedette', ...seg.w };
  const props: TermiteProps = action === 'regardeCamera' ? { ...base, cap: capVersTermite(base, camPos0.pos) } : base;
  const r = reperesTermite(props);
  // la caméra suit le termite qui avance (cadrage serré, le sujet au centre)
  const suivi: V3 = [r.sol[0], 0.3, r.sol[2] + (action === 'tireFeuille' ? 0.6 : 0)];
  const cam = camMacro(l, suivi, az, action === 'tireFeuille' ? 6.8 : 4.6, action === 'fier' ? 6 : 10);
  return (
    <AbsoluteFill style={{ background: '#000' }}>
      <Stage width={width} height={height} cam={cam} look={LOOK_MACRO} shadowSize={4} shadowCenter={suivi}>
        <SolMacro />
        <Termite {...props} />
        {action === 'tireFeuille' ? <FeuilleTemoin prise={r.prise} cap={r.cap} f={l} /> : null}
      </Stage>
    </AbsoluteFill>
  );
};
