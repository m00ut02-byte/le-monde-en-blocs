import React, { useMemo } from 'react';
import * as THREE from 'three';
import { AbsoluteFill, getInputProps, useCurrentFrame, useVideoConfig } from 'remotion';
import { Stage } from '../../kit/Stage';
import type { Look } from '../../kit/Stage';
import { SOUS_L_EAU } from '../../kit/saisons';
import { pixelTexture, rnd } from '../../kit/textures';
import { Box } from '../../kit/rig';
import type { Cam, V3 } from '../../kit/camera';
import { noise } from '../../../anim/motion';
import { Oeufs, PoissonGlobe, PONTE, Y_NAGE, capVers, departCercle, reperesPoisson } from '../../persos/PoissonGlobe';
import type { ActionPoisson, PoissonGlobeProps } from '../../persos/PoissonGlobe';

// Banc d'essai du poisson-globe : chaque action sur un sable témoin (plan y = 0) sous SOUS_L_EAU (brume reculée pour
// le plan moyen). 15 segments de 20 images : plan serré (poisson ≥ 30 % de la largeur) ou plan moyen.
// Une seule action : --props='{"essai":"labourer","vue":"moyen"}'.

type Vue = 'serre' | 'moyen';
type Seg = { action: ActionPoisson; vue: Vue; f0: number; az: number; w?: Partial<PoissonGlobeProps>; decor?: 'sillon' | 'eclat' | 'ponte' | 'garde'; fixe?: boolean };
const SEGS: Seg[] = [
  { action: 'nager', vue: 'moyen', f0: 0, az: 20 },
  { action: 'stationnaire', vue: 'serre', f0: 10, az: 40, fixe: true },
  { action: 'labourer', vue: 'serre', f0: 20, az: 55, decor: 'sillon' },
  { action: 'labourer', vue: 'moyen', f0: 40, az: 60, decor: 'sillon', w: { fatigue: 0.8 } },
  { action: 'coquillage', vue: 'serre', f0: 6, az: 55, decor: 'eclat' },
  { action: 'juger', vue: 'moyen', f0: 20, az: 40, decor: 'eclat', fixe: true },
  { action: 'gene', vue: 'serre', f0: 12, az: 0, fixe: true },
  { action: 'emu', vue: 'serre', f0: 10, az: 30, fixe: true },
  { action: 'pirouette', vue: 'moyen', f0: 8, az: 10, fixe: true },
  { action: 'inspecter', vue: 'serre', f0: 10, az: 40, w: { variante: 'femelle' } },
  { action: 'pondre', vue: 'moyen', f0: 20, az: 35, decor: 'ponte', fixe: true, w: { variante: 'femelle' } },
  { action: 'garde', vue: 'moyen', f0: 0, az: 30, decor: 'garde', fixe: true, w: { rayon: 1.1 } },
  { action: 'chasser', vue: 'serre', f0: 8, az: 50 },
  { action: 'eloigner', vue: 'moyen', f0: 10, az: 30 },
  { action: 'camera', vue: 'serre', f0: 14, az: -10, fixe: true },
];
const DUREE = 20;

const LOOK: Look = { ...SOUS_L_EAU, fogNear: 4, fogFar: 60 };

const sableTex = (() => {
  let t: THREE.CanvasTexture | null = null;
  return () => {
    if (!t) {
      const pal = ['#d9c79c', '#d2bf92', '#e0cfa6', '#cdb98a'];
      t = pixelTexture(16, 16, (x, y) => pal[Math.floor(rnd('sab', x, y) * pal.length)]);
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.repeat.set(120, 120);
    }
    return t;
  };
})();
const Sable: React.FC = () => {
  const map = useMemo(() => sableTex(), []);
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
      <planeGeometry args={[240, 240]} />
      <meshStandardMaterial map={map} roughness={1} />
    </mesh>
  );
};

function camera(f: number, vue: Vue, c: V3, az: number): Cam {
  const d = vue === 'serre' ? 6.2 : 12;
  const el = (vue === 'serre' ? 7 : 16) * (Math.PI / 180);
  const a = (az * Math.PI) / 180;
  const b: V3 = [0.04 * noise('cx', f / 40), 0.03 * noise('cy', f / 50), 0];
  const t: V3 = [c[0] + b[0], c[1] + b[1] - (vue === 'serre' ? 0.05 : 0.2), c[2]];
  return { pos: [t[0] + d * Math.sin(a) * Math.cos(el), t[1] + d * Math.sin(el), t[2] + d * Math.cos(a) * Math.cos(el)], target: t, fov: 24, bokeh: vue === 'serre' ? 1.6 : 0.8 };
}

export const PoissonGlobeTestPoisson: React.FC = () => {
  const f = useCurrentFrame();
  const { width, height } = useVideoConfig();
  const ip = getInputProps() as { essai?: ActionPoisson; vue?: Vue; az?: number; variante?: 'male' | 'femelle'; chaud?: boolean };
  const i = Math.min(SEGS.length - 1, Math.floor(f / DUREE));
  const s0: Seg = ip.essai ? { ...(SEGS.find((s) => s.action === ip.essai) ?? SEGS[0]), f0: 0 } : SEGS[i];
  const seg: Seg = { ...s0, az: ip.az ?? s0.az, w: { ...s0.w, ...(ip.variante ? { variante: ip.variante } : {}) } };
  const l = ip.essai ? f : f - i * DUREE + seg.f0;
  const vue = ip.vue ?? seg.vue;
  // le poisson regarde +X (de gauche à droite de l'image) ; la garde tourne autour des œufs à l'origine
  let base: PoissonGlobeProps = { f: l, at: [0, Y_NAGE, 0], yaw: 90, graine: 'globe', action: seg.action, ...seg.w };
  if (seg.decor === 'garde') {
    const d = departCercle([0, Y_NAGE, 0], 1.1, -90);
    base = { ...base, at: d.at, yaw: d.yaw };
  }
  const r0 = reperesPoisson({ ...base, f: seg.fixe ? 0 : l });
  const centre: V3 = seg.decor === 'garde' ? [0, Y_NAGE, 0] : r0.centre;
  const cam = camera(f, vue, centre, seg.az);
  const props: PoissonGlobeProps = seg.action === 'gene' || seg.action === 'camera' ? { ...base, cap: capVers(base, cam.pos) } : base;
  const r = reperesPoisson(props);

  let decor: React.ReactNode = null;
  if (seg.decor === 'sillon') {
    // sillon témoin : du point de départ jusqu'au repère `sillon` actuel
    const x0 = reperesPoisson({ ...props, f: 0 }).sillon[0];
    const x1 = r.sillon[0];
    decor = x1 > x0 ? <Box size={[x1 - x0, 0.012, 0.32]} at={[(x0 + x1) / 2, 0.006, 0]} color="#a8915f" /> : null;
  } else if (seg.decor === 'eclat') {
    const m = seg.action === 'juger' ? reperesPoisson({ ...props, action: 'coquillage', f: 80 }).museau : r.museau;
    decor = <Box size={[0.13, 0.05, 0.1]} at={[m[0] + 0.065, 0.025, m[2]]} color="#f4f1ea" />;
  } else if (seg.decor === 'ponte') {
    decor = <Oeufs f={l} at={[r.ponte[0], 0, r.ponte[2]]} ponte={(l - PONTE.ponte) / (PONTE.fin - PONTE.ponte)} />;
  } else if (seg.decor === 'garde') {
    decor = <Oeufs f={l} at={[0, 0, 0]} eclosion={Math.max(0, (f - i * DUREE) / DUREE) * 0.8 + 0.1} />;
  }
  return (
    <AbsoluteFill>
      <Stage width={width} height={height} cam={cam} look={LOOK} shadowSize={vue === 'serre' ? 4 : 8} shadowCenter={centre}>
        <Sable />
        {/* lumière chaude d'appoint (réglage conseillé aux chapitres en gros plan) : garde le brun et le crème chauds */}
        {ip.chaud === false ? null : <directionalLight position={cam.pos} color="#ffc98f" intensity={0.9} />}
        {decor}
        <PoissonGlobe {...props} />
      </Stage>
    </AbsoluteFill>
  );
};
