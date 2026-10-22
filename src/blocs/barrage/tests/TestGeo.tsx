import React from 'react';
import { AbsoluteFill, useCurrentFrame } from 'remotion';
import { Stage } from '../../kit/Stage';
import { Cam, camKeys } from '../../kit/camera';
import { BARRAGE_LAT, BARRAGE_LON, Etoiles, Globe, latLonVersLocal, latLonVersMonde, normaleGlobe, rotationPourVoir } from '../../geo/Globe';
import { Repere } from '../../geo/Repere';
import { LOOK_ESPACE, LOOK_MAQUETTE } from '../../geo/looks';
import { canadaVersMonde, CarteCanada } from '../../geo/CarteCanada';
import { E, kf } from '../../../anim/motion';

// Test des briques « géo » (10 s) : 0-5 s la Terre qui tourne avec le repère du barrage.

const W = 1080, H = 1920;

const PlanGlobe: React.FC<{ f: number; vue?: [number, number, number?] }> = ({ f, vue }) => {
  const rot = vue ? rotationPourVoir(vue[1]) : rotationPourVoir(BARRAGE_LON) + kf(f, [[0, -1.1], [150, 0.08, E.out]]);
  const d = vue?.[2] ?? kf(f, [[0, 360], [150, 300, E.inOut]]);
  const cam: Cam = { pos: latLonVersLocal(vue ? vue[0] : 30, 0, d), target: [0, 6, 0], fov: 34 };
  const at = latLonVersMonde(BARRAGE_LAT, BARRAGE_LON, rot, 1.2);
  return (
    <Stage width={W} height={H} cam={cam} look={LOOK_ESPACE} shadowCenter={[0, 0, 0]} shadowSize={80}>
      <Etoiles f={f} centre={cam.pos} />
      <Globe f={f} rotation={rot} />
      <Repere at={at} f={f} normale={normaleGlobe(BARRAGE_LAT, BARRAGE_LON, rot)} taille={1.3} debut={40} />
    </Stage>
  );
};

const PlanCarte: React.FC<{ f: number; camDebug?: Cam }> = ({ f, camDebug }) => {
  const barrage = canadaVersMonde(BARRAGE_LAT, BARRAGE_LON);
  const vue: Cam = { pos: [-150, 300, 330], target: [8, 0, -8], fov: 40, bokeh: 2 };
  const pres: Cam = { pos: [barrage[0] + 46, barrage[1] + 44, barrage[2] + 20], target: [barrage[0] - 3, barrage[1] + 1, barrage[2] - 1], fov: 34, bokeh: 1.5 };
  const cam = camDebug ?? camKeys(f, [[0, vue], [25, vue], [140, pres, E.inOut]]);
  return (
    <Stage width={W} height={H} cam={cam} look={LOOK_MAQUETTE}>
      <CarteCanada f={f} surligne="alberta" surligneDebut={14} surligneFin={62} parc={kf(f, [[70, 0], [82, 1]])} />
      <Repere at={barrage} f={f} taille={1.6} debut={95} hauteurAnneaux={1.3} />
    </Stage>
  );
};

/** Débogage (via --props) : `vue` = [lat, lon, distance?] du point du globe face à la caméra ; `camCarte` = caméra imposée sur la maquette. */
export const BarrageTestGeo: React.FC<{ vue?: [number, number, number?]; camCarte?: Cam }> = ({ vue, camCarte }) => {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill style={{ background: '#000' }}>
      {f < 150 ? <PlanGlobe f={f} vue={vue} /> : <PlanCarte f={f - 150} camDebug={camCarte} />}
    </AbsoluteFill>
  );
};
