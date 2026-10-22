import React from 'react';
import { AbsoluteFill } from 'remotion';
import { Stage } from '../../../kit/Stage';
import type { Cam } from '../../../kit/camera';
import { ETATS_MAISON, LOOKS_MAISON, MaisonTerrain, orbiteMaison } from '../../../maison/decors/index';
import { REPERES_JARDIN as RJ, SousJardin } from '../../decors/index';
import { SHOTS, motDe } from '../../timing';
import { H, W, cl, derive, lin, mixCam, ressort, secousse, ss } from './commun';

// S09 — « Mais si le tuyau du jardin est trop plat, tout stagne. Et s'il est trop penché, l'eau file seule et abandonne le reste. »
// S10 — « Alors tu le penches juste un peu : un à trois centimètres par mètre. »
// Le tuyau enterré vu dans la face coupée x = +4. S09 : il se couche à plat sur « plat » (clac), une chasse arrive et
// stagne ; sur « penché » il bascule raide (clac), une nouvelle chasse file seule et laisse les cubes en route
// (« abandonne ») pendant que la caméra se rapproche d'eux. S10 (autre angle, 3/4) : sur « penches » il se règle en
// pente douce (clac), une chasse emporte tout ensemble et sort par le bout (« centimètres »).

export const S09_INSTANTS = {
  plat: motDe('L09', 'plat'),
  stagne: motDe('L09', 'stagne'),
  penche: motDe('L09', 'penché'),
  file: motDe('L09', 'file'),
  abandonne: motDe('L09', 'abandonne'),
};
export const S10_INSTANTS = {
  penches: motDe('L10', 'penches'),
  centimetres: motDe('L10', 'centimètres'),
};
const I9 = S09_INSTANTS, I10 = S10_INSTANTS;

/** S09 : le tuyau se couche à plat (ressort, claque ≈ « plat ») */
export const PLAT = [I9.plat - 6, I9.plat + 10] as const;
export const CLAC_PLAT = PLAT[0] + 4;
/** S09 : chasse n° 1 (trop plat : l'eau avance et stagne avec les cubes, posée avant « stagne ») */
export const CHASSE_PLAT = [PLAT[0] + 2, I9.stagne + 30] as const;
/** S09 : bascule raide sur « penché » */
export const RAIDE = [I9.penche - 4, I9.penche + 12] as const;
export const CLAC_RAIDE = RAIDE[0] + 4;
/** S09 : chasse n° 2 (trop penché : la tête arrive au bout à 0,33 ≈ « file », la queue est sortie à 0,48 avant « abandonne ») */
export const CHASSE_RAIDE = [CLAC_RAIDE + 6, CLAC_RAIDE + 6 + Math.round((I9.file + 2 - CLAC_RAIDE - 6) / 0.33)] as const;
/** S10 : pente douce sur « penches » */
export const DOUCE = [I10.penches - 4, I10.penches + 14] as const;
export const CLAC_DOUCE = DOUCE[0] + 4;
/** S10 : chasse n° 3 (bonne pente : la tête sort au bout à 0,7 ≈ « centimètres », tout est sorti à 0,95) */
export const CHASSE_DOUCE = [CLAC_DOUCE + 6, CLAC_DOUCE + 6 + Math.round((I10.centimetres + 2 - CLAC_DOUCE - 6) / 0.7)] as const;

/** pente du tuyau (−1 trop plat, 0 douce, 1 trop penché) */
export const penteC3 = (f: number) => {
  if (f < SHOTS.S10.from) {
    if (f < RAIDE[0]) return Math.max(-1.04, -ressort(lin(PLAT[0], PLAT[1], f)));
    return Math.min(1.06, -1 + 2 * ressort(lin(RAIDE[0], RAIDE[1], f)));
  }
  return 1 - ressort(lin(DOUCE[0], DOUCE[1], f));
};
/** passage d'une chasse dans le tuyau (on rejoue 0 → 1 à chaque réglage, remise à zéro sur le claquement) */
export const ecoulementC3 = (f: number) => {
  if (f < SHOTS.S10.from) return f < CLAC_RAIDE ? lin(CHASSE_PLAT[0], CHASSE_PLAT[1], f) : lin(CHASSE_RAIDE[0], CHASSE_RAIDE[1], f);
  return f < CLAC_DOUCE ? 1 : lin(CHASSE_DOUCE[0], CHASSE_DOUCE[1], f);
};

const P9 = SHOTS.S09, P10 = SHOTS.S10;
// S09 : de face sur la coupe, tout le tuyau dans la largeur, puis on se rapproche des cubes abandonnés
const A9 = orbiteMaison([4.0, -1.05, 4.72], 80, 7, 9.6, 36);
const B9 = orbiteMaison([4.0, -1.08, 4.6], 79, 6, 9.0, 36);
const C9 = orbiteMaison([4.0, -1.05, 4.2], 74, 5, 6.4, 36);
export const camS09 = (f: number): Cam => {
  const base = f < I9.penche ? mixCam(A9, B9, ss(P9.from, I9.penche, f)) : mixCam(B9, C9, ss(I9.file, P9.to + 6, f));
  return derive(secousse(secousse(base, f, CLAC_PLAT, 0.06), f, CLAC_RAIDE, 0.08), f, 0.05);
};
// S10 : 3/4 plus haut, lente avancée
const A10 = orbiteMaison([3.9, -0.95, 4.75], 60, 13, 9.4, 36);
const B10 = orbiteMaison([3.9, -0.98, 4.8], 64, 11, 8.3, 36);
export const camS10 = (f: number): Cam => derive(secousse(mixCam(A10, B10, ss(P10.from, P10.to + 8, f)), f, CLAC_DOUCE, 0.07), f, 0.05);

export const PlanTuyau: React.FC<{ f: number }> = ({ f }) => {
  const s10 = f >= SHOTS.S10.from;
  const cam = s10 ? camS10(f) : camS09(f);
  return (
    <AbsoluteFill>
      <Stage width={W} height={H} cam={cam} look={LOOKS_MAISON.printemps} frame={f} shadowSize={RJ.ombres.tuyauCoupe}>
        <MaisonTerrain f={f} look="printemps" {...ETATS_MAISON.S15} />
        <SousJardin f={f} trou={1} cabane={1} tuyau={1} pente={penteC3(f)} ecoulement={cl(ecoulementC3(f))} />
      </Stage>
    </AbsoluteFill>
  );
};
