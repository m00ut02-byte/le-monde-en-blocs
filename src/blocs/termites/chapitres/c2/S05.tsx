import React from 'react';
import { AbsoluteFill } from 'remotion';
import { Stage } from '../../../kit/Stage';
import type { Cam, V3 } from '../../../kit/camera';
import { LOOK_SOUSSOL, PlongeeSol, REPERES_SOUSSOL as R } from '../../decors/index';
import { MondoGuide, GESTES as G, LUMIERE_MONDO } from '../../../marque';
import type { MondoGuideProps } from '../../../marque';
import { SHOTS, motDe } from '../../timing';
import { H, W, RESEAU_DEBUT, derive, lerp, mixCam, ss } from './commun';

// S05 — « Alors d'où vient toute cette terre ? D'en dessous. » (Mondo, moment 2)
// Mondo atterrit au pied de la butte coupée, regarde la butte, hausse les épaules sur « terre ? », puis se penche sur
// ses pieds ; sur « D'en dessous » la caméra plonge à ses pieds à travers le sol (PlongeeSol) : la zone de gros pavés
// (t 0,34 → 0,64) est traversée en 8 images, la coupe franche de la surface tombe sur « dessous ».

export const S05_INSTANTS = {
  arrive: SHOTS.S05.from + 4,
  terre: motDe('L05', 'terre'),
  /** début de la plongée (« D'en ») */
  plonge: motDe('L05', "D'en"),
  dessous: motDe('L05', 'dessous'),
};
const I = S05_INSTANTS;
/** Mondo : debout sur la peau de surface, au pied de la première butte (centre du corps) */
const MONDO: V3 = [-15.75, 0.6, 16.75];
const PIEDS: V3 = [-15.3, 0, 17.4];
const SOMMET_BUTTE: V3 = [-20, 2.5, 12.3];

/** caméra d'ouverture (Mondo cadré au-dessus des sous-titres), rejoint s05(0,3) au début de la plongée */
const CAM_A: Cam = { pos: [-12.6, 1.5, 21.6], target: [-15.8, 0.45, 16.0], fov: 40, bokeh: 0.5 };
/** progression de PlongeeSol : 0,3 au début de la plongée, 0,34 → 0,64 (gros pavés) en 8 images autour de « dessous » */
export function tPlongee(f: number): number {
  const a = I.plonge, b = I.dessous - 3, c = b + 8, d = SHOTS.S05.to;
  if (f < a) return 0.3;
  if (f < b) return lerp(0.3, 0.34, ss(a, b, f));
  if (f < c) return lerp(0.34, 0.64, (f - b) / (c - b));
  return lerp(0.64, 1, Math.min(1, (f - c) / (d - c - 4)));
}
export const camS05 = (f: number): Cam => {
  if (f < I.plonge) return derive(mixCam(CAM_A, R.cameras.s05(0.3), ss(SHOTS.S05.from, I.plonge, f)), f, 0.04);
  return R.cameras.s05(tPlongee(f));
};

const propsMondo = (f: number): MondoGuideProps => ({
  f,
  cam: camS05,
  depuis: SHOTS.S05.from,
  monde: { at: MONDO, taille: 0.8 },
  lumiere: LUMIERE_MONDO.desert,
  expression: 'curieux',
  gestes: [
    G.rebondir({ a: I.arrive, force: 0.7, surprise: 4, joie: 8 }),
    G.regarder({ debut: I.arrive + 10, fin: I.terre - 3, vers: SOMMET_BUTTE }),
    G.hausser({ a: I.terre - 2, fin: I.plonge - 4, expression: 'curieux' }),
    G.pencher({ debut: I.plonge - 3, fin: SHOTS.S05.to + 10, vers: PIEDS, angle: 30, expression: 'curieux' }),
    G.sursauter({ a: I.dessous - 2, force: 0.5, duree: 8, expression: null }),
  ],
});

export const PlanS05: React.FC<{ f: number }> = ({ f }) => {
  const t = f < I.plonge ? 0.3 * ss(SHOTS.S05.from, I.plonge, f) : tPlongee(f);
  return (
    <AbsoluteFill>
      <Stage width={W} height={H} cam={camS05(f)} look={LOOK_SOUSSOL} frame={f} {...R.ombres.plongee}>
        <PlongeeSol f={f} t={Math.max(0.3, t)} reseau={R.reglages.s05.reseau} flux={R.reglages.s05.flux} />
        {f < I.dessous + 6 ? <MondoGuide {...propsMondo(f)} /> : null}
      </Stage>
      {/* fin de plongée au noir de la terre, puis coupe franche sur le réseau (aucune strate plate plein cadre) */}
      <AbsoluteFill style={{ background: '#160d07', opacity: Math.max(0, Math.min(1, (f - (RESEAU_DEBUT - 5)) / 4)) }} />
    </AbsoluteFill>
  );
};
