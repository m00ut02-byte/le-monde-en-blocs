import React from 'react';
import { AbsoluteFill, useCurrentFrame } from 'remotion';
import { Stage } from '../../kit/Stage';
import { mixCam, project } from '../../kit/camera';
import type { Cam } from '../../kit/camera';
import {
  CAM_COUPE, Chronometre, CielEtoile, GlobeTunnels, LOOK_COUPE, LOOK_GLOBE_TUNNELS, MedaillonCoupe, PetitSoleil, REPERES_COUPE, ROTATION_TRAIT,
  TRAIT_S01, TUNNELS_S11, TerreCoupe, Thermometre, camGlobeTunnels, glisse, pointLieuGlobe,
} from '../objets/index';

// Banc d'essai de la brique « terre » : A coupe et tunnel qui se trace · B zoom forage · C zoom centre, Soleil,
// thermomètre · D voyageur + médaillon · E globe transpercé · F globe aux tunnels · G chronomètre.

const W = 1080, H = 1920;
const CAM_CHRONO: Cam = { pos: [0, 0.5, 32], target: [0, -1.6, 0], fov: 18.5 };
const u = (f: number, a: number, b: number) => Math.max(0, Math.min(1, (f - a) / (b - a)));

export const TunnelTestTerre: React.FC<{ image?: number }> = ({ image }) => {
  const courant = useCurrentFrame();
  const f = image ?? courant;
  const scene = f < 60 ? 'A' : f < 100 ? 'B' : f < 150 ? 'C' : f < 190 ? 'D' : f < 230 ? 'E' : f < 265 ? 'F' : 'G';
  const titre = { A: 'A · coupe, tunnel qui se trace', B: 'B · zoom forage', C: 'C · zoom centre, Soleil, thermomètre', D: 'D · voyageur et médaillon', E: 'E · globe transpercé', F: 'F · globe aux tunnels', G: 'G · chronomètre' }[scene];
  const camS01 = camGlobeTunnels({ lat: -22, recul: 1.4 });
  const camS11 = camGlobeTunnels();
  const cam: Cam =
    scene === 'A' || scene === 'D' ? CAM_COUPE.entiere
    : scene === 'B' ? mixCam(CAM_COUPE.entiere, CAM_COUPE.forage, u(f, 60, 72))
    : scene === 'C' ? mixCam(CAM_COUPE.entiere, CAM_COUPE.centre, u(f, 100, 112))
    : scene === 'E' ? camS01 : scene === 'F' ? camS11 : CAM_CHRONO;
  const globe = scene === 'E' || scene === 'F';
  const paris = project(camS11, pointLieuGlobe('paris'), W, H), tokyo = project(camS11, pointLieuGlobe('tokyo'), W, H);
  return (
    <AbsoluteFill style={{ background: '#000' }}>
      <Stage width={W} height={H} cam={cam} look={globe ? LOOK_GLOBE_TUNNELS : LOOK_COUPE} shadowSize={globe ? 120 : 14} frame={f}>
        <CielEtoile cam={cam} axe={globe ? undefined : [0, 0, -1]} ouverture={globe ? 24 : 34} n={globe ? 2600 : 5200} />
        {scene === 'A' ? <TerreCoupe f={f} trace={u(f, 5, 50)} /> : null}
        {scene === 'B' ? <TerreCoupe f={f} forage={u(f, 70, 92)} /> : null}
        {scene === 'C' ? (
          <>
            <TerreCoupe f={f} pulse={1} />
            <PetitSoleil f={f} position={REPERES_COUPE.soleil} echelle={1.3} apparition={u(f, 112, 122)} />
            <Thermometre f={f} u={u(f, 112, 149)} position={REPERES_COUPE.thermometre} echelle={1.6} />
          </>
        ) : null}
        {scene === 'D' ? <TerreCoupe f={f} t={u(f, 150, 190)} echellePoint={1.8} /> : null}
        {scene === 'E' ? <GlobeTunnels f={f} rotation={ROTATION_TRAIT} tunnels={[{ ...TRAIT_S01, trace: u(f, 192, 215) }]} /> : null}
        {scene === 'F' ? <GlobeTunnels f={f} tunnels={TUNNELS_S11.map((t, k) => ({ ...t, trace: u(f, 230 + k * 4, 242 + k * 4), point: glisse(u(f, 240 + k * 3, 262 + k)) }))} /> : null}
        {scene === 'G' ? <Chronometre f={f} temps={u(f, 265, 288)} claque={u(f, 288, 299)} apparition={u(f, 265, 272)} /> : null}
      </Stage>
      {scene === 'D' ? <MedaillonCoupe f={f} t={u(f, 150, 190)} x={760} y={150} /> : null}
      {scene === 'F'
        ? [['PARIS', paris], ['TOKYO', tokyo]].map(([nom, p]) => {
            const q = p as { x: number; y: number };
            return <div key={nom as string} style={{ position: 'absolute', left: q.x - 70, top: q.y - 24, width: 140, textAlign: 'center', font: '700 34px Rubik, sans-serif', color: '#fff', textShadow: '0 2px 6px #000' }}>{nom as string}</div>;
          })
        : null}
      <div style={{ position: 'absolute', left: 40, top: 60, font: '600 30px Rubik, sans-serif', color: '#fff', textShadow: '0 2px 6px #000a' }}>
        {titre} · image {f}
      </div>
    </AbsoluteFill>
  );
};
