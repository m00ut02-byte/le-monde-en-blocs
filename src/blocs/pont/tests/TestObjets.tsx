import React from 'react';
import { AbsoluteFill, useCurrentFrame } from 'remotion';
import { GOLDEN_HOUR, Look, Stage } from '../../kit/Stage';
import { Cam, camKeys, V3 } from '../../kit/camera';
import { Box } from '../../kit/rig';
import { DESERT_JOUR } from '../../kit/saisons';
import { E } from '../../../anim/motion';
import {
  Bateau,
  BlocGranit,
  Camion,
  Cargo,
  CordeTendue,
  EAU_OCEAN,
  LOOK_TRAJET,
  Ocean,
  Pancarte,
  Pelleteuse,
  Pinceau,
  PlanChantier,
  REPERES_PINCEAU,
  REPERES_PLAN,
  TrajetGlobe,
  Valise,
  Vanne,
  camTrajetGlobe,
  fileCamions,
  ouvertureValise,
} from '../objets/index';

// Démonstration de la brique « objets » de la vidéo 5 (300 images) :
//   A   0-39   pancartes : « VENDU » plantée sur un parapet, « À VENDRE » accrochée à une pile
//   B  40-79   la valise s'ouvre, les billets s'envolent
//   C  80-119  le cargo chargé de blocs numérotés, sur son carré d'océan
//   D 120-159  la file de trois camions dans le désert
//   E 160-199  la pelleteuse : un coup de pelle complet
//   F 200-229  la vanne se lève, le bateau passe
//   G 230-254  bloc numéroté qui se peint, pinceau, plan du chantier, corde tendue
//   H 255-299  le globe et le trajet Londres → Panama → Californie
// Les décors sont des bouche-trous (pavés gris, sable uni).

const W = 1080, H = 1920;
const clamp = (v: number) => Math.min(1, Math.max(0, v));

const LOOK_LONDRES: Look = {
  ...GOLDEN_HOUR,
  sunDir: [-0.5, 0.45, 0.6],
  sunColor: '#ffe6c4',
  sunIntensity: 2.6,
  skyLight: '#b8c8de',
  groundLight: '#6a6660',
  hemiIntensity: 0.7,
  horizon: '#cfd6dc',
  zenith: '#7f9cbd',
  fog: '#c9d0d6',
  fogNear: 30,
  fogFar: 400,
};
const LOOK_MER: Look = { ...GOLDEN_HOUR, sunDir: [-0.45, 0.5, 0.55], sunColor: '#fff0d6', sunIntensity: 3.0, skyLight: '#a9c8f0', horizon: '#bfe0f2', zenith: '#3f86d8', fog: '#bfe0f2', fogNear: 80, fogFar: 600, eau: EAU_OCEAN };
const LOOK_DESERT: Look = DESERT_JOUR;

const SABLE = '#d9b27a', GRANIT = '#9da1a8';

const SceneA: React.FC<{ f: number }> = ({ f }) => (
  <>
    {/* parapet et pile bouche-trous */}
    <Box size={[12, 1.2, 0.5]} at={[0, 0.6, 0]} color={GRANIT} />
    <Box size={[12, 0.2, 3]} at={[0, -0.1, 1.5]} color="#7d8088" />
    <Box size={[3, 5, 0.6]} at={[3.2, 2.5, -1.2]} color="#8e9299" />
    <Pancarte style="vendu" position={[-0.6, 1.2, 0]} lacet={12} apparition={(f - 4) / 26} f={f} echelle={1.25} />
    <Pancarte style="aVendre" position={[3.2, 3.75, -0.9]} lacet={-8} apparition={(f - 10) / 28} f={f} echelle={1.15} />
  </>
);
const camA: Cam = { pos: [3.4, 3.6, 21], target: [1.3, 2.5, 0], fov: 30 };

const SceneB: React.FC<{ f: number }> = ({ f }) => {
  const t = f - 40;
  return (
    <>
      <Box size={[6, 1.2, 0.8]} at={[0, 0.6, 0]} color={GRANIT} />
      <Box size={[8, 0.2, 4]} at={[0, -0.1, 1.5]} color="#7d8088" />
      <Valise position={[0, 1.2, 0.05]} lacet={-18} tremble={t < 8 ? t / 8 : 0} f={f} ouverture={ouvertureValise(t - 8)} envol={t - 10} sol={-1.2} echelle={1.2} />
    </>
  );
};
const camB: Cam = { pos: [0.7, 2.7, 4.6], target: [0, 1.75, 0], fov: 34 };

const SceneC: React.FC<{ f: number }> = ({ f }) => (
  <>
    <Ocean />
    <Cargo f={f} lacet={28} charge={(f - 78) / 14} />
  </>
);
const camC = (f: number): Cam => camKeys(f, [[80, { pos: [40, 25, 64], target: [-1, 2.5, 0], fov: 40 }], [119, { pos: [35, 24, 66], target: [-1, 2.5, 0], fov: 40 }, E.linear]]);

const FILE = { depart: [14, 0, 0] as V3, lacet: 0, nombre: 3, ecart: 10.5, vitesse: 0.2, debut: 120, premierNumero: 41 };
const SceneD: React.FC<{ f: number }> = ({ f }) => (
  <>
    <Box size={[200, 0.4, 200]} at={[0, -0.2, 0]} color={SABLE} />
    <Box size={[200, 0.02, 4.6]} at={[0, 0.01, 0]} color="#b9946a" />
    <Box size={[14, 6, 10]} at={[-10, 3, -26]} color="#b3573a" />
    <Box size={[9, 9, 8]} at={[9, 4.5, -32]} color="#a84f34" />
    {fileCamions(f, FILE).map((p, i) => (
      <Camion key={i} {...p} />
    ))}
  </>
);
const camD = (f: number): Cam => camKeys(f, [[120, { pos: [40, 8, 24], target: [4.5, 1.2, 0], fov: 31 }], [159, { pos: [46, 7.6, 23], target: [12, 1.2, 0], fov: 31 }, E.linear]]);

const SceneE: React.FC<{ f: number }> = ({ f }) => (
  <>
    <Box size={[60, 0.4, 60]} at={[-26.3, -0.2, 0]} color={SABLE} />
    <Box size={[60, 0.4, 60]} at={[36.5, -0.2, 0]} color={SABLE} />
    <Box size={[2.8, 0.4, 60]} at={[5.1, -1.4, 0]} color="#c49a62" />
    <Pelleteuse cycle={(f - 160) / 40} dureeCycle={40} f={f} />
  </>
);
const camE: Cam = { pos: [7.5, 5.2, 19], target: [1.6, 1.1, 0], fov: 32 };

const SceneF: React.FC<{ f: number }> = ({ f }) => (
  <>
    {f < 216 ? (
      <>
        <Box size={[80, 0.5, 60]} at={[0, -3.35, 10]} color="#c49a62" />
        <Box size={[40, 6, 30]} at={[-25.2, -0.5, -9]} color={SABLE} />
        <Box size={[40, 6, 30]} at={[25.2, -0.5, -9]} color={SABLE} />
        <Vanne position={[0, -3.1, -1]} ouverture={(f - 201) / 13} f={f} />
      </>
    ) : (
      <>
        <Ocean />
        <Bateau position={[-3 + (f - 216) * 0.3, 0, 0]} lacet={-20} f={f} />
      </>
    )}
  </>
);
const camF = (f: number): Cam => (f < 216 ? { pos: [9, 4.5, 36], target: [0, 0.6, 0], fov: 32 } : { pos: [5, 3.2, 9.5], target: [-3 + (f - 216) * 0.3 + 0.3, 0.5, 0], fov: 34 });

const SceneG: React.FC<{ f: number }> = ({ f }) => {
  const t = f - 230;
  const peint = clamp((t - 2) / 12);
  const xP = -1.0 + 0.6 * peint;
  return (
    <>
      <Box size={[10, 0.4, 6]} at={[0, -0.2, 0]} color="#8a8d93" />
      <BlocGranit position={[-0.6, 0, 0]} n={7} peint={peint} taille={[2, 1, 1]} />
      <BlocGranit position={[1.25, 0, 0.2]} n={128} taille={[1, 0.5, 0.5]} />
      <BlocGranit position={[1.3, 0.5, 0.15]} n={34} taille={[1, 0.5, 0.5]} rotation={[0, 6, 0]} />
      <Pinceau position={[xP - 0.08, 0.5 - 0.15 + 0.1 * Math.sin(t * 1.3), 0.86]} rotation={[-70, 0, -20]} echelle={1.4} peinture={1 - 0.5 * peint} />
      <PlanChantier position={[1.3, 1.75, 0.4]} rotation={[-8, -14, t > 14 ? 0 : 180 - 180 * clamp((t - 8) / 6)]} f={f} echelle={2.2} />
      <Box size={[0.12, 0.12, 0.12]} at={[1.3 + REPERES_PLAN.mainGauche[0] * 2.2, 1.75, 0.5]} color="#e0ab84" />
      <CordeTendue points={[[-3.2, 2.3, -1], [0.2, 1.9, -1], [3.4, 2.4, -1]]} f={f} aCoups={[236, 246]} />
    </>
  );
};
const camG: Cam = { pos: [1.2, 2.4, 11.5], target: [0.3, 1.1, 0], fov: 32 };

export const PontTestObjets: React.FC<{ image?: number }> = ({ image }) => {
  const courant = useCurrentFrame();
  const f = image ?? courant;
  const scene = f < 40 ? 'A' : f < 80 ? 'B' : f < 120 ? 'C' : f < 160 ? 'D' : f < 200 ? 'E' : f < 230 ? 'F' : f < 255 ? 'G' : 'H';
  const cam = scene === 'A' ? camA : scene === 'B' ? camB : scene === 'C' ? camC(f) : scene === 'D' ? camD(f) : scene === 'E' ? camE : scene === 'F' ? camF(f) : scene === 'G' ? camG : camTrajetGlobe();
  const look = scene === 'A' || scene === 'B' || scene === 'G' ? LOOK_LONDRES : scene === 'C' || scene === 'F' ? LOOK_MER : scene === 'H' ? LOOK_TRAJET : LOOK_DESERT;
  const ombres = { A: 8, B: 5, C: 40, D: 30, E: 12, F: 26, G: 6, H: 120 }[scene];
  const titre = { A: 'A · pancartes', B: 'B · valise', C: 'C · cargo', D: 'D · file de camions', E: 'E · pelleteuse', F: 'F · vanne, bateau', G: 'G · bloc, pinceau, plan, corde', H: 'H · globe et trajet' }[scene];
  return (
    <AbsoluteFill style={{ background: '#000' }}>
      <Stage width={W} height={H} cam={cam} look={look} shadowSize={ombres} frame={f}>
        {scene === 'A' ? <SceneA f={f} /> : null}
        {scene === 'B' ? <SceneB f={f} /> : null}
        {scene === 'C' ? <SceneC f={f} /> : null}
        {scene === 'D' ? <SceneD f={f} /> : null}
        {scene === 'E' ? <SceneE f={f} /> : null}
        {scene === 'F' ? <SceneF f={f} /> : null}
        {scene === 'G' ? <SceneG f={f} /> : null}
        {scene === 'H' ? <TrajetGlobe f={f} progres={(f - 257) / 36} /> : null}
      </Stage>
      <div style={{ position: 'absolute', left: 40, top: 130, font: '600 30px Rubik, sans-serif', color: '#fff', textShadow: '0 2px 6px #000a' }}>
        {titre} · image {f}
      </div>
    </AbsoluteFill>
  );
};

// (repères importés pour vérifier qu'ils existent)
export const _REPERES_TEST = { REPERES_PINCEAU };
