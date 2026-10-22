import React from 'react';
import { Stage } from '../../../kit/Stage';
import type { Look } from '../../../kit/Stage';
import { mixCam } from '../../../kit/camera';
import type { Cam, V3 } from '../../../kit/camera';
import { mixLook } from '../../../kit/saisons';
import { E, noise } from '../../../../anim/motion';
import { GESTES as G, LUMIERE_MONDO, MondoGuide } from '../../../marque';
import type { Geste, MondoGuideProps } from '../../../marque';
import { ETATS_MAISON, InterieurMaison, LOOKS_MAISON, MaisonTerrain, orbiteMaison as orbite } from '../../../maison/decors/index';
import { PlomberieMaison, REPERES_PLOMBERIE as RP, ReservoirCoupe, SousJardin } from '../../decors/index';
import { H, SHOTS, W, motDe } from '../../timing';
import { lin, morceaux, rampe, secousse, vit } from './outils';

// Les quatre plans du chapitre C1 (vidéo 15). f = image GLOBALE ; aucun numéro d'image en dur (SHOTS, motDe).

const S1 = SHOTS.S01, S2 = SHOTS.S02, S3 = SHOTS.S03, S4 = SHOTS.S04;
const BASE = ETATS_MAISON.S15;

// ———————————————————— S01 : le trou se creuse, la cabane se pose (hook en haut) ————————————————————
export const CREUSES = motDe('L01', 'creuses');
/** le trou se creuse dès « creuses » (fini de creuser à 0,6, mottes jusqu'à 0,95) */
export const TROU_DEBUT = CREUSES - 1;
const TROU_FIN = TROU_DEBUT + 30;
/** la cabane tombe et touche le sol (cabane = 0,45) juste avant « toilettes » */
const CABANE_DEBUT = motDe('L01', 'toilettes') - 22;
const CABANE_DUREE = 30;
export const CABANE_IMPACT = Math.round(CABANE_DEBUT + 0.45 * CABANE_DUREE);
const CAM_S01_A = orbite([2.5, 0.2, 6.6], 36, 16, 11, 38);
const CAM_S01_B = orbite([2.6, 0.3, 6.8], 40, 14, 8.6, 38);
export function camS01(f: number): Cam {
  const c = mixCam(CAM_S01_A, CAM_S01_B, E.out(lin(f, S1.from, S1.to)));
  return vit(secousse(c, f, CABANE_IMPACT, 0.06, 11), f, 1, 's01');
}
const jardinS01 = (f: number) => ({ trou: lin(f, TROU_DEBUT, TROU_FIN), cabane: lin(f, CABANE_DEBUT, CABANE_DEBUT + CABANE_DUREE) });
export const PlanS01: React.FC<{ f: number }> = ({ f }) => (
  <Stage width={W} height={H} cam={camS01(f)} look={LOOKS_MAISON.printemps} frame={f} shadowSize={8} shadowCenter={[2.6, 0.5, 6.6]}>
    <MaisonTerrain f={f} look="printemps" {...BASE} />
    <SousJardin f={f} {...jardinS01(f)} />
  </Stage>
);

// ———————————————————— S02 : odeurs, mouches, hiver ; Mondo se pince le nez et grelotte ————————————————————
export const FORT = motDe('L02', 'fort');
export const HIVER = motDe('L02', 'hiver');
export const SORTIR = motDe('L02', 'sortir');
/** la porte de la cabane s'entrouvre sur « personne », claque sur « sortir » */
export const PORTE_OUVRE = motDe('L02', 'personne');
export const PORTE_CLAQUE = SORTIR + 3;
export const ODEURS = FORT - 3;
export const PINCE = FORT - 1;
export const GRELOTTE = HIVER + 4;
const basculeHiver = (f: number) => lin(f, HIVER - 2, HIVER + 8);
const CAM_S02_A = orbite([2.4, 0.15, 7.0], 30, 14, 9.6, 38);
const CAM_S02_B = orbite([2.4, 0.1, 7.1], 26, 13, 8.6, 38);
export function camS02(f: number): Cam {
  const c = mixCam(CAM_S02_A, CAM_S02_B, E.inOut(lin(f, S2.from, S2.to)));
  return vit(secousse(c, f, PORTE_CLAQUE, 0.025, 8), f, 1, 's02');
}
const jardinS02 = (f: number) => {
  const porte = f < PORTE_CLAQUE ? rampe(f, PORTE_OUVRE, PORTE_OUVRE + 14) : 1 - E.out(lin(f, PORTE_CLAQUE - 2, PORTE_CLAQUE));
  return {
    trou: 1,
    cabane: 1,
    odeursCabane: rampe(f, ODEURS, ODEURS + 18),
    // les mouches arrivent sur « fort » et s'en vont avec le froid
    mouches: rampe(f, ODEURS - 2, ODEURS + 10) * (1 - rampe(f, HIVER + 10, HIVER + 26)),
    neige: rampe(f, HIVER - 1, HIVER + 16),
    porteCabane: 0.55 * porte,
  };
};

/** Geste maison : la lune vient pincer le nez (devant le bas du visage), un peu de nez froncé. */
const pincerNez = (o: { debut: number; fin: number }): Geste => (c) => {
  if (c.f < o.debut - 6 || c.f > o.fin + 10) return null;
  const poids = c.f < o.fin ? E.out(lin(c.f, o.debut - 5, o.debut + 1)) * (1 + 0.08 * Math.sin(lin(c.f, o.debut, o.debut + 6) * Math.PI)) : 1 - E.inOut(lin(c.f, o.fin, o.fin + 9));
  return {
    lune: { local: [0, -2.2, 13.5], poids, rot: [0, 0, 12], grossit: 1.15 },
    expression: 'inquiet',
    paupiere: 1,
    tangage: -4 * poids,
    ecrase: -0.03 * poids,
  };
};
/** Geste maison : il grelotte (tremblement vif de tout le corps, joues froides, lune qui claque des dents). */
const grelotter = (o: { debut: number; fin: number }): Geste => (c) => {
  if (c.f < o.debut || c.f > o.fin) return null;
  const k = lin(c.f, o.debut, o.debut + 5);
  const t = c.f - o.debut;
  return {
    dep: [k * 0.028 * Math.sin(t * 2.9), k * 0.008 * Math.sin(t * 5.3), 0],
    roulis: k * 3.2 * Math.sin(t * 2.9 + 0.7),
    ecrase: -0.03 * k + k * 0.015 * noise('grel', t * 0.9),
    joues: true,
  };
};
export function propsMondoS02(f: number): MondoGuideProps {
  return {
    f,
    cam: camS02,
    depuis: S2.from,
    ecran: { x: 250, y: 860, largeur: 240, distance: 7.4, sol: 0.07 },
    luneDegagee: false,
    lumiere: LUMIERE_MONDO.desert,
    expression: 'curieux',
    retard: 0.6,
    ombre: true,
    gestes: [
      G.rebondir({ a: S2.from + 3, force: 0.6, surprise: 4, joie: 0 }),
      G.regarder({ debut: S2.from + 6, fin: PINCE + 2, vers: [2.85, 1.2, 6.8] as V3, tete: 0.6 }),
      G.sursauter({ a: FORT, force: 0.55, duree: 10, expression: 'choque' }),
      pincerNez({ debut: PINCE, fin: S2.to + 4 }),
      grelotter({ debut: GRELOTTE, fin: S2.to + 4 }),
    ],
  };
}
export const PlanS02: React.FC<{ f: number }> = ({ f }) => {
  const b = basculeHiver(f);
  const look = b < 0.5 ? 'printemps' : 'hiver';
  const j = jardinS02(f);
  return (
    <Stage width={W} height={H} cam={camS02(f)} look={mixLook(LOOKS_MAISON.printemps, LOOKS_MAISON.hiver, b)} frame={f} shadowSize={8} shadowCenter={[2.4, 0.5, 7.0]}>
      <MaisonTerrain f={f} look={look} {...BASE} neige={j.neige} />
      <SousJardin f={f} {...j} />
      <MondoGuide {...propsMondoS02(f)} />
    </Stage>
  );
};

// ———————————————————— S03 : la cuvette se pose, le tuyau file sous le jardin jusqu'au trou ————————————————————
/** la cuvette s'écrase (cuvette = 0,225) sur « cuvette » ; les tuyaux de la maison se tracent ensuite */
const CUVETTE_DUREE = 40;
const CUVETTE_DEBUT = motDe('L03', 'cuvette') - Math.round(0.225 * CUVETTE_DUREE);
export const CUVETTE_IMPACT = motDe('L03', 'cuvette');
/** le tuyau enterré part sur « tuyau » et touche le trou sur « jardin » */
export const TUYAU = motDe('L03', 'tuyau');
export const TUYAU_FIN = motDe('L03', 'jardin') + 4;
const MOUV_DEBUT = TUYAU - 4;
/** look « maison ouverte » resserré dès le premier rendu (jamais délavé) */
const LOOK_S03: Look = { ...LOOKS_MAISON.printemps, exposure: 0.86, contrast: 0.18, saturation: 0.22, bloom: 0.26 };
const CAM_S03_A = orbite([3.25, 0.85, -0.95], 90, 8, 6.6, 40);
const CAM_S03_B = orbite([3.25, 0.82, -0.9], 90, 8, 6.0, 40);
/** travelling latéral (toujours de face sur la coupe) qui suit la tête du tuyau, puis léger 3/4 sur la cabane */
const CAM_S03_M = orbite([3.7, -0.1, 2.6], 88, 9, 8.4, 40);
const CAM_S03_C = orbite([3.3, -0.3, 6.6], 72, 12, 9.5, 40);
const MOUV_MILIEU = Math.round((MOUV_DEBUT + TUYAU_FIN) / 2);
export function camS03(f: number): Cam {
  let c = mixCam(CAM_S03_A, CAM_S03_B, E.out(lin(f, S3.from, MOUV_DEBUT)));
  c = mixCam(c, CAM_S03_M, E.in(lin(f, MOUV_DEBUT, MOUV_MILIEU)));
  c = mixCam(c, CAM_S03_C, E.out(lin(f, MOUV_MILIEU, TUYAU_FIN + 4)));
  c = secousse(c, f, CUVETTE_IMPACT, 0.04, 10);
  c = secousse(c, f, TUYAU_FIN, 0.04, 10);
  return vit(c, f, 0.8, 's03');
}
export const PlanS03: React.FC<{ f: number }> = ({ f }) => {
  const m = E.inOut(lin(f, MOUV_DEBUT, TUYAU_FIN + 2));
  const centre: V3 = [3.0 + 0.4 * m, 1.0 - 1.2 * m, -0.9 + 6.4 * m];
  return (
    <Stage width={W} height={H} cam={camS03(f)} look={LOOK_S03} frame={f} shadowSize={5 + 4 * m} shadowCenter={centre}>
      <MaisonTerrain f={f} look="printemps" {...BASE} coupe={1} />
      <InterieurMaison f={f} look="printemps" />
      <PlomberieMaison f={f} cuvette={lin(f, CUVETTE_DEBUT, CUVETTE_DEBUT + CUVETTE_DUREE)} />
      <SousJardin f={f} trou={1} cabane={1} tuyau={E.inOut(lin(f, TUYAU - 2, TUYAU_FIN))} />
    </Stage>
  );
};

// ———————————————————— S04 : le réservoir en coupe, chasse, flotteur ————————————————————
/** la chasse part sur « (l')eau » */
export const CHASSE = motDe('L04', 'eau') - 2;
/** le clapet se referme (0,44) sur « réservoir » : c'est le « clac » du plan */
export const CLAPET = motDe('L04', 'réservoir') + 1;
/** le flotteur remonte et coupe l'eau (0,92) sur « flotteur » */
export const FLOTTEUR = motDe('L04', 'flotteur') + 2;
export const chasseS04 = (f: number) =>
  morceaux(f, [
    [CHASSE, 0],
    [CLAPET - 6, 0.36],
    [CLAPET, 0.44],
    [FLOTTEUR, 0.92],
    [FLOTTEUR + 12, 1],
  ]);
/** image où le flotteur, en bas, ouvre le robinet (cycle 0,1) */
export const ROBINET = (() => {
  for (let f = CHASSE; f < FLOTTEUR; f++) if (chasseS04(f) >= 0.1) return f;
  return CHASSE + 8;
})();
const LOOK_S04: Look = { ...LOOKS_MAISON.interieur, exposure: 0.88, contrast: 0.16, saturation: 0.16, bloom: 0.3 };
const R0 = RP.cameras.reservoir;
const zoom = (c: Cam, k: number): Cam => ({ ...c, pos: c.pos.map((v, i) => c.target[i] + (v - c.target[i]) * k) as V3 });
const CAM_S04_A = zoom(R0, 1.12);
const CAM_S04_B = zoom(R0, 0.97);
export function camS04(f: number): Cam {
  const c = mixCam(CAM_S04_A, CAM_S04_B, E.out(lin(f, S4.from, S4.to)));
  return vit(secousse(c, f, CLAPET, 0.008, 9), f, 0.12, 's04');
}
export const PlanS04: React.FC<{ f: number }> = ({ f }) => (
  <Stage width={W} height={H} cam={camS04(f)} look={LOOK_S04} frame={f} shadowSize={RP.ombres.reservoir} shadowCenter={[0, 0.1, 0]}>
    <ReservoirCoupe f={f} chasse={chasseS04(f)} />
  </Stage>
);
