import React from 'react';
import { AbsoluteFill, useVideoConfig } from 'remotion';
import { Stage } from '../../kit/Stage';
import { VoxelWorld } from '../../kit/World';
import { Cam } from '../../kit/camera';
import { getMonde, TINT, SX, SZ, CX, DAM_ZC, DAM_BEND } from '../../castor/monde';
import { LOOK, reglerEau } from '../../castor/look';

// Vue de dessus du monde du test (barrage, lac, forêt) servant à fabriquer l'image satellite
// affichée sur l'écran du chercheur (public/blocs/barrage/ecran_satellite.png).
// Rendu : BarrageTestDecors avec --props='{"vue":"satellite"}' --width=2048 --height=2048 (voir le rapport).
//
// Repère de l'image : le haut de l'image = −Z (aval), la droite = +X ; le barrage est donc horizontal,
// le lac (amont, +Z) en dessous. L'image couvre SAT.taille blocs de côté, centrée sur SAT.centre.

export const SAT = {
  /** centre (x, z) du monde couvert par l'image */
  centre: [SX / 2, SZ / 2] as [number, number],
  /** côté (en blocs) couvert par l'image carrée */
  taille: 400,
  /** fichier dans public/ */
  fichier: 'blocs/barrage/ecran_satellite.png',
  /** centre visuel du barrage (x, z) dans le monde : là où l'écran finit son zoom */
  barrage: [CX, DAM_ZC + DAM_BEND * 0.45] as [number, number],
};

const FOV = 30;
/** Hauteur de caméra pour couvrir SAT.taille blocs avec un champ de FOV degrés (vue strictement verticale). */
const HAUT = SAT.taille / 2 / Math.tan((FOV * Math.PI) / 360);

export const VueSatellite: React.FC = () => {
  const { width, height } = useVideoConfig();
  const monde = getMonde();
  reglerEau();
  const cam: Cam = {
    pos: [SAT.centre[0], HAUT, SAT.centre[1]],
    target: [SAT.centre[0], 0, SAT.centre[1]],
    fov: FOV,
    up: [0, 0, -1],
    bokeh: 0,
  };
  // presque pas de brume (image « satellite » nette), heure un peu plus haute pour des ombres courtes
  const look = { ...LOOK, fogNear: 1600, fogFar: 5000, vignette: 0, bloom: 0.2 };
  return (
    <AbsoluteFill style={{ background: '#000' }}>
      <Stage width={width} height={height} cam={cam} look={look} shadowSize={230} shadowCenter={[SAT.centre[0], 24, SAT.centre[1]]}>
        <VoxelWorld grid={monde.grid} tint={TINT} />
      </Stage>
    </AbsoluteFill>
  );
};
