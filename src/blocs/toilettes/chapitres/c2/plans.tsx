import React from 'react';
import type { Cam } from '../../../kit/camera';
import { mixCam } from '../../../kit/camera';
import { orbiteMaison } from '../../../maison/decors/index';
import { GESTES as G, LUMIERE_MONDO, MondoGuide } from '../../../marque';
import type { MondoGuideProps } from '../../../marque';
import { PlomberieMaison } from '../../decors/index';
import { SHOTS, motDe } from '../../timing';
import { R, SceneMaison, entre, kf, lin, secousse, vivre } from './commun';

// Les quatre plans du chapitre C2, tous dans la salle de bain ouverte (vue depuis la coupe x = +4, +Z à gauche).
// f = image GLOBALE ; tout est calé sur les mots de timing.ts.

const cam = (cible: [number, number, number], az: number, el: number, d: number, fov = 40): Cam => orbiteMaison(cible, az, el, d, fov);

// ——— instants (mots) ———
export const T = {
  // L05 « Mais les odeurs du trou remontent par le tuyau, jusque dans ta salle de bain. »
  odeurs: motDe('L05', 'odeurs'),
  remontent: motDe('L05', 'remontent'),
  salle: motDe('L05', 'salle'),
  // L06 « Alors tu tords le tuyau en S : l'eau qui reste au fond bouche le passage. C'est un siphon. »
  tords: motDe('L06', 'tords'),
  bouche: motDe('L06', 'bouche'),
  siphon: motDe('L06', 'siphon'),
  // L07 « Mais quand tu tires la chasse, l'eau qui dévale aspire celle des autres siphons. Le glouglou de ton lavabo, c'est ça. »
  chasse: motDe('L07', 'chasse'),
  devale: motDe('L07', 'dévale'),
  aspire: motDe('L07', 'aspire'),
  glouglou: motDe('L07', 'glouglou'),
  // L08 « Alors tu fais monter un tuyau au-dessus du toit, juste pour laisser entrer l'air. »
  monter: motDe('L08', 'monter'),
  toit: motDe('L08', 'toit'),
  air: motDe('L08', 'air'),
};

// ════════ S05 — les odeurs remontent ════════
const S5 = SHOTS.S05;
const C5A = cam([3.3, 0.22, -1.32], 90, 6, 4.1);
const C5B = cam([3.3, 0.44, -1.3], 90, 7, 3.35);
export const camS05 = (f: number) => vivre(mixCam(C5A, C5B, entre(f, S5.from, S5.to + 8)), f, 0.5);
/** les volutes partent du raccord du jardin sur « trou » ; elles débordent de la cuvette (front 0,65) sur « salle » */
export const odeursS05 = (f: number) => kf(f, [[T.odeurs + 8, 0], [T.salle - 6, 0.65], [S5.to, 0.86]]);
const PlanS05: React.FC<{ f: number }> = ({ f }) => (
  <SceneMaison f={f} cam={camS05(f)} ombre={R.ombres.siphon}>
    <PlomberieMaison f={f} cuvette={1} odeurs={odeursS05(f)} />
  </SceneMaison>
);

// ════════ S06 — le tuyau se tord : le siphon ════════
const S6 = SHOTS.S06;
/** clac du S : impact du tuyau plié (siphon ≈ 0,3) pile sur « tords » + 2 */
export const CLAC_S = T.tords + 2;
const C6A = cam([3.42, 0.4, -1.42], 90, 6, 2.95);
const C6B = cam([3.42, 0.42, -1.44], 90, 6, 2.55);
export const camS06 = (f: number) => vivre(secousse(mixCam(C6A, C6B, entre(f, S6.from, S6.to + 6)), f, CLAC_S, 0.05), f, 0.35);
/** pliage (clac à 0,3), puis le bouchon d'eau monte (0,5 → 0,85) sur « bouche » */
export const siphonS06 = (f: number) => kf(f, [[CLAC_S - 10, 0], [CLAC_S, 0.3], [T.bouche - 8, 0.44], [T.bouche - 4, 0.5], [T.bouche + 10, 0.85], [T.bouche + 22, 1]]);
const PlanS06: React.FC<{ f: number }> = ({ f }) => (
  <SceneMaison f={f} cam={camS06(f)} ombre={R.ombres.siphon}>
    <PlomberieMaison f={f} cuvette={1} odeurs={kf(f, [[S6.from, 0.86], [S6.from + 30, 1]])} siphon={siphonS06(f)} />
  </SceneMaison>
);

// ════════ S07 — la chasse aspire le siphon du lavabo (Mondo 2) ════════
const S7 = SHOTS.S07;
const C7A = cam([3.0, 0.56, -0.92], 90, 7, 5.45);
const C7B = cam([3.0, 0.6, -0.88], 90, 7, 4.95);
export const camS07 = (f: number) => vivre(mixCam(C7A, C7B, entre(f, S7.from, S7.to + 8)), f, 0.45);
/** le sursaut de Mondo au glouglou */
export const SURSAUT = T.glouglou + 2;
/** Mondo plus petit et plus au fond que le repère de la brique (0,6 cachait le lavabo et le WC), à côté de la vasque */
const MONDO_S07: [number, number, number] = [2.45, 0.5, -0.68];
/** début audible du glouglou (le niveau du siphon du lavabo tombe au creux sur le « slurp », 81 images plus tard) */
export const GLOUGLOU_SON = T.aspire + 6;
export const chasseS07 = (f: number) => lin(f, T.chasse - 2, T.chasse + 60);
export const devaleS07 = (f: number) => kf(f, [[T.chasse + 6, 0], [T.devale + 10, 0.3], [S7.to - 10, 0.92], [S7.to, 1]]);
/** niveau qui tombe (0,12 → 0,8) jusqu'au « slurp » du glouglou ; la volute s'échappe à 0,68 */
export const aspirationS07 = (f: number) => kf(f, [[T.aspire - 2, 0], [GLOUGLOU_SON + 9, 0.12], [GLOUGLOU_SON + 81, 0.8], [S7.to + 6, 0.95]]);
export const propsMondoS07 = (f: number): MondoGuideProps => ({
  f,
  cam: camS07,
  depuis: S7.from,
  monde: { at: MONDO_S07, taille: 0.32 },
  lumiere: LUMIERE_MONDO.studio,
  expression: 'curieux',
  gestes: [
    // penché sur le lavabo, il regarde la bonde
    G.pencher({ debut: S7.from - 12, fin: SURSAUT - 1, vers: R.points.lavabo, angle: 24, expression: 'curieux' }),
    // le niveau baisse : il s'inquiète
    G.exprimer({ debut: T.aspire + 8, fin: SURSAUT - 1, expression: 'inquiet' }),
    // glouglou : il sursaute
    G.sursauter({ a: SURSAUT, force: 1.15 }),
    // puis il fixe la bonde d'où sort la volute, choqué
    G.regarder({ debut: SURSAUT + 12, fin: S7.to + 20, vers: R.points.lavabo, tete: 0.8 }),
    G.exprimer({ debut: SURSAUT + 12, fin: S7.to + 20, expression: 'choque' }),
  ],
});
const PlanS07: React.FC<{ f: number }> = ({ f }) => (
  <SceneMaison f={f} cam={camS07(f)} ombre={R.ombres.lavabo}>
    <PlomberieMaison f={f} cuvette={1} siphon={1} chasse={chasseS07(f)} devale={devaleS07(f)} aspiration={aspirationS07(f)} />
    <MondoGuide {...propsMondoS07(f)} />
  </SceneMaison>
);

// ════════ S08 — la ventilation sort du toit, l'air entre ════════
const S8 = SHOTS.S08;
/** le chapeau claque sur « toit » (ventilation ≈ 0,9) */
export const CHAPEAU = T.toit;
export const ventilationS08 = (f: number) => kf(f, [[T.monter - 2, 0], [CHAPEAU - 4, 0.8], [CHAPEAU, 0.9], [CHAPEAU + 8, 1]]);
export const airS08 = (f: number) => lin(f, T.air - 8, S8.to + 30);
/** on retire la chasse pendant que l'air entre : l'eau dévale, les siphons restent pleins */
export const chasseS08 = (f: number) => lin(f, T.air - 12, T.air + 50);
export const devaleS08 = (f: number) => lin(f, T.air - 6, S8.to + 30);
/** salle de bain en moyen, puis recul en suivant le tuyau qui monte : du siphon au chapeau, bande des sous-titres sur la dalle */
const C8A = cam([3.25, 0.82, -1.05], 90, 8, 7.4);
const C8B = cam([3.35, 1.1, -1.1], 90, 9, 14.6);
const C8C = cam([3.35, 1.12, -1.1], 90, 9, 13.9);
export const camS08 = (f: number): Cam => {
  const recul = entre(f, T.monter - 6, CHAPEAU + 2);
  const c = f < CHAPEAU + 2 ? mixCam(C8A, C8B, recul) : mixCam(C8B, C8C, entre(f, CHAPEAU + 2, S8.to + 10));
  return vivre(secousse(c, f, CHAPEAU, 0.06), f, 0.5);
};
const PlanS08: React.FC<{ f: number }> = ({ f }) => (
  <SceneMaison f={f} cam={camS08(f)} ombre={R.ombres.colonne}>
    <PlomberieMaison f={f} cuvette={1} siphon={1} ventilation={ventilationS08(f)} air={airS08(f)} chasse={chasseS08(f)} devale={devaleS08(f)} />
  </SceneMaison>
);

export const PLANS_C2 = { S05: PlanS05, S06: PlanS06, S07: PlanS07, S08: PlanS08 };
