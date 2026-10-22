import React from 'react';
import { AbsoluteFill } from 'remotion';
import { Stage } from '../../../kit/Stage';
import { project } from '../../../kit/camera';
import type { Cam, V3 } from '../../../kit/camera';
import { LOOKS_SOL, REPERES_TOUR as RT, SolVille, TourGratteCiel, deformePoint } from '../../decors/index';
import type { EtatDeformation } from '../../decors/index';
import { Fissures, Poussiere, Tourbillons, Vent } from '../../objets/index';
import { SHOTS, motDe } from '../../timing';
import { H, W, derive, lerp, lin, mixCam, secousse, ss } from './commun';

// Plans S04-S06 du chapitre C2 (vidéo 17). Coupe = 1 tout le chapitre (la moitié avant est retirée depuis C1).
// f = image GLOBALE ; tout est calé sur SHOTS / motDe.

const cam = (pos: V3, target: V3, fov: number, near = 0.5): Cam => ({ pos, target, fov, near, far: 6000 });

// ——— instants ———
export const I = {
  lourd: motDe('L04', 'lourd'),
  ecrasent: motDe('L04', 'écrasent'),
  ossature: motDe('L04', 'ossature'),
  solide: motDe('L04', 'solide'),
  vent: motDe('L05', 'vent'),
  plie: motDe('L05', 'plie'),
  roseau: motDe('L05', 'roseau'),
  alors5: motDe('L05', 'Alors'),
  noyau: motDe('L05', 'noyau'),
  vertebrale: motDe('L05', 'vertébrale'),
  tourbillonne: motDe('L06', 'tourbillonne'),
  secoue: motDe('L06', 'secoue'),
};

// ════════════════════════ S04 : écrasement puis ossature d'acier ════════════════════════
const P4 = SHOTS.S04;
/** l'écrasement monte de « lourd » à « écrasent » (+ 8) */
/** en deux crans : un premier tassement sur « lourd », le grand sur « écrasent » */
const ecraseS04 = (f: number) => 0.35 * ss(I.lourd - 2, I.lourd + 8, f) + 0.65 * ss(I.ecrasent - 3, I.ecrasent + 5, f);
/**
 * Ossature : étage n posé (poteaux qui touchent) quand acier = 0,85 n / 99 + 0,0825 (brique tour, fenêtre 0,15).
 * Le premier poteau touche PILE sur « ossature », puis l'acier grimpe les étages du bas (plan serré), puis toute la tour (recul).
 */
const A_PREMIER = 0.0825;
const A_SERRE = 0.26; // ≈ 18 étages finis à la fin du plan serré
export const RECUL_S04 = [I.ossature + 30, I.solide + 2] as const;
export const acierS04 = (f: number) => {
  const v = 0.0055;
  if (f < RECUL_S04[0]) return Math.max(0, A_PREMIER + (f - I.ossature) * v);
  return lerp(A_PREMIER + (RECUL_S04[0] - I.ossature) * v, 1, ss(RECUL_S04[0], P4.to - 4, f));
};
export const ETAT_S04 = (f: number): EtatDeformation => ({ f });

/** plus large : le pied de la tour en coupe, le sol, la rue, une vingtaine d'étages ; on se resserre jusqu'à « ossature » */
const BAS_A = cam([14, 34, 160], [0, 30, -8], 46, 1);
const BAS_B = cam([7, 26, 104], [0, 23, -8], 46, 1);
/** contre-plongée sur la coupe entière : l'acier grimpe jusqu'au toit */
const MONTEE = cam([60, 40, 380], [0, 200, -10], 48, 2);
export const camS04 = (f: number): Cam => {
  if (f < RECUL_S04[0]) return derive(secousse(secousse(mixCam(BAS_A, BAS_B, ss(I.ecrasent + 6, I.ossature + 4, f)), f, I.lourd + 4, 0.5), f, I.ecrasent + 2, 1), f, 0.12);
  return mixCam(BAS_B, MONTEE, ss(RECUL_S04[0], RECUL_S04[1], f), true);
};

/** fissures (effets) : elles s'ouvrent avec l'écrasement, s'effacent quand l'acier remplace le béton */
const fissuresS04 = (f: number) => (f < I.ossature - 6 ? ss(I.lourd - 4, I.ecrasent + 6, f) : 1 - lin(I.ossature - 6, I.ossature + 8, f));

export const PlanS04: React.FC<{ f: number }> = ({ f }) => {
  const e = ETAT_S04(f);
  const recul = ss(RECUL_S04[0], RECUL_S04[1], f);
  return (
    <AbsoluteFill>
      <Stage width={W} height={H} cam={camS04(f)} look={LOOKS_SOL.jour} frame={f} shadowSize={lerp(RT.ombres.coupeBas, 300, recul)}>
        <SolVille f={f} pieux={1} radier={1} look="jour" deformation={e} />
        <TourGratteCiel f={f} deformation={e} beton={1} ecrase={ecraseS04(f)} acier={acierS04(f)} coupe={1} />
        <Fissures t={fissuresS04(f)} face="coupe" y0={0} y1={30} nombre={9} longueur={10} etat={e} />
        <Poussiere f={f} depart={I.lourd + 2} origine={[0, 4, 1.5]} etendue={[17, 3, 1]} direction={[0, 0.25, 1]} pesanteur={3} quantite={14} etat={e} />
        <Poussiere f={f} depart={I.ecrasent} origine={[0, 6, 1.5]} etendue={[19, 5, 1]} direction={[0, 0.35, 1]} pesanteur={2.5} quantite={40} echelle={13} graine={7} etat={e} />
      </Stage>
    </AbsoluteFill>
  );
};

// ════════════════════════ S05 : le vent plie la tour, le noyau la redresse ════════════════════════
const P5 = SHOTS.S05;
/** la tour plie de « pousse » à « roseau », reste pliée, puis se redresse avec le noyau (0,15 résiduel) */
export const NOYAU_S05 = [I.noyau - 6, I.noyau + 40] as const;
const plieS05 = (f: number) => {
  if (f < NOYAU_S05[0]) return 0.15 * ss(I.vent, I.vent + 14, f) + 0.85 * ss(I.vent + 8, I.roseau + 4, f) + 0.04 * Math.sin((f - I.roseau) * 0.35) * lin(I.roseau, I.roseau + 6, f);
  return lerp(1, 0.15, ss(NOYAU_S05[0] + 8, NOYAU_S05[1] + 6, f));
};
export const noyauS05 = (f: number) => ss(NOYAU_S05[0], NOYAU_S05[1], f);
export const ETAT_S05 = (f: number): EtatDeformation => ({ f, plie: plieS05(f) });

const VILLE = cam([150, 150, 610], [8, 200, 0], 44, 2);
const VILLE2 = cam([135, 150, 570], [10, 200, 0], 44, 2);
/** coupe près du noyau : le coffrage orange monte, la caméra le suit */
const NOYAU_CAM = (y: number, e: EtatDeformation): Cam => {
  const [x] = deformePoint([0, y, 0], e);
  return cam([x + 10, y + 10, 118], [x, y - 4, -6], 46, 1);
};
export const COUPE_S05 = I.alors5 + 1;
export const RECUL_S05 = [NOYAU_S05[1] + 2, P5.to - 2] as const;
const FIN_S05 = cam([60, 195, 470], [0, 200, -10], 44, 2);
export const camS05 = (f: number): Cam => {
  const e = ETAT_S05(f);
  if (f < COUPE_S05) return derive(mixCam(VILLE, VILLE2, ss(P5.from, COUPE_S05, f)), f, 0.8);
  const y = lerp(16, 330, noyauS05(f));
  const suit = NOYAU_CAM(y, e);
  if (f < RECUL_S05[0]) return suit;
  return mixCam(suit, FIN_S05, ss(RECUL_S05[0], RECUL_S05[1], f), true);
};

export const PlanS05: React.FC<{ f: number }> = ({ f }) => {
  const e = ETAT_S05(f);
  const large = f < COUPE_S05 || f >= RECUL_S05[0] + 8;
  return (
    <AbsoluteFill>
      <Stage width={W} height={H} cam={camS05(f)} look={LOOKS_SOL.jour} frame={f} shadowSize={large ? 300 : 70}>
        <SolVille f={f} pieux={1} radier={1} look="jour" deformation={e} />
        <TourGratteCiel f={f} deformation={e} beton={1} acier={1} noyau={noyauS05(f)} coupe={1} />
        <Vent f={f} force={ss(I.vent - 10, I.vent + 6, f) * (large ? 1 : 0.35)} etat={e} epaisseur={large ? 4.5 : 1} />
      </Stage>
    </AbsoluteFill>
  );
};

// ════════════════════════ S06 : tourbillons, la tour tremble ════════════════════════
const P6 = SHOTS.S06;
export const TREMBLE_S06 = [I.secoue - 6, I.secoue + 6] as const;
export const ETAT_S06 = (f: number): EtatDeformation => ({
  f,
  plie: 0.15 * (1 - ss(P6.from, P6.from + 24, f)),
  tremble: ss(TREMBLE_S06[0], TREMBLE_S06[1], f),
});
/** caméra FIXE à hauteur du tiers haut : la tour grande au centre, l'horizon et la ville floue en repère fixe */
const PLONGEE_A = cam([14, 338, 232], [8, 350, -10], 46, 3);
const PLONGEE_B = cam([14, 338, 226], [8, 350, -10], 46, 3);
/** légère plongée sur le haut de la tour : brume repoussée */
const LOOK_S06 = { ...LOOKS_SOL.jour, fogNear: 300, fogFar: 1500 };
export const camS06 = (f: number): Cam => secousse(mixCam(PLONGEE_A, PLONGEE_B, ss(P6.from, P6.to, f)), f, I.secoue, 0.8);

export const PlanS06: React.FC<{ f: number }> = ({ f }) => {
  const e = ETAT_S06(f);
  return (
    <AbsoluteFill>
      <Stage width={W} height={H} cam={camS06(f)} look={LOOK_S06} frame={f} shadowSize={300}>
        <SolVille f={f} pieux={1} radier={1} look="jour" deformation={e} />
        <TourGratteCiel f={f} deformation={e} beton={1} acier={1} noyau={1} coupe={1} />
        <Vent f={f} force={0.3} etat={e} epaisseur={1.5} />
        <Tourbillons f={f} force={ss(I.tourbillonne - 14, I.tourbillonne + 4, f)} vue="cote" niveaux={[348, 372, 396]} vitesse={0.9} etat={e} />
      </Stage>
    </AbsoluteFill>
  );
};

// ════════════════════════ étiquettes (branchées par l'assemblage) ════════════════════════
const ecran = (c: Cam, p: V3) => {
  const r = project(c, p, W, H);
  return { x: r.x, y: r.y };
};
/** S04 : « OSSATURE » vise un poteau d'acier des étages du bas (côté gauche de la coupe) */
export const POSITION_OSSATURE_C2 = (f: number) => ({ x: 540, y: 360, pointe: ecran(camS04(f), [-13.5, 10, -0.5]) });
/** S05 : « NOYAU » vise le haut du noyau qui monte (coffrage) */
export const POSITION_NOYAU_C2 = (f: number) => {
  const e = ETAT_S05(f);
  return { x: 540, y: 360, pointe: ecran(camS05(f), deformePoint([0, Math.max(8, noyauS05(f) * 344 - 10), 0], e)) };
};
