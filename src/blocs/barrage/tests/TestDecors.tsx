import React from 'react';
import { AbsoluteFill, Sequence, useCurrentFrame } from 'remotion';
import { Stage } from '../../kit/Stage';
import { Cam, camKeys } from '../../kit/camera';
import { E, kf } from '../../../anim/motion';
import { VueSatellite } from '../decors/satellite';
import { Bureau2007, CAMS_BUREAU, LOOK_BUREAU, OMBRES_BUREAU, PlanBureau, TemoinChercheur } from '../decors/Bureau2007';
import { CoupeHutte, lookCoupe, OMBRES_COUPE } from '../decors/CoupeHutte';
import { CAMS_COUPE, nageAt, PlanCoupe, PLACES_CHAMBRE } from '../decors/coupe';

// Composition de test des décors spéciaux (BarrageTestDecors, 10 s) :
//  0-5 s : le bureau de 2007 (pavé témoin à la place du chercheur), l'écran zoome de la région au barrage ;
//  5-10 s : la coupe de la hutte, de l'automne à l'hiver.
// Props de vérification : vue = 'satellite' (fabrique ecran_satellite.png), 'large' | 'epaule' | 'visage' | 'ecran'
// (caméra fixe du bureau), 'coupe:large' | 'coupe:chambre' | 'coupe:tunnel' (caméra fixe de la coupe).

const MI = 150;

const TestBureau: React.FC<{ plan?: PlanBureau }> = ({ plan }) => {
  const f = useCurrentFrame();
  const C = CAMS_BUREAU;
  const cam: Cam = plan
    ? C[plan]
    : camKeys(f, [
        [0, C.large],
        [44, { ...C.large, pos: [C.large.pos[0] - 0.25, C.large.pos[1] - 0.05, C.large.pos[2] - 0.3] }, E.inOut],
        [45, C.epaule],
        [100, { ...C.epaule, pos: [C.epaule.pos[0] - 0.08, C.epaule.pos[1] - 0.1, C.epaule.pos[2] - 0.2] }, E.inOut],
        [101, C.visage],
        [149, { ...C.visage, pos: [C.visage.pos[0] - 0.04, C.visage.pos[1], C.visage.pos[2] + 0.08] }, E.inOut],
      ]);
  const zoom = kf(f, [[8, 0], [128, 1, E.inOut]]);
  const repere = kf(f, [[118, 0], [140, 1, E.out]]);
  const curseur: [number, number] = [Math.round(kf(f, [[0, 520], [60, 410], [128, 398, E.inOut]])), Math.round(kf(f, [[0, 380], [60, 280], [128, 262, E.inOut]]))];
  return (
    <AbsoluteFill style={{ background: '#000' }}>
      <Stage width={1080} height={1920} cam={cam} look={LOOK_BUREAU} {...OMBRES_BUREAU}>
        <Bureau2007 f={f} zoomEcran={zoom} repere={repere} curseur={curseur} />
        <TemoinChercheur />
      </Stage>
    </AbsoluteFill>
  );
};

const TestCoupe: React.FC<{ plan?: PlanCoupe }> = ({ plan }) => {
  const f = useCurrentFrame();
  const C = CAMS_COUPE.large;
  const cam: Cam = plan
    ? CAMS_COUPE[plan]
    : { ...C, pos: [C.pos[0] - 1.5 + f * 0.02, C.pos[1] + 0.6 - f * 0.008, C.pos[2] + 3 - f * 0.04] };
  const hiver = kf(f, [[20, 0], [130, 1, E.inOut]]);
  return (
    <AbsoluteFill style={{ background: '#000' }}>
      <Stage width={1080} height={1920} cam={cam} look={lookCoupe(hiver)} {...OMBRES_COUPE}>
        <CoupeHutte f={f} saison="automne" transitionHiver={hiver} />
        <TemoinsCastors f={f} />
      </Stage>
    </AbsoluteFill>
  );
};

/** Pavés témoins à la taille d'un castor (≈ 1,2 × 0,75 × 0,7) : 3 dans la chambre, 1 qui suit le chemin de nage. */
const TemoinsCastors: React.FC<{ f: number }> = ({ f }) => {
  const n = nageAt(((f % 120) + 0.0) / 120);
  const corps = (k: string, at: [number, number, number], yaw: number, tangage = 0) => (
    <group key={k} position={at} rotation={[(tangage * Math.PI) / 180, (yaw * Math.PI) / 180, 0, 'YXZ']}>
      <mesh position={[0, 0.36, 0]} castShadow>
        <boxGeometry args={[0.7, 0.72, 1.2]} />
        <meshStandardMaterial color="#9a5a2a" roughness={0.8} />
      </mesh>
      <mesh position={[0, 0.5, 0.62]} castShadow>
        <boxGeometry args={[0.5, 0.45, 0.3]} />
        <meshStandardMaterial color="#e8a03a" roughness={0.8} />
      </mesh>
    </group>
  );
  return (
    <group>
      {PLACES_CHAMBRE.map((p, i) => corps(`c${i}`, p.at, p.yaw))}
      {corps('nage', [n.pos[0], n.pos[1] - 0.36, n.pos[2]], n.yaw, n.tangage)}
    </group>
  );
};

export const BarrageTestDecors: React.FC<{ vue?: string }> = ({ vue }) => {
  if (vue === 'satellite') return <VueSatellite />;
  if (vue && vue in CAMS_BUREAU) return <TestBureau plan={vue as PlanBureau} />;
  if (vue?.startsWith('coupe:')) return <TestCoupe plan={vue.slice(6) as PlanCoupe} />;
  return (
    <AbsoluteFill style={{ background: '#000' }}>
      <Sequence durationInFrames={MI}>
        <TestBureau />
      </Sequence>
      <Sequence from={MI} durationInFrames={MI}>
        <TestCoupe />
      </Sequence>
    </AbsoluteFill>
  );
};
