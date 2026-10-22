import React from 'react';
import { AbsoluteFill, useCurrentFrame } from 'remotion';
import { Stage, Look } from '../../kit/Stage';
import { Cam } from '../../kit/camera';
import { PRINTEMPS, soleil } from '../../kit/saisons';
import { EtatDeformation } from '../decors/deformation';
import { PropsTour, REPERES_TOUR as RT, TourGratteCiel, hautPile } from '../decors/Tour';

// Banc d'essai de la brique « tour » (300 images) : chaque état sur un sol neutre, avec un humain de 1,9 m pour l'échelle.

const JOUR: Look = {
  ...PRINTEMPS, neige: 0, glace: 0, feuillage: 0, sunDir: soleil(38, 34), sunColor: '#fff0d8', sunIntensity: 2.6, skyLight: '#a8cdf5', groundLight: '#6a6a5a', hemiIntensity: 0.65,
  horizon: '#d2e6f2', zenith: '#4f8fdc', fog: '#cfe0ea', fogNear: 500, fogFar: 3200, exposure: 0.95, bloom: 0.25, vignette: 0.35, saturation: 0.12, contrast: 0.08,
};
const SOIR: Look = {
  ...JOUR, sunDir: soleil(70, 6), sunColor: '#ff9a6a', sunIntensity: 1.0, skyLight: '#7f86c0', groundLight: '#4a3a3a', hemiIntensity: 0.55,
  horizon: '#f0a988', zenith: '#3a4a8e', fog: '#d89a88', exposure: 0.85, bloom: 0.45,
};

type Num = Exclude<keyof PropsTour, 'f' | 'deformation'>;
type Etape = { nom: string; d: number; cam: keyof typeof RT.cameras; soir?: boolean; base: Partial<PropsTour>; anim: Partial<Record<Num, [number, number]>>; def?: (u: number, f: number) => EtatDeformation };

const BETON = { beton: 1 };
const OSS = { beton: 1, acier: 1 };
const ETAPES: Etape[] = [
  { nom: 'étages qui s\'empilent', d: 34, cam: 'ville', base: BETON, anim: { etages: [0, 1] } },
  { nom: 'béton plein', d: 12, cam: 'base', base: BETON, anim: {} },
  { nom: 'écrasement (coupe)', d: 28, cam: 'coupeBas', base: { ...BETON, coupe: 1 }, anim: { ecrase: [0, 1] } },
  { nom: 'ossature d\'acier', d: 30, cam: 'coupeBas', base: { ...BETON, coupe: 1, ecrase: 1 }, anim: { acier: [0, 0.45] } },
  { nom: 'noyau', d: 30, cam: 'coupeTour', base: { ...OSS, coupe: 1 }, anim: { noyau: [0, 1] } },
  { nom: 'flexion', d: 24, cam: 'ville', base: { ...OSS, noyau: 1 }, anim: {}, def: (u, f) => ({ f, plie: Math.sin(Math.PI * u) }) },
  { nom: 'tremblement', d: 22, cam: 'ville', base: { ...OSS, noyau: 1 }, anim: {}, def: (u, f) => ({ f, tremble: 1 }) },
  { nom: 'forme', d: 26, cam: 'facade', base: { ...OSS, noyau: 1 }, anim: { forme: [0, 1] } },
  { nom: 'vitres + paratonnerre', d: 32, cam: 'facade', base: { ...OSS, noyau: 1, forme: 1 }, anim: { vitres: [0, 1.15], paratonnerre: [-3, 1] } },
  { nom: 'coupe', d: 26, cam: 'coupeHaut', base: { ...OSS, noyau: 1, forme: 1, vitres: 1, paratonnerre: 1 }, anim: { coupe: [0, 1] } },
  { nom: 'lumières du soir', d: 36, cam: 'recul', soir: true, base: { ...OSS, noyau: 1, forme: 1, vitres: 1, paratonnerre: 1 }, anim: { lumieres: [0, 1] } },
];

function etat(frame: number) {
  let t = frame;
  for (const e of ETAPES) {
    if (t < e.d || e === ETAPES[ETAPES.length - 1]) {
      const u = Math.min(1, t / (e.d - 1));
      const p: Partial<PropsTour> = { ...e.base };
      for (const [k, [a, b]] of Object.entries(e.anim) as [Num, [number, number]][]) p[k] = Math.max(0, Math.min(1, a + (b - a) * u));
      return { e, u, p };
    }
    t -= e.d;
  }
  throw new Error('inatteignable');
}

/** Bouche-trou d'échelle : un humain de 1,9 m en blocs. */
const Humain19: React.FC<{ at: [number, number, number] }> = ({ at }) => (
  <group position={at}>
    <mesh position={[-0.13, 0.45, 0]} castShadow><boxGeometry args={[0.22, 0.9, 0.24]} /><meshStandardMaterial color="#2f3f63" /></mesh>
    <mesh position={[0.13, 0.45, 0]} castShadow><boxGeometry args={[0.22, 0.9, 0.24]} /><meshStandardMaterial color="#2f3f63" /></mesh>
    <mesh position={[0, 1.22, 0]} castShadow><boxGeometry args={[0.52, 0.64, 0.28]} /><meshStandardMaterial color="#e0702c" /></mesh>
    <mesh position={[0, 1.7, 0]} castShadow><boxGeometry args={[0.32, 0.32, 0.32]} /><meshStandardMaterial color="#d9a77f" /></mesh>
    <mesh position={[0, 1.88, 0]} castShadow><boxGeometry args={[0.36, 0.04, 0.36]} /><meshStandardMaterial color="#e8c22c" /></mesh>
  </group>
);

export const GratteCielTestTour: React.FC = () => {
  const f = useCurrentFrame();
  const { e, u, p } = etat(f);
  let cam: Cam = RT.cameras[e.cam];
  if (e.cam === 'ville' && p.etages !== undefined && p.etages < 1) {
    const h = hautPile(p.etages);
    cam = { ...cam, pos: [cam.pos[0] * 0.55, h * 0.6 + 40, cam.pos[2] * 0.55], target: [0, h * 0.55 + 20, 0] };
  }
  const deformation = e.def ? e.def(u, f) : { f };
  return (
    <AbsoluteFill style={{ background: '#000' }}>
      <Stage width={1080} height={1920} cam={cam} look={e.soir ? SOIR : JOUR} frame={f} shadowSize={RT.ombres[e.cam]}>
        <mesh position={[0, -0.06, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <planeGeometry args={[1600, 1600]} />
          <meshStandardMaterial color="#7d8070" roughness={1} />
        </mesh>
        <TourGratteCiel f={f} deformation={deformation} {...p} />
        <Humain19 at={[24, 0, 6]} />
        <Humain19 at={[-12, 0.42, -3]} />
      </Stage>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 1180, height: 240, borderTop: '2px dashed rgba(255,255,255,0.35)', borderBottom: '2px dashed rgba(255,255,255,0.35)' }} />
      <div style={{ position: 'absolute', left: 30, top: 30, color: '#fff', font: '700 34px sans-serif', textShadow: '0 2px 6px #000' }}>
        {e.nom} · {e.cam}
      </div>
    </AbsoluteFill>
  );
};
