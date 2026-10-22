import React from 'react';
import { AbsoluteFill, useCurrentFrame } from 'remotion';
import { Stage } from '../../kit/Stage';
import { Cam, mixCam } from '../../kit/camera';
import { Chaloupe } from '../decors/Chaloupe';
import { Glacon, Iceberg, LOOK_MER_AUBE, LOOK_MER_NUIT, LOOK_MER_TEMPETE, Mer, NavireLointain, REPERES_MER as RM, TroisMats } from '../decors/Mer';

// Banc d'essai de la brique « mer » (300 images, 5 tableaux de 60) :
//   0-59 nuit (S01, lent zoom sur la chaloupe) · 60-119 S02 trois-mâts + iceberg + glaçon, choc · 120-179 le trois-mâts
//   coule (S03) · 180-239 tempête et pluie (S04) · 240-299 aube, le navire lointain approche (S09).
// Props : `cam` pour explorer, `decalage` pour rendre un tableau à une autre image.

const lisse = (x: number) => Math.max(0, Math.min(1, x));
export const ChaloupeTestMer: React.FC<{ cam?: Cam; decalage?: number }> = ({ cam, decalage = 0 }) => {
  const f = useCurrentFrame() + decalage;
  const k = Math.floor(f / 60) % 5, u = (f % 60) / 59;
  const C = RM.cameras;
  if (k === 0 || k === 3) {
    const tempete = k === 3;
    const c = cam ?? (tempete ? { ...mixCam(C.s01, C.s01Fin, 0.6), pos: [-4.6, 4.2, 7.4] as Cam['pos'], fov: 48 } : mixCam(C.s01, C.s01Fin, u));
    return (
      <AbsoluteFill>
        <Stage width={1080} height={1920} cam={c} look={tempete ? LOOK_MER_TEMPETE : LOOK_MER_NUIT} frame={f} shadowSize={14}>
          <Mer f={f} look={tempete ? 'tempete' : 'nuit'} pluie={tempete ? 1 : 0} centre={[0, 0]} />
          <Chaloupe f={f} force={tempete ? 1 : 0.55} charge={1} />
        </Stage>
      </AbsoluteFill>
    );
  }
  if (k === 1 || k === 2) {
    const s03 = k === 2;
    const c = cam ?? (s03 ? C.s03 : C.s02);
    const T = RM.troisMats;
    return (
      <AbsoluteFill>
        <Stage width={1080} height={1920} cam={c} look={LOOK_MER_NUIT} frame={f} shadowSize={70} shadowCenter={[T.at[0], 10, T.at[2]]}>
          <Mer f={f} look="nuit" centre={[c.target[0] * 0.5, c.target[2] * 0.5]} />
          <TroisMats f={f} at={T.at} lacet={T.lacet} coule={s03 ? u : 0} choc={s03 ? 1 : lisse((u - 0.35) / 0.6)} />
          <Iceberg at={RM.iceberg.at} lacet={RM.iceberg.lacet} />
          {s03 ? null : <Glacon at={RM.glacon.at} f={f} />}
        </Stage>
      </AbsoluteFill>
    );
  }
  const c = cam ?? C.s09;
  return (
    <AbsoluteFill>
      <Stage width={1080} height={1920} cam={c} look={LOOK_MER_AUBE} frame={f} shadowSize={14}>
        <Mer f={f} look="aube" centre={[0, 0]} />
        <Chaloupe f={f} force={0.12} charge={0.6} lisere={0.3} />
        <NavireLointain f={f} approche={u} azimut={RM.navire.azimut} loin={RM.navire.loin} pres={RM.navire.pres} />
      </Stage>
    </AbsoluteFill>
  );
};
