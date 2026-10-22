import React from 'react';
import { AbsoluteFill } from 'remotion';
import { Stage } from '../../../kit/Stage';
import type { Cam } from '../../../kit/camera';
import { ETATS_MAISON, LOOKS_MAISON, MaisonTerrain, orbiteMaison } from '../../../maison/decors/index';
import { REPERES_JARDIN as RJ, SousJardin } from '../../decors/index';
import { SHOTS, motDe } from '../../timing';
import { H, W, derive, lin, mixCam, secousse, ss } from './commun';

// S11 — « Mais ton trou finit par déborder. Alors tu enterres une grande cuve : la fosse septique. »
// S12 — « Dedans, le lourd coule au fond, le gras flotte en croûte, et des bactéries dévorent le tout. »
// S11 : 3/4 en plongée sur la cabane et le tuyau en coupe ; une chasse arrive, le tuyau se remplit et une flaque
// gris-brun s'étale sur « déborder » ; sur « enterres » la cabane et le trou s'effacent, la cuve tombe et s'enterre
// sur « cuve » pendant que la caméra descend vers la coupe ; elle se remplit (plaque FOSSE SEPTIQUE en haut).
// S12 : serré de face sur la fosse : dépôt sur « lourd », croûte sur « gras »… « croûte », bactéries sur « bactéries ».

export const S11_INSTANTS = {
  deborder: motDe('L11', 'déborder'),
  enterres: motDe('L11', 'enterres'),
  cuve: motDe('L11', 'cuve'),
  fosse: motDe('L11', 'fosse'),
};
export const S12_INSTANTS = {
  lourd: motDe('L12', 'lourd'),
  gras: motDe('L12', 'gras'),
  croute: motDe('L12', 'croûte'),
  bacteries: motDe('L12', 'bactéries'),
  devorent: motDe('L12', 'dévorent'),
};
const I11 = S11_INSTANTS, I12 = S12_INSTANTS;

/** S11 : une dernière chasse (pente douce) arrive au trou */
export const CHASSE_S11 = [SHOTS.S11.from - 6, I11.deborder - 2] as const;
/** S11 : débordement (le tuyau se remplit 0,25-1, la flaque s'étale à partir de 0,35 ≈ « déborder ») */
export const DEBORDE = [I11.deborder - 12, I11.deborder + 22] as const;
/** S11 : fosse (cabane effacée 0,02-0,16 dès « enterres », impact de la cuve ≈ 0,4 sur « cuve », coupe 0,4-0,6, remplissage 0,62-1) */
const IMPACT_FOSSE = 0.4;
export const IMPACT_CUVE = I11.cuve + 2;
export const FOSSE = [I11.enterres - 3, I11.enterres - 3 + Math.round((IMPACT_CUVE - I11.enterres + 3) / IMPACT_FOSSE)] as const;
/** S12 : les couches (dépôt 0-0,4 dès « lourd », croûte 0,55-0,95 de « gras » à « croûte ») */
export const COUCHES = [I12.lourd - 3, I12.croute + 4] as const;
/** S12 : bactéries (apparaissent une à une 0-0,55, puis grignotent) */
export const BACTERIES = [I12.bacteries - 2, SHOTS.S12.to + 4] as const;

const P11 = SHOTS.S11, P12 = SHOTS.S12;
const A11 = orbiteMaison([3.3, -0.25, 6.3], 54, 20, 9.6, 38);
// pendant la chute, la visée remonte pour garder la cuve dans le cadre (elle tombe de 4,5 m)
const A11b = orbiteMaison([3.1, 0.9, 6.6], 57, 14, 10.5, 38);
const B11 = orbiteMaison([4.0, -1.62, 6.8], 70, 11, 7.8, 38);
export const camS11 = (f: number): Cam => {
  // la caméra attend l'impact (on voit la cuve tomber dans la pelouse), puis descend vers la coupe
  const base = f < IMPACT_CUVE ? mixCam(A11, A11b, ss(P11.from, IMPACT_CUVE, f)) : mixCam(A11b, B11, ss(IMPACT_CUVE + 2, I11.fosse + 8, f));
  return derive(secousse(base, f, IMPACT_CUVE, 0.14), f, 0.05);
};
// la fosse entre y ≈ 450 et 1150 (au-dessus des sous-titres)
const A12 = orbiteMaison([4.0, -2.05, 6.8], 83, 6, 7.2, 38);
const B12 = orbiteMaison([4.0, -2.02, 6.78], 85, 5, 6.6, 38);
export const camS12 = (f: number): Cam => derive(mixCam(A12, B12, ss(P12.from, P12.to + 6, f)), f, 0.03);

export const PlanFosse: React.FC<{ f: number }> = ({ f }) => {
  const s12 = f >= SHOTS.S12.from;
  return (
    <AbsoluteFill>
      <Stage width={W} height={H} cam={s12 ? camS12(f) : camS11(f)} look={LOOKS_MAISON.printemps} frame={f} shadowSize={RJ.ombres.fosse}>
        <MaisonTerrain f={f} look="printemps" {...ETATS_MAISON.S15} />
        {s12 ? (
          <SousJardin f={f} tuyau={1} fosse={1} couches={lin(COUCHES[0], COUCHES[1], f)} bacteries={lin(BACTERIES[0], BACTERIES[1], f)} />
        ) : (
          <SousJardin
            f={f}
            trou={1}
            cabane={1}
            tuyau={1}
            pente={0}
            ecoulement={lin(CHASSE_S11[0], CHASSE_S11[1], f)}
            deborde={lin(DEBORDE[0], DEBORDE[1], f)}
            fosse={lin(FOSSE[0], FOSSE[1], f)}
          />
        )}
      </Stage>
    </AbsoluteFill>
  );
};
