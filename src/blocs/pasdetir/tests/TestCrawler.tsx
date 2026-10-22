import React from 'react';
import { AbsoluteFill, useCurrentFrame } from 'remotion';
import { Stage } from '../../kit/Stage';
import { camKeys, Cam } from '../../kit/camera';
import { Crawler, CRAWLER, Hangar, Chenillard, CoupeRoute, Pieton, REPERES_CRAWLER as R, LOOK_CRAWLER, camSuit } from '../decors/Crawler';

// Banc d'essai de la brique crawler (300 images) : 0-95 plan large, le hangar s'ouvre et le crawler sort (vitesse
// accélérée pour le test) ; 95-175 au ras du sol, vitesse réelle, le piéton double la chenille avant ; 175-300 coupe
// de la route : goudron, fente, galets, passage. Fusée et tour bouche-trou (cylindre, boîte) dans les children.

const seg = (f: number, a: number, b: number) => Math.max(0, Math.min(1, (f - a) / (b - a)));
const ease = (t: number) => t * t * (3 - 2 * t);

const BoucheTrou: React.FC = () => (
  <group>
    <mesh position={[0, 31, -10]} castShadow>
      <cylinderGeometry args={[3, 3, 62, 24]} />
      <meshStandardMaterial color="#c4c0b4" roughness={0.6} />
    </mesh>
    <mesh position={[0, 20, -10]}>
      <cylinderGeometry args={[3.05, 3.05, 3, 24]} />
      <meshStandardMaterial color="#c8742e" roughness={0.6} />
    </mesh>
    <mesh position={[13, 35, -10]} castShadow>
      <boxGeometry args={[8, 70, 8]} />
      <meshStandardMaterial color="#8e4a32" roughness={0.8} />
    </mesh>
  </group>
);

export const PasDeTirTestCrawler: React.FC = () => {
  const f = useCurrentFrame();
  const C = R.cameras;
  if (f >= 175) {
    const g = f - 175;
    const cam: Cam = C.coupeRoute;
    return (
      <AbsoluteFill>
        <Stage width={1080} height={1920} cam={cam} look={LOOK_CRAWLER} frame={f} shadowSize={20}>
          <CoupeRoute f={f} goudron={seg(g, 0, 18)} fend={seg(g, 20, 55)} galets={seg(g, 58, 100)} passe={seg(g, 102, 125)} />
        </Stage>
      </AbsoluteFill>
    );
  }
  // S10 : vitesse accélérée ×6 dans le plan large, réelle au ras du sol
  const large = f < 95;
  const zCrawler = large ? -78 + 0.6 * f : 0 + CRAWLER.vitesse * (f - 95);
  const avance = large ? 0.6 * f : CRAWLER.vitesse * (f - 95);
  const cam: Cam = large ? C.hangar : camSuit(C.pieton, 0);
  return (
    <AbsoluteFill>
      <Stage width={1080} height={1920} cam={cam} look={LOOK_CRAWLER} frame={f} shadowSize={large ? 200 : 40} shadowCenter={large ? [0, 0, -60] : [18, 0, 4]}>
        <Chenillard f={f} />
        <Hangar f={f} ouvre={ease(seg(f, 0, 45))} at={R.hangar} />
        <Crawler f={f} roule={large ? ease(seg(f, 30, 50)) : 1} avance={avance} at={[0, 0, zCrawler]}>
          <BoucheTrou />
        </Crawler>
        {large ? null : <Pieton f={f} debut={95} at={R.pietonDepart} tourne={30} />}
      </Stage>
    </AbsoluteFill>
  );
};
