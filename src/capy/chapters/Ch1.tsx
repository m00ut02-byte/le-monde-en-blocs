import React from 'react';
import { AbsoluteFill, random, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { E, blinkAt, bump, kf, noise, saccade, wobble, wobbleCos } from '../../anim/motion';
import { Capi, CapiPose } from '../Capi';
import { Caption, Tuft, useInk } from '../props';
import { Fill, Frame, PAL, Stroke, darken } from '../style';
import { beatClock } from '../timing';

// ============================================================================
// Chapitre 1 — L'accroche (M1.1 → M2.4, 144 images)
//  M1.1  Capi (pose maison) mâchonne un brin d'herbe, l'air blasé : cadrage serré dès l'image 0
//        (plan moyen tête + avant du corps), pas de plan large (le ch. 2 s'ouvre en large : coupe franche).
//  M1.3  Zoom avant d'un cran sur son visage + « Ce capybara mange ses crottes. »
//  M2.3  Il s'arrête net de mâcher, regarde la caméra : « Exprès. »
//        « Rayure de disque » : arrêt sur image d'un temps + secousse.
//  M2.4  Reprise : clignement lent, imperturbable (coupe franche vers le ch. 2).
// ============================================================================

const START_BAR = 1;
const t = beatClock(START_BAR);
const M1_3 = t(1, 3); // 36
const M2_3 = t(2, 3); // 108
const M2_4 = t(2, 4); // 126
const HOME = { x: 470, y: 1250, scale: 1.25 };

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;

/** Brin d'herbe souple : base (0,0), axe +x, longueur L, pointe qui retombe de `droop`. */
const bladeGeom = (L: number, droop: number, w: number) => {
  const c1x = L * 0.5, c1y = -L * 0.24;
  const N = 18;
  const A: string[] = [], B: string[] = [], mid: string[] = [];
  for (let i = 0; i <= N; i++) {
    const u = i / N;
    const x = 2 * (1 - u) * u * c1x + u * u * L;
    const y = 2 * (1 - u) * u * c1y + u * u * droop;
    const dx = 2 * (1 - u) * c1x + 2 * u * (L - c1x);
    const dy = 2 * (1 - u) * c1y + 2 * u * (droop - c1y);
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len, ny = dx / len;
    const hw = (w / 2) * (1 - u * u) * (0.9 + 0.45 * u);
    A.push(`${(x + nx * hw).toFixed(1)} ${(y + ny * hw).toFixed(1)}`);
    B.unshift(`${(x - nx * hw).toFixed(1)} ${(y - ny * hw).toFixed(1)}`);
    if (u > 0.06 && u < 0.78) mid.push(`${x.toFixed(1)} ${y.toFixed(1)}`);
  }
  return { outline: `M ${A.join(' L ')} L ${B.join(' L ')} Z`, rib: `M ${mid.join(' L ')}` };
};

/** Le brin tenu dans la bouche : dessiné DERRIÈRE la tête (enfant de <Capi>), il sort proprement du coin des lèvres.
 *  Il suit l'inclinaison de la tête (même pivot que dans Capi.tsx). */
const MouthBlade: React.FC<{ L: number; angle: number; droop: number; chew: number; headTilt: number }> = ({ L, angle, droop, chew, headTilt }) => {
  const g = bladeGeom(L, droop, 19);
  return (
    <g transform={`rotate(${headTilt} 140 -230)`}>
      <g transform={`translate(${300} ${-202 + chew * 10}) rotate(${angle})`}>
        <Fill d={g.outline} color={PAL.grass} shade={[-4, -5]} />
        <Stroke d={g.rib} color={darken(PAL.grassDark, 0.15)} width={3} opacity={0.5} />
      </g>
    </g>
  );
};

/** Sol « maison » (même courbe que <Ground y={1250}/>) prolongé à gauche et à droite :
 *  le zoom et la secousse ne découvrent jamais son bord. */
const WideGround: React.FC<{ y: number }> = ({ y }) => (
  <Fill
    d={`M -1660 ${y + 180} L -60 ${y + 20} Q 540 ${y - 40} 1140 ${y + 20} L 2740 ${y + 180} L 2740 3000 L -1660 3000 Z`}
    color="#9CCB7A" shade={null} outline={false}
  />
);

/** Touffe qui ondule (cisaillement autour de sa base). */
const SwayTuft: React.FC<{ x: number; y: number; scale: number; a: number }> = ({ x, y, scale, a }) => (
  <g transform={`translate(${x} ${y}) skewX(${a}) translate(${-x} ${-y})`}>
    <Tuft x={x} y={y} scale={scale} />
  </g>
);

/** Traits de concentration « zoom dramatique » (repère écran), pendant l'arrêt sur image.
 *  Pointes effilées qui fusent vers le visage, puis « bouillonnent » (retirage toutes les 2 images). */
const FocusLines: React.FC<{ f: number; cx: number; cy: number; ink: string }> = ({ f, cx, cy, ink }) => {
  if (f < M2_3 - 1 || f > M2_4 + 2) return null;
  const shoot = kf(f, [[M2_3 - 1, 0], [M2_3 + 1, 1, E.out]]);
  const fade = kf(f, [[M2_4 - 2, 1], [M2_4 + 2, 0, E.in]]);
  const gen = Math.floor((f - M2_3 + 1) / 2);
  const out: React.ReactNode[] = [];
  const N = 36;
  for (let i = 0; i < N; i++) {
    const a = -90 + (i + 0.5) * (360 / N) + (random(`fa${i}-${gen}`) - 0.5) * 7;
    if (a > -128 && a < -52) continue; // rien derrière le gros mot
    const r = (a * Math.PI) / 180;
    const R = 1350, rIn = lerp(R, 560 + random(`fr${i}-${gen}`) * 220, shoot);
    const hw = 22 + random(`fw${i}`) * 26;
    const ca = Math.cos(r), sa = Math.sin(r);
    const d = `M ${cx + ca * rIn} ${cy + sa * rIn} L ${cx + ca * R - sa * hw} ${cy + sa * R + ca * hw} L ${cx + ca * R + sa * hw} ${cy + sa * R - ca * hw} Z`;
    out.push(<Fill key={i} d={d} color={ink} shade={null} outline={false} opacity={0.4 * fade} detail />);
  }
  return <g>{out}</g>;
};

export const Ch1: React.FC = () => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const ink = useInk();

  // ---------------------------------------------------------------- temps
  // Arrêt sur image d'un temps (M2.3 → M2.4) : tout le dessin se fige, seule la caméra tremble.
  const frozen = f >= M2_3 && f < M2_4;
  const ft = f < M2_3 ? f : frozen ? M2_3 : f - (M2_4 - M2_3);
  const chewing = f < M2_3;

  // ---------------------------------------------------------------- Capi
  // une mastication par croche (9 images) ; la 12e se referme pile sur M2.3 et ça s'arrête net
  const cyc = Math.min(ft, M2_3) / 9;
  const ph = cyc - Math.floor(cyc);
  const chewAmp = 0.66 + 0.2 * noise('chewA', ft / 9);
  const chew = chewing ? chewAmp * Math.pow(Math.sin(Math.PI * ph), 1.3) : 0;

  // le brin rentre un peu à chaque bouchée (aspiré « spaghetti »)
  const slurp = Math.floor(cyc) + (ph < 0.5 ? 0 : E.inOut((ph - 0.5) / 0.5));
  const L = 172 - 5 * slurp;
  const bladeAngle = -24 + chew * 14 + 1.5 * noise('ba', ft / 14);
  const droop =
    L * 0.16 +
    (chewing ? 11 * Math.sin((2 * Math.PI * (ft - 2.5)) / 9) : 0) +
    wobble(ft, M2_3, 16, 2.2, 3.2) +
    (ft > M2_3 ? 4 * Math.sin((ft - M2_3) / 6) : 0);

  // corps : tassement d'arrivée, respiration, petit ressort au zoom, s'étire en relevant la tête avant M2.3
  const squash =
    0.022 * Math.sin((2 * Math.PI * ft) / 40) +
    wobbleCos(ft, 0, 0.1, 2.3, 4.5) +
    wobble(ft, M1_3, 0.05, 2.6, 5) +
    kf(ft, [[96, 0], [106, -0.04, E.out], [112, -0.04], [124, 0]]);
  const headTilt =
    -1.8 * chew + 1.3 * noise('ht', ft / 20) +
    kf(ft, [[96, 0], [106, -4, E.out], [114, -4], [130, -2.5]]) +
    wobble(ft, M1_3, 2, 2.4, 5) +
    kf(f, [[129, 0], [134, 3, E.out], [143, 0.5]]);
  const rot = 0.6 * noise('rot', ft / 26);

  // yeux : blasé, clignements ; à M2.3 regard caméra (blanc de l'œil visible = « fixe la caméra »)
  // L'œil fermé est dessiné en arc (happy) : pas de grande paupière plaquée en gros plan.
  const lidBase = kf(ft, [[102, 0.45], [107, 0.52]]);
  const quick = Math.min(blinkAt(ft, 16), blinkAt(ft, 64), blinkAt(ft, 93)); // 1 ouvert … 0 fermé
  // clignement lent, pince-sans-rire, après la reprise (M2.4)
  const slow = f < 129 ? 1 : kf(f, [[129, 1], [131, 0, E.in], [137, 0], [141, 1, E.out]]);
  const open = Math.min(quick, slow);
  const closed = open < 0.3;
  const lid = 1 - (1 - lidBase) * open;
  const stare = kf(ft, [[104, 0], [107, 1, E.out]]);
  const surprise = 0.14 * stare * clamp01((open - 0.3) / 0.5);
  const look = saccade(ft, [[0, 0.6], [44, 1], [58, 0.5], [86, 0.8], [105, 0]]);

  const pose: CapiPose = { ...HOME, squash, headTilt, rot };

  // ---------------------------------------------------------------- caméra
  // P = position à l'écran du centre du visage (FOCUS), S = zoom.
  const FOCUS = { x: 752, y: 925 }; // centre du visage (monde)
  // plan d'ouverture : déjà serré (tête + avant du corps, brin entier dans le cadre), légère poussée lente
  const S0 = 1.92 + 0.07 * E.inOut(clamp01(f / 34));
  const P0 = { x: 410, y: 740 };
  const antic = -0.06 * bump(f, 27, 40); // petit recul avant le zoom
  const k1 = f < M1_3 ? 0 : spring({ frame: f - M1_3, fps, config: { damping: 12, stiffness: 150, mass: 0.8 } });
  const push1 = 0.08 * E.inOut(clamp01((Math.min(f, M2_3) - 46) / (M2_3 - 46)));
  const S1 = 2.28, T1 = { x: 420, y: 880 }; // M1.3 : un cran de plus, sur le visage
  // « rayure de disque » : coup de zoom sec + secousse
  const k2 = kf(f, [[M2_3 - 1, 0], [M2_3 + 2, 1, E.out]]);
  const push2 = 0.08 * E.out(clamp01((f - M2_4) / (143 - M2_4)));
  const S2 = 2.78, T2 = { x: 440, y: 1065 };
  let S = lerp(S0, S1 + push1, k1) + antic;
  let P = { x: lerp(P0.x, T1.x, k1), y: lerp(P0.y, T1.y, k1) };
  S = lerp(S, S2 + push2, k2);
  P = { x: lerp(P.x, T2.x, k2), y: lerp(P.y, T2.y, k2) };
  const shx = wobbleCos(f, M2_3, 18, 7.5, 7) + wobble(f, M2_3, 7, 12, 8);
  const shy = wobble(f, M2_3, 13, 9, 7);
  const shr = wobbleCos(f, M2_3, 2.4, 5.5, 6.5);
  const cam = `translate(${P.x + shx} ${P.y + shy}) rotate(${shr}) scale(${S}) translate(${-FOCUS.x} ${-FOCUS.y})`;

  // ---------------------------------------------------------------- décor
  const sway = (ph0: number) => 4 * Math.sin((2 * Math.PI * ft) / 54 + ph0) + 1.5 * Math.sin((2 * Math.PI * ft) / 23 + ph0 * 2);

  // ---------------------------------------------------------------- « Exprès. » qui claque
  const Y_EXP = 440;
  const slam = f < M2_3 - 1 ? 0 : spring({ frame: f - (M2_3 - 1), fps, config: { damping: 13, stiffness: 280, mass: 0.7 } });
  const slamScale = 1 + 0.9 * (1 - slam);
  const slamRot = -5 * (1 - slam) + 0.8 * Math.sin(Math.max(0, f - M2_4) / 7);

  return (
    <AbsoluteFill>
      <Frame tint={PAL.sky} zoom={S}>
        <g transform={cam}>
          <WideGround y={1250} />
          <SwayTuft x={1010} y={1268} scale={0.8} a={sway(1.7)} />
          <Capi pose={pose} face={{ chew, lid, look, surprise, happy: closed ? 1 : 0 }}>
            <MouthBlade L={L} angle={bladeAngle} droop={droop} chew={chew} headTilt={headTilt} />
          </Capi>
          <SwayTuft x={548} y={1292} scale={0.62} a={sway(3.1)} />
          <SwayTuft x={905} y={1300} scale={0.5} a={sway(0)} />
        </g>
        <FocusLines f={f} cx={T2.x} cy={T2.y - 30} ink={ink} />
      </Frame>

      {/* M1.3 : l'accroche (légèrement décalée à gauche pour rester hors de la colonne d'icônes) */}
      <AbsoluteFill style={{ right: 60, width: 'auto' }}>
        <Caption text="Ce capybara mange ses crottes." from={M1_3} to={M2_3} y={360} size={50} strong />
      </AbsoluteFill>

      {/* M2.3 : « Exprès. » en très gros, qui claque et tremble avec l'image */}
      <AbsoluteFill
        style={{
          right: 40, width: 'auto',
          transform: `translate(${shx * 0.7}px, ${shy * 0.7}px) rotate(${slamRot}deg) scale(${slamScale})`,
          transformOrigin: `520px ${Y_EXP}px`,
        }}
      >
        <Caption text="Exprès." from={M2_3 - 1} to={M2_3 + 40} y={Y_EXP} size={108} strong />
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
