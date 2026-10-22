import React from 'react';
import { AbsoluteFill, getInputProps, useCurrentFrame } from 'remotion';
import { Stage, Look } from '../../kit/Stage';
import { Box } from '../../kit/rig';
import { Cam, V3 } from '../../kit/camera';
import { Ouest, Boutique, REPERES_OUEST as RO, LOOK_SEPIA_COUCHANT, LOOK_GRANGE, LOOK_BOUTIQUE, FILTRE_SEPIA } from '../decors/index';
import { Cercueil, CERCUEIL, TrainVapeur, Charrette, TRAIN } from '../objets/index';

// Banc d'essai de l'agent « ouest » : 10 vues de 30 images (caméras conseillées S04 à S08, puis le cercueil debout et
// couché qui s'ouvre). Elmer, le croque-mort et les forains sont des pavés de 1,9 (les vrais sont faits ailleurs).
// Exploration : --props='{"vue":3,"cam":{"pos":[…],"target":[…],"fov":40}}'

const W = 1080, H = 1920;
const Pave: React.FC<{ at: V3; c?: string }> = ({ at, c = '#c87a3a' }) => <Box size={[0.6, 1.9, 0.4]} at={[at[0], at[1] + 0.95, at[2]]} color={c} />;

export const McCurdyTestOuest: React.FC = () => {
  const f = useCurrentFrame();
  const p = getInputProps() as { vue?: number; cam?: Cam };
  const vue = p.vue ?? Math.min(9, Math.floor(f / 30));
  const u = (f % 30) / 29;
  const C = RO.cameras;
  let cam: Cam, look: Look, scene: React.ReactNode;
  const ouest = (extra: React.ReactNode, props: Partial<React.ComponentProps<typeof Ouest>> = {}) => (
    <>
      <Ouest f={f} {...props} />
      {extra}
    </>
  );
  if (vue <= 2) {
    cam = vue === 0 ? C.s04Large : vue === 1 ? C.s04 : C.s05Wagon;
    look = LOOK_SEPIA_COUCHANT;
    const e = RO.elmer;
    const at: V3 = vue === 1 ? (u < 0.6 ? [e.depart[0] + (e.devantPorte[0] - e.depart[0]) * (u / 0.6), 0, e.depart[2] + (e.devantPorte[2] - e.depart[2]) * (u / 0.6)] : [0, TRAIN.plancher * ((u - 0.6) / 0.4), 2.6 - 1.9 * ((u - 0.6) / 0.4)]) : vue === 2 ? RO.elmer.ressortie : e.depart;
    scene = ouest(
      <>
        <TrainVapeur f={f} porte={vue === 2 ? 1 : Math.min(1, u * 2)} />
        <Pave at={at} />
      </>,
    );
  } else if (vue <= 4) {
    cam = vue === 3 ? C.s05Grange : C.s05Loin;
    look = LOOK_GRANGE;
    const g = RO.grange;
    scene = ouest(
      <>{g.sherifs.map((s, i) => <Pave key={i} at={s} c="#3a3330" />)}</>,
      vue === 4 ? { eclair: Math.max(0, 1 - Math.abs(u - 0.3) * 6), envol: Math.max(0, (u - 0.3) * 1.4) } : {},
    );
  } else if (vue <= 7) {
    cam = vue === 5 ? C.s06 : vue === 6 ? C.s06Coin : C.s07;
    look = LOOK_BOUTIQUE;
    const B = RO.boutique;
    scene = (
      <>
        <Boutique f={f} />
        <Pave at={B.piedsElmer} c="#8a5a3a" />
        <Pave at={vue === 7 ? B.croqueMortS07.at : B.croqueMort.at} c="#2a2a30" />
        {vue === 7 ? B.file.map((q, i) => <Pave key={i} at={q} c={i % 2 ? '#c8b89a' : '#7a6a8a'} />) : null}
      </>
    );
  } else if (vue === 8) {
    cam = C.s08;
    look = LOOK_SEPIA_COUCHANT;
    const F = RO.facade;
    const roule = Math.max(0, u - 0.4) * 10;
    scene = ouest(
      <>
        <Charrette at={F.charrette.at} yaw={F.charrette.yaw} roule={roule} f={f} mule={{ action: roule > 0 ? 'marche' : 'repos', f }} charge={<Cercueil yaw={90} f={f} balance={roule > 0 ? 1 : 0} />} />
        <Pave at={F.croqueMort} c="#2a2a30" />
        {F.forains.map((q, i) => <Pave key={i} at={[q[0] + roule, 0, q[2]]} c="#b04040" />)}
      </>,
    );
  } else {
    cam = { pos: [-8.2, 1.6, 9.6], target: [-10, 1.0, 6], fov: 44 };
    look = LOOK_SEPIA_COUCHANT;
    scene = ouest(
      <>
        <Cercueil debout at={[-11, 0, 6]} ouvert={u} f={f} />
        <Pave at={[-11 + CERCUEIL.piedsDebout[0], CERCUEIL.piedsDebout[1], 6 + CERCUEIL.piedsDebout[2]]} c="#8a5a3a" />
        <Cercueil at={[-9, 0, 6]} ouvert={u} f={f} />
      </>,
      { herbes: false },
    );
  }
  cam = p.cam ?? cam;
  return (
    <AbsoluteFill style={{ background: '#000', filter: FILTRE_SEPIA }}>
      <Stage width={W} height={H} cam={cam} look={look} frame={f} {...RO.ombres(cam)}>
        {scene}
      </Stage>
    </AbsoluteFill>
  );
};
