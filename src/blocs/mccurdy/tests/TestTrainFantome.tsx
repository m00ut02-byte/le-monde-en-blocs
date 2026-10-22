import React from 'react';
import { AbsoluteFill, useCurrentFrame } from 'remotion';
import { Stage } from '../../kit/Stage';
import { camKeys } from '../../kit/camera';
import { Box, Joint } from '../../kit/rig';
import { Cinema, LOOK_CINEMA, LOOK_TRAIN, REPERES_CINEMA as RC, REPERES_TRAIN as RT, TrainFantome, coinsEcran } from '../decors/index';

// Banc d'essai du train fantôme et du cinéma : caméras conseillées de S01 (0-89), S02 (90-164), S03 (165-224), S13 (225-299).
// Elmer = pavé orange de 1,9 (bouche-trou), technicien = pavé bleu, spectateurs = têtes grises.

const W = 1080, H = 1920;

const Bouchon: React.FC<{ f: number; sansBras?: boolean }> = ({ f, sansBras }) => {
  const angle = 3 * Math.sin(f * 0.09);
  const P = RT.potence;
  const dy = P.attache[1] - P.piedsElmer[1];
  return (
    <>
      {/* Elmer suspendu (pivot à l'attache) */}
      <Joint at={P.attache} rot={[angle, 0, 0]}>
        <Box size={[0.62, 1.9, 0.34]} at={[0, -dy + 0.95, 0]} color="#ff7a1a" />
        <Box size={[0.42, 0.42, 0.42]} at={[0, -dy + 1.68, 0.02]} color="#ff8c2e" />
        {sansBras ? null : <Box size={[0.16, 0.75, 0.16]} at={[-0.4, -dy + 1.1, 0]} color="#ff7a1a" />}
      </Joint>
      {/* le technicien */}
      <Joint at={RT.technicien.at} rot={[0, RT.technicien.lacet, 0]}>
        <Box size={[0.5, 1.85, 0.3]} at={[0, 0.925, 0]} color="#3d6fd6" />
        {sansBras ? <Box size={[0.16, 0.75, 0.16]} at={[0.08, 1.25, 0.35]} color="#ff7a1a" /> : null}
      </Joint>
    </>
  );
};

export const McCurdyTestTrainFantome: React.FC = () => {
  const f = useCurrentFrame();
  if (f >= 225) {
    const c = camKeys(f, [[225, RC.cameras.s13], [299, RC.cameras.s13Fin]]);
    const e = coinsEcran(c, W, H);
    const hA = e.hauteur * 0.94, wA = hA * 0.68;
    return (
      <AbsoluteFill style={{ background: '#000' }}>
        <Stage width={W} height={H} cam={c} look={LOOK_CINEMA} frame={f}>
          <Cinema f={f} />
          {RC.fauteuils.filter((s) => (s.rang + s.place) % 3 !== 0 && s.rang < 6).map((s, i) => (
            <Box key={i} size={[0.36, 0.42, 0.36]} at={[s.assise[0], s.assise[1] + 0.85, s.assise[2] + 0.05]} color="#c9a07a" />
          ))}
        </Stage>
        {/* affiche bouche-trou posée par projection sur l'écran */}
        <div style={{ position: 'absolute', left: e.centre[0] - wA / 2, top: e.centre[1] - hA / 2, width: wA, height: hA, background: '#5a0f1a', border: '4px solid #ffcf3a', boxSizing: 'border-box', opacity: 0.85 }} />
      </AbsoluteFill>
    );
  }
  let c;
  if (f < 90) c = camKeys(f, [[0, RT.cameras.s01], [89, RT.cameras.s01Fin]]);
  else if (f < 165) c = camKeys(f, [[90, RT.cameras.s02], [164, { ...RT.cameras.s02, pos: [0.15, 1.6, 1.25] }]]);
  else if (f < 195) c = camKeys(f, [[165, RT.cameras.s03], [194, { ...RT.cameras.s03, fov: 33 }]]);
  else c = camKeys(f, [[195, RT.cameras.s03Visage], [224, RT.cameras.s03VisageFin]]);
  return (
    <AbsoluteFill style={{ background: '#000' }}>
      <Stage width={W} height={H} cam={c} look={LOOK_TRAIN} frame={f}>
        <TrainFantome f={f} angleCorde={3 * Math.sin(f * 0.09)} />
        <Bouchon f={f} sansBras={f >= 165} />
      </Stage>
    </AbsoluteFill>
  );
};
