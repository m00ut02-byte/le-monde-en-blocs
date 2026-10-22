import React from 'react';
import { AbsoluteFill, useCurrentFrame } from 'remotion';
import { Stage } from '../../kit/Stage';
import { camKeys, Cam } from '../../kit/camera';
import { mixLook } from '../../kit/saisons';
import { SolVille, LOOKS_SOL, REPERES_SOL as R } from '../decors/SolVille';
import { SuitTour, EtatDeformation } from '../decors/deformation';

// Banc d'essai de la brique sol-ville (300 images) : la tour (pavé bouche-trou 40 × 400 × 40, moitié coupée z ≤ 0) s'enfonce
// et penche, la boue remonte ; elle se redresse ; les 5 pieux descendent un par un ; la fosse se vide, le radier se coule ;
// puis les lumières orage et coucher en plan large.

const seg = (f: number, a: number, b: number) => Math.max(0, Math.min(1, (f - a) / (b - a)));
const ease = (t: number) => t * t * (3 - 2 * t);

const PaveTour: React.FC<{ etat: EtatDeformation }> = ({ etat }) => (
  <SuitTour y={0} etat={etat}>
    <mesh position={[0, 200, -10]} castShadow receiveShadow>
      <boxGeometry args={[40, 400, 20]} />
      <meshStandardMaterial color="#a9a49a" roughness={0.8} />
    </mesh>
  </SuitTour>
);

export const GratteCielTestSol: React.FC = () => {
  const f = useCurrentFrame();
  const s1 = ease(seg(f, 5, 70));
  const s1b = ease(seg(f, 82, 100));
  const enfonce = s1 * (1 - s1b);
  const etat: EtatDeformation = { f, enfonce, penche: 4 * enfonce };
  const argileEcrasee = enfonce;
  const pieux = seg(f, 100, 190);
  const radier = seg(f, 192, 238);
  const look = f < 248 ? LOOKS_SOL.jour : f < 272 ? LOOKS_SOL.orage : LOOKS_SOL.coucher;
  const lookNom = f < 248 ? 'jour' : f < 272 ? 'orage' : 'coucher';
  const C = R.cameras;
  const cam: Cam = camKeys(f, [
    [0, C.coupe],
    [55, C.coupe],
    [62, C.surface],
    [84, C.surface],
    [96, C.pieux],
    [190, C.pieux],
    [200, C.coupe],
    [240, C.coupe],
    [246, C.ville],
    [270, C.ville],
    [272, C.recul],
  ]);
  const ombres = f < 60 ? R.ombres.coupe : f < 90 ? R.ombres.surface : f < 243 ? R.ombres.coupe : R.ombres.recul;
  return (
    <AbsoluteFill>
      <Stage width={1080} height={1920} cam={cam} look={f > 246 && f < 250 ? mixLook(LOOKS_SOL.jour, look, 0.5) : look} frame={f} shadowSize={ombres}>
        <SolVille f={f} pieux={pieux} radier={radier} argileEcrasee={argileEcrasee} look={lookNom} deformation={etat} />
        <PaveTour etat={etat} />
      </Stage>
    </AbsoluteFill>
  );
};
