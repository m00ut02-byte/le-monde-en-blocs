import React from 'react';
import { AbsoluteFill } from 'remotion';
import { Stage } from '../../../kit/Stage';
import type { Cam, V3 } from '../../../kit/camera';
import { GESTES as G, LUMIERE_MONDO, MondoGuide, versEcran } from '../../../marque';
import type { MondoGuideProps } from '../../../marque';
import { Pendule, REPERES_SOMMET, SolVille, TourGratteCiel, decalagePendule, deformePoint, dxFlexion } from '../../decors/index';
import type { EtatDeformation } from '../../decors/index';
import { H, SHOTS, W, motDe } from '../../timing';
import { LOOK_C3_COUPE, TOUR_C3, borne, entre, lineaire } from './commun';

// S09 — L09 « Alors tu suspends une boule d'acier de 660 tonnes au sommet. Quand la tour penche d'un côté, la boule part
// de l'autre. C'est un amortisseur. »
// Caméra FIXE en coupe sur l'atrium (cadre en haut, vérins en bas, les deux bords de l'atrium dans le champ) :
//   - « boule » : la sphère descend (`pose`), clac sur « tonnes » ; « 660 T » claque sur « 660 » (calque global) ;
//   - « Quand la tour penche » : la tour balance (balance 1), la boule part à contre-temps (`amortit`) ; repères fixes :
//     un fil à plomb pointillé fixe à l'écran (position de repos) + deux flèches (gris béton = la tour, bronze = la boule)
//     qui pointent chacune du côté où elle part : toujours opposées ;
//   - « amortisseur » : la tour se calme (balance 1 → 0,15) ; AMORTISSEUR pointe la boule ;
//   - Mondo 3, en bas à droite, lève les yeux, émerveillé.

const S = SHOTS.S09;
const BOULE = motDe('L09', 'boule');
const TONNES = motDe('L09', 'tonnes');
const QUAND = motDe('L09', 'quand');
const PENCHE = motDe('L09', 'penche');
const BOULE2 = motDe('L09', 'boule', 1);
const AUTRE = motDe('L09', 'autre');
const AMORTISSEUR = motDe('L09', 'amortisseur');
/** la sphère : descente de BOULE − 4 à CLAC (pose 0,9 ≈ « tonnes ») */
const POSE_A = BOULE - 4;
const POSE_B = POSE_A + Math.max(40, Math.round((TONNES - POSE_A) / 0.9));
const CLAC = POSE_A + Math.round(0.9 * (POSE_B - POSE_A));
export const T09 = { boule: BOULE, tonnes: TONNES, clac: CLAC, quand: QUAND, penche: PENCHE, boule2: BOULE2, autre: AUTRE, amortisseur: AMORTISSEUR };

export const poseS09 = (f: number) => lineaire(f, POSE_A, POSE_B);
export const amortitS09 = (f: number) => entre(f, QUAND - 4, PENCHE + 4);
export const etatS09 = (f: number): EtatDeformation => ({ f, balance: 1 - 0.85 * entre(f, AMORTISSEUR + 2, S.to) });

/** caméra FIXE (aucune dérive) : le cadre de l'écran est le repère. */
export const CAM_S09: Cam = { pos: [0, 348.6, 28.5], target: [0, 351.2, -1], fov: 45, near: 0.5, far: 6000 };
const camS09 = (_f: number): Cam => CAM_S09;

const PX_M = versEcran(CAM_S09, [1, 352, -1]).x - versEcran(CAM_S09, [0, 352, -1]).x;
/** déplacement horizontal (m) de la tour à la hauteur de la boule, et de la boule elle-même */
const dxTour = (f: number) => dxFlexion(352, etatS09(f));
const dxBoule = (f: number) => dxTour(f) + decalagePendule(etatS09(f), amortitS09(f));
const sphere = (f: number): V3 => {
  const p = deformePoint(REPERES_SOMMET.points.sphere, etatS09(f));
  return [p[0] + decalagePendule(etatS09(f), amortitS09(f)), p[1], p[2]];
};
const sphereEcran = (f: number) => versEcran(CAM_S09, sphere(f));

/** Habillage : « 660 T » dans le tiers haut, au-dessus du cadre ; AMORTISSEUR pointe le haut de la boule. */
export const POSITION_660T_C3 = (_f: number) => ({ x: 540, y: 300 });
export const POSITION_AMORTISSEUR_C3 = (f: number) => {
  const s = sphereEcran(f);
  return { x: 540, y: 300, pointe: { x: Math.round(s.x), y: Math.round(s.y - 2.95 * PX_M) } };
};

export function propsMondoS09(f: number): MondoGuideProps {
  const boule = sphere(f);
  return {
    f,
    cam: camS09,
    depuis: S.from,
    ecran: { x: 945, y: 600, largeur: 185, distance: 17 },
    retard: 0,
    lumiere: LUMIERE_MONDO.desert,
    expression: 'curieux',
    verve: 0.5,
    gestes: [
      G.regarder({ debut: S.from, fin: S.to + 10, vers: boule, tete: 1 }),
      G.sursauter({ a: CLAC, force: 0.5, duree: 10, expression: 'surpris' }),
      G.pointer({ a: BOULE2, fin: AUTRE + 12, cible: boule, grossit: 1.2 }),
      G.exprimer({ debut: AUTRE - 2, fin: AMORTISSEUR, expression: 'surpris', joues: true }),
      G.exprimer({ debut: AMORTISSEUR, fin: S.to + 10, expression: 'joie', joues: true }),
      G.hocher({ a: AMORTISSEUR + 4, fois: 2, periode: 7, amplitude: 10 }),
    ],
  };
}

/** Flèche en blocs (pixel art) : `sens` 1 = vers la droite. */
const Fleche: React.FC<{ x: number; y: number; sens: number; couleur: string; ombre: string; opacite: number }> = ({ x, y, sens, couleur, ombre, opacite }) => {
  if (opacite <= 0.01) return null;
  const u = 24; // taille d'un bloc
  // corps 6 × 2 blocs, pointe en escalier 3 blocs
  const blocs: [number, number][] = [];
  for (let i = 0; i < 6; i++) for (let j = 0; j < 2; j++) blocs.push([i, j]);
  for (let k = 0; k < 4; k++) for (let j = -k; j < 2 + k; j++) blocs.push([9 - k, j]);
  const larg = 10 * u;
  return (
    <svg width={larg + 20} height={10 * u} style={{ position: 'absolute', left: x - larg / 2 - 10, top: y - 5 * u, opacity: opacite, overflow: 'visible' }}>
      <g transform={`translate(${10 + (sens > 0 ? 0 : larg)}, ${4 * u}) scale(${sens > 0 ? 1 : -1}, 1)`}>
        {blocs.map(([i, j], n) => (
          <rect key={`o${n}`} x={i * u + 3} y={j * u + 4} width={u} height={u} fill={ombre} />
        ))}
        {blocs.map(([i, j], n) => (
          <rect key={`c${n}`} x={i * u} y={j * u} width={u} height={u} fill={couleur} stroke={ombre} strokeWidth={3} />
        ))}
      </g>
    </svg>
  );
};

/** Repères fixes 2D : fil à plomb pointillé (position de repos) et flèches opposées tour / boule. */
const Reperes: React.FC<{ f: number }> = ({ f }) => {
  const apparait = entre(f, QUAND - 6, QUAND + 4);
  if (apparait <= 0) return null;
  const xRepos = versEcran(CAM_S09, [0, 352, -1]).x;
  const dt = dxTour(f);
  const db = dxBoule(f);
  const s = sphereEcran(f);
  const fleches = entre(f, PENCHE - 4, PENCHE + 4) * (1 - entre(f, S.to - 12, S.to - 2));
  const opT = fleches * borne((Math.abs(dt) - 0.35) / 0.6);
  const opB = fleches * entre(f, BOULE2 - 6, BOULE2 + 2) * borne((Math.abs(db) - 0.12) / 0.25) * borne((Math.abs(dt) - 0.35) / 0.6);
  const sensT = Math.sign(dt) || 1;
  const sensB = -sensT;
  // flèche de la tour : plus haut, sur le côté où elle part, et qui suit la tour
  const xT = xRepos + dt * PX_M + sensT * 230;
  const yT = 1560; // sur la tranche du noyau, sous la bande des sous-titres : elle suit la tour
  return (
    <AbsoluteFill style={{ pointerEvents: 'none' }}>
      <svg width={W} height={H} style={{ position: 'absolute', left: 0, top: 0, opacity: 0.9 * apparait }}>
        <line x1={xRepos} y1={110} x2={xRepos} y2={1170} stroke="#2b2a33" strokeWidth={13} strokeDasharray="30 16" opacity={0.55} />
        <line x1={xRepos} y1={110} x2={xRepos} y2={1170} stroke="#ffd98a" strokeWidth={7} strokeDasharray="30 16" />
      </svg>
      <Fleche x={xT} y={yT} sens={sensT} couleur="#d3dbe6" ombre="#151a22" opacite={opT} />
      <Fleche x={s.x + sensB * 330} y={s.y} sens={sensB} couleur="#ffb02a" ombre="#3a2208" opacite={opB} />
    </AbsoluteFill>
  );
};

export const PlanS09: React.FC<{ f: number }> = ({ f }) => {
  const etat = etatS09(f);
  return (
    <AbsoluteFill style={{ background: '#9fc2e4' }}>
      <Stage width={W} height={H} cam={CAM_S09} look={LOOK_C3_COUPE} shadowSize={18} shadowCenter={[0, 352, -6]} frame={f}>
        <SolVille f={f} pieux={1} radier={1} look="jour" deformation={etat} />
        <TourGratteCiel f={f} deformation={etat} {...TOUR_C3} forme={1} coupe={1} />
        <Pendule f={f} deformation={etat} pose={poseS09(f)} amortit={amortitS09(f)} />
        <MondoGuide {...propsMondoS09(f)} />
      </Stage>
      <Reperes f={f} />
    </AbsoluteFill>
  );
};
