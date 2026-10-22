import React from 'react';
import { AbsoluteFill, useCurrentFrame, getInputProps } from 'remotion';
import { Stage } from '../../kit/Stage';
import { Box } from '../../kit/rig';
import { Cam } from '../../kit/camera';
import { Prairie, Ile, Tunnel, LOOK_PRAIRIE, LOOK_ILE, LOOK_TUNNEL, REPERES_DECORS as RD } from '../decors/index';

// Banc d'essai des décors de la vidéo 6 : 9 vues de 30 images (prairie S01 et S05, tunnel à 6 profondeurs, île S09),
// puis l'île encore. Le voyageur est un pavé orange de 1,9 ; la pelleteuse un pavé jaune.
// Exploration : --props='{"vue":3,"cam":{"pos":[…],"target":[…],"fov":40}}'

const PROFONDEURS = [0.04, 0.17, 0.33, 0.5, 0.72, 0.965];
const W = 1080, H = 1920;
const Voyageur: React.FC<{ at: [number, number, number] }> = ({ at }) => <Box size={[0.6, 1.9, 0.4]} at={[at[0], at[1] + 0.95, at[2]]} color="#ff7a1a" />;

export const TunnelTestDecors: React.FC = () => {
  const f = useCurrentFrame();
  const p = getInputProps() as { vue?: number; cam?: Cam };
  const vue = p.vue ?? Math.min(8, Math.floor(f / 30));
  const u = (f % 30) / 30;
  let cam: Cam, scene: React.ReactNode, look;
  if (vue < 2) {
    cam = vue === 0 ? RD.cameras.s01 : RD.cameras.s05;
    look = LOOK_PRAIRIE;
    scene = (
      <>
        <Prairie f={f} />
        <Voyageur at={vue === 0 ? RD.voyageur.at : [0, 0, 2.2 + 3 * (1 - u)]} />
        <Box size={[2.6, 2.3, 3.4]} at={[RD.pelleteuse.at[0], 1.15, RD.pelleteuse.at[2]]} color="#f2b21c" />
      </>
    );
  } else if (vue < 8) {
    const pr = PROFONDEURS[vue - 2];
    cam = vue === 5 ? RD.cameras.s07 : vue === 7 ? RD.cameras.s08Fin : vue > 5 ? RD.cameras.s08 : RD.cameras.s06;
    look = LOOK_TUNNEL(pr);
    const sens = pr <= 0.5 ? 1 : -1;
    scene = (
      <>
        <Tunnel profondeur={pr} defile={sens * f * (vue === 5 ? 0.02 : 0.9)} f={f} vitesse={vue === 5 ? 0 : vue === 7 ? 0.25 : 0.9} />
        <Voyageur at={[0, -0.95, 0]} />
      </>
    );
  } else {
    cam = RD.cameras.s09;
    look = LOOK_ILE;
    scene = (
      <>
        <Ile f={f} />
        <Voyageur at={[0, -0.9, 1.15]} />
      </>
    );
  }
  cam = p.cam ?? cam;
  return (
    <AbsoluteFill style={{ background: '#000' }}>
      <Stage width={W} height={H} cam={cam} look={look} frame={f}>
        {scene}
      </Stage>
    </AbsoluteFill>
  );
};
