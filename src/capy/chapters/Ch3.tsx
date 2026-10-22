import React from 'react';
import { AbsoluteFill, random, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { Capi } from '../Capi';
import { Caption, Sparkle, Tuft, useInk } from '../props';
import { Fill, Frame, Ground, PAL, Stroke, darken, ell, lighten, mix, rrect } from '../style';
import { beatClock } from '../timing';
import { E, blinkAt, bump, kf, noise, wobble, wobbleCos } from '../../anim/motion';

// ============================================================================
// Chapitre 3 — « La machine du ventre » — M7.1 → M10.4 (288 images)
//  M7.1  balayage « radio » : Capi devient silhouette, zoom sur le ventre, l'intestin se dessine
//  M7.3  la POCHE (cæcum) s'illumine · M8.1-8.2 des morceaux d'herbe y descendent
//  M8.3  plongée dans la poche : des bactéries se réveillent autour d'un brin d'herbe
//  M8.4 → M9.3  à chaque temps, elles croquent : l'herbe se coupe en 2, 4, 8, 16 morceaux
//  M9.4  fermentation (bulles) · M10.1 pouces levés, « ding » · fin en vue radio
// ============================================================================

const START_BAR = 7;
const t = beatClock(START_BAR);
const XR = '#2B4A5C';

type Pt = [number, number];
const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const lerp = (a: number, b: number, u: number) => a + (b - a) * u;
const n1 = (v: number) => v.toFixed(1);

// ---------------------------------------------------------------- couleurs du ventre
const WALL = '#E07F78'; // paroi (rose chair)
const TUBE_D = '#C9625D';
const TUBE_L = '#F4A99E';
const DULL = '#EBA59B'; // intérieur de la poche éteinte
const LIT = '#FFE59C'; // intérieur de la poche allumée
const RIM = '#CFF4FF'; // liseré « radio »
const MOUTH = '#7A2E2A';

// ---------------------------------------------------------------- courbes (Bézier) + échantillonnage
type Seg = [Pt, Pt, Pt, Pt];
const bez = (s: Seg, u: number): Pt => {
  const v = 1 - u, a = v * v * v, b = 3 * v * v * u, c = 3 * v * u * u, d = u * u * u;
  return [a * s[0][0] + b * s[1][0] + c * s[2][0] + d * s[3][0], a * s[0][1] + b * s[1][1] + c * s[2][1] + d * s[3][1]];
};
const segD = (segs: Seg[]) =>
  `M ${segs[0][0][0]} ${segs[0][0][1]} ` + segs.map((s) => `C ${s[1][0]} ${s[1][1]} ${s[2][0]} ${s[2][1]} ${s[3][0]} ${s[3][1]}`).join(' ');
const sampler = (segs: Seg[]) => {
  const pts: Pt[] = [];
  segs.forEach((s, i) => { for (let k = i === 0 ? 0 : 1; k <= 30; k++) pts.push(bez(s, k / 30)); });
  const cum = [0];
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const L = cum[cum.length - 1];
  return (s: number) => {
    const target = clamp01(s) * L;
    let i = 1;
    while (i < cum.length - 1 && cum[i] < target) i++;
    const u = (target - cum[i - 1]) / (cum[i] - cum[i - 1] || 1);
    const [x0, y0] = pts[i - 1], [x1, y1] = pts[i];
    return { x: lerp(x0, x1, u), y: lerp(y0, y1, u), ang: (Math.atan2(y1 - y0, x1 - x0) * 180) / Math.PI };
  };
};

/** Forme organique fermée (anneau de points bruités, lissé en Catmull-Rom). */
const blob = (cx: number, cy: number, rx: number, ry: number, f: number, amp: number, seed: string, n = 12) => {
  const pts: Pt[] = Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2;
    const k = 1 + amp * noise(seed + i, f / 22 + i * 0.37);
    return [cx + Math.cos(a) * rx * k, cy + Math.sin(a) * ry * k];
  });
  let d = `M ${n1(pts[0][0])} ${n1(pts[0][1])}`;
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n], p1 = pts[i], p2 = pts[(i + 1) % n], p3 = pts[(i + 2) % n];
    d += ` C ${n1(p1[0] + (p2[0] - p0[0]) / 6)} ${n1(p1[1] + (p2[1] - p0[1]) / 6)} ${n1(p2[0] - (p3[0] - p1[0]) / 6)} ${n1(p2[1] - (p3[1] - p1[1]) / 6)} ${n1(p2[0])} ${n1(p2[1])}`;
  }
  return d + ' Z';
};

// ---------------------------------------------------------------- vue radio (repère de Capi)
// intestin grêle : de la bouche jusqu'au haut de la poche ; côlon : de la poche vers l'arrière
const IN: Seg[] = [
  [[268, -212], [228, -212], [185, -256], [128, -252]],
  [[128, -252], [62, -248], [58, -172], [112, -170]],
  [[112, -170], [166, -168], [158, -114], [104, -113]],
  [[104, -113], [52, -112], [30, -150], [6, -196]],
];
const OUT: Seg[] = [
  [[-100, -196], [-125, -248], [-168, -270], [-196, -242]],
  [[-196, -242], [-222, -215], [-200, -165], [-238, -150]],
];
const IN_D = segD(IN), OUT_D = segD(OUT);
const inAt = sampler(IN), outAt = sampler(OUT);
const PA = { cx: -50, cy: -150, rx: 88, ry: 64, wall: 10 }; // poche (cæcum) dans le repère de Capi
const GULPS = [t(8, 2), t(8, 2, 0.28), t(8, 2, 0.56)]; // arrivées des morceaux d'herbe

/** La poche (cæcum) : paroi + intérieur qui s'allume. Coordonnées locales. */
const Pouch: React.FC<{ cx: number; cy: number; rx: number; ry: number; wall: number; lit: number; flash: number; k: number; f: number; villi?: boolean }> = ({
  cx, cy, rx, ry, wall, lit, flash, k, f, villi = false,
}) => {
  const outer = blob(cx, cy, rx * k, ry * k, f, 0.035, 'pw');
  const inner = blob(cx, cy, (rx - wall) * k, (ry - wall) * k, f, 0.035, 'pw');
  const interior = mix(mix(DULL, LIT, lit), '#FFFFFF', 0.5 * flash);
  return (
    <g>
      <Fill d={outer} color={WALL} />
      <Fill d={inner} color={interior} outline={false} shade={[rx * 0.07, ry * 0.09]} />
      {villi &&
        Array.from({ length: 34 }, (_, i) => {
          const a = (i / 34) * Math.PI * 2 + 0.05;
          const kk = 1 + 0.035 * noise('pw' + Math.round((a / (Math.PI * 2)) * 12) % 12, f / 22);
          const bx = cx + Math.cos(a) * (rx - wall + 2) * k * kk, by = cy + Math.sin(a) * (ry - wall + 2) * k * kk;
          const len = 16 + 7 * Math.sin(f * 0.18 + i * 1.7);
          const ex = bx - Math.cos(a) * len, ey = by - Math.sin(a) * len;
          return <Stroke key={i} d={`M ${n1(bx)} ${n1(by)} L ${n1(ex)} ${n1(ey)}`} color={lighten(WALL, 0.12)} width={13} />;
        })}
      <Fill d={ell(cx + rx * 0.04, cy + ry * 0.1, rx * 0.56 * k, ry * 0.48 * k)} color={lighten(interior, 0.55)} opacity={0.6 * lit} shade={null} outline={false} />
    </g>
  );
};

/** Rayons de lumière autour d'une ellipse. */
const Rays: React.FC<{ cx: number; cy: number; rx: number; ry: number; n: number; len: number; width: number; f: number; amount: number; spin?: number }> = ({
  cx, cy, rx, ry, n, len, width, f, amount, spin = 0.6,
}) => {
  if (amount < 0.02) return null;
  return (
    <g>
      {Array.from({ length: n }, (_, i) => {
        const a = ((i / n) * 360 + f * spin) * (Math.PI / 180);
        const l = len * amount * (0.75 + 0.25 * Math.sin(f * 0.25 + i * 2.1));
        const x0 = cx + Math.cos(a) * rx, y0 = cy + Math.sin(a) * ry;
        const x1 = cx + Math.cos(a) * (rx + l), y1 = cy + Math.sin(a) * (ry + l);
        return <Stroke key={i} d={`M ${n1(x0)} ${n1(y0)} L ${n1(x1)} ${n1(y1)}`} color={PAL.sun} width={width} />;
      })}
    </g>
  );
};

/** Morceau d'herbe (capsule nervurée), centré, axe horizontal. */
const Bit: React.FC<{ len: number; w: number; color: string; leaf?: boolean }> = ({ len, w, color, leaf = false }) => {
  const d = leaf
    ? `M ${-len / 2} ${-w * 0.36} Q ${-len * 0.1} ${-w * 0.66} ${len / 2} ${-2} L ${len / 2} 2 Q ${-len * 0.1} ${w * 0.66} ${-len / 2} ${w * 0.36} Q ${-len / 2 - w * 0.32} 0 ${-len / 2} ${-w * 0.36} Z`
    : rrect(-len / 2, -w / 2, len, w, w / 2);
  return (
    <g>
      <Fill d={d} color={color} shade={[-Math.min(10, w * 0.18), -Math.min(9, w * 0.16)]} />
      {len > 46 && <Stroke d={`M ${-len / 2 + w * 0.45} 0 L ${len / 2 - w * (leaf ? 0.3 : 0.45)} 0`} color={darken(color, 0.32)} width={4} opacity={0.75} />}
    </g>
  );
};

/** Intérieur du ventre en vue radio (enfants de <Capi>, repère de Capi). */
const InsideA: React.FC<{ f: number }> = ({ f }) => {
  const { fps } = useVideoConfig();
  const dIn = kf(f, [[5, 0], [22, 1, E.out]]);
  const dOut = kf(f, [[15, 0], [30, 1, E.out]]);
  const pop = f < 13 ? 0 : spring({ frame: f - 13, fps, config: { damping: 9, stiffness: 190 } });
  const LIT_T = t(7, 3);
  const lit = kf(f, [[LIT_T - 3, 0], [LIT_T + 1, 1, E.out]]);
  const flash = f >= LIT_T ? Math.max(0, 1 - (f - LIT_T) / 12) : 0;
  const k = pop * (1 + wobbleCos(f, LIT_T, 0.14, 2.6, 6) + GULPS.reduce((s, g) => s + wobbleCos(f, g, 0.08, 3, 7), 0) + 0.02 * Math.sin((f * 2 * Math.PI) / 36) * lit);
  return (
    <g>
      {/* liseré radio (silhouette lisible sur fond sombre) */}
      <g opacity={0.85}>
        <Stroke d={rrect(-231, -291, 402, 212, 101)} color={RIM} width={5} />
        <Stroke d={rrect(119, -351, 214, 172, 73)} color={RIM} width={5} />
      </g>
      {/* intestin : tube simple qui se dessine */}
      <Stroke d={OUT_D} color={TUBE_D} width={26} dash={dOut} />
      <Stroke d={OUT_D} color={TUBE_L} width={13} dash={dOut} />
      <Stroke d={IN_D} color={TUBE_D} width={26} dash={dIn} />
      <Stroke d={IN_D} color={TUBE_L} width={13} dash={dIn} />
      {/* ce qui circule dans le tube */}
      {f > 20 &&
        Array.from({ length: 7 }, (_, i) => {
          const s = (f * 0.011 + i / 7) % 1;
          const p = inAt(s);
          return <Fill key={'g' + i} d={ell(p.x, p.y, 5.5, 4.5)} color={PAL.grass} shade={null} outline={false} detail />;
        })}
      {f > 30 &&
        Array.from({ length: 4 }, (_, i) => {
          const s = (f * 0.009 + i / 4) % 1;
          const p = outAt(s);
          return <Fill key={'o' + i} d={ell(p.x, p.y, 5.5, 4.5)} color="#8C6A44" shade={null} outline={false} detail />;
        })}
      {/* M8.1 → M8.2 : trois morceaux d'herbe dévalent jusqu'à la poche */}
      {GULPS.map((g, i) => {
        const st = g - 18;
        if (f < st || f > g) return null;
        const p = inAt(E.inOut((f - st) / 18));
        return (
          <g key={'c' + i} transform={`translate(${n1(p.x)} ${n1(p.y)}) rotate(${n1(p.ang)}) scale(0.5)`}>
            <Bit len={70} w={28} color={i === 1 ? PAL.grassDark : PAL.grass} />
          </g>
        );
      })}
      {/* la poche */}
      {pop > 0.01 && <Pouch cx={PA.cx} cy={PA.cy} rx={PA.rx} ry={PA.ry} wall={PA.wall} lit={lit} flash={flash} k={k} f={f} />}
      <Rays cx={PA.cx} cy={PA.cy} rx={(PA.rx + 14) * k} ry={(PA.ry + 14) * k} n={14} len={30 + 16 * flash} width={7} f={f} amount={lit} />
      {/* onde de lumière quand la poche s'allume (M7.3) */}
      {f >= LIT_T && f < LIT_T + 14 && (
        <Stroke d={ell(PA.cx, PA.cy, PA.rx + 10 + 90 * E.out((f - LIT_T) / 14), PA.ry + 10 + 90 * E.out((f - LIT_T) / 14))} color={LIT} width={8} opacity={1 - (f - LIT_T) / 14} />
      )}
      {/* étincelles (petit groupe réduit pour garder des traits fins) */}
      <g transform="scale(0.55)">
        <Sparkle x={(PA.cx - 104) / 0.55} y={(PA.cy - 70) / 0.55} size={50} delay={LIT_T + 1} />
        <Sparkle x={(PA.cx + 92) / 0.55} y={(PA.cy - 62) / 0.55} size={40} delay={LIT_T + 4} />
        <Sparkle x={(PA.cx - 14) / 0.55} y={(PA.cy + 86) / 0.55} size={34} delay={LIT_T + 7} />
      </g>
      {/* « gloups » : petites lignes d'impact à chaque arrivée */}
      {GULPS.map((g, i) => {
        const e = (f - g) / 8;
        if (e < 0 || e > 1) return null;
        return (
          <g key={'gl' + i} opacity={1 - e}>
            {[-40, 0, 40].map((a, j) => {
              const r0 = 20 + 18 * e, r1 = 34 + 26 * e, rad = ((a - 60) * Math.PI) / 180;
              return <Stroke key={j} d={`M ${n1(8 + Math.cos(rad) * r0)} ${n1(-196 + Math.sin(rad) * r0)} L ${n1(8 + Math.cos(rad) * r1)} ${n1(-196 + Math.sin(rad) * r1)}`} color={RIM} width={4} />;
            })}
          </g>
        );
      })}
    </g>
  );
};

// ---------------------------------------------------------------- gros plan : la poche et ses bactéries
const PC: Pt = [520, 800];
const PB = { rx: 430, ry: 445, wall: 40 };
const SPLITS = [t(8, 4), t(9, 1), t(9, 2), t(9, 3)];
const ROOT = { x: 520, y: 820, rot: -20, len: 500, w: 82 };
const SPREAD = 0.95;

type Piece = { id: string; x: number; y: number; rot: number; len: number; w: number; lvl: number; born: number };

/** Morceaux d'herbe à l'image f : chaque coupe divise chaque morceau en deux qui s'écartent. */
function piecesAt(f: number): Piece[] {
  const drift = (id: string, born: number): [number, number, number] => {
    const ramp = clamp01((f - born) / 20);
    return [noise(id + 'x', f / 28) * 10 * ramp, noise(id + 'y', f / 28) * 10 * ramp, noise(id + 'q', f / 34) * 9 * ramp];
  };
  const d0 = drift('r', -100);
  let ps: Piece[] = [{ id: 'r', x: ROOT.x + d0[0], y: ROOT.y + d0[1], rot: ROOT.rot + d0[2], len: ROOT.len, w: ROOT.w, lvl: 0, born: -100 }];
  SPLITS.forEach((T, k) => {
    if (f < T) return;
    const u = E.out(clamp01((f - T) / 16));
    ps = ps.flatMap((p) =>
      [-1, 1].map((sg) => {
        const id = p.id + (sg < 0 ? 'a' : 'b');
        const a = (p.rot * Math.PI) / 180, ax = Math.cos(a), ay = Math.sin(a);
        const along = (p.len / 4) * (1 + SPREAD * u) * sg;
        const perp = (random(id + 'p') * 2 - 1) * (24 + 14 * k) * u;
        const dr = (random(id + 'r') * 2 - 1) * 60 * u;
        const dd = drift(id, T);
        return { id, x: p.x + ax * along - ay * perp + dd[0], y: p.y + ay * along + ax * perp + dd[1], rot: p.rot + dr + dd[2], len: p.len * 0.54, w: p.w * 0.88, lvl: k + 1, born: T };
      }),
    );
  });
  return ps.map((p) => {
    const dx = p.x - PC[0], dy = p.y - PC[1];
    const q = Math.hypot(dx / 330, dy / 345);
    const m = q > 1 ? 1 / q : 1;
    return { ...p, x: PC[0] + dx * m, y: PC[1] + dy * m };
  });
}

const CUTS = SPLITS.map((T) => piecesAt(T - 0.01));

// M10.1 (216) = la chute du chapitre : poussée de caméra dans la poche, TOUS les pouces en l'air pile sur le temps.
const UP = t(10, 1);
const CAM = { C: [520, 800] as Pt, A: [480, 880] as Pt, Z: 1.45 }; // point C du gros plan → écran A, zoom Z
const PUSH0 = t(9, 4) - 4, PUSH1 = UP - 3;
/** Caméra du gros plan : (ax, ay) = où va le point CAM.C à l'écran, z = zoom. */
const camBAt = (f: number) => {
  const u = E.inOut(clamp01((f - PUSH0) / (PUSH1 - PUSH0)));
  const z = lerp(1, CAM.Z, u) * (1 + 0.035 * E.inOut(clamp01((f - UP) / 70)) + wobbleCos(f, UP, 0.055, 2.5, 6));
  return { z, ax: lerp(CAM.C[0], CAM.A[0], u), ay: lerp(CAM.C[1], CAM.A[1], u) };
};
/** Point de l'écran (caméra poussée) → coordonnées du gros plan. */
const scr = (sx: number, sy: number): Pt => [CAM.C[0] + (sx - CAM.A[0]) / CAM.Z, CAM.C[1] + (sy - CAM.A[1]) / CAM.Z];

/** fin : place finale (choisie à l'écran) · fs : taille finale · ups : bras levés (-1 gauche, 1 droite) · upAng : angle du bras levé */
type BactDef = { r: number; color: string; home: Pt; fin: Pt; ph: number; fs: number; ups: (1 | -1)[]; upAng: number };
const BACT: BactDef[] = [
  // la vedette, au centre : deux pouces
  { r: 86, color: PAL.bact, home: [470, 650], fin: scr(470, 830), ph: 0, fs: 1.32, ups: [-1, 1], upAng: -60 },
  // deux voisines en avant, pouce côté extérieur
  { r: 78, color: '#B5A3E8', home: [580, 985], fin: scr(168, 1095), ph: 11, fs: 1.04, ups: [-1], upAng: -84 },
  { r: 74, color: '#8DC6EC', home: [260, 730], fin: scr(772, 1090), ph: 23, fs: 1.04, ups: [1], upAng: -84 },
  // deux plus petites devant, pouce côté intérieur
  { r: 72, color: '#F3A6B9', home: [800, 880], fin: scr(330, 1305), ph: 5, fs: 0.98, ups: [1], upAng: -76 },
  { r: 66, color: '#A9DB9A', home: [330, 1040], fin: scr(640, 1315), ph: 17, fs: 0.98, ups: [-1], upAng: -76 },
];
/** Levée des bras : petit recul (−), puis claque vers le haut et ARRIVE pile sur M10.1, léger dépassement. */
const armUp = (f: number) => {
  if (f < UP - 3) return -0.2 * bump(f, UP - 10, UP - 3);
  if (f < UP) return kf(f, [[UP - 3, 0], [UP - 2, 0.24], [UP - 1, 0.64], [UP, 1]]);
  return 1 + wobble(f, UP, 0.13, 3, 6);
};
const inside = (x: number, y: number, m: number) => ((x - PC[0]) / (PB.rx - PB.wall - m)) ** 2 + ((y - PC[1]) / (PB.ry - PB.wall - m)) ** 2 < 1;

type Slot = { x: number; y: number; cx: number; cy: number } | null;
/** Qui croque quoi : à chaque coupe, chaque bactérie prend la place libre la plus proche contre un morceau. */
const PLAN: Slot[][] = (() => {
  const cur: Pt[] = BACT.map((b) => [b.home[0], b.home[1]]);
  const out: Slot[][] = BACT.map(() => []);
  SPLITS.forEach((_, k) => {
    const ps = CUTS[k];
    const used = new Set<string>();
    const order = BACT.map((__, i) => (i + k * 2) % BACT.length);
    for (const i of order) {
      const b = BACT[i];
      let best: Slot = null, bd = 1e9, bestKey = '';
      for (const p of ps)
        for (const sg of [-1, 1]) {
          const key = p.id + sg;
          if (used.has(key)) continue;
          const a = (p.rot * Math.PI) / 180, nx = -Math.sin(a), ny = Math.cos(a);
          const off = b.r + p.w / 2 + 2;
          const x = p.x + nx * sg * off, y = p.y + ny * sg * off;
          if (!inside(x, y, b.r + 8)) continue;
          if (BACT.some((o, j) => j !== i && Math.hypot(cur[j][0] - x, cur[j][1] - y) < o.r + b.r + 8)) continue;
          const d = Math.hypot(x - cur[i][0], y - cur[i][1]);
          if (d < bd && d < 360) { bd = d; best = { x, y, cx: p.x, cy: p.y }; bestKey = key; }
        }
      if (best) { used.add(bestKey); cur[i] = [best.x, best.y]; }
      out[i][k] = best;
    }
  });
  return out;
})();

const WAKE = (i: number) => t(8, 3) + 2 + i * 3;
const FIN_DEP = (i: number) => t(9, 4) - 2 + i;
const FIN_ARR = (i: number) => t(9, 4) + 10 + i * 0.5;

type BactState = { x: number; y: number; st: number; ang: number; tilt: number; mouth: number; happy: number; sleep: number; blink: number; arm: number; look: Pt; scale: number; eyeBig: number };

function bactState(i: number, f: number): BactState {
  const b = BACT[i];
  let x = b.home[0], y = b.home[1];
  let st = 0, ang = -90, hopY = 0;
  // déplacements (sauts d'un morceau à l'autre)
  const legs: { dep: number; arr: number; to: Pt }[] = [];
  SPLITS.forEach((T, k) => {
    const s = PLAN[i][k];
    if (s) legs.push({ dep: Math.min(k === 0 ? WAKE(i) + 3 : SPLITS[k - 1] + 6, T - 10), arr: T - 5, to: [s.x, s.y] });
  });
  legs.push({ dep: FIN_DEP(i), arr: FIN_ARR(i), to: b.fin });
  for (const L of legs) {
    if (f < L.dep) break;
    const u = clamp01((f - L.dep) / (L.arr - L.dep));
    const e = E.inOut(u);
    const dist = Math.hypot(L.to[0] - x, L.to[1] - y);
    if (u < 1 && dist > 2) {
      hopY = -Math.min(50, dist * 0.3) * Math.sin(Math.PI * u);
      st += 0.12 * Math.sin(Math.PI * u);
      ang = (Math.atan2(L.to[1] - y, L.to[0] - x) * 180) / Math.PI;
    } else if (u >= 1) {
      st += wobble(f, L.arr, 0.1, 3, 7);
    }
    x = lerp(x, L.to[0], e);
    y = lerp(y, L.to[1], e);
  }
  // regard
  let look: Pt = [0, 0.4];
  let mouth = 0, happy = 0;
  let offX = 0, offY = 0;
  // morsures (sur le temps)
  SPLITS.forEach((T, k) => {
    const s = PLAN[i][k];
    if (f > T + 16 || f < T - 24) {
      return;
    }
    if (!s) {
      // les autres encouragent : petit saut sur le temps
      hopY -= 14 * bump(f, T, T + 10);
      return;
    }
    const dx = s.cx - x, dy = s.cy - y, dl = Math.hypot(dx, dy) || 1;
    const ux = dx / dl, uy = dy / dl;
    look = [ux, uy];
    const a = E.out(clamp01((f - (T - 6)) / 5)) * (f < T ? 1 : 0);
    const l = f < T ? 0 : f < T + 3 ? E.out((f - T) / 3) : Math.max(0, 1 - E.inOut((f - T - 3) / 7));
    offX += -ux * 14 * a + ux * 26 * l;
    offY += -uy * 14 * a + uy * 26 * l;
    st += -0.13 * a + 0.2 * l + wobble(f, T + 3, 0.07, 3.5, 7);
    ang = (Math.atan2(uy, ux) * 180) / Math.PI;
    if (f < T) mouth = Math.max(mouth, a);
    else if (f < T + 14) mouth = Math.floor((f - T) / 3) % 2 ? 0.4 : 0;
    if (f >= T + 3 && f < T + 12) happy = 1;
  });
  // réveil
  const wk = WAKE(i);
  const sleep = f < wk ? 1 : 0;
  const scale = f < wk ? 0.9 : 1 + wobbleCos(f, wk, 0.12, 3, 6);
  hopY -= 22 * bump(f, wk, wk + 9);
  const eyeBig = f >= wk ? Math.max(0, 1 - (f - wk) / 9) : 0;
  // fermentation : danse sur place
  if (f > t(9, 3) + 16 && f < FIN_DEP(i)) st += 0.06 * Math.sin((f - t(9, 3)) * 0.7 + b.ph);
  // pouces levés (M10.1) : toutes ensemble, pile sur le temps
  const arm = armUp(f);
  if (f >= FIN_DEP(i)) {
    look = [0, 0.25];
    mouth = f >= UP ? 0.6 + 0.1 * Math.sin(f * 0.3 + b.ph) : f >= UP - 8 ? 0 : 0.25;
    happy = f >= UP && f < t(10, 3) ? 1 : 0;
    // tassement (anticipation) puis détente : le corps est étiré pile sur M10.1
    st += kf(f, [[UP - 9, 0], [UP - 3, -0.17, E.out], [UP, 0.17, E.in], [UP + 5, -0.06], [UP + 10, 0.03], [UP + 16, 0]]);
    hopY -= 30 * bump(f, UP - 1, UP + 12);
    for (const T of [t(10, 2), t(10, 3), t(10, 4)]) {
      hopY -= 14 * bump(f, T, T + 10);
      st += wobble(f, T + 9, 0.06, 3, 7);
    }
    ang = -90;
  }
  // respiration / flottement
  const bob = Math.sin(((f + b.ph) * 2 * Math.PI) / 36);
  const blink = Math.min(blinkAt(f, 132 + i * 17), blinkAt(f, 186 + i * 9), blinkAt(f, 258 + i * 6));
  const hero = lerp(1, b.fs, E.outBack(clamp01((f - FIN_DEP(i)) / 14)));
  return {
    x: x + offX + noise('bx' + i, f / 25) * 4, y: y + offY + hopY + bob * 5, st: Math.max(-0.18, Math.min(0.2, st)) + 0.03 * Math.cos(((f + b.ph) * 2 * Math.PI) / 36), ang,
    tilt: noise('bt' + i, f / 20) * 6, mouth, happy, sleep, blink, arm, look, scale: scale * hero, eyeBig,
  };
}

/** Bras de bactérie : repos (en bas, petit) → levé, poing + pouce en l'air, 2× plus gros. sx : 1 droite, −1 gauche. */
const Arm: React.FC<{ r: number; sx: 1 | -1; up: number; upAng: number; color: string; dark: string; f: number; seed: number; ring: number }> = ({
  r, sx, up, upAng, color, dark, f, seed, ring,
}) => {
  const k = clamp01(up);
  const K = 1 + 1.0 * k; // taille du poing et du pouce : ×2 une fois levé
  const sway = sx > 0 ? 0 : Math.sin(f * 0.22 + seed) * 6; // le bras gauche se balance au repos
  const aDeg = lerp(55 + sway, upAng, Math.max(-0.25, Math.min(1.15, up))) + (up > 0.9 ? 3 * Math.sin(f * 0.3 + seed) : 0);
  const aR = (aDeg * Math.PI) / 180;
  const sh: Pt = [sx * r * 0.82, r * 0.1];
  const al = r * 0.62 * (1 + 0.4 * k);
  const hand: Pt = [sh[0] + sx * Math.cos(aR) * al, sh[1] + Math.sin(aR) * al];
  const elbow: Pt = [(sh[0] + hand[0]) / 2 + sx * r * 0.14 * (1 + k), (sh[1] + hand[1]) / 2 + r * 0.05];
  const thumbK = clamp01((up - 0.4) / 0.5);
  const pop = f >= UP ? wobbleCos(f, UP, 0.12, 3, 7) : 0; // le pouce « claque » sur le temps
  const fist = lighten(color, 0.1);
  const fr = r * 0.25 * K, fry = r * 0.215 * K;
  const tw = r * 0.19 * K, tl = r * 0.36 * K;
  const tip = -fry * 0.55 - tl; // bout du pouce (repère du poing)
  return (
    <g>
      <Stroke d={`M ${n1(sh[0])} ${n1(sh[1])} Q ${n1(elbow[0])} ${n1(elbow[1])} ${n1(hand[0])} ${n1(hand[1])}`} color={dark} width={r * 0.15 * (1 + 0.65 * k)} />
      <g transform={`translate(${n1(hand[0])} ${n1(hand[1])})`}>
        {/* « ding » : traits qui jaillissent autour du pouce */}
        {ring >= 0 && ring <= 1 &&
          [-150, -118, -90, -62, -30].map((a, j) => {
            const c = Math.cos((a * Math.PI) / 180), s2 = Math.sin((a * Math.PI) / 180);
            const r0 = tw * 1.05 + r * 0.25 * E.out(ring), r1 = r0 + r * 0.24 * (1 - ring);
            const oy = tip * 0.85;
            return <Stroke key={j} d={`M ${n1(c * r0)} ${n1(oy + s2 * r0)} L ${n1(c * r1)} ${n1(oy + s2 * r1)}`} color="#E39A1E" width={r * 0.075} opacity={1 - ring * ring} />;
          })}
        {thumbK > 0.02 && (
          <g transform={`translate(0 ${n1(-fry * 0.55)}) rotate(${n1(sx * (6 + 18 * (1 - thumbK)))}) scale(${(thumbK * (1 + pop)).toFixed(3)})`}>
            <Fill d={rrect(-tw / 2, -tl, tw, tl + fry * 0.3, tw / 2)} color={fist} shade={[-tw * 0.22, -tw * 0.18]} />
            <Stroke d={`M ${n1(-tw * 0.22)} ${n1(-tl + tw * 0.42)} Q 0 ${n1(-tl + tw * 0.62)} ${n1(tw * 0.22)} ${n1(-tl + tw * 0.42)}`} color={dark} width={r * 0.03 * K} opacity={0.6} />
          </g>
        )}
        <Fill d={ell(0, 0, fr, fry)} color={fist} shade={[-fr * 0.2, -fry * 0.22]} />
        {thumbK > 0.3 &&
          [-0.28, 0.12, 0.5].map((yy, j) => (
            <Stroke key={j} d={`M ${n1(-sx * fr * 0.62)} ${n1(fry * yy)} Q ${n1(-sx * fr * 0.05)} ${n1(fry * (yy + 0.14))} ${n1(sx * fr * 0.42)} ${n1(fry * yy)}`} color={dark} width={r * 0.035 * K} opacity={0.75 * thumbK} />
          ))}
      </g>
    </g>
  );
};

/** Bactérie ronde et souriante. */
const Bacterium: React.FC<{ s: BactState; r: number; color: string; f: number; seed: number; ups: (1 | -1)[]; upAng: number; ring?: number }> = ({
  s, r, color, f, seed, ups, upAng, ring = -1,
}) => {
  const ink = useInk();
  const dark = darken(color, 0.4);
  const tw = (k: number) => Math.sin(f * 0.45 + k * 1.3 + seed) * r * 0.13;
  const tail = `M ${n1(-r * 0.62)} ${n1(r * 0.6)} Q ${n1(-r * 0.98 + tw(0))} ${n1(r * 0.98)} ${n1(-r * 1.25)} ${n1(r * 0.82 + tw(1))} T ${n1(-r * 1.62)} ${n1(r * 0.9 + tw(2))}`;
  const upOf = (sx: 1 | -1) => (ups.includes(sx) ? s.arm : 0);
  const arm = (sx: 1 | -1) => <Arm r={r} sx={sx} up={upOf(sx)} upAng={upAng} color={color} dark={dark} f={f} seed={seed} ring={ups.includes(sx) ? ring : -1} />;
  // le bras gauche au repos passe derrière le corps ; levé, il passe devant
  const leftBehind = upOf(-1) <= 0.02;
  const er = r * 0.12 * (1 + 0.35 * s.eyeBig);
  const ex = r * 0.29, ey = -r * 0.1;
  const lx = s.look[0] * r * 0.06, ly = s.look[1] * r * 0.06;
  const my = r * 0.22, mw = r * 0.25, mh = r * 0.24 * s.mouth;
  return (
    <g transform={`translate(${n1(s.x)} ${n1(s.y)}) rotate(${n1(s.ang)}) scale(${(s.scale * (1 + s.st)).toFixed(3)} ${(s.scale * (1 - s.st * 0.85)).toFixed(3)}) rotate(${n1(-s.ang + s.tilt)})`}>
      <Stroke d={tail} color={dark} width={r * 0.09} />
      {leftBehind && arm(-1)}
      <Fill d={ell(0, 0, r, r * 0.95)} color={color} shade={[-r * 0.3, -r * 0.28]} />
      <Fill d={ell(-r * 0.44, -r * 0.52, r * 0.13, r * 0.1)} color={lighten(color, 0.5)} shade={null} outline={false} opacity={0.8} detail />
      <Fill d={ell(-r * 0.2, -r * 0.7, r * 0.06, r * 0.05)} color={lighten(color, 0.5)} shade={null} outline={false} opacity={0.8} detail />
      {/* joues */}
      <Fill d={ell(-r * 0.52, r * 0.2, r * 0.15, r * 0.09)} color="#F07E8E" shade={null} outline={false} opacity={0.55} detail />
      <Fill d={ell(r * 0.52, r * 0.2, r * 0.15, r * 0.09)} color="#F07E8E" shade={null} outline={false} opacity={0.55} detail />
      {/* yeux */}
      {[-1, 1].map((sx) => {
        const cx = sx * ex;
        if (s.sleep > 0.5)
          return <Stroke key={sx} d={`M ${n1(cx - er)} ${n1(ey)} Q ${n1(cx)} ${n1(ey + er * 0.9)} ${n1(cx + er)} ${n1(ey)}`} color={ink} width={r * 0.06} />;
        if (s.happy > 0.5)
          return <Stroke key={sx} d={`M ${n1(cx - er * 1.15)} ${n1(ey + er * 0.45)} Q ${n1(cx)} ${n1(ey - er * 1.3)} ${n1(cx + er * 1.15)} ${n1(ey + er * 0.45)}`} color={ink} width={r * 0.07} />;
        if (s.blink < 0.3) return <Stroke key={sx} d={`M ${n1(cx - er)} ${n1(ey)} L ${n1(cx + er)} ${n1(ey)}`} color={ink} width={r * 0.06} />;
        return (
          <g key={sx}>
            <Fill d={ell(cx + lx, ey + ly, er, er * 1.2 * s.blink)} color="#1E1410" shade={null} outline={false} detail />
            <Fill d={ell(cx + lx - er * 0.35, ey + ly - er * 0.45, er * 0.38, er * 0.38)} color={PAL.white} shade={null} outline={false} detail />
          </g>
        );
      })}
      {/* bouche */}
      {s.mouth > 0.08 ? (
        <g>
          <Fill d={`M ${n1(-mw)} ${n1(my)} Q 0 ${n1(my + mh * 2.2)} ${n1(mw)} ${n1(my)} Z`} color={MOUTH} shade={null} outline={false} detail />
          <Fill d={ell(0, my + mh * 0.95, mw * 0.45, Math.max(1, mh * 0.4))} color="#F07E8E" shade={null} outline={false} detail />
          <Stroke d={`M ${n1(-mw)} ${n1(my)} Q 0 ${n1(my + mh * 0.25)} ${n1(mw)} ${n1(my)}`} color={ink} width={r * 0.055} />
        </g>
      ) : (
        <Stroke d={`M ${n1(-r * 0.2)} ${n1(r * 0.2)} Q 0 ${n1(r * 0.38)} ${n1(r * 0.2)} ${n1(r * 0.2)}`} color={ink} width={r * 0.065} />
      )}
      {/* bras (devant) : droit toujours, gauche quand il se lève */}
      {!leftBehind && arm(-1)}
      {arm(1)}
    </g>
  );
};

type Bubble = { born: number; life: number; x: number; y: number; r: number; sp: number; ph: number };
const BUBBLES: Bubble[] = [
  ...Array.from({ length: 44 }, (_, i) => ({ born: 118 + i * 3.8 + random('bb' + i) * 6 })),
  ...Array.from({ length: 16 }, (_, i) => ({ born: t(9, 3) + 2 + i * 2.1 + random('bc' + i) * 3 })),
].map((b, i) => ({
  born: b.born, life: 26 + random('bl' + i) * 22,
  x: PC[0] + (random('bx' + i) * 2 - 1) * 290, y: PC[1] + 60 + random('by' + i) * 230,
  r: 9 + random('br' + i) * 11, sp: 1.6 + random('bs' + i) * 1.4, ph: random('bp' + i) * 6,
}));

const TUBE_IN_SEG: Seg[] = [[[1180, 330], [1040, 300], [900, 300], [785, 470]]];
const TUBE_OUT_SEG: Seg[] = [[[290, 470], [200, 380], [110, 400], [-120, 430]]];
const TUBE_IN_B = segD(TUBE_IN_SEG), TUBE_OUT_B = segD(TUBE_OUT_SEG);
const inBAt = sampler(TUBE_IN_SEG), outBAt = sampler(TUBE_OUT_SEG);

const MOTES = Array.from({ length: 18 }, (_, i) => ({
  x: random('mx' + i) * 1080, y: random('my' + i) * 1920, r: 4 + random('mr' + i) * 7, sp: 0.3 + random('ms' + i) * 0.6, ph: random('mp' + i) * 10,
}));

const ShotB: React.FC<{ f: number }> = ({ f }) => {
  const ink = useInk();
  const DING = UP;
  const ding = (f >= DING ? Math.max(0, 1 - (f - DING) / 14) : 0) + [t(10, 2), t(10, 3), t(10, 4)].reduce((a, T) => a + 0.35 * bump(f, T, T + 8), 0);
  const cb = camBAt(f);
  const k = 1 + 0.012 * Math.sin((f * 2 * Math.PI) / 72) + SPLITS.reduce((s, T) => s + wobbleCos(f, T, 0.012, 3, 7), 0) + wobbleCos(f, DING, 0.03, 2.5, 5);
  const ps = piecesAt(f);
  const dissolve = E.inOut(clamp01((f - (t(9, 4) - 2)) / 22));
  const states = BACT.map((_, i) => bactState(i, f));
  const order = BACT.map((_, i) => i).sort((a, b) => states[a].y - states[b].y);
  // étincelles du « ding » : placées à l'écran (caméra poussée) autour des pouces
  const sparks: [number, number, number, number][] = [
    [150, 520, 54, 0], [800, 500, 46, 3], [470, 380, 40, 6], [90, 1260, 36, 8], [880, 1270, 42, 5],
  ];
  return (
    <g transform={`translate(${n1(cb.ax)} ${n1(cb.ay)}) scale(${cb.z.toFixed(4)}) translate(${-CAM.C[0]} ${-CAM.C[1]})`}>
      {/* poussières en suspension */}
      {MOTES.map((m, i) => {
        const y = ((m.y - f * m.sp * 2) % 1920 + 1920) % 1920;
        return <Fill key={i} d={ell(m.x + Math.sin(f / 40 + m.ph) * 14, y, m.r, m.r)} color={lighten(XR, 0.42)} opacity={0.5} shade={null} outline={false} detail />;
      })}
      {/* l'intestin qui entre et qui sort de la poche */}
      <Stroke d={TUBE_IN_B} color={TUBE_D} width={112} />
      <Stroke d={TUBE_IN_B} color={TUBE_L} width={70} />
      <Stroke d={TUBE_OUT_B} color={TUBE_D} width={112} />
      <Stroke d={TUBE_OUT_B} color={TUBE_L} width={70} />
      {/* ce qui arrive / repart dans le tube */}
      {Array.from({ length: 5 }, (_, i) => {
        const q = inBAt((f * 0.02 + i / 5) % 1);
        return <Fill key={'ib' + i} d={ell(q.x, q.y, 13, 10)} color={PAL.grass} shade={null} outline={false} detail />;
      })}
      {Array.from({ length: 3 }, (_, i) => {
        const q = outBAt((f * 0.016 + i / 3) % 1);
        return <Fill key={'ob' + i} d={ell(q.x, q.y, 13, 10)} color="#8C6A44" shade={null} outline={false} detail />;
      })}
      {/* rayons : la poche est « allumée » */}
      <Rays cx={PC[0]} cy={PC[1]} rx={(PB.rx + 24) * k} ry={(PB.ry + 24) * k} n={18} len={40 + 30 * ding} width={9} f={f} amount={1} spin={0.25} />
      <Pouch cx={PC[0]} cy={PC[1]} rx={PB.rx} ry={PB.ry} wall={PB.wall} lit={1} flash={ding * 0.8} k={k} f={f} villi />
      {/* morceaux d'herbe */}
      {ps.map((p) => {
        const sc = (1 + wobbleCos(f, p.born, 0.16, 3, 7)) * lerp(1, 0.78, dissolve);
        const base = random(p.id + 'c') > 0.5 ? PAL.grass : mix(PAL.grass, PAL.grassDark, 0.45);
        return (
          <g key={p.id} transform={`translate(${n1(p.x)} ${n1(p.y)}) rotate(${n1(p.rot)}) scale(${sc.toFixed(3)})`}>
            <Bit len={p.len} w={p.w} color={mix(base, '#B9C657', 0.35 * dissolve)} leaf={p.lvl === 0} />
          </g>
        );
      })}
      {/* bulles de fermentation */}
      {BUBBLES.map((b, i) => {
        const age = f - b.born;
        if (age < 0 || age > b.life + 6) return null;
        const x = b.x + Math.sin(age * 0.22 + b.ph) * 7;
        const y = b.y - age * b.sp;
        if (!inside(x, y, 6)) return null;
        if (age > b.life) {
          const e = (age - b.life) / 6;
          return (
            <g key={i} opacity={1 - e}>
              {[0, 1, 2, 3, 4].map((j) => {
                const a = (j / 5) * Math.PI * 2 + b.ph;
                const r0 = b.r * (0.6 + 0.6 * e), r1 = b.r * (1.0 + 0.9 * e);
                return <Stroke key={j} d={`M ${n1(x + Math.cos(a) * r0)} ${n1(y + Math.sin(a) * r0)} L ${n1(x + Math.cos(a) * r1)} ${n1(y + Math.sin(a) * r1)}`} color={ink} width={3.5} opacity={0.7} />;
              })}
            </g>
          );
        }
        const rr = b.r * E.outBack(clamp01(age / 7));
        return (
          <g key={i}>
            <Fill d={ell(x, y, rr, rr)} color="#E4F7F1" shade={null} opacity={0.9} />
            <Fill d={ell(x - rr * 0.35, y - rr * 0.38, rr * 0.25, rr * 0.2)} color={PAL.white} shade={null} outline={false} detail />
          </g>
        );
      })}
      {/* « clac » : traits d'impact à chaque coupe */}
      {SPLITS.map((T, k2) => {
        const e = (f - T) / 9;
        if (e < 0 || e > 1) return null;
        return (
          <g key={'cut' + k2} opacity={1 - e * e}>
            {CUTS[k2].map((c) =>
              [0, 1, 2, 3].map((j) => {
                const a = ((j * 90 + 45 + c.rot) * Math.PI) / 180;
                const sz = 1 - 0.15 * k2;
                const r0 = (16 + 30 * E.out(e)) * sz, r1 = (34 + 50 * E.out(e)) * sz;
                return <Stroke key={c.id + j} d={`M ${n1(c.x + Math.cos(a) * r0)} ${n1(c.y + Math.sin(a) * r0)} L ${n1(c.x + Math.cos(a) * r1)} ${n1(c.y + Math.sin(a) * r1)}`} color={ink} width={6 - k2} />;
              }),
            )}
          </g>
        );
      })}
      {/* bactéries */}
      {order.map((i) => (
        <Bacterium key={i} s={states[i]} r={BACT[i].r} color={BACT[i].color} f={f} seed={i * 1.7} ups={BACT[i].ups} upAng={BACT[i].upAng} ring={(f - DING) / 12} />
      ))}
      {/* « ding » : étincelles */}
      {sparks.map(([sx, sy, sz, dl], j) => {
        const [x, y] = scr(sx, sy);
        return <Sparkle key={j} x={x} y={y} size={sz / CAM.Z} delay={DING + dl} />;
      })}
    </g>
  );
};

// ---------------------------------------------------------------- raccord avec le chapitre 2
// Décor de la dernière image du ch. 2 (locale 287), recopié À L'IDENTIQUE (Ch2.tsx : Cloud, SwayTuft,
// ombre au sol) et prolongé dans le temps (image du ch. 2 = 288 + f) : la coupe 287 → 0 est invisible.
const CH2_LEN = 288;
const C2Cloud: React.FC<{ x: number; y: number; s: number }> = ({ x, y, s }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <Fill d="M -120 22 A 42 42 0 0 1 -78 -22 A 56 56 0 0 1 12 -52 A 48 48 0 0 1 84 -14 A 36 36 0 0 1 120 22 Q 0 40 -120 22 Z" color="#FFFFFF" shade={null} outline={false} opacity={0.92} />
  </g>
);
const C2Tuft: React.FC<{ g: number; x: number; y: number; scale?: number; ph?: number }> = ({ g, x, y, scale = 1, ph = 0 }) => (
  <g transform={`rotate(${2.6 * Math.sin(g * 0.09 + ph)} ${x} ${y})`}>
    <Tuft x={x} y={y} scale={scale} />
  </g>
);
/** Ciel, nuages et sol du ch. 2 (derrière Capi). */
const Ch2Back: React.FC<{ f: number }> = ({ f }) => {
  const g = CH2_LEN + f;
  return (
    <g>
      <C2Cloud x={200 + g * 0.3} y={600} s={1} />
      <C2Cloud x={700 + g * 0.18} y={700} s={0.7} />
      <Ground y={1250} />
      <Fill d={ell(470 - 30, 1250 + 6, 290, 24)} color={darken('#9CCB7A', 0.3)} shade={null} outline={false} opacity={0.35} />
    </g>
  );
};
/** Touffes d'herbe du ch. 2 (devant Capi). */
const Ch2Front: React.FC<{ f: number }> = ({ f }) => (
  <g>
    <C2Tuft g={CH2_LEN + f} x={95} y={1282} />
    <C2Tuft g={CH2_LEN + f} x={962} y={1284} scale={0.75} ph={1.7} />
  </g>
);

// ---------------------------------------------------------------- le chapitre
const HOME = { x: 470, y: 1250, scale: 1.25 };
const QW: Pt = [HOME.x + HOME.scale * PA.cx, HOME.y + HOME.scale * PA.cy]; // la poche, en coordonnées « monde »

export const Ch3: React.FC = () => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();

  // caméra : on part de la pose maison, zoom sur le ventre, puis plongée dans la poche (M8.3)
  const p = spring({ frame: f - 5, fps, config: { damping: 14, stiffness: 120 } });
  const DIVE0 = 93, DIVE1 = 106;
  const dive = E.in(clamp01((f - DIVE0) / (DIVE1 - DIVE0)));
  const dip = 1 - 0.04 * bump(f, 82, 96);
  const ZB = (PB.rx / (PA.rx * HOME.scale)); // zoom où la poche de la vue radio a la taille du gros plan
  const Z = lerp(lerp(1, 1.4, p) * dip, ZB, dive);
  const fx = lerp(lerp(QW[0], 357.5, p), PC[0], dive);
  const fy = lerp(lerp(QW[1], 887.5, p), PC[1], dive);
  const cam = `translate(${n1(fx)} ${n1(fy)}) scale(${Z.toFixed(4)}) translate(${n1(-QW[0])} ${n1(-QW[1])})`;
  const toScreen = (wx: number, wy: number): Pt => [fx + (wx - QW[0]) * Z, fy + (wy - QW[1]) * Z];

  // Capi : respiration, frisson du « scanner », mâche à M7.4 puis avale
  const breathe = 0.014 * Math.sin((f * 2 * Math.PI) / 48);
  const shiver = wobble(f, 3, 2.2, 6, 5);
  const chewing = f >= t(7, 4) && f < t(8, 1) + 2;
  const chew = chewing ? (Math.floor((f - t(7, 4)) / 4) % 2 ? 0.8 : 0.1) : 0;
  const pose = {
    ...HOME,
    squash: breathe + 0.05 * bump(f, t(8, 1), t(8, 1) + 8),
    rot: shiver,
    // + micro-mouvement de tête du ch. 2 (même bruit, prolongé) pour un raccord sans saut
    headTilt: (chewing ? 2.5 * Math.sin(f * 0.8) : 0) - 5 * bump(f, t(8, 1), t(8, 1) + 10) + 1.5 * noise('c2h', (CH2_LEN + f) / 22),
  };
  const open = Math.min(blinkAt(f, 48), blinkAt(f, 84));
  const face = {
    lid: 0.45 + 0.55 * (1 - open),
    surprise: kf(f, [[3, 0], [7, 1, E.outBack], [26, 1], [32, 0]]),
    chew,
    look: f < 3 ? 0.6 : 0.4, // regard de la dernière image du ch. 2, puis saccade au sursaut
  };

  // iris « radio » : le scanner s'ouvre sur le ventre puis envahit l'écran (M7.1)
  const IRIS_END = 15;
  const iris = kf(f, [[0, 0], [4, 175, E.out], [6, 190], [14, 1550, E.in]]);
  const [icx, icy] = toScreen(HOME.x + HOME.scale * -30, HOME.y + HOME.scale * -185);

  const showA = f < 105; // à 104 le gros plan est opaque et couvre tout
  const showB = f >= 98;
  const aOp = kf(f, [[100, 1], [DIVE1 + 1, 0]]);
  const bOp = kf(f, [[98, 0], [104, 1]]);
  // le gros plan suit exactement le zoom de la poche, puis se pose avec un petit rebond
  const bS = f < DIVE1 ? Math.min(1, Z / ZB) : 1 + wobble(f, DIVE1, 0.035, 2.4, 6);
  const camB = camBAt(f);

  return (
    <AbsoluteFill>
      {f < IRIS_END && (
        <AbsoluteFill>
          <Frame tint={PAL.sky} zoom={Z}>
            <g transform={cam}>
              <Ch2Back f={f} />
              <Capi pose={pose} face={face} />
              <Ch2Front f={f} />
            </g>
            {iris > 1 && (
              <g>
                <Stroke d={ell(icx, icy, iris + 4, iris + 4)} color={RIM} width={22} />
                <Stroke d={ell(icx, icy, iris + 26, iris + 26)} color={RIM} width={6} opacity={0.6} />
              </g>
            )}
          </Frame>
        </AbsoluteFill>
      )}
      {showA && (
        <AbsoluteFill style={f < IRIS_END ? { clipPath: `circle(${n1(Math.max(0, iris))}px at ${n1(icx)}px ${n1(icy)}px)` } : undefined}>
          <Frame tint={XR} zoom={Z}>
            <g opacity={aOp}>
              <g transform={cam}>
                <Capi pose={pose} face={{ ...face, xray: 1 }}>
                  <InsideA f={f} />
                </Capi>
              </g>
            </g>
          </Frame>
        </AbsoluteFill>
      )}
      {/* gros plan dans la poche : son propre <Frame>, car son zoom de caméra n'est pas celui de la vue radio */}
      {showB && (
        <AbsoluteFill style={{ opacity: bOp }}>
          <Frame tint={XR} zoom={bS * camB.z}>
            <g transform={`translate(${n1(f < DIVE1 ? fx : PC[0])} ${n1(f < DIVE1 ? fy : PC[1])}) scale(${bS.toFixed(4)}) translate(${-PC[0]} ${-PC[1]})`}>
              <ShotB f={f} />
            </g>
          </Frame>
        </AbsoluteFill>
      )}
      <Caption text="Dans une poche de son intestin, le cæcum…" from={1} to={t(8, 3) - 4} />
      <Caption text={'…des bactéries « fermentent » l\'herbe.'} from={t(8, 3)} to={t(10, 1) - 5} />
    </AbsoluteFill>
  );
};
