import React from 'react';
import { AbsoluteFill, useCurrentFrame } from 'remotion';
import { Stage } from '../../kit/Stage';
import { camKeys } from '../../kit/camera';
import { E } from '../../../anim/motion';
import {
  ChampPyramides, FluxTerre, VueOrbite, REPERES_ECHELLE as RE, camOrbite, lookOrbite, ombresOrbite, LOOK_CHAMP, ombresChamp, nombreVagues,
} from '../decors/Echelle';

// Banc d'essai de la brique « échelle » (300 images) :
//   0-89    S02 début : la Terre entière qui tourne, le Brésil arrive, plongée jusqu'à 150 m ;
//   90-209  S08 : la terre des buttes s'envole vers la pyramide héros, puis 4 000 pyramides en vagues ;
//   210-299 S09 : dézoom de 60 m à 12 000 km (la Terre s'arrondit), la Grande-Bretagne se pose à la même échelle.
// Props facultatives pour des images fixes : { altitude, contour } (VueOrbite seule) ou { vue08: 'recul' | 'fin' } (4 000 pyramides).

const W = 1080, H = 1920;
const borne = (x: number) => Math.min(1, Math.max(0, x));
const logLerp = (a: number, b: number, u: number) => a * Math.pow(b / a, u);

export const TermitesTestEchelle: React.FC<{ altitude?: number; contour?: number; vue08?: 'recul' | 'fin' }> = ({ altitude, contour, vue08 }) => {
  const f = useCurrentFrame();
  const A = RE.altitudes;
  if (vue08) {
    const cam = vue08 === 'recul' ? RE.cameras.s08Recul : RE.cameras.s08Fin;
    return (
      <AbsoluteFill style={{ background: '#000' }}>
        <Stage width={W} height={H} cam={cam} look={LOOK_CHAMP} {...ombresChamp(cam)}>
          <ChampPyramides f={f} nombre={4000} construction={1} buttes={0.15} />
        </Stage>
      </AbsoluteFill>
    );
  }
  if (altitude !== undefined) {
    return (
      <AbsoluteFill style={{ background: '#000' }}>
        <Stage width={W} height={H} cam={camOrbite(altitude)} look={lookOrbite(altitude)} {...ombresOrbite(altitude)}>
          <VueOrbite f={f} altitude={altitude} contour={contour ?? 0} />
        </Stage>
      </AbsoluteFill>
    );
  }
  if (f < 90) {
    const u = E.inOut(borne(f / 85));
    const alt = logLerp(A.s02Debut, A.s02Fin, u);
    const tour = RE.s02Tour * (1 - E.out(borne(f / 50)));
    return (
      <AbsoluteFill style={{ background: '#000' }}>
        <Stage width={W} height={H} cam={camOrbite(alt)} look={lookOrbite(alt)} {...ombresOrbite(alt)}>
          <VueOrbite f={f} altitude={alt} tour={tour} />
        </Stage>
      </AbsoluteFill>
    );
  }
  if (f < 210) {
    const g = f - 90;
    const t = borne(g / 58);
    const construction = borne((t - 0.12) / 0.88);
    const nombre = Math.max(1, nombreVagues((g - 58) / 56));
    const C = RE.cameras;
    const cam = camKeys(g, [[0, C.s08Debut], [30, C.s08Flux], [56, C.s08Flux, E.linear], [84, C.s08Recul, E.in], [119, C.s08Fin, E.out]]);
    return (
      <AbsoluteFill style={{ background: '#000' }}>
        <Stage width={W} height={H} cam={cam} look={LOOK_CHAMP} {...ombresChamp(cam)}>
          <ChampPyramides f={f} nombre={nombre} construction={construction} buttes={1 - 0.85 * t} />
          <FluxTerre t={t} construction={construction} />
        </Stage>
      </AbsoluteFill>
    );
  }
  const g = f - 210;
  const alt = logLerp(A.s09Debut, A.s09FinEspace, E.inOut(borne(g / 80)));
  return (
    <AbsoluteFill style={{ background: '#000' }}>
      <Stage width={W} height={H} cam={camOrbite(alt)} look={lookOrbite(alt)} {...ombresOrbite(alt)}>
        <VueOrbite f={f} altitude={alt} contour={contour ?? borne((g - 44) / 20)} />
      </Stage>
    </AbsoluteFill>
  );
};
