import React from 'react';
import { AbsoluteFill } from 'remotion';
import { Stage } from '../../../kit/Stage';
import { project } from '../../../kit/camera';
import type { Cam, V3 } from '../../../kit/camera';
import { Fusee, LOOKS_SITE, REPERES_EQUIPEMENTS, SolPasDeTir, TourOmbilicale } from '../../decors/index';
import type { EtatFusee } from '../../decors/index';
import { Deluge, Flamme, OndesSon, Vapeur } from '../../objets/index';
import { GESTES as G, LUMIERE_MONDO, MondoGuide } from '../../../marque';
import type { MondoGuideProps } from '../../../marque';
import { SHOTS, motDe } from '../../timing';
import { H, W, derive, lerp, lin, mixCam, secousse, ss } from './commun';

// Plans S04-S06 du chapitre C2 (vidéo 18, pas de tir). État de départ (fin de C1) : look jour, tranchée, écorché et
// déflecteur à 1, fusée posée. f = image GLOBALE ; tout est calé sur SHOTS / motDe.

const cam = (pos: V3, target: V3, fov: number, near = 0.5): Cam => ({ pos, target, fov, near, far: 5000 });

export const I = {
  bruit: motDe('L04', 'bruit'),
  vibrations: motDe('L04', 'vibrations'),
  casser: motDe('L04', 'casser'),
  inondes: motDe('L05', 'inondes'),
  million: motDe('L05', 'million'),
  secondes: motDe('L05', 'secondes'),
  nuage: motDe('L05', 'nuage'),
  vapeur: motDe('L05', 'vapeur'),
  remplir: motDe('L06', 'remplir'),
  derniere: motDe('L06', 'dernière'),
  tour: motDe('L06', 'tour'),
  bras: motDe('L06', 'bras'),
};

/** Décor commun du chapitre (pas de tir creusé, vu par l'écorché) */
const Sol: React.FC<{ f: number; eau?: number }> = ({ f, eau = 0 }) => (
  <SolPasDeTir f={f} tranchee={1} ecorche={1} deflecteur={1} eauTranchee={eau} look="jour" />
);

// ════════════════════════ S04 : le bruit, la fusée tremble, les boulons sautent ════════════════════════
const P4 = SHOTS.S04;
export const ETAT_S04 = (f: number): EtatFusee => ({ f, tremble: ss(I.bruit - 2, I.vibrations + 6, f) });
const boulonsS04 = (f: number) => lin(I.casser - 2, I.casser + 26, f);
/** base de la fusée + table et tranchée en coupe dessous ; on se rapproche des boulons jusqu'à « casser » */
const BASE_A = cam([15, 7, 40], [-3, 7, -8], 50);
const BASE_B = cam([9, 4, 21], [-1, 3.5, -9], 50);
export const camS04 = (f: number): Cam =>
  derive(secousse(secousse(mixCam(BASE_A, BASE_B, ss(I.vibrations - 8, I.casser + 2, f)), f, I.bruit + 2, 0.4), f, I.casser + 1, 0.7), f, 0.15);

export const PlanS04: React.FC<{ f: number }> = ({ f }) => {
  const e = ETAT_S04(f);
  return (
    <AbsoluteFill>
      <Stage width={W} height={H} cam={camS04(f)} look={LOOKS_SITE.jour} frame={f} shadowSize={34} shadowCenter={[-2, 0, -9]}>
        <Sol f={f} />
        <Fusee f={f} etat={e} moteurs={1} boulons={boulonsS04(f)} />
        <Flamme f={f} etat={e} force={1} mode="deflecteur" />
        <OndesSon f={f} force={ss(I.bruit - 6, I.bruit + 8, f)} etat={e} />
      </Stage>
    </AbsoluteFill>
  );
};

// ════════════════════════ S05 : le déluge, les anneaux s'éteignent, le nuage de vapeur ════════════════════════
const P5 = SHOTS.S05;
export const ETAT_S05 = (f: number): EtatFusee => ({ f, tremble: lerp(1, 0.1, ss(I.inondes + 4, I.inondes + 40, f)) });
const debitS05 = (f: number) => ss(I.inondes - 3, I.inondes + 5, f);
const vapeurS05 = (f: number) => 0.15 * ss(I.inondes + 6, I.inondes + 26, f) + 0.85 * ss(I.inondes + 20, I.secondes, f);
/** plan moyen sur la table : les gerbes jaillissent ; puis recul jusqu'au plan large (fusée entière dans le nuage) */
const DELUGE_A = cam([13, 11, 52], [-5, 3, -10], 50);
/** fin du recul : la fusée fait ~57 % de la hauteur, le nuage remplit le bas et le milieu et déborde */
const LARGE_B = cam([-3, 33, 54], [-6, 34.5, -10], 52, 1);
export const RECUL_S05 = [I.inondes + 8, I.million + 4] as const; // la caméra monte AVANT que le nuage l'engloutisse
export const camS05 = (f: number): Cam => derive(mixCam(DELUGE_A, LARGE_B, ss(RECUL_S05[0], RECUL_S05[1], f), true), f, 0.25);
/** Mondo 2, surpris dans le nuage */
const MONDO_S05 = I.nuage - 3;
export const propsMondoS05 = (f: number): MondoGuideProps => ({
  f,
  cam: camS05,
  depuis: P5.from,
  ecran: { x: 235, y: 960, largeur: 210, distance: 30 }, // tiers gauche, ENTIER devant le nuage, au-dessus des sous-titres
  lumiere: LUMIERE_MONDO.desert,
  expression: 'surpris',
  ombre: false, // sinon un disque d'ombre gris sur le sol en contrebas
  gestes: [
    G.sursauter({ a: MONDO_S05, force: 1.2, duree: 14 }), // il apparaît d'un bond, surpris
    G.basculer({ a: MONDO_S05 + 22, vers: [-1, 0.25, 0.3], force: 0.55 }), // la vapeur le bouscule
    G.regarder({ debut: MONDO_S05 + 14, fin: P5.to + 10, vers: [0, 40, -10], tete: 0.7 }),
  ],
  visible: f >= MONDO_S05,
});

export const PlanS05: React.FC<{ f: number }> = ({ f }) => {
  const e = ETAT_S05(f);
  return (
    <AbsoluteFill>
      <Stage width={W} height={H} cam={camS05(f)} look={LOOKS_SITE.jour} frame={f} shadowSize={lerp(50, 150, ss(RECUL_S05[0], RECUL_S05[1], f))} shadowCenter={[-12, 0, -12]}>
        <Sol f={f} eau={ss(I.inondes + 4, I.inondes + 30, f)} />
        <Fusee f={f} etat={e} moteurs={1} boulons={1} />
        <Flamme f={f} etat={e} force={1} mode="deflecteur" />
        <OndesSon f={f} force={1} eteint={ss(I.inondes + 6, I.inondes + 40, f)} etat={e} />
        <Deluge f={f} debit={debitS05(f)} />
        <Vapeur f={f} quantite={vapeurS05(f)} sortie="les2" />
        <MondoGuide {...propsMondoS05(f)} />
      </Stage>
    </AbsoluteFill>
  );
};

// ════════════════════════ S06 : les réservoirs, la tour monte, les bras se branchent ════════════════════════
const P6 = SHOTS.S06;
export const ETAT_S06 = (f: number): EtatFusee => ({ f });
const coupeS06 = (f: number) => ss(P6.from + 1, I.remplir - 2, f);
const remplissageS06 = (f: number) => {
  const bas = lerp(1, 0.3, ss(I.remplir - 2, I.derniere + 12, f));
  return lerp(bas, 1, ss(I.bras + 3, P6.to - 1, f));
};
export const monteS06 = (f: number) => lin(I.tour - 8, I.bras - 10, f);
/** bras : le 1er se branche PILE sur « bras » (brique : bras i branché à 0,7 + 0,15 i) */
const BRAS = [I.bras - 12, I.bras + 5] as const;
const brasS06 = (f: number) => lin(BRAS[0], BRAS[1], f);
export const CLACS_BRAS = [0, 1, 2].map((i) => Math.round(BRAS[0] + (BRAS[1] - BRAS[0]) * (0.7 + 0.15 * i)));
/** plan moyen, 3/4 gauche : la fusée ouverte à gauche, la tour monte à droite */
const COUPE_A = cam([-1, 30, 72], [7, 32, -10], 50);
const COUPE_B = cam([1, 31, 68], [7.5, 33, -10], 50);
export const camS06 = (f: number): Cam => derive(mixCam(COUPE_A, COUPE_B, ss(P6.from, P6.to, f)), f, 0.12);

export const PlanS06: React.FC<{ f: number }> = ({ f }) => {
  const e = ETAT_S06(f);
  const r = remplissageS06(f);
  return (
    <AbsoluteFill>
      <Stage width={W} height={H} cam={camS06(f)} look={LOOKS_SITE.jour} frame={f} shadowSize={60} shadowCenter={[6, 0, -10]}>
        <Sol f={f} eau={1} />
        <Fusee f={f} etat={e} boulons={1} coupe={coupeS06(f)} remplissage={r} givre={0.8 * r} />
        <TourOmbilicale f={f} monte={monteS06(f)} bras={brasS06(f)} etat={e} />
      </Stage>
    </AbsoluteFill>
  );
};

// ════════════════════════ étiquettes (branchées par l'assemblage) ════════════════════════
const ecran = (c: Cam, p: V3) => {
  const r = project(c, p, W, H);
  return { x: r.x, y: r.y };
};
/** S05 : « 1 000 000 L » vise les gerbes du déluge, au bord avant gauche de la table */
export const POSITION_MILLION_C2 = (f: number) => ({ x: 540, y: 360, pointe: ecran(camS05(f), [-7, 2, -3]) });
/** S06 : « TOUR OMBILICALE » vise le milieu de la tour, à mesure qu'elle monte */
export const POSITION_TOUR_C2 = (f: number) => ({
  x: 540,
  y: 360,
  pointe: ecran(camS06(f), [13, Math.max(6, REPERES_EQUIPEMENTS.hautTour(monteS06(f)) * 0.6), -6]),
});
