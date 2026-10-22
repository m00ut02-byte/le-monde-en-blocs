import React from 'react';
import { Stage } from '../../../kit/Stage';
import { mixCam } from '../../../kit/camera';
import type { Cam, V3 } from '../../../kit/camera';
import { E, noise } from '../../../../anim/motion';
import { GESTES as G, LUMIERE_MONDO, MondoGuide, versEcran } from '../../../marque';
import type { MondoGuideProps } from '../../../marque';
import { LOOKS_SOL, REPERES_SOL as RS, SolVille, TourGratteCiel } from '../../decors/index';
import type { EtatDeformation } from '../../decors/index';
import { H, SHOTS, W, motDe } from '../../timing';

// Les trois plans du chapitre C1 (vidéo 17, gratte-ciel). f = image GLOBALE ; aucun numéro d'image en dur.
// S01 : plan large, les 100 étages tombent l'un sur l'autre, la caméra monte avec la pile, Mondo surgit sur le toit.
// S02 : coupe du sol, la tour s'enfonce sur « enfonce » (boue qui remonte), penche sur « penche ».
// S03 : la tour est soulevée sur « Alors », les 5 pieux descendent (1er sur « pieux », dernier sur « rocher »),
//       la fosse se vide et le radier se coule sur « dalle », la tour se repose droite (clac).

const sat = (t: number) => Math.min(1, Math.max(0, t));
const lin = (f: number, a: number, b: number) => sat((f - a) / (b - a));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];

/** caméra portée (léger flottement) */
const vit = (c: Cam, f: number, k: number, g: string): Cam => {
  const d: V3 = [k * noise(g + 'x', f / 40), k * 0.8 * noise(g + 'y', f / 47), k * 0.6 * noise(g + 'z', f / 43)];
  return { ...c, pos: add(c.pos, d), target: add(c.target, [d[0] * 0.4, d[1] * 0.4, d[2] * 0.4]) };
};
/** secousse amortie à l'image a */
const secousse = (c: Cam, f: number, a: number, amp: number, duree = 12): Cam => {
  const t = f - a;
  if (t < 0 || t > duree) return c;
  const k = amp * Math.exp(-t / (duree * 0.3)) * Math.sin(t * 2.1);
  return { ...c, pos: add(c.pos, [k * 0.4, k, 0]), target: add(c.target, [k * 0.3, k * 0.7, 0]) };
};
const cam = (pos: V3, target: V3, fov: number, near = 1): Cam => ({ pos, target, fov, near, far: 6000 });

const S1 = SHOTS.S01, S2 = SHOTS.S02, S3 = SHOTS.S03;

// ———————————————————— S01 ————————————————————
export const EMPILES = motDe('L01', 'empiles');
export const GRATTE = motDe('L01', 'gratte');
/** les étages tombent de « empiles » − 2 jusqu'à 4 images avant « gratte-ciel » : la tour est complète avant le mot */
export const ETAGES_DEBUT = EMPILES - 2;
export const ETAGES_FIN = GRATTE - 4;
/** Mondo surgit sur le toit juste après « gratte-ciel » */
export const MONDO_SURGIT = GRATTE + 4;
export const etagesS01 = (f: number) => lin(f, ETAGES_DEBUT, ETAGES_FIN);
/** hauteur lissée du haut de la pile (m) */
const hautLisse = (f: number) => 400 * sat((etagesS01(f) - 0.02) / 0.96);
export function camS01(f: number): Cam {
  const h = hautLisse(f);
  const fin = E.inOut(lin(f, ETAGES_FIN, S1.to));
  const c = cam(
    [lerp(130, 112, fin), 85 + 0.76 * h - 6 * fin, lerp(330 + 0.1 * h, 330, fin)],
    [0, 22 + 0.885 * h + 40 * (1 - sat(h / 120)) + 18 * fin, -4],
    44,
  );
  return vit(secousse(c, f, ETAGES_FIN + 1, 1.2, 10), f, 1.2, 's01');
}
/** Mondo sur le toit : grand (plan large), le bas caché derrière l'arête avant du toit tant qu'il surgit */
const TAILLE_MONDO_S01 = 19;
const MONDO_S01: V3 = [-2, 400 + 0.75 * 1.5 * TAILLE_MONDO_S01 + 0.3, 6];
const propsMondoS01 = (f: number): MondoGuideProps => ({
  f,
  cam: camS01,
  depuis: S1.from,
  ecran: { x: 830, y: 900, largeur: 170 },
  lumiere: LUMIERE_MONDO.desert,
  expression: 'joie',
  gestes: [
    G.surgir({ a: MONDO_SURGIT }),
    G.regarder({ debut: MONDO_SURGIT + 8, fin: S1.to + 10, vers: [0, 0], tete: 0.7 }),
  ],
  visible: f >= MONDO_SURGIT - 8,
});
/** S01 : brume repoussée et ciel plus franc (la ville reste lisible, rien ne frôle le blanc) */
const LOOK_S01 = { ...LOOKS_SOL.jour, fog: '#9dbbd8', horizon: '#93b9e0', zenith: '#2f74cc', fogNear: 700, fogFar: 4200, exposure: 0.86 };
export const PlanS01: React.FC<{ f: number }> = ({ f }) => {
  const etat: EtatDeformation = { f };
  return (
    <Stage width={W} height={H} cam={camS01(f)} look={LOOK_S01} frame={f} shadowSize={lerp(160, 300, lin(f, ETAGES_DEBUT, ETAGES_FIN))}>
      <SolVille f={f} pieux={0} radier={0} argileEcrasee={0} look="jour" deformation={etat} />
      <TourGratteCiel f={f} deformation={etat} etages={etagesS01(f)} beton={1} coupe={0} />
      <MondoGuide {...propsMondoS01(f)} />
    </Stage>
  );
};

// ———————————————————— S02 ————————————————————
export const MOU = motDe('L02', 'mou');
export const ENFONCE = motDe('L02', 'enfonce');
export const PENCHE = motDe('L02', 'penche');
const ENF = [ENFONCE - 3, ENFONCE + 22] as const;
const PEN = [PENCHE - 2, PENCHE + 12] as const;
/** angle final de la penche (°) */
const PENCHE_MAX = 4;
const penche = (f: number) => {
  const t = lin(f, PEN[0], PEN[1]);
  // dépasse un peu et revient (la tour bascule puis s'arrête)
  return PENCHE_MAX * (E.out(t) + 0.12 * Math.sin(Math.PI * t) * (1 - t));
};
export const etatS02 = (f: number): EtatDeformation => ({ f, enfonce: E.out(lin(f, ENF[0], ENF[1])), penche: penche(f) });
const CAM_S02_A = cam([16, 10, 128], [0, 2, -2], 50);
const CAM_S02_B = cam([18, 6, 118], [0, -1, -2], 50);
const CAM_S02_C = cam([24, 14, 124], [2, 2, -2], 50);
export function camS02(f: number): Cam {
  let c = mixCam(CAM_S02_A, CAM_S02_B, E.inOut(lin(f, S2.from, ENF[1])));
  c = mixCam(c, CAM_S02_C, E.inOut(lin(f, PEN[0] - 4, S2.to)));
  c = secousse(c, f, ENF[0] + 4, 0.8, 14);
  c = secousse(c, f, PEN[1] - 4, 0.9, 12);
  return vit(c, f, 0.5, 's02');
}
export const PlanS02: React.FC<{ f: number }> = ({ f }) => {
  const etat = etatS02(f);
  return (
    <Stage width={W} height={H} cam={camS02(f)} look={LOOKS_SOL.jour} frame={f} shadowSize={RS.ombres.coupe + 20}>
      <SolVille f={f} pieux={0} radier={0} argileEcrasee={etat.enfonce ?? 0} look="jour" deformation={etat} />
      <TourGratteCiel f={f} deformation={etat} beton={1} coupe={1} />
    </Stage>
  );
};

// ———————————————————— S03 ————————————————————
export const ALORS = motDe('L03', 'Alors');
export const PIEUX = motDe('L03', 'pieux');
export const ROCHER = motDe('L03', 'rocher');
export const DALLE = motDe('L03', 'dalle');
/** la tour est soulevée de la boue et se redresse (elle flotte 1,2 m au-dessus pendant les travaux) */
const LEVE = [ALORS - 2, ALORS + 14] as const;
const FLOTTE = -0.15;
/** contacts des pieux (brique : pieux = 0,176 + 0,17 i) : le 1er sur « pieux », le 5e sur « rocher » */
const PAS_PIEU = (ROCHER - PIEUX) / 4;
export const CONTACTS_PIEUX = [0, 1, 2, 3, 4].map((i) => Math.round(PIEUX + i * PAS_PIEU));
const pieuxS03 = (f: number) => sat(0.176 + ((f - PIEUX) * 0.17) / PAS_PIEU);
/** la fosse se vide puis le béton monte, plein sur « dalle » */
const VIDE = [ROCHER + 3, ROCHER + 10] as const;
export const RADIER_PLEIN = DALLE + 2;
const radierS03 = (f: number) => (f < VIDE[1] ? 0.25 * lin(f, VIDE[0], VIDE[1]) : 0.25 + 0.75 * E.out(lin(f, VIDE[1], RADIER_PLEIN)));
/** la tour se repose sur le radier : impact (clac) */
export const TOUR_POSEE = DALLE + 9;
const DESCEND = [TOUR_POSEE - 6, TOUR_POSEE] as const;
export const etatS03 = (f: number): EtatDeformation => {
  const l = E.inOut(lin(f, LEVE[0], LEVE[1]));
  const bob = 0.012 * Math.sin((f - LEVE[1]) / 6) * lin(f, LEVE[1], LEVE[1] + 8);
  let enf = lerp(1, FLOTTE + bob, l);
  if (f >= DESCEND[0]) {
    const d = lin(f, DESCEND[0], DESCEND[1]);
    enf = lerp(FLOTTE, 0, d * d);
    // petit tassement-rebond à l'impact
    const t = f - DESCEND[1];
    if (t > 0) enf = 0.012 * Math.exp(-t / 4) * Math.sin(t * 1.3);
  }
  return { f, enfonce: enf, penche: PENCHE_MAX * (1 - l) };
};
const CAM_S03_A = cam([24, 14, 124], [2, 2, -2], 50);
const CAM_S03_B = cam([12, -10, 92], [0, -16, -2], 50);
const CAM_S03_C = cam([14, -4, 104], [0, -10, -2], 50);
export function camS03(f: number): Cam {
  let c = mixCam(CAM_S03_A, CAM_S03_B, E.inOut(lin(f, LEVE[1] - 4, PIEUX)));
  c = mixCam(c, CAM_S03_C, E.inOut(lin(f, VIDE[0], DALLE)));
  for (const k of CONTACTS_PIEUX) c = secousse(c, f, k, 0.35, 8);
  c = secousse(c, f, TOUR_POSEE, 1.0, 12);
  return vit(c, f, 0.4, 's03');
}
export const PlanS03: React.FC<{ f: number }> = ({ f }) => {
  const etat = etatS03(f);
  const boue = 1 - E.inOut(lin(f, LEVE[0], LEVE[1] + 4));
  return (
    <Stage width={W} height={H} cam={camS03(f)} look={LOOKS_SOL.jour} frame={f} shadowSize={RS.ombres.coupe + 20}>
      <SolVille f={f} pieux={pieuxS03(f)} radier={radierS03(f)} argileEcrasee={boue} look="jour" deformation={etat} />
      <TourGratteCiel f={f} deformation={etat} beton={1} coupe={1} />
    </Stage>
  );
};

/** S03 : « PIEUX » dans le tiers haut, la pointe sur le pieu du milieu (suit la caméra) */
export const positionPieux = (f: number) => {
  const p = versEcran(camS03(Math.max(f, S3.from)), [0, -14, 0.9]);
  return { x: 540, y: 360, pointe: { x: Math.round(p.x), y: Math.round(p.y) } };
};
