import React from 'react';
import { AbsoluteFill, useCurrentFrame } from 'remotion';
import { Stage, Look } from '../../kit/Stage';
import { Cam } from '../../kit/camera';
import { PRINTEMPS, soleil } from '../../kit/saisons';
import { EtatFusee } from '../decors/fusee';
import { SuitFusee } from '../decors/SuitFusee';
import { Cierges, Paratonnerres, Pinces, REPERES_EQUIPEMENTS as RE, TourOmbilicale } from '../decors/Equipements';

// Banc d'essai de la brique « équipements » (300 images) : fusée bouche-trou (cylindre 6 × 62 m via SuitFusee),
// sol neutre à y = 0, un humain de 1,9 m pour l'échelle.

const JOUR: Look = {
  ...PRINTEMPS, neige: 0, glace: 0, feuillage: 0, sunDir: soleil(38, 34), sunColor: '#fff0d8', sunIntensity: 2.6, skyLight: '#a8cdf5', groundLight: '#6a6a5a', hemiIntensity: 0.65,
  horizon: '#d2e6f2', zenith: '#4f8fdc', fog: '#cfe0ea', fogNear: 500, fogFar: 3200, exposure: 0.95, bloom: 0.25, vignette: 0.35, saturation: 0.12, contrast: 0.08,
};
const ORAGE: Look = {
  ...JOUR, sunColor: '#c8d0e0', sunIntensity: 1.1, skyLight: '#6a7690', hemiIntensity: 0.5, horizon: '#7a8496', zenith: '#323a4c', fog: '#6e7688', exposure: 0.85, bloom: 0.4,
};

type Etat = { monte: number; bras: number; retrait: number; ferme: number; ouvre: number; allume: number; sortie: number; frappe: number; fusee: Omit<EtatFusee, 'f'> };
type Etape = { nom: string; d: number; cam: keyof typeof RE.cameras; orage?: boolean; fait: (u: number, e: Etat) => void };

const u01 = (u: number, a: number, b: number) => Math.max(0, Math.min(1, (u - a) / (b - a)));
const ETAPES: Etape[] = [
  { nom: 'la tour monte', d: 50, cam: 'tour', fait: (u, e) => { e.monte = u; } },
  { nom: 'les bras se branchent', d: 40, cam: 'bras', fait: (u, e) => { e.bras = u; } },
  { nom: 'raccord : fusée qui tremble', d: 20, cam: 'bras', fait: (u, e) => { e.fusee.tremble = 1; } },
  { nom: 'pinces : serrent puis lâchent', d: 60, cam: 'pinces', fait: (u, e) => { e.ferme = u01(u, 0, 0.4); e.ouvre = u01(u, 0.65, 1); e.fusee.tremble = u < 0.65 ? 0.5 * u01(u, 0.4, 0.5) : 0; } },
  { nom: 'cierges', d: 40, cam: 'cierges', fait: (u, e) => { e.allume = u01(u, 0, 0.5); } },
  { nom: 'paratonnerres', d: 45, cam: 'paratonnerres', orage: true, fait: (u, e) => { e.sortie = u; } },
  { nom: 'frappe', d: 20, cam: 'frappe', orage: true, fait: (u, e) => { e.frappe = u; } },
  { nom: 'repli + décollage', d: 25, cam: 'tour', fait: (u, e) => { e.retrait = u01(u, 0, 0.6); e.fusee.decolle = 0.3 * u01(u, 0.4, 1); e.allume = 1 - u01(u, 0.3, 0.6); } },
];

function etat(frame: number) {
  const e: Etat = { monte: 0, bras: 0, retrait: 0, ferme: 0, ouvre: 0, allume: 0, sortie: 0, frappe: 0, fusee: {} };
  let t = frame;
  for (const et of ETAPES) {
    if (t < et.d) {
      et.fait(Math.min(1, t / (et.d - 1)), e);
      return { et, e };
    }
    et.fait(1, e);
    e.fusee = {};
    t -= et.d;
  }
  return { et: ETAPES[ETAPES.length - 1], e };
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

/** Fusée bouche-trou : cylindre 6 × 62 m sur l'axe, avec deux bandes. */
const FuseeBoucheTrou: React.FC<{ etat: EtatFusee }> = ({ etat }) => (
  <SuitFusee etat={etat}>
    <mesh position={[0, 31, 0]} castShadow receiveShadow><cylinderGeometry args={[3, 3, 62, 40]} /><meshStandardMaterial color="#c8c4b8" roughness={0.6} /></mesh>
    <mesh position={[0, 46, 0]} castShadow><cylinderGeometry args={[3.04, 3.04, 3, 40]} /><meshStandardMaterial color="#3a3a3c" /></mesh>
    <mesh position={[0, 8, 0]} castShadow><cylinderGeometry args={[3.04, 3.04, 2, 40]} /><meshStandardMaterial color="#c8642e" /></mesh>
  </SuitFusee>
);

export const PasDeTirTestEquipements: React.FC = () => {
  const f = useCurrentFrame();
  const { et, e } = etat(f);
  const ef: EtatFusee = { f, ...e.fusee };
  let cam: Cam = RE.cameras[et.cam];
  if (et.nom === 'la tour monte') {
    const h = RE.hautTour(e.monte);
    cam = { ...cam, target: [7, Math.max(12, h * 0.5), -10], pos: [cam.pos[0] * (0.55 + 0.45 * h / 70), Math.max(14, h * 0.55), cam.pos[2] * (0.55 + 0.45 * h / 70)] };
  }
  if (et.nom === 'repli + décollage') cam = { ...cam, target: [7, 35 + 260 * (e.fusee.decolle ?? 0) ** 2 * 0.5, -10] };
  return (
    <AbsoluteFill style={{ background: '#000' }}>
      <Stage width={1080} height={1920} cam={cam} look={et.orage ? ORAGE : JOUR} frame={f} shadowSize={RE.ombres[et.cam]}>
        <mesh position={[0, 0, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <planeGeometry args={[1600, 1600]} />
          <meshStandardMaterial color="#8a877c" roughness={1} />
        </mesh>
        <FuseeBoucheTrou etat={ef} />
        <TourOmbilicale f={f} monte={e.monte} bras={e.bras} retrait={e.retrait} etat={ef} />
        <Pinces f={f} ferme={e.ferme} ouvre={e.ouvre} etat={ef} />
        <Cierges f={f} allume={e.allume} />
        <Paratonnerres f={f} sortie={e.sortie} frappe={e.frappe} />
        <Humain19 at={[7.5, 0, -2.5]} />
        <Humain19 at={[13, 0, -4]} />
      </Stage>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 1180, height: 240, borderTop: '2px dashed rgba(255,255,255,0.35)', borderBottom: '2px dashed rgba(255,255,255,0.35)' }} />
      <div style={{ position: 'absolute', left: 30, top: 30, color: '#fff', font: '700 34px sans-serif', textShadow: '0 2px 6px #000' }}>
        {et.nom} · {et.cam}
      </div>
    </AbsoluteFill>
  );
};
