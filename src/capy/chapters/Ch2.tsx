import React from 'react';
import { AbsoluteFill, spring, useCurrentFrame } from 'remotion';
import { E, blinkAt, bump, kf, noise, saccade, wobbleCos } from '../../anim/motion';
import { Capi, CapiFace, CapiPose } from '../Capi';
import { Blade, Caption, Sparkle, Tuft } from '../props';
import { Fill, Frame, Ground, PAL, Stroke, darken, ell, lighten } from '../style';
import { beatClock } from '../timing';

// ============================================================================
// Chapitre 2 — « Le problème » — M3.1 → M6.4 (288 images, image locale 0 = M3.1)
//  M3.1  un brin d'herbe GÉANT jaillit (ressort) sous le nez de Capi, qui sursaute
//  M3.2  Capi mord dedans : CLONK (le brin, rigide comme du métal, ne bouge pas)
//        recul comique, étoiles qui tournent, reflet métallique sur le brin
//  M4.1  le brin s'enfonce dans le sol · M4.2 Capi revient en place (2 petits sauts)
//  M4.3 → M5.4  un tas d'herbe grossit au premier plan à gauche, un paquet tombe à chaque temps,
//        compteur « ≈ 0,5 kg » … « ≈ 3 kg » (un palier par temps ; « ≈ 3 kg » tient jusqu'à M6.2)
//  M5.4½ Capi aspire tout le tas · M6.1 GLOUP : joues pleines, ventre gonflé, rebond
//  M6.3  il avale · M6.4 retour à la pose maison
// ============================================================================

const START_BAR = 3;
const t = beatClock(START_BAR);

const GY = 1250; // sol
const HOME = { x: 470, y: GY, scale: 1.25 };

const T_CLONK = t(3, 2); // 18
const T_SINK = t(4, 1); // 72  : le brin repart dans le sol
const T_BACK = t(4, 2); // 90  : Capi revient en place
const STEPS = [t(4, 3), t(4, 4), t(5, 1), t(5, 2), t(5, 3), t(5, 4)]; // 108 … 198
const KG = [0.5, 1, 1.5, 2, 2.5, 3];
const PILE_S = [0.5, 0.6, 0.7, 0.8, 0.9, 1];
const T_GULP = t(6, 1); // 216
const T_SWALLOW = t(6, 3); // 252
const COUNTER_END = t(6, 2) - 2; // 232 : « ≈ 3 kg » reste ~34 images (M5.4 → juste avant M6.2)

// ---------------------------------------------------------------- petits outils
type SpringCfg = { damping?: number; stiffness?: number; mass?: number };
const spr = (f: number, t0: number, config: SpringCfg = {}) => (f < t0 ? 0 : spring({ frame: f - t0, fps: 30, config }));
const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const rad = (d: number) => (d * Math.PI) / 180;
const cub = (a: number, b: number, c: number, d: number, u: number) =>
  (1 - u) ** 3 * a + 3 * (1 - u) ** 2 * u * b + 3 * (1 - u) * u * u * c + u ** 3 * d;
const fmtKg = (v: number) => (Number.isInteger(v) ? String(v) : v.toFixed(1).replace('.', ','));

/** Point du repère de Capi (lx, ly) → coordonnées de l'image (même chaîne de transformations que Capi.tsx). */
const capiPoint = (p: CapiPose, lx: number, ly: number, onHead = true): [number, number] => {
  const sc = p.scale ?? 1, sq = p.squash ?? 0, rot = p.rot ?? 0, ht = p.headTilt ?? 0, hop = p.hop ?? 0;
  let x = lx, y = ly;
  if (onHead) {
    const a = rad(ht), dx = x - 140, dy = y + 230;
    x = 140 + dx * Math.cos(a) - dy * Math.sin(a);
    y = -230 + dx * Math.sin(a) + dy * Math.cos(a);
  }
  const b = rad(rot);
  const xr = x * Math.cos(b) - y * Math.sin(b), yr = x * Math.sin(b) + y * Math.cos(b);
  return [p.x + xr * (p.flip ? -1 : 1) * sc * (1 + sq * 0.6), p.y - hop * sc + yr * sc * (1 - sq)];
};

/** Étoile à n branches (chemin pour Fill). */
const star = (cx: number, cy: number, ro: number, ri: number, n = 5, rot = -90) => {
  let d = '';
  for (let i = 0; i < n * 2; i++) {
    const a = rad(rot + (i * 180) / n), r = i % 2 ? ri : ro;
    d += `${i ? 'L' : 'M'} ${(cx + r * Math.cos(a)).toFixed(1)} ${(cy + r * Math.sin(a)).toFixed(1)} `;
  }
  return d + 'Z';
};

// ---------------------------------------------------------------- Capi : toute la chorégraphie
const capiState = (f: number): { pose: CapiPose; face: CapiFace } => {
  const x = kf(f, [
    [0, 470], [3, 470], [12, 388, E.linear], // sursaut en arrière
    [15, 380, E.out], // anticipation
    [18, 455, E.in], // élan → CLONK
    [20, 452, E.out], [34, 358, E.linear], // recul (vol plané)
    [T_BACK + 2, 358], [T_BACK + 9, 414, E.linear], [T_BACK + 16, 470, E.linear], // 2 sauts → maison
  ]);
  const hop =
    34 * bump(f, 3, 12) + 58 * bump(f, 20, 34) +
    22 * bump(f, T_BACK + 2, T_BACK + 9) + 22 * bump(f, T_BACK + 9, T_BACK + 16) +
    44 * bump(f, T_GULP + 7, T_GULP + 21) + 14 * bump(f, T_GULP + 25, T_GULP + 34);

  const breath = 0.014 * Math.sin((2 * Math.PI * f) / 44);
  const sqK = kf(f, [
    [0, 0], [2, 0.07], [3, -0.09, E.out], [11, -0.03], [12, 0],
    [13, 0.02], [15, 0.13, E.out], [17, -0.08, E.in], [18, -0.13], [20, -0.12], [22, -0.04], [33, -0.04], [34, 0],
    [T_BACK, 0], [T_BACK + 1.5, 0.08], [T_BACK + 2.5, -0.07], [T_BACK + 8, -0.02], [T_BACK + 9, 0], [T_BACK + 10, -0.06], [T_BACK + 15, -0.02], [T_BACK + 16, 0],
    [STEPS[5] - 1, 0], [STEPS[5] + 4, 0.07], [STEPS[5] + 9, -0.13, E.out], [T_GULP - 2, -0.1], [T_GULP, 0],
    [T_GULP + 5, 0], [T_GULP + 7, 0.07], [T_GULP + 8, -0.08], [T_GULP + 20, -0.03], [T_GULP + 21, 0],
    [T_GULP + 24, 0], [T_GULP + 25, -0.05], [T_GULP + 33, -0.02], [T_GULP + 34, 0],
    [T_SWALLOW, 0], [T_SWALLOW + 3, -0.07], [T_SWALLOW + 8, 0],
  ]);
  const land =
    wobbleCos(f, 12, 0.13, 3, 8) + wobbleCos(f, 34, 0.18, 2.8, 6.5) +
    wobbleCos(f, T_BACK + 9, 0.08, 3, 10) + wobbleCos(f, T_BACK + 16, 0.11, 3, 7) +
    STEPS.reduce((a, s) => a + wobbleCos(f, s, 0.035, 3, 9), 0) +
    wobbleCos(f, T_GULP, 0.2, 2.6, 5.5) + wobbleCos(f, T_GULP + 21, 0.13, 2.8, 7) + wobbleCos(f, T_GULP + 34, 0.06, 3, 8);
  const squash = sqK + land + breath;

  const dazedEnv = kf(f, [[34, 0], [42, 1], [66, 1], [80, 0]]);
  const rot =
    kf(f, [
      [0, 0], [3, 0], [7, -5], [12, 0], [13, 0], [15, -6, E.out], [18, 7, E.in], [20, 5], [25, -13, E.out], [33, -5], [34, 0],
      [T_BACK + 1, 0], [T_BACK + 4, -4], [T_BACK + 8, 2], [T_BACK + 9, 0], [T_BACK + 12, -4], [T_BACK + 15, 2], [T_BACK + 16, 0],
      [STEPS[5], 0], [STEPS[5] + 9, -5], [T_GULP - 2, -4], [T_GULP, 0],
      [T_GULP + 6, 0], [T_GULP + 11, -3], [T_GULP + 19, 2], [T_GULP + 21, 0],
    ]) +
    wobbleCos(f, 34, 5, 2.4, 6) + 2.5 * Math.sin((f - 34) * 0.21) * dazedEnv + wobbleCos(f, T_GULP, 3, 2.6, 6);

  const chewNod = f >= STEPS[0] && f < STEPS[5] ? 2.5 * Math.sin((2 * Math.PI * (f - STEPS[0])) / 18) : 0;
  const headTilt =
    kf(f, [
      [0, 0], [3, -9, E.out], [10, -4], [13, -4], [15, -13, E.out], [18, 10, E.in], [20, 7], [24, -24, E.out], [34, -10], [42, 0],
      [STEPS[5], 0], [STEPS[5] + 9, -14, E.out], [T_GULP - 2, -12], [T_GULP, 5], [T_GULP + 6, 0],
    ]) +
    8 * Math.sin((f - 34) * 0.27) * dazedEnv +
    wobbleCos(f, 80, 11, 5, 5.5) + // il s'ébroue
    wobbleCos(f, T_GULP, 6, 2.4, 5) + chewNod + 1.5 * noise('c2h', f / 22);

  // ----- visage
  const surprise = kf(f, [[0, 0], [2, 0], [3, 1, E.out], [10, 1], [13, 0], [17, 0], [18, 1], [46, 1], [54, 0]]);
  const lidK = kf(f, [
    [0, 0.45], [12, 0.45], [13, 0.12], [17, 0.12], [18, 0.45], [52, 0.45], [58, 0.72], [80, 0.72], [88, 0.45],
    [STEPS[5], 0.45], [STEPS[5] + 3, 0], [T_GULP - 1, 0], [T_GULP, 0.45],
  ]);
  const blink = Math.min(...[64, 86, 128, 160, 188, 270, 281].map((b) => blinkAt(f, b)));
  const lid = lidK + (1 - lidK) * (1 - blink);
  const happy = f >= T_GULP && f < T_SWALLOW + 11 ? 1 : 0;
  const look = saccade(f, [[0, 0.6], [12, 1], [56, 0.2], [70, 1], [84, 0], [104, 0.6], [150, 0], [168, 0.6], [198, 1], [263, 0.6], [272, 0], [283, 0.6]]);
  let chew: number;
  if (f >= STEPS[0] && f < STEPS[5] - 1) chew = 0.4 - 0.4 * Math.cos((2 * Math.PI * (f - STEPS[0])) / 9);
  else if (f >= T_SWALLOW + 14) chew = 0.12 - 0.12 * Math.cos((2 * Math.PI * (f - T_SWALLOW - 14)) / 10);
  else
    chew = kf(f, [
      [0, 0], [12, 0], [15, 1, E.out], [17, 1], [18, 0.05, E.in], [20, 0.05], [23, 0.55], [34, 0.4], [42, 0],
      [STEPS[5] - 1, 0], [STEPS[5] + 5, 0.3], [STEPS[5] + 9, 1], [T_GULP - 2, 1], [T_GULP, 0, E.in],
    ]);
  const puff =
    f < T_GULP ? 0
      : f < T_SWALLOW ? spr(f, T_GULP, { damping: 6, stiffness: 170 }) + 0.07 * Math.sin((f - T_GULP) * 0.8) * clamp01((f - T_GULP - 8) / 6)
        : kf(f, [[T_SWALLOW, 1], [T_SWALLOW + 7, 0, E.in]]);
  const belly =
    f < T_GULP ? 0
      : (1.3 * spr(f, T_GULP, { damping: 7, stiffness: 120 }) + wobbleCos(f, T_GULP + 21, 0.1, 3, 6) + wobbleCos(f, T_GULP + 34, 0.05, 3, 6)) *
        kf(f, [[T_SWALLOW + 10, 1], [T_SWALLOW + 30, 0]]);

  return {
    pose: { x, y: HOME.y, scale: HOME.scale, squash, rot, headTilt, hop },
    face: { lid, surprise, happy, look, chew, puff, belly },
  };
};

// ---------------------------------------------------------------- décor vivant
const Cloud: React.FC<{ x: number; y: number; s: number }> = ({ x, y, s }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <Fill d="M -120 22 A 42 42 0 0 1 -78 -22 A 56 56 0 0 1 12 -52 A 48 48 0 0 1 84 -14 A 36 36 0 0 1 120 22 Q 0 40 -120 22 Z" color="#FFFFFF" shade={null} outline={false} opacity={0.92} />
  </g>
);

const SwayTuft: React.FC<{ f: number; x: number; y: number; scale?: number; ph?: number }> = ({ f, x, y, scale = 1, ph = 0 }) => (
  <g transform={`rotate(${2.6 * Math.sin(f * 0.09 + ph)} ${x} ${y})`}>
    <Tuft x={x} y={y} scale={scale} />
  </g>
);

/** Petits nuages de poussière au sol (atterrissage, entrée/sortie du brin). */
const Dust: React.FC<{ f: number; t0: number; x: number; y: number; spread?: number; size?: number }> = ({ f, t0, x, y, spread = 70, size = 1 }) => {
  const u = (f - t0) / 14;
  if (u < 0 || u > 1) return null;
  const e = E.out(u);
  return (
    <g opacity={1 - u * u}>
      {[-1, 1].flatMap((sd) =>
        [0, 1].map((j) => {
          const px = x + sd * (18 + spread * e * (j ? 0.6 : 1)), py = y - 8 - 22 * e * (j ? 1.7 : 1);
          const r = (12 + 20 * e) * size * (j ? 0.7 : 1);
          return <Fill key={`${sd}${j}`} d={ell(px, py, r, r * 0.78)} color="#F7F3E8" shade={null} outline={false} />;
        }),
      )}
    </g>
  );
};

// ---------------------------------------------------------------- le brin géant (« barre de métal »)
const BX = 875, BH = 720;
const BLADE_D = `M -50 0 C -58 -260 -42 -520 4 -${BH} C 26 -520 52 -260 50 0 Z`;
const HL: [number, number][] = [[-30, -40], [-37, -260], [-24, -500], [-3, -650]];

const GiantBlade: React.FC<{ f: number }> = ({ f }) => {
  if (f > T_SINK + 6) return null;
  // entrée en ressort (M3.1), puis rigide ; sortie nette (M4.1)
  const sp = spr(f, 0, { damping: 7, stiffness: 200, mass: 0.7 });
  let sy = sp, sx = Math.max(0.86, Math.min(1.35, 1 + 0.45 * (1 - sp)));
  if (f >= T_SINK - 6) {
    sy = kf(f, [[T_SINK - 6, 1], [T_SINK, 1.07, E.out], [T_SINK + 6, 0, E.in]]);
    sx = kf(f, [[T_SINK - 6, 1], [T_SINK, 0.93], [T_SINK + 6, 0.6, E.in]]);
  }
  if (sy <= 0.01) return null;
  // reflet métallique qui file le long du brin juste après le CLONK
  const glint = (a: number, b: number) => {
    if (f < a || f > b) return null;
    const u1 = E.inOut((f - a) / (b - a)), u0 = Math.max(0, u1 - 0.16);
    const pts = Array.from({ length: 7 }, (_, i) => {
      const u = u0 + ((u1 - u0) * i) / 6;
      return `${i ? 'L' : 'M'} ${cub(HL[0][0], HL[1][0], HL[2][0], HL[3][0], u).toFixed(1)} ${cub(HL[0][1], HL[1][1], HL[2][1], HL[3][1], u).toFixed(1)}`;
    }).join(' ');
    return <Stroke d={pts} color="#FFFFFF" width={15} opacity={0.95 * bump(f, a - 1, b + 1)} />;
  };
  return (
    <g transform={`translate(${BX} ${GY + 6}) scale(${sx} ${sy})`}>
      <Fill d={BLADE_D} color={PAL.grass} shade={[-16, -12]} />
      <Stroke d="M 0 -24 C 0 -260 2 -500 3 -670" color={PAL.grassDark} width={8} opacity={0.75} />
      <Stroke d={`M ${HL[0][0]} ${HL[0][1]} C ${HL[1][0]} ${HL[1][1]} ${HL[2][0]} ${HL[2][1]} ${HL[3][0]} ${HL[3][1]}`} color="#FFFFFF" width={9} opacity={0.4} />
      {glint(T_CLONK + 2, T_CLONK + 13)}
      {glint(T_CLONK + 30, T_CLONK + 40)}
    </g>
  );
};

// ---------------------------------------------------------------- le tas d'herbe
// Au PREMIER PLAN, à gauche, entièrement dans l'image : x ≈ 62…382, base y 1290 (devant le sol, devant Capi).
const PX = 222, PY = 1290, PR = 162, PH = 172;
const MOUND =
  `M ${-PR} 0 C ${-PR} ${-PH * 0.45} ${-PR * 0.82} ${-PH * 0.74} ${-PR * 0.55} ${-PH * 0.8} ` +
  `C ${-PR * 0.4} ${-PH * 1.01} ${-PR * 0.05} ${-PH * 1.05} ${PR * 0.14} ${-PH * 0.97} ` +
  `C ${PR * 0.42} ${-PH * 0.99} ${PR * 0.64} ${-PH * 0.8} ${PR * 0.77} ${-PH * 0.6} ` +
  `C ${PR * 0.93} ${-PH * 0.44} ${PR} ${-PH * 0.2} ${PR} 0 Z`;
const GRASS_LIGHT = lighten(PAL.grass, 0.22);
/** Brins couchés en tous sens, rangée par rangée : un vrai tas d'herbe coupée. */
const PILE_LAYERS = (() => {
  const out: { x: number; y: number; rot: number; h: number; c: string }[] = [];
  [0.08, 0.3, 0.52, 0.72, 0.88].forEach((ry, r) => {
    const half = PR * Math.sqrt(1 - ry * ry) * 0.84;
    const n = Math.max(2, Math.round((2 * half) / 64));
    for (let j = 0; j < n; j++) {
      const cx = -half + (2 * half * (j + 0.5)) / n + (r % 2 ? 12 : -12);
      const dir = (j + r) % 2 ? 1 : -1;
      const a = 60 + ((j * 17 + r * 7) % 22);
      const h = 88 + ((j * 31 + r * 13) % 3) * 9;
      const c = [PAL.grass, GRASS_LIGHT, PAL.grass, darken(PAL.grass, 0.08)][(j * 3 + r) % 4];
      // centre du brin sur la rangée
      out.push({ x: cx - (dir * h * Math.sin(rad(a))) / 2, y: -PH * ry + (h * Math.cos(rad(a))) / 2, rot: dir * a, h, c });
    }
  });
  return out.reverse(); // rangées du haut d'abord : celles du bas passent devant
})();
const PILE_TOP: [number, number, number][] = [[-56, -36, 88], [-18, -12, 104], [22, 14, 98], [60, 40, 84]];

const PileShape: React.FC = () => (
  <g>
    {PILE_TOP.map(([x, r, h], i) => (
      <Blade key={`t${i}`} x={x} y={-PH * 0.8} h={h} w={24} rot={r} color={i % 2 ? PAL.grass : GRASS_LIGHT} />
    ))}
    <Fill d={MOUND} color={darken(PAL.grassDark, 0.05)} shade={[-24, -18]} />
    {PILE_LAYERS.map((b, i) => (
      <Blade key={i} x={b.x} y={b.y} h={b.h} w={28} rot={b.rot} color={b.c} />
    ))}
  </g>
);

const pileScale = (f: number) => {
  let k = -1;
  STEPS.forEach((s, i) => { if (f >= s) k = i; });
  if (k < 0) return { s: 0, k };
  const prev = k > 0 ? PILE_S[k - 1] : 0;
  return { s: prev + (PILE_S[k] - prev) * spr(f, STEPS[k], { damping: 9, stiffness: 190 }), k };
};

const Pile: React.FC<{ f: number }> = ({ f }) => {
  const { s, k } = pileScale(f);
  if (k < 0) return null;
  // aspiré par Capi juste avant M6.1
  const g = clamp01((f - (STEPS[5] + 7)) / (T_GULP - 2 - (STEPS[5] + 7)));
  if (g >= 1) return null;
  const ge = E.in(g);
  const q = wobbleCos(f, STEPS[k], 0.13, 3.2, 8);
  // petite anticipation (le tas se tasse) avant d'être aspiré
  const pre = bump(f, STEPS[5] + 1, STEPS[5] + 9) * 0.08;
  const sx = s * (1 + q * 0.6 + pre * 0.6) * (1 - ge) * (1 + 0.35 * ge);
  const sy = s * (1 - q - pre) * (1 - ge);
  return (
    <g>
      {/* ombre au sol du tas */}
      <Fill d={ell(PX + 6, PY + 4, PR * 1.06 * s * (1 - ge), 15 * s * (1 - ge))} color={darken('#9CCB7A', 0.3)} shade={null} outline={false} opacity={0.4} />
      <g transform={`translate(${PX + 300 * ge} ${PY - 230 * ge}) scale(${sx} ${sy}) rotate(${10 * ge})`}>
        <PileShape />
      </g>
    </g>
  );
};

/** Paquets d'herbe qui tombent sur le tas, un par temps. */
const CLUMP_DX = [-30, 40, -60, 20, -10, 50];
const Clumps: React.FC<{ f: number }> = ({ f }) => (
  <g>
    {STEPS.map((s0, i) => {
      const u = (f - (s0 - 8)) / 8;
      const prevS = i > 0 ? PILE_S[i - 1] : 0.15;
      const topY = PY - PH * prevS * 0.85;
      const cx = PX + CLUMP_DX[i] * prevS;
      const parts: React.ReactNode[] = [];
      if (u >= 0 && u < 1) {
        const y = -160 + (topY + 160) * E.in(u);
        parts.push(
          <g key="c" transform={`translate(${cx} ${y}) rotate(${(1 - u) * (i % 2 ? 50 : -50)})`}>
            <Tuft x={0} y={26} scale={0.62} />
          </g>,
        );
      }
      // brins qui rebondissent à l'impact
      const v = f - s0;
      if (v >= 0 && v < 13) {
        const topNow = PY - PH * PILE_S[i] * 0.9;
        [-1, -0.4, 0.5, 1].forEach((d, j) => {
          const bx = cx + d * (14 + 7 * v), by = topNow - (11 - 0.9 * v) * v * (0.8 + 0.25 * (j % 2));
          parts.push(
            <g key={`b${j}`} opacity={1 - v / 13}>
              <Blade x={bx} y={by} h={52} w={16} rot={d * 30 + v * d * 14} color={j % 2 ? PAL.grass : PAL.grassDark} />
            </g>,
          );
        });
      }
      return <g key={i}>{parts}</g>;
    })}
  </g>
);

// ---------------------------------------------------------------- effets
/** CLONK : éclair d'impact + traits qui jaillissent du point de contact. */
const Impact: React.FC<{ f: number; cx: number; cy: number }> = ({ f, cx, cy }) => {
  const v = f - T_CLONK;
  if (v < 0 || v > 11) return null;
  const u = v / 11;
  const flash = v < 7;
  const angs = [-176, -148, -120, -92, -64, -40, 152];
  return (
    <g>
      {flash && (
        <g transform={`translate(${cx} ${cy}) scale(${(0.75 + 0.45 * E.out(v / 7)) * (v > 4 ? 1 - (v - 4) / 4 : 1)}) rotate(${v * 4})`}>
          <Fill d={star(0, 0, 118, 50, 9, -90)} color={lighten(PAL.sun, 0.2)} shade={null} />
          <Fill d={star(0, 0, 58, 26, 9, -70)} color={PAL.white} shade={null} outline={false} detail />
        </g>
      )}
      {angs.map((a, i) => {
        const k = a > -60 && a < 90 ? 0.72 : 1;
        const r1 = (46 + 120 * E.out(u)) * k, r2 = (92 + 150 * E.out(Math.min(1, u * 1.6))) * k;
        const c = Math.cos(rad(a)), s = Math.sin(rad(a));
        return <Stroke key={i} d={`M ${cx + c * r1} ${cy + s * r1} L ${cx + c * r2} ${cy + s * r2}`} width={11 * (1 - u) + 3} opacity={1 - u * 0.6} />;
      })}
    </g>
  );
};

/** Étoiles qui tournent autour de la tête (sonné). */
const DazedStars: React.FC<{ f: number; cx: number; cy: number }> = ({ f, cx, cy }) => {
  const a0 = T_CLONK + 8, a1 = T_SINK - 2;
  if (f < a0 || f > a1) return null;
  const k = Math.min(spr(f, a0, { damping: 10, stiffness: 200 }), clamp01((a1 - f) / 6));
  return (
    <g>
      {[0, 1, 2].map((i) => {
        const a = (f - a0) * 0.24 + (i * 2 * Math.PI) / 3;
        const depth = 0.8 + 0.25 * Math.sin(a);
        const x = cx + 150 * Math.cos(a), y = cy + 40 * Math.sin(a);
        return (
          <g key={i} transform={`translate(${x} ${y}) scale(${k * depth}) rotate(${(f - a0) * 9 + i * 40})`}>
            <Fill d={star(0, 0, 44, 19)} color={PAL.sun} shade={null} />
          </g>
        );
      })}
    </g>
  );
};

/** Traits de vitesse pendant le recul. */
const RecoilLines: React.FC<{ f: number; ax: number; ay: number }> = ({ f, ax, ay }) => {
  const v = f - (T_CLONK + 2);
  if (v < 0 || v > 12) return null;
  const o = bump(f, T_CLONK + 2, T_CLONK + 14);
  return (
    <g>
      {[-60, -10, 40].map((dy, i) => (
        <Stroke key={i} d={`M ${ax + 26 + i * 8} ${ay + dy} L ${ax + 26 + i * 8 + 70 + v * 4} ${ay + dy}`} width={7} opacity={0.75 * o} />
      ))}
    </g>
  );
};

/** Traits qui « claquent » autour du ventre qui gonfle (M6.1). */
const BellyPop: React.FC<{ f: number; P: CapiPose }> = ({ f, P }) => {
  const v = f - T_GULP;
  if (v < 0 || v > 14) return null;
  const e = E.out(v / 14);
  return (
    <g opacity={1 - (v / 14) ** 2}>
      {[150, 180, 207, 245, 275, 305].map((a, i) => {
        const c = Math.cos(rad(a)), s = Math.sin(rad(a));
        const r1 = 1.08 + 0.12 * e, r2 = 1.2 + 0.22 * e;
        const [x1, y1] = capiPoint(P, -30 + 275 * c * r1, -190 + 165 * s * r1, false);
        const [x2, y2] = capiPoint(P, -30 + 275 * c * r2, -190 + 165 * s * r2, false);
        return <Stroke key={i} d={`M ${x1} ${y1} L ${x2} ${y2}`} width={10} />;
      })}
    </g>
  );
};

/** Gloup : l'herbe du tas vole jusqu'à la bouche de Capi. */
const SuckedBlades: React.FC<{ f: number; mx: number; my: number }> = ({ f, mx, my }) => {
  const a0 = STEPS[5] + 6;
  return (
    <g>
      {Array.from({ length: 9 }, (_, i) => {
        const s0 = a0 + i * 1.1, dur = 8;
        const u = (f - s0) / dur;
        if (u < 0 || u >= 1) return null;
        // départ sur le tas (premier plan, à gauche), arc par-dessus le dos de Capi jusqu'à la bouche
        const sx = PX - 128 + i * 32, sy = PY - PH * (0.45 + 0.45 * Math.sin((i / 8) * Math.PI));
        const cx = (sx + mx) / 2, cy = Math.min(sy, my) - 300 - (i % 3) * 30;
        const e = E.in(u);
        const x = (1 - e) ** 2 * sx + 2 * (1 - e) * e * cx + e * e * mx;
        const y = (1 - e) ** 2 * sy + 2 * (1 - e) * e * cy + e * e * my;
        return (
          <g key={i} transform={`translate(${x} ${y}) rotate(${-40 + 260 * e + i * 23}) scale(${1 - 0.65 * e})`}>
            <Blade x={0} y={40} h={96} w={28} color={i % 2 ? PAL.grass : PAL.grassDark} />
          </g>
        );
      })}
      {[0, 1, 2].map((i) => {
        const a = STEPS[5] + 6 + i * 2;
        if (f < a || f > T_GULP) return null;
        const d = clamp01((f - a) / 6), o = clamp01((T_GULP - f) / 5);
        const sx = PX + 20 + i * 25, sy = PY - PH * (0.85 + i * 0.12);
        return (
          <Stroke key={`l${i}`} d={`M ${sx} ${sy} Q ${(sx + mx) / 2} ${Math.min(sy, my) - 320 - i * 30} ${mx - 20} ${my - 10}`} width={7} opacity={0.5 * o} dash={d} />
        );
      })}
    </g>
  );
};

// ---------------------------------------------------------------- le plan
export const Ch2: React.FC = () => {
  const f = useCurrentFrame();
  const st = capiState(f);
  const P = st.pose;

  // tremblement de l'image au CLONK
  const shx = wobbleCos(f, T_CLONK, 11, 9, 13), shy = wobbleCos(f, T_CLONK, 7, 11, 13);

  // points d'accroche des effets
  const impactPose = capiState(T_CLONK).pose;
  const [ix, iy] = capiPoint(impactPose, 336, -228);
  const [hx, hy] = capiPoint(P, 228, -372);
  const [ax, ay] = capiPoint(P, 342, -262);
  const [mx, my] = capiPoint(P, 312, -205);

  // ombre de Capi
  const hopPx = (P.hop ?? 0) * HOME.scale;
  const shK = 1 - Math.min(0.45, hopPx / 160);

  // compteur : un « tic » par palier
  const { k } = pileScale(f);
  const last = k === STEPS.length - 1;
  // + un « boing » du compteur sur la grande bouchée (M6.1)
  const tick = k >= 0 ? wobbleCos(f, STEPS[k], last ? 0.42 : 0.3, 2.6, last ? 6 : 9) + wobbleCos(f, T_GULP, 0.18, 2.6, 7) : 0;
  const tickRot = k >= 0 ? wobbleCos(f, STEPS[k], last ? 6 : 3 * (k % 2 ? 1 : -1), 3, 9) : 0;

  return (
    <AbsoluteFill>
      <Frame tint={PAL.sky}>
        <g transform={`translate(${shx} ${shy})`}>
          <Cloud x={200 + f * 0.3} y={600} s={1} />
          <Cloud x={700 + f * 0.18} y={700} s={0.7} />
          <Ground y={GY} />

          {/* ombres au sol */}
          <Fill d={ell(P.x - 30, GY + 6, 290 * shK, 24 * shK)} color={darken('#9CCB7A', 0.3)} shade={null} outline={false} opacity={0.35 * shK} />
          {f <= T_SINK + 6 && <Fill d={ell(BX, GY + 8, 80, 14)} color={darken('#9CCB7A', 0.3)} shade={null} outline={false} opacity={0.35} />}

          <GiantBlade f={f} />
          <Dust f={f} t0={1} x={BX} y={GY + 4} spread={90} />
          <Dust f={f} t0={T_SINK + 5} x={BX} y={GY + 4} spread={80} />

          <Capi pose={P} face={st.face} />

          <Dust f={f} t0={12} x={P.x - 30} y={GY + 8} size={0.8} spread={170} />
          <Dust f={f} t0={34} x={P.x - 30} y={GY + 8} size={1.1} spread={200} />
          <Dust f={f} t0={T_BACK + 16} x={P.x - 30} y={GY + 8} size={0.7} spread={170} />
          <Dust f={f} t0={T_GULP + 21} x={P.x - 30} y={GY + 8} size={0.9} spread={190} />

          <SwayTuft f={f} x={95} y={1282} />
          {/* tas d'herbe au PREMIER PLAN (devant Capi et la touffe de gauche) et paquets qui tombent */}
          <Pile f={f} />
          <Clumps f={f} />
          <SwayTuft f={f} x={962} y={1284} scale={0.75} ph={1.7} />

          {/* effets */}
          <RecoilLines f={f} ax={ax} ay={ay} />
          <Impact f={f} cx={ix} cy={iy} />
          <DazedStars f={f} cx={hx} cy={hy - 40} />
          {f >= T_CLONK + 10 && f <= T_CLONK + 30 && (
            <g opacity={clamp01((T_CLONK + 30 - f) / 5)}>
              <Sparkle x={BX + 4} y={GY - BH + 10} size={40} delay={T_CLONK + 10} color={PAL.white} />
            </g>
          )}
          <SuckedBlades f={f} mx={mx} my={my} />
          <BellyPop f={f} P={P} />
          {f >= STEPS[5] && f <= STEPS[5] + 16 && (
            <g opacity={clamp01((STEPS[5] + 16 - f) / 5)}>
              <Sparkle x={262} y={362} size={40} delay={STEPS[5]} />
              <Sparkle x={812} y={410} size={30} delay={STEPS[5] + 3} />
            </g>
          )}
        </g>
      </Frame>

      {/* compteur (en haut). Le palier « ≈ 3 kg » tombe sur M5.4 (tics de la bande-son à chaque temps
          depuis M4.3) : pour qu'il reste lisible (> 1 s), il tient pendant la grande bouchée, jusqu'à M6.2. */}
      {k >= 0 && (
        <AbsoluteFill style={{ transform: `scale(${1 + tick}) rotate(${tickRot}deg)`, transformOrigin: '540px 380px' }}>
          <Caption text={`≈ ${fmtKg(KG[k])} kg`} from={STEPS[0]} to={COUNTER_END} y={380} size={66} strong />
        </AbsoluteFill>
      )}

      {/* sous-titres (texte exact du storyboard) */}
      <Caption text="L'herbe, c'est très dur à digérer." from={t(3, 1)} to={t(4, 3) - 4} />
      <Caption text="Et il en mange environ 3 kg par jour." from={t(4, 3)} to={T_GULP - 4} />
    </AbsoluteFill>
  );
};
