import React from 'react';
import { AbsoluteFill } from 'remotion';
import { Stage } from '../../../kit/Stage';
import type { Cam, V3 } from '../../../kit/camera';
import { camKeys, project } from '../../../kit/camera';
import { E } from '../../../../anim/motion';
import { COUPE, CoupeCourant, LOOK_COUPE } from '../../decors/index';
import { H, SHOTS, W, motDe } from '../../timing';
import { LumiereChaude, lisse } from './commun';

// S13 — L13 « Et le plus fou : le labyrinthe n'est pas qu'un décor, il calme le courant autour des œufs. »
// Coupe légère du sable (CoupeCourant, vue de côté) : le courant s'installe (traits rapides au-dessus, lents qui
// s'enroulent dans les sillons) ; sur « calme », la caméra se rapproche des œufs immobiles au fond du sillon central,
// un halo doré les désigne. La tranche de sable (olive sous l'eau) est réchauffée par une lumière chaude et un voile sable.

const S = SHOTS.S13;
export const S13_CALME = motDe('L13', 'calme');
/** le courant s'installe sur les premiers mots */
export const S13_COURANT = S.from + 4;

const CAM_A: Cam = COUPE.camera;
const CAM_B: Cam = { pos: [0, 1.0, 21], target: [0, 0.15, 0], fov: 30 };
const camS13 = (f: number): Cam => camKeys(f, [[S.from, CAM_A], [S13_CALME - 6, { ...CAM_A, pos: [0, 1.75, 41] }, E.inOut], [S13_CALME + 30, CAM_B, E.inOut]]);

const OEUFS: V3 = [COUPE.oeufs[0], COUPE.oeufs[1] + 0.15, COUPE.oeufs[2]];

export const PlanS13: React.FC<{ f: number }> = ({ f }) => {
  const c = camS13(f);
  const courant = lisse(S13_COURANT, S13_COURANT + 26, f);
  const halo = lisse(S13_CALME - 2, S13_CALME + 10, f);
  const p = project(c, OEUFS, W, H);
  // haut de la tranche (sous les crêtes) : le voile sable commence un peu au-dessous du fond des sillons
  const yTranche = project(c, [0, COUPE.oeufs[1] - 0.2, COUPE.face], W, H).y;
  const pulse = 1 + 0.08 * Math.sin((f - S13_CALME) * 0.22);
  return (
    <AbsoluteFill style={{ background: '#2a7f88' }}>
      <Stage width={W} height={H} cam={c} look={LOOK_COUPE} frame={f} shadowSize={COUPE.ombre}>
        <CoupeCourant f={f} courant={courant} />
        <LumiereChaude depuis={[c.pos[0] + 6, c.pos[1] + 8, c.pos[2]]} vers={[0, -1, 0]} intensite={1.1} couleur="#ffc890" />
        <pointLight position={[OEUFS[0], OEUFS[1] + 0.6, OEUFS[2] + 0.8]} color="#ffcf6a" intensity={3 * halo} distance={4} decay={2} />
      </Stage>
      {/* voile sable sur la tranche : rend au sable sa couleur chaude (mode « couleur » : la lumière reste celle de la 3D) */}
      <AbsoluteFill
        style={{
          background: `linear-gradient(to bottom, rgba(222,184,128,0) ${yTranche - 40}px, rgba(222,184,128,0.75) ${yTranche + 140}px, rgba(200,160,105,0.8) 1920px)`,
          mixBlendMode: 'color',
          pointerEvents: 'none',
        }}
      />
      <AbsoluteFill
        style={{
          background: `linear-gradient(to bottom, rgba(255,214,150,0) ${yTranche}px, rgba(255,214,150,0.18) ${yTranche + 300}px, rgba(120,80,40,0.25) 1920px)`,
          mixBlendMode: 'soft-light',
          pointerEvents: 'none',
        }}
      />
      {/* strates de sédiment : la tranche n'est jamais un aplat */}
      <AbsoluteFill
        style={{
          top: yTranche + 120,
          background: 'repeating-linear-gradient(to bottom, rgba(90,60,30,0.0) 0px, rgba(90,60,30,0.0) 70px, rgba(90,60,30,0.35) 92px, rgba(255,235,200,0.25) 108px, rgba(90,60,30,0.0) 130px)',
          mixBlendMode: 'soft-light',
          pointerEvents: 'none',
        }}
      />
      {/* mise en avant des œufs immobiles : le reste s'assombrit doucement, halo doré et anneau qui respire */}
      {halo > 0 ? (
        <AbsoluteFill style={{ pointerEvents: 'none' }}>
          <AbsoluteFill style={{ background: `radial-gradient(circle at ${p.x}px ${p.y}px, rgba(10,40,50,0) 160px, rgba(10,40,50,0.38) 620px)`, opacity: halo }} />
          <div
            style={{
              position: 'absolute',
              left: p.x - 200 * pulse,
              top: p.y - 200 * pulse,
              width: 400 * pulse,
              height: 400 * pulse,
              borderRadius: '50%',
              background: 'radial-gradient(circle, rgba(255,220,120,0.75) 0%, rgba(255,200,90,0.35) 30%, rgba(255,180,70,0) 62%)',
              mixBlendMode: 'screen',
              opacity: halo,
            }}
          />
          <div
            style={{
              position: 'absolute',
              left: p.x - 95 * pulse,
              top: p.y - 95 * pulse,
              width: 190 * pulse,
              height: 190 * pulse,
              borderRadius: '50%',
              border: '8px dashed rgba(255,214,90,0.95)',
              boxShadow: '0 0 18px rgba(255,200,80,0.8)',
              transform: `rotate(${(f - S13_CALME) * 1.5}deg)`,
              opacity: halo,
            }}
          />
        </AbsoluteFill>
      ) : null}
    </AbsoluteFill>
  );
};
