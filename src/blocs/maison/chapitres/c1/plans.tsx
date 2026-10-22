import React from 'react';
import { Stage } from '../../../kit/Stage';
import { mixCam } from '../../../kit/camera';
import type { Cam } from '../../../kit/camera';
import { mixLook } from '../../../kit/saisons';
import { E } from '../../../../anim/motion';
import { ETATS_MAISON, LOOKS_MAISON, MaisonTerrain, REPERES_MAISON as RM, limiteGelEcran, orbiteMaison as orbite } from '../../decors/index';
import type { PropsMaisonTerrain } from '../../decors/index';
import type { PositionsGel } from '../../Habillage';
import { CALQUES_GLOBAUX } from '../../Habillage';
import { H, SHOTS, W, motDe } from '../../timing';
import { lin, rampe, sat, secousse, vit } from './outils';

// Les cinq plans du chapitre C1 (vidéo 14). f = image GLOBALE ; aucun numéro d'image en dur (SHOTS, motDe).
// Chaque plan part de l'état du plan précédent (ETATS_MAISON) et n'anime que ce qui change.

const S1 = SHOTS.S01, S2 = SHOTS.S02, S3 = SHOTS.S03, S4 = SHOTS.S04, S5 = SHOTS.S05;

const Plan: React.FC<{ f: number; cam: Cam; look: PropsMaisonTerrain['look']; lookStage?: ReturnType<typeof mixLook>; ombres: number; etat: Partial<PropsMaisonTerrain> }> = ({
  f, cam, look = 'printemps', lookStage, ombres, etat,
}) => (
  <Stage width={W} height={H} cam={cam} look={lookStage ?? LOOKS_MAISON[look]} frame={f} shadowSize={ombres}>
    <MaisonTerrain f={f} look={look} {...etat} />
  </Stage>
);

// ———————————————————— S01 : terrain nu, les quatre murs montent rangée par rangée ————————————————————
/** la première rangée tombe sur « poses » */
export const MURS_DEBUT = motDe('L01', 'poses');
/** la dernière assise (murs = 0,92) claque sur « maison », avec le hook */
export const MURS_DERNIERE = motDe('L01', 'maison') - 2;
export const mursS01 = (f: number) => {
  const u = sat((f - MURS_DEBUT) / (MURS_DERNIERE - MURS_DEBUT));
  // départ un peu lent (on lit la première rangée), puis la rafale
  const v = 0.25 * u + 0.75 * (u * u * (2 - u));
  return f >= MURS_DERNIERE ? Math.min(1, 0.92 + 0.08 * lin(f, MURS_DERNIERE, MURS_DERNIERE + 6)) : 0.92 * v;
};
const CAM_S01_A = orbite([0.9, 0.9, 1.6], 35, 17, 36, 36);
const CAM_S01_B = orbite([0.8, 1.0, 1.6], 42, 12.5, 31, 36);
export function camS01(f: number): Cam {
  const c = mixCam(CAM_S01_A, CAM_S01_B, E.out(lin(f, S1.from, S1.to)));
  return vit(secousse(c, f, MURS_DERNIERE, 0.05, 10), f, 1, 's01');
}
export const PlanS01: React.FC<{ f: number }> = ({ f }) => (
  <Plan f={f} cam={camS01(f)} look="printemps" ombres={RM.ombres.vueA} etat={{ ...ETATS_MAISON.S01, murs: mursS01(f) }} />
);

// ———————————————————— S02 : l'hiver, la glace gonfle, le coin se soulève, le mur se fend ————————————————————
export const HIVER = motDe('L02', 'hiver');
export const GELE = motDe('L02', 'gèle');
export const GONFLE = motDe('L02', 'gonfle');
export const SOULEVE = motDe('L02', 'soulève');
/** la fissure part sur « mur » et finit juste après « fend » */
export const FISSURE_DEBUT = motDe('L02', 'mur');
export const FEND = motDe('L02', 'fend');
const FISSURE_FIN = FEND + 4;
/** le coin touche le haut de sa course (pour le son) */
export const SOULEVE_HAUT = SOULEVE + 14;
const basculeHiver = (f: number) => lin(f, HIVER - 2, HIVER + 6);
export const etatS02 = (f: number): Partial<PropsMaisonTerrain> => ({
  ...ETATS_MAISON.S01,
  neige: rampe(f, HIVER - 1, HIVER + 16),
  gel: 0.6 * rampe(f, GELE - 2, GONFLE - 2) + 0.4 * rampe(f, GONFLE - 2, GONFLE + 14),
  soulevement: E.out(lin(f, SOULEVE - 1, SOULEVE_HAUT)),
  fissure: lin(f, FISSURE_DEBUT, FISSURE_FIN),
});
const CAM_S02_A = orbite([3.4, 0.55, 1.0], 60, 14, 20, 38);
const CAM_S02_B = orbite([4.0, -0.35, 2.2], 70, 11, 13.5, 36);
const CAM_S02_C = orbite([4.0, -0.2, 2.5], 66, 9, 12, 36);
export function camS02(f: number): Cam {
  let c = mixCam(CAM_S02_A, CAM_S02_B, E.inOut(lin(f, HIVER + 4, GELE + 10)));
  c = mixCam(c, CAM_S02_C, E.inOut(lin(f, GELE + 10, S2.to)));
  c = secousse(c, f, SOULEVE_HAUT, 0.05, 10);
  c = secousse(c, f, FEND, 0.07, 12);
  return vit(c, f, 1, 's02');
}
export const PlanS02: React.FC<{ f: number }> = ({ f }) => {
  const b = basculeHiver(f);
  return (
    <Plan
      f={f}
      cam={camS02(f)}
      look={b < 0.5 ? 'printemps' : 'hiver'}
      lookStage={mixLook(LOOKS_MAISON.printemps, LOOKS_MAISON.hiver, b)}
      ombres={RM.ombres.coupeSol}
      etat={etatS02(f)}
    />
  );
};

// ———————————————————— S03 : tranchée, limite du gel, le béton coule, la maison se repose droite ————————————————————
export const CREUSES = motDe('L03', 'creuses');
export const COULES = motDe('L03', 'coules');
/** la maison touche le béton (fondations ≈ 0,8) sur « fondations » */
export const MAISON_POSEE = motDe('L03', 'fondations');
const FOND_DEBUT = COULES - 2;
/** fondations : 0 → 0,62 (le béton coule) de « coules » à « les », puis 0,62 → 1 (la maison se redresse) jusqu'à « fondations » + 8 */
export const fondationsS03 = (f: number) => {
  // « les fondations » : 3e mot contenant « les » (« les murs », « cou-les », « les fondations »)
  const a = motDe('L03', 'les', 2) - 1;
  if (f < a) return 0.62 * E.out(lin(f, FOND_DEBUT, a));
  return 0.62 + 0.38 * lin(f, a, MAISON_POSEE + 8);
};
/** image où la maison se redresse et retombe sur le béton (pour le son et la secousse) */
export const MAISON_IMPACT = (() => {
  for (let f = S3.from; f < S3.to; f++) if (fondationsS03(f) >= 0.86) return f;
  return MAISON_POSEE;
})();
export const etatS03 = (f: number): Partial<PropsMaisonTerrain> => ({
  ...ETATS_MAISON.S01,
  soulevement: 1,
  fissure: 1,
  tranchee: rampe(f, CREUSES - 1, CREUSES + 20),
  limiteGel: lin(f, CALQUES_GLOBAUX.gel.debut, CALQUES_GLOBAUX.gel.etiquette),
  fondations: fondationsS03(f),
});
const CAM_S03_A = orbite([3.7, -0.15, 1.1], 63, 15, 17.5, 38);
const CAM_S03_B = orbite([3.95, -0.3, 1.2], 68, 13, 15, 37);
export function camS03(f: number): Cam {
  const c = mixCam(CAM_S03_A, CAM_S03_B, E.inOut(lin(f, S3.from, S3.to)));
  return vit(secousse(c, f, MAISON_IMPACT, 0.06, 12), f, 1, 's03');
}
export const PlanS03: React.FC<{ f: number }> = ({ f }) => (
  <Plan f={f} cam={camS03(f)} look="printemps" ombres={RM.ombres.coupeSol} etat={etatS03(f)} />
);

/** positions écran de la ligne « LIMITE DU GEL » (elle suit la caméra de S03) ; le bout (étiquette) est côté jardin, à gauche */
export function ligneGelC1(f: number): PositionsGel {
  const g = limiteGelEcran(camS03(Math.min(Math.max(f, S3.from), S3.to - 1)), W, H);
  const pts = g.points.map((p) => ({ x: p.x, y: p.y })).reverse();
  if (pts.length < 2) return { points: [{ x: 930, y: 1090 }, { x: 70, y: 1090 }] };
  return { points: pts, trait: false };
}

// ———————————————————— S04 : bas du pignon, l'humidité grimpe, moisissure ————————————————————
export const GRIMPE = motDe('L04', 'grimpe');
export const MOISIT = motDe('L04', 'moisit');
/** la moisissure part sur « bas (des murs) » pour être lisible avant la coupe */
export const MOISI_DEBUT = motDe('L04', 'bas');
export const etatS04 = (f: number): Partial<PropsMaisonTerrain> => ({
  ...ETATS_MAISON.S03,
  limiteGel: 0,
  humidite: lin(f, GRIMPE - 2, MOISI_DEBUT),
  moisissure: E.out(lin(f, MOISI_DEBUT, MOISIT + 8)),
});
const CAM_S04_A = orbite([3.9, 0.42, 2.2], 43, 10, 8.4, 34);
const CAM_S04_B = orbite([3.9, 0.48, 2.25], 49, 9, 7.0, 34);
export function camS04(f: number): Cam {
  return vit(mixCam(CAM_S04_A, CAM_S04_B, E.out(lin(f, S4.from, S4.to))), f, 0.6, 's04');
}
export const PlanS04: React.FC<{ f: number }> = ({ f }) => (
  <Plan f={f} cam={camS04(f)} look="printemps" ombres={RM.ombres.basPignon} etat={etatS04(f)} />
);

// ———————————————————— S05 : la bande étanche glisse, le mur sèche ————————————————————
export const GLISSES = motDe('L05', 'glisses');
/** la bande a fini de glisser (bande = 0,8) sur « étanche » */
export const BANDE_POSEE = motDe('L05', 'étanche');
export const SECHAGE_DEBUT = motDe('L05', 'entre');
export const bandeS05 = (f: number) => (f < BANDE_POSEE ? 0.8 * E.inOut(lin(f, GLISSES - 2, BANDE_POSEE)) : 0.8 + 0.2 * lin(f, BANDE_POSEE, BANDE_POSEE + 10));
export const etatS05 = (f: number): Partial<PropsMaisonTerrain> => ({
  ...ETATS_MAISON.S04,
  bande: bandeS05(f),
  sechage: rampe(f, SECHAGE_DEBUT, S5.to - 4),
});
const CAM_S05_A = orbite([3.95, 0.25, 2.55], 50, 6, 5.6, 34);
const CAM_S05_B = orbite([3.95, 0.27, 2.5], 55, 7, 5.0, 34);
export function camS05(f: number): Cam {
  const c = mixCam(CAM_S05_A, CAM_S05_B, E.inOut(lin(f, S5.from, S5.to)));
  return vit(secousse(c, f, BANDE_POSEE, 0.03, 10), f, 0.5, 's05');
}
export const PlanS05: React.FC<{ f: number }> = ({ f }) => (
  <Plan f={f} cam={camS05(f)} look="printemps" ombres={RM.ombres.basPignon} etat={etatS05(f)} />
);
