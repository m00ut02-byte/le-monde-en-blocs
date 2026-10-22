import React from 'react';
import { useCurrentFrame, useVideoConfig } from 'remotion';
import { Stage } from '../../kit/Stage';
import { VoxelWorld } from '../../kit/World';
import { B, Grid } from '../../kit/voxel';
import { mixCam } from '../../kit/camera';
import type { Cam } from '../../kit/camera';
import { lisse } from '../../pont/objets/outils';
import { UsineGlace, CAM_USINE, LOOK_USINE, SolDesert } from '../objets/UsineGlace';
import { PainGlace } from '../objets/glace/PainGlace';
import { AirChaud, Etincelles, Explosion, Thermometre } from '../objets/Effets';

// Banc d'essai de la brique « objets » de la vidéo 10 (300 images) :
// 0-119 usine à glace (S11) sous l'air chaud · 120-179 pain de glace en gros plan · 180-269 tir de dynamite
// contre une paroi · 270-299 étincelles sur le béton + thermomètre qui monte au rouge.

// paroi de roche pour l'explosion (une seule instance)
let paroi: Grid | null = null;
function grilleParoi(): Grid {
  if (paroi) return paroi;
  const g = new Grid(40, 24, 12);
  for (let y = 0; y < 24; y++) for (let z = 0; z < 12; z++) for (let x = 0; x < 40; x++) {
    const front = 5 + Math.floor(1.5 * Math.sin(x * 0.7 + y * 0.4) + Math.sin(y * 1.3));
    if (z < front) g.set(x, y, z, (x + y * 3) % 7 === 0 ? B.eclats : B.roche);
  }
  return (paroi = g);
}
const beton = (() => {
  const g = new Grid(16, 10, 2);
  g.fill(0, 0, 0, 15, 9, 1, B.calcaireClair);
  return g;
})();

export const HooverTestObjets: React.FC = () => {
  const f = useCurrentFrame();
  const { width: W, height: H } = useVideoConfig();
  if (f < 120) {
    const cam = mixCam(CAM_USINE.s11, CAM_USINE.s11Fin, lisse(f / 119));
    return (
      <AirChaud f={f} force={0.7} zone={{ x: 0, y: 1150, largeur: W, hauteur: 600 }}>
        <Stage width={W} height={H} cam={cam} look={LOOK_USINE} frame={f} shadowSize={22} shadowCenter={[1, 0, 6]}>
          <UsineGlace f={f} debit={1} />
        </Stage>
      </AirChaud>
    );
  }
  if (f < 180) {
    const g = f - 120;
    const a = -30 + g * 0.6;
    const cam: Cam = { pos: [Math.sin((a * Math.PI) / 180) * 2.4, 1.3, Math.cos((a * Math.PI) / 180) * 2.4], target: [0, 0.75, 0], fov: 34, bokeh: 1.5 };
    return (
      <Stage width={W} height={H} cam={cam} look={LOOK_USINE} frame={f} shadowSize={3} shadowCenter={[0, 0.6, 0]}>
        <SolDesert />
        <mesh position={[0, 0.3, 0]} scale={[1.2, 0.6, 1.6]} castShadow receiveShadow>
          <boxGeometry />
          <meshStandardMaterial color="#8a7254" roughness={0.9} />
        </mesh>
        <PainGlace f={f} position={[0, 0.74, 0.1]} rotation={[0, 12, 0]} gouttes sol={0} />
        <PainGlace f={f} position={[0.1, 0.6 + 0.6 + 0.55 - 0.3, -0.45]} rotation={[0, 90, 0]} debout gouttes sol={0} graine={4} />
      </Stage>
    );
  }
  if (f < 270) {
    const g = f - 180;
    const cam: Cam = { pos: [-14, 6, 26], target: [2, 7, 2], fov: 42 };
    return (
      <Stage width={W} height={H} cam={cam} look={LOOK_USINE} frame={f} shadowSize={20} shadowCenter={[0, 4, 6]}>
        <SolDesert />
        <VoxelWorld grid={grilleParoi()} position={[-20, 0, -8]} />
        <Explosion t={(g - 8) / 90} position={[0, 9, -2.5]} normale={[0, 0.25, 1]} echelle={1.2} sol={0} />
      </Stage>
    );
  }
  const g = f - 270;
  const cam: Cam = { pos: [0, 4, 10], target: [0, 4, 0], fov: 40 };
  return (
    <AirChaud f={f} force={1} zone={{ x: 0, y: 900, largeur: W, hauteur: 1000 }}>
      <Stage width={W} height={H} cam={cam} look={LOOK_USINE} frame={f} shadowSize={8} shadowCenter={[0, 4, 0]}>
        <SolDesert />
        <VoxelWorld grid={beton} position={[-8, 0, -1.2]} />
        <Etincelles f={f} centre={[0, 5, 0.85]} etendue={[5, 4, 0.02]} n={14} taille={0.5} />
        <Thermometre f={f} u={0.2 + (0.55 * g) / 29} position={[0.9, 1.0, 1.6]} echelle={0.9} />
      </Stage>
    </AirChaud>
  );
};

