import React from 'react';
import { AbsoluteFill } from 'remotion';
import { E } from '../../../../anim/motion';
import { Stage } from '../../../kit/Stage';
import { REPERES_ECHELLE as RE, VueOrbite, camOrbite, lookOrbite, ombresOrbite } from '../../decors/index';
import { H, SHOTS, W, motDe } from '../../timing';
import { borne, lisse } from './commun';

// S09 — L09 « Le tout, sur une surface grande comme la Grande-Bretagne. Visible depuis l'espace. »
// Dézoom continu de 60 m jusqu'à l'espace, altitude TOUJOURS interpolée en log (le palier 20-400 km passe en une
// poignée d'images). Le dézoom ralentit vers 1 600 km pour laisser la Grande-Bretagne se poser (du nord au sud) sur
// « Grande-Bretagne », respire, puis repart jusqu'à la Terre ronde sur fond noir étoilé sur « l'espace ».
// VueOrbite est SEULE dans son Stage (ses unités changent à chaque image).

const S = SHOTS.S09;
const GB = motDe('L09', 'Grande-Bretagne');
const ESPACE = motDe('L09', 'espace');
const A = RE.altitudes;
const FIN_ESPACE = (A as { s09FinEspace?: number }).s09FinEspace ?? 12_000_000;

/** clés d'altitude [image, altitude (m), easing] : vitesse nulle à chaque clé, log entre deux clés */
const CLES: [number, number, (t: number) => number][] = [
  [S.from, A.s09Debut, E.linear],
  [GB - 4, 1_600_000, E.inOut],
  [ESPACE - 20, 2_600_000, E.inOut],
  [ESPACE + 4, FIN_ESPACE * 0.92, E.inOut],
  [S.to + 6, Math.min(FIN_ESPACE * 1.03, 12_400_000), E.inOut],
];
export function altitudeS09(f: number): number {
  if (f <= CLES[0][0]) return CLES[0][1];
  for (let i = 1; i < CLES.length; i++) {
    const [f1, a1, ease] = CLES[i];
    const [f0, a0] = CLES[i - 1];
    if (f <= f1) return a0 * Math.pow(a1 / a0, ease((f - f0) / (f1 - f0)));
  }
  return CLES[CLES.length - 1][1];
}
/** la Grande-Bretagne se pose (0 → 1) sur « Grande-Bretagne » */
export const contourS09 = (f: number) => lisse(borne((f - (GB - 8)) / 26));
export const T9 = { gb: GB, espace: ESPACE };

export const PlanS09: React.FC<{ f: number }> = ({ f }) => {
  const alt = altitudeS09(f);
  return (
    <AbsoluteFill style={{ background: '#000' }}>
      <Stage width={W} height={H} cam={camOrbite(alt)} look={lookOrbite(alt)} frame={f} {...ombresOrbite(alt)}>
        <VueOrbite f={f} altitude={alt} contour={contourS09(f)} />
      </Stage>
    </AbsoluteFill>
  );
};
