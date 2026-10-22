import React from 'react';
import { AbsoluteFill, useCurrentFrame } from 'remotion';
import { Stage, Look } from '../../kit/Stage';
import { PRINTEMPS, soleil } from '../../kit/saisons';
import { EtatFusee } from '../decors/fusee';
import { Fusee, PropsFusee, REPERES_FUSEE as RF } from '../decors/fusee/Fusee';

// Banc d'essai de la brique « fusee » (300 images) : chaque état sur un sol neutre, avec un humain de 1,9 m pour l'échelle.

const JOUR: Look = {
  ...PRINTEMPS, neige: 0, glace: 0, feuillage: 0, sunDir: soleil(38, 34), sunColor: '#fff0d8', sunIntensity: 2.6, skyLight: '#a8cdf5', groundLight: '#6a6a5a', hemiIntensity: 0.65,
  horizon: '#d2e6f2', zenith: '#4f8fdc', fog: '#cfe0ea', fogNear: 500, fogFar: 3200, exposure: 0.95, bloom: 0.25, vignette: 0.35, saturation: 0.12, contrast: 0.08,
};

type Num = 'boulons' | 'coupe' | 'remplissage' | 'moteurs' | 'givre';
type NumE = 'pose' | 'tremble' | 'bascule' | 'decolle';
type Etape = { nom: string; d: number; cam: keyof typeof RF.cameras; base: Partial<Record<Num | NumE, number>>; anim: Partial<Record<Num | NumE, [number, number]>> };

const ETAPES: Etape[] = [
  { nom: 'pose', d: 40, cam: 'entiere', base: {}, anim: { pose: [0, 1] } },
  { nom: 'posée', d: 16, cam: 'entiere', base: {}, anim: {} },
  { nom: 'pied', d: 20, cam: 'pied', base: {}, anim: {} },
  { nom: 'tremble + boulons', d: 40, cam: 'pied', base: { tremble: 1 }, anim: { boulons: [0, 1] } },
  { nom: 'coupe', d: 34, cam: 'coupe', base: {}, anim: { coupe: [0, 1] } },
  { nom: 'remplissage', d: 40, cam: 'coupe', base: { coupe: 1 }, anim: { remplissage: [0, 1] } },
  { nom: 'givre', d: 26, cam: 'entiere', base: { remplissage: 1 }, anim: { givre: [0, 1] } },
  { nom: 'moteurs', d: 24, cam: 'tuyeres', base: {}, anim: { moteurs: [0, 1] } },
  { nom: 'bascule', d: 30, cam: 'entiere', base: { tremble: 0.4, moteurs: 0.6 }, anim: { bascule: [0, 1] } },
  { nom: 'decolle', d: 30, cam: 'entiere', base: { moteurs: 1, remplissage: 1, givre: 1 }, anim: { decolle: [0, 0.3] } },
];

function etape(frame: number) {
  let t = frame;
  for (const e of ETAPES) {
    if (t < e.d || e === ETAPES[ETAPES.length - 1]) {
      const u = Math.min(1, t / (e.d - 1));
      const p: Partial<Record<Num | NumE, number>> = { ...e.base };
      for (const [k, [a, b]] of Object.entries(e.anim) as [Num | NumE, [number, number]][]) p[k] = a + (b - a) * u;
      return { e, p };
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

export const PasDeTirTestFusee: React.FC = () => {
  const f = useCurrentFrame();
  const { e, p } = etape(f);
  const etat: EtatFusee = { f, pose: p.pose ?? 1, tremble: p.tremble, bascule: p.bascule, decolle: p.decolle };
  const props: PropsFusee = { f, etat, boulons: p.boulons, coupe: p.coupe, remplissage: p.remplissage, moteurs: p.moteurs, givre: p.givre };
  return (
    <AbsoluteFill style={{ background: '#000' }}>
      <Stage width={1080} height={1920} cam={RF.cameras[e.cam]} look={JOUR} frame={f} shadowSize={RF.ombres[e.cam]} shadowCenter={[0, 10, -10]}>
        <mesh position={[0, -0.06, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <planeGeometry args={[1600, 1600]} />
          <meshStandardMaterial color="#9a978e" roughness={1} />
        </mesh>
        <Fusee {...props} />
        <Humain19 at={[5.5, 0, -4]} />
      </Stage>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 1180, height: 240, borderTop: '2px dashed rgba(255,255,255,0.35)', borderBottom: '2px dashed rgba(255,255,255,0.35)' }} />
      <div style={{ position: 'absolute', left: 30, top: 30, color: '#fff', font: '700 34px sans-serif', textShadow: '0 2px 6px #000' }}>
        {e.nom} · {String(e.cam)}
      </div>
    </AbsoluteFill>
  );
};
