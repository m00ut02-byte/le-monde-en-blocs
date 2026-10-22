import React from 'react';
import { AbsoluteFill } from 'remotion';
import { Stage } from '../../../kit/Stage';
import type { Cam, V3 } from '../../../kit/camera';
import { mixCam } from '../../../kit/camera';
import { GESTES as G, LUMIERE_MONDO, MondoGuide, poseMondoGuide } from '../../../marque';
import type { MondoGuideProps } from '../../../marque';
import { Detroit, MurBlocs, REPERES_DETROIT as R, lookDetroit } from '../../decors/index';
import { H, SHOTS, W, motDe } from '../../timing';
import { clamp01, lerp, rampe, vivante } from './commun';

// S13 — L13 « Ce petit détroit de 14 kilomètres, c'est tout ce qui empêche la Méditerranée de disparaître. »
// A (début → « c'est ») : le détroit d'aujourd'hui comme en S01, le mur complet en travers, le courant file
//   tranquillement ; lente avancée.
// B (« c'est » → fin du plan) : rapproché sur le dernier bloc et la plage marocaine. Mondo (moment 4) regarde à gauche,
//   à droite, l'air de rien… sur « disparaître » il donne une pichenette au dernier bloc, qui saute du mur et retombe
//   sur la plage ; il se détourne et sifflote (notes qui montent), et reste jusqu'à la fin du plan (fin de marque).

const S = SHOTS.S13;
/** coupe A → B, 4 images avant « c'est » */
export const S13_COUPE = motDe('L13', "c'est") - 4;
/** pichenette de la lune sur le dernier bloc */
export const S13_TAPE = motDe('L13', 'dispara') - 2;
const DUREE_RETIRE = 30;
/** le bloc retombe sur la plage (retire = 0,75) */
export const S13_POSE = S13_TAPE + Math.round(0.75 * DUREE_RETIRE);
/** début du sifflotement */
export const S13_SIFFLE = S13_POSE + 6;
export const retireS13 = (f: number) => clamp01((f - S13_TAPE) / DUREE_RETIRE);

// ——— A : large ———
const CA0 = R.cameras.s13;
const vers = (c: Cam, k: number): Cam => ({ ...c, pos: [lerp(c.pos[0], c.target[0], k), lerp(c.pos[1], c.target[1], k), lerp(c.pos[2], c.target[2], k)] });
const CA1 = vers(CA0, 0.1);
const camA = (f: number): Cam => vivante(mixCam(CA0, CA1, rampe(f, S.from, S13_COUPE + 10)), f, 2);

// ——— B : rapproché, depuis le goulet (côté Atlantique), au ras de l'eau ———
// La caméra conseillée s13Pres laissait Mondo dans la bande des sous-titres, un tiers bas de sable uni et le bloc
// retombait hors champ : on filme depuis l'eau, Mondo à droite, le mur qui fuit à gauche, la plage où le bloc retombe
// derrière lui, l'eau du détroit au premier plan.
const PB: V3 = [-250, Math.max(45, R.hauteurSol(-250, 600, 'aujourdhui') + 22), 600];
const MONDO_SOL = R.mur.mondo.at;
const AVANT = [0.887, 0, 0.461] as const;
/** inclinaison : Mondo ≈ 80 px au-dessus du centre (≈ y 880) */
const PENTE = Math.atan2(PB[1] - (MONDO_SOL[1] + 11), 257) + (1.7 * Math.PI) / 180;
const CB0: Cam = { pos: PB, target: [PB[0] + 300 * AVANT[0], PB[1] - 300 * Math.tan(PENTE), PB[2] + 300 * AVANT[2]], fov: 40 };
const CB1 = vers(CB0, 0.06);
const camB = (f: number): Cam => vivante(mixCam(CB0, CB1, rampe(f, S13_COUPE, S.to)), f, 0.6);
export const camS13 = (f: number): Cam => (f < S13_COUPE ? camA(f) : camB(f));

// ——— Mondo, sur la plage à gauche du dernier bloc ———
const M = R.mur.mondo;
const TAILLE = M.echelle;
/** centre du corps : diamètre 1,5 × taille, posé sur la plage */
/** rapproché du dernier bloc (la place conseillée le laissait à un bloc de distance : la pichenette ne le touchait pas) */
const XM = -27, ZM = 724;
const CENTRE: V3 = [XM, Math.max(M.at[1], R.hauteurSol(XM, ZM, 'aujourdhui')) + 0.75 * TAILLE + 0.4, ZM];
const BLOC: V3 = [R.mur.dernier[0] - 15, R.mur.dernier[1] + 12, R.mur.dernier[2] + 8];
const ESPAGNE: V3 = [CENTRE[0] + 60, CENTRE[1] + 10, CENTRE[2] - 400];
const LARGE: V3 = [CENTRE[0] - 300, CENTRE[1] + 10, CENTRE[2] + 60];
const CIEL: V3 = [CENTRE[0] - 60, CENTRE[1] + 120, CENTRE[2] + 140];
const tout = motDe('L13', 'tout');
const empeche = motDe('L13', 'emp');
export const propsMondoS13 = (f: number): MondoGuideProps => ({
  f,
  cam: camB,
  depuis: S13_COUPE,
  monde: { at: CENTRE, taille: TAILLE },
  lumiere: LUMIERE_MONDO.desert,
  retard: 0,
  faceCamera: 0.3,
  parole: f >= S13_SIFFLE ? 3 : undefined,
  gestes: [
    // l'air de rien : coups d'œil à gauche, à droite
    G.exprimer({ debut: S13_COUPE, fin: S13_TAPE + 2, expression: 'curieux' }),
    G.regarder({ debut: S13_COUPE + 2, fin: tout + 6, vers: ESPAGNE, tete: 1 }),
    G.regarder({ debut: tout + 7, fin: empeche + 4, vers: LARGE, tete: 1 }),
    G.regarder({ debut: empeche + 5, fin: S13_POSE + 2, vers: BLOC, tete: 1 }),
    // la pichenette
    G.tapoter({ debut: S13_TAPE, cible: BLOC, coups: 1, hauteur: 0.2 }),
    G.sursauter({ a: S13_POSE, force: 0.5, duree: 8, expression: null }),
    // il se détourne et sifflote
    G.regarder({ debut: S13_POSE + 3, fin: S.to + 60, vers: CIEL, tete: 1 }),
    G.exprimer({ debut: S13_POSE + 3, fin: S.to + 60, expression: 'joie' }),
    G.hocher({ a: S13_SIFFLE + 4, fois: 4, periode: 12, amplitude: 7 }),
    G.clin({ a: S.to - 22 }),
  ],
});

/** notes de musique en pixels qui montent de Mondo pendant qu'il sifflote (calque 2D, pas un texte) */
const Notes: React.FC<{ f: number; x: number; y: number; d: number }> = ({ f, x, y, d }) => {
  const px = Math.max(5, Math.round(d * 0.05));
  const forme = (double: boolean, k: string) => {
    const r = (cx: number, cy: number, w: number, h: number, n: string) => <rect key={k + n} x={cx * px} y={cy * px} width={w * px} height={h * px} />;
    return double
      ? [r(0, 4, 2.5, 2, 'a'), r(1.5, 0, 1, 5, 'b'), r(3.5, 3.4, 2.5, 2, 'd'), r(5, -0.6, 1, 5, 'e'), r(1.5, -0.6, 4.5, 1, 'f')]
      : [r(0, 4, 2.5, 2, 'a'), r(1.5, 0, 1, 5, 'b'), r(2.5, 0, 1.5, 1, 'c'), r(3.5, 1, 1, 1, 'g')];
  };
  const notes = [0, 14, 28, 42, 56].map((t0, i) => {
    const t = (f - S13_SIFFLE - t0) / 34;
    if (t < 0 || t > 1) return null;
    const nx = x + d * (0.42 + 0.18 * t) + Math.sin(t * 6 + i) * d * 0.06;
    const ny = y - d * (0.45 + 0.7 * t);
    const o = Math.min(1, t * 6) * Math.min(1, (1 - t) * 4);
    const s = 0.8 + 0.3 * Math.sin(Math.min(1, t * 4) * Math.PI);
    const double = i % 2 === 1;
    return (
      <g key={i} transform={`translate(${nx} ${ny}) scale(${s}) rotate(${Math.sin(t * 5 + i) * 10})`} opacity={o}>
        <g fill="#1b2a3a" transform={`translate(${px * 0.45} ${px * 0.45})`}>{forme(double, 'o')}</g>
        <g fill="#ffffff">{forme(double, 'b')}</g>
      </g>
    );
  });
  return (
    <svg width={W} height={H} style={{ position: 'absolute', inset: 0 }}>
      {notes}
    </svg>
  );
};

export const PlanS13: React.FC<{ f: number }> = ({ f }) => {
  if (f < S13_COUPE) {
    const cam = camA(f);
    return (
      <AbsoluteFill style={{ background: '#7fb4dc' }}>
        <Stage width={W} height={H} cam={cam} look={lookDetroit('soleil', cam)} shadowSize={R.ombres.s13} frame={f}>
          <Detroit f={f} courant={0.55} />
          <MurBlocs f={f} blocs={R.mur.n} />
        </Stage>
      </AbsoluteFill>
    );
  }
  const cam = camB(f);
  const pm = propsMondoS13(f);
  const pose = poseMondoGuide(pm);
  return (
    <AbsoluteFill style={{ background: '#7fb4dc' }}>
      <Stage width={W} height={H} cam={cam} look={lookDetroit('soleil', cam)} shadowSize={220} shadowCenter={[0, MONDO_SOL[1], 730]} frame={f}>
        <Detroit f={f} courant={0.55} />
        <MurBlocs f={f} blocs={R.mur.n} retire={retireS13(f)} />
        <MondoGuide {...pm} />
      </Stage>
      {f >= S13_SIFFLE ? <Notes f={f} x={pose.ecran.x} y={pose.ecran.y} d={pose.ecran.largeur} /> : null}
    </AbsoluteFill>
  );
};
