import React from 'react';
import { AbsoluteFill } from 'remotion';
import { Stage } from '../../../kit/Stage';
import { project } from '../../../kit/camera';
import type { Cam, V3 } from '../../../kit/camera';
import { GESTES as G, LUMIERE_MONDO, MondoGuide } from '../../../marque';
import type { MondoGuideProps } from '../../../marque';
import {
  Ascenseurs, BureauSommet, LOOKS_SOL, Pendule, REPERES_RESEAUX as RR, REPERES_TOUR as RT, ReseauEau, SolVille, TourGratteCiel,
  camSuitTour, deformePoint,
} from '../../decors/index';
import type { EtatDeformation } from '../../decors/index';
import { Eclair, flashEclair } from '../../objets/index';
import { SHOTS, ligne, motDe } from '../../timing';
import { H, W, derive, lerp, lin, mixCam, secousse, ss } from './commun';

// Plans S10-S12 du chapitre C4 (vidéo 17). f = image GLOBALE ; tout est calé sur SHOTS / motDe.
// État de la tour (brief) : ossature, noyau, forme = 1 ; S10-S11 balance 0,15, coupe 1 ; S12 coupe 0 (on sort : tour finie),
// vitres 0 → 1, paratonnerre 0 → 1, déformation nulle. Bureau du sommet et pendule toujours posés (raccord C3).

const cam = (pos: V3, target: V3, fov: number, near = 0.5): Cam => ({ pos, target, fov, near, far: 6000 });

export const I = {
  robinet: motDe('L10', 'robinet'),
  alors10: motDe('L10', 'Alors'),
  pompes: motDe('L10', 'pompes'),
  vingt: motDe('L10', '20'),
  cable: motDe('L11', 'câble'),
  lourd: motDe('L11', 'lourd'),
  alors11: motDe('L11', 'Alors'),
  mi: motDe('L11', 'mi-hauteur'),
  vitres: motDe('L12', 'vitres'),
  paratonnerre: motDe('L12', 'paratonnerre'),
  felicitations: motDe('L12', 'Félicitations'),
  gratte: motDe('L12', 'gratte'),
};

/** décor commun du haut de la tour (S10-S11) */
const Haut: React.FC<{ f: number; e: EtatDeformation; ville?: boolean }> = ({ f, e, ville = true }) => (
  <>
    <SolVille f={f} pieux={1} radier={1} look="jour" deformation={e} ville={ville} />
    <TourGratteCiel f={f} deformation={e} beton={1} acier={1} noyau={1} forme={1} coupe={1} />
    <BureauSommet f={f} deformation={e} tangue={1} calme={1} />
    <Pendule f={f} deformation={e} pose={1} amortit={1} />
  </>
);

// ════════════════════════ S10 : robinet à sec, pompes par paliers, robinet qui coule ════════════════════════
const P10 = SHOTS.S10;
export const ETAT_S10_11 = (f: number): EtatDeformation => ({ f, balance: 0.15 });
/** coupe vers la gaine sur « Alors », retour au robinet quand l'eau arrive au 95e */
export const COUPE_POMPES = I.alors10 + 1;
export const POMPES = [I.pompes - 3, I.vingt + 2] as const;
export const COUPE_ROBINET = POMPES[1] + 1;
export const pompesS10 = (f: number) => lin(POMPES[0], POMPES[1], f);
/** pompe k (0…3) démarre vers pompes = 0,25 k + 0,03 */
export const DEMARRE_POMPE = [0, 1, 2, 3].map((k) => Math.round(lerp(POMPES[0], POMPES[1], 0.25 * k + 0.03)));
export const robinetS10 = (f: number) => {
  if (f < COUPE_POMPES) return 0.1 * lin(P10.from + 3, I.robinet, f) + 0.4 * lin(I.robinet, I.alors10, f);
  return 0.5 + 0.5 * lin(COUPE_ROBINET + 1, COUPE_ROBINET + 18, f);
};
/** l'eau coule au robinet (robinet = 0,58) */
export const COULE = COUPE_ROBINET + 1 + Math.round(0.16 * 17);
const yD = (n: number) => 4 * n + 0.4;
/** hauteur suivie par la caméra des pompes : de l'eau stagnante (étage 14) à la pompe du 20e, puis palier par palier */
const yPompes = (f: number) => {
  if (f < POMPES[0]) return lerp(54, yD(20), ss(COUPE_POMPES + 2, POMPES[0], f));
  const k = Math.min(3.999, pompesS10(f) * 4);
  const i = Math.floor(k);
  const fr = k - i;
  if (i < 3) return lerp(yD(20 + 20 * i), yD(40 + 20 * i), ss(0.7, 1, fr));
  return lerp(yD(80), yD(80) + 8, ss(0.4, 1, fr));
};
const camPompes = (f: number): Cam => {
  const y = yPompes(f);
  const c = cam([-22, y + 3.2, 19], [-15.4, y + 1.6, -13], 42);
  return derive(c, f, 0.12);
};
const ROBINET = RR.cameras.robinet;
const ROBINET_A = cam([ROBINET.pos[0] + 0.6, ROBINET.pos[1] + 0.4, ROBINET.pos[2] + 1.4], ROBINET.target, ROBINET.fov);
export const camS10 = (f: number): Cam => {
  const e = ETAT_S10_11(f);
  if (f < COUPE_POMPES) return derive(camSuitTour(mixCam(ROBINET_A, ROBINET, ss(P10.from, COUPE_POMPES, f)), e), f, 0.02);
  if (f < COUPE_ROBINET) return camSuitTour(camPompes(f), e);
  return derive(camSuitTour(mixCam(ROBINET, ROBINET_A, ss(COUPE_ROBINET, P10.to + 10, f)), e), f, 0.02);
};

export const PlanS10: React.FC<{ f: number }> = ({ f }) => {
  const e = ETAT_S10_11(f);
  return (
    <AbsoluteFill>
      <Stage width={W} height={H} cam={camS10(f)} look={LOOKS_SOL.jour} frame={f} shadowSize={40}>
        <Haut f={f} e={e} ville={false} />
        <ReseauEau f={f} deformation={e} pompes={f < COUPE_POMPES ? 0 : pompesS10(f)} robinet={robinetS10(f)} />
      </Stage>
    </AbsoluteFill>
  );
};

// ════════════════════════ S11 : le câble unique lâche, deux ascenseurs et le palier du 50e ════════════════════════
const P11 = SHOTS.S11;
/** le câble s'étire de « câble » à « lourd » ; la fibre lâche (0,78-0,84) PILE sur « lourd » */
export const FIBRE = I.lourd + 1;
export const cableS11 = (f: number) => {
  if (f < FIBRE - 3) return 0.76 * ss(I.cable - 2, FIBRE - 3, f);
  if (f < FIBRE + 4) return lerp(0.76, 0.84, lin(FIBRE - 3, FIBRE + 4, f));
  return lerp(0.84, 1, lin(FIBRE + 4, I.alors11, f));
};
export const COUPE_RELAIS = I.alors11 + 1;
export const RELAIS = [COUPE_RELAIS + 2, I.mi + 15] as const;
export const relaisS11 = (f: number) => lin(RELAIS[0], RELAIS[1], f);
/** ding : flèches vertes (relais 0,62-0,7) */
export const DING = Math.round(lerp(RELAIS[0], RELAIS[1], 0.64));
export const cabineS11 = (f: number) => (f < I.mi ? 0.38 * ss(COUPE_RELAIS, I.mi - 1, f) : 0.38 + 0.24 * lin(I.mi + 3, P11.to, f));

const CABLE = RR.cameras.cable;
const CABLE_LARGE = cam([26, 374, 64], [12, 383, -8], 44);
const CABLE_SERRE = cam([CABLE.pos[0], 385.6, 12], [12, 383.6, -8], 44); // la fibre (y 386) au-dessus des sous-titres
const PALIER = RR.cameras.palier;
const PALIER_LARGE = cam([11.5, 206.5, 62], [10.5, 203.5, -6], 46);
export const camS11 = (f: number): Cam => {
  const e = ETAT_S10_11(f);
  if (f < COUPE_RELAIS) {
    const c = mixCam(CABLE_LARGE, CABLE_SERRE, ss(P11.from + 4, FIBRE - 6, f), true);
    return camSuitTour(derive(secousse(c, f, FIBRE, 0.35), f, 0.05), e);
  }
  return camSuitTour(derive(mixCam(PALIER_LARGE, PALIER, ss(COUPE_RELAIS + 16, I.mi + 2, f), true), f, 0.05), e);
};

export const PlanS11: React.FC<{ f: number }> = ({ f }) => {
  const e = ETAT_S10_11(f);
  const relais = f >= COUPE_RELAIS;
  return (
    <AbsoluteFill>
      <Stage width={W} height={H} cam={camS11(f)} look={LOOKS_SOL.jour} frame={f} shadowSize={50}>
        <Haut f={f} e={e} ville={false} />
        <ReseauEau f={f} deformation={e} pompes={1} robinet={1} />
        {relais ? (
          <Ascenseurs f={f} deformation={e} etat="relais" relais={relaisS11(f)} cabine={cabineS11(f)} />
        ) : (
          <Ascenseurs f={f} deformation={e} etat="unique" cabine={0.6} cableEtire={cableS11(f)} />
        )}
      </Stage>
    </AbsoluteFill>
  );
};

// ════════════════════════ S12 : vitres, éclair, recul au coucher ════════════════════════
const P12 = SHOTS.S12;
export const ETAT_S12 = (f: number): EtatDeformation => ({ f });
/** le mur-rideau monte de « vitres » au dernier étage, juste avant le paratonnerre */
export const VITRES = [I.vitres - 4, I.paratonnerre - 2] as const;
export const vitresS12 = (f: number) => lin(VITRES[0], VITRES[1], f);
/** coupe sur le sommet (ciel d'orage) avant « paratonnerre » */
export const COUPE_ORAGE = I.paratonnerre - 10;
export const MAT = [I.paratonnerre - 6, I.paratonnerre + 2] as const;
export const paratonnerreS12 = (f: number) => lin(MAT[0], MAT[1], f);
export const ECLAIR = I.paratonnerre + 1;
/** l'éclair touche la pointe à t = 0,1 */
export const IMPACT_ECLAIR = ECLAIR + 3;
export const eclairS12 = (f: number) => (f - ECLAIR) / 30;
export const COUPE_COUCHER = I.felicitations - 1;
export const MONDO_SURGIT = I.felicitations + 5;
export const RECUL = [I.felicitations + 16, I.gratte + 16] as const;
export const LUMIERES = [RECUL[0] + 6, RECUL[1] + 26] as const;

/** front du mur-rideau (m) : l'étage n est vitré à vitres = 0,85 n / 99 + 0,15 */
const frontVitres = (f: number) => Math.max(0, Math.min(400, ((vitresS12(f) - 0.08) / 0.85) * 400));
const camVitres = (f: number): Cam => {
  const ty = Math.max(70, Math.min(330, frontVitres(f) - 6));
  return derive(cam([118, ty - 34, 196], [0, ty, -2], 46, 1), f, 0.6);
};
const SOMMET_ORAGE_A = cam([50, 410, 84], [0, 407, -2], 44, 1);
const SOMMET_ORAGE_B = cam([46, 412, 78], [0, 408, -2], 44, 1);
const SOMMET_COUCHER = cam([58, 404, 98], [2, 410, -2], 44, 1);
/** dernière image : 3/4 en légère contre-plongée, tour du 20e étage au paratonnerre (≈ 27 % de la largeur à mi-hauteur), ville au coucher en bas */
const FINAL_A = cam([205, 130, 220], [0, 238, -5], 64, 2);
const FINAL_B = cam([198, 128, 212], [0, 236, -5], 64, 2);
export const camS12 = (f: number): Cam => {
  if (f < COUPE_ORAGE) return camVitres(f);
  if (f < COUPE_COUCHER) return secousse(mixCam(SOMMET_ORAGE_A, SOMMET_ORAGE_B, ss(COUPE_ORAGE, COUPE_COUCHER, f)), f, IMPACT_ECLAIR, 0.6);
  if (f < RECUL[1]) return mixCam(derive(SOMMET_COUCHER, f, 0.15), FINAL_A, ss(RECUL[0], RECUL[1], f), true);
  return mixCam(FINAL_A, FINAL_B, ss(RECUL[1], P12.to + 20, f));
};

// ——— Mondo 4 : surgit sur le toit sur « Félicitations », content, reste jusqu'à la fin ———
/** point du toit (couronne, à gauche du mât : loin du filigrane) où il se pose ; tailleMax le garde lisible dans le recul */
const TOIT_MONDO: V3 = [-5, 400.4, 2];
const BORD_TOIT: [V3, V3] = [[-11, 400.4, 7], [11, 400.4, 7]];
const ecranMondo = (f: number) => {
  const c = camS12(f);
  const p = project(c, TOIT_MONDO, W, H);
  const recul = ss(RECUL[0], RECUL[1], f);
  const largeur = lerp(300, 175, recul);
  const d = [TOIT_MONDO[0] - c.pos[0], TOIT_MONDO[1] - c.pos[1], TOIT_MONDO[2] - c.pos[2]];
  const ax = [c.target[0] - c.pos[0], c.target[1] - c.pos[1], c.target[2] - c.pos[2]];
  const n = Math.hypot(ax[0], ax[1], ax[2]);
  const distance = (d[0] * ax[0] + d[1] * ax[1] + d[2] * ax[2]) / n;
  return { x: p.x - lerp(20, 60, recul), y: p.y - largeur * 0.46, largeur, distance, sol: 400.4, tailleMax: 9 };
};
export const propsMondoS12 = (f: number): MondoGuideProps => ({
  f,
  cam: camS12,
  depuis: COUPE_COUCHER,
  ecran: ecranMondo(f),
  retard: 0,
  lumiere: LUMIERE_MONDO.soir,
  expression: 'joie',
  faceCamera: 0.4,
  visible: f >= MONDO_SURGIT - 8,
  gestes: [
    G.surgir({ a: MONDO_SURGIT, coucou: false, bord: BORD_TOIT, expression: 'joie' }),
    G.regarder({ debut: MONDO_SURGIT + 8, fin: P12.to + 40, vers: [0, 0], tete: 0.8 }),
    G.rebondir({ a: I.gratte + 2, force: 0.7, surprise: 0, joie: 30 }),
    G.sursauter({ a: ligne('L12').to + 14, force: 0.45, duree: 9, expression: null }),
    G.clin({ a: P12.to - 18 }),
  ],
});

export const PlanS12: React.FC<{ f: number }> = ({ f }) => {
  const e = ETAT_S12(f);
  const orage = f >= COUPE_ORAGE && f < COUPE_COUCHER;
  const coucher = f >= COUPE_COUCHER;
  const fl = orage ? flashEclair(eclairS12(f)) : 0;
  const lookSol = coucher ? 'coucher' : orage ? 'orage' : 'jour';
  const look = coucher ? LOOKS_SOL.coucher : orage ? { ...LOOKS_SOL.orage, exposure: LOOKS_SOL.orage.exposure + 0.35 * fl } : LOOKS_SOL.jour;
  return (
    <AbsoluteFill>
      <Stage width={W} height={H} cam={camS12(f)} look={look} frame={f} shadowSize={coucher ? lerp(80, 320, ss(RECUL[0], RECUL[1], f)) : orage ? 70 : 220}>
        <SolVille f={f} pieux={1} radier={1} look={lookSol} deformation={e} />
        <TourGratteCiel
          f={f} deformation={e} beton={1} acier={1} noyau={1} forme={1} coupe={0}
          vitres={vitresS12(f)} paratonnerre={paratonnerreS12(f)} lumieres={coucher ? lin(LUMIERES[0], LUMIERES[1], f) : 0}
        />
        {orage ? <Eclair t={eclairS12(f)} cible={RT.points.paratonnerre} etat={e} depart={[-70, 260, -20]} /> : null}
        {coucher ? <MondoGuide {...propsMondoS12(f)} /> : null}
      </Stage>
    </AbsoluteFill>
  );
};

// ════════════════════════ étiquette (branchée par l'assemblage) ════════════════════════
/** S11 : « SKY LOBBY » vise le palier de l'étage 50 */
export const POSITION_SKYLOBBY_C4 = (f: number) => {
  const r = project(camS11(f), deformePoint(RR.points.palier, ETAT_S10_11(f)), W, H);
  return { x: 540, y: 360, pointe: { x: r.x, y: r.y } };
};
