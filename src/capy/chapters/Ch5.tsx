import React from 'react';
import { AbsoluteFill, random, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { Capi, CapiFace, CapiPose } from '../Capi';
import { Caption, Poop, Sparkle, Tuft } from '../props';
import { Fill, Frame, Ground, PAL, Stroke, darken, ell, lighten, mix, rrect, useSvgId } from '../style';
import { beatClock } from '../timing';
import { E, blinkAt, bump, kf, noise, wobble } from '../../anim/motion';

// ============================================================================
// Chapitre 5 — « Le deuxième repas » — M14.1 → M16.4 (216 images)
// M14.1 le soleil se lève, Capi bâille · M14.3 / M14.4 il croque la crotte molle en deux bouchées
// M15.3 une flèche en boucle la fait repasser dans le ventre (cæcum qui brille) · M16.1 il en tire plus
// Fin en pose maison, content.
// ============================================================================

const START_BAR = 14;
const t = beatClock(START_BAR);
const T = {
  poop: t(14, 2), // 18  la crotte molle claque devant lui
  bite1: t(14, 3), // 36  1re bouchée
  bite2: t(14, 4), // 54  2e bouchée
  gulp: t(15, 2, 0.5), // 99  il avale
  loop: t(15, 3), // 108 la flèche en boucle se dessine
  boost: t(16, 1), // 144 il en tire bien plus
  sigh: t(16, 3), // 180 soupir content
  end: t(17, 1), // 216
};

const DAWN = '#F6C9A0';
const GOLD = '#FCE6A8'; // jaune pâle chaud (le soleil vient de se lever)
const CREAM = '#FFF4D8'; // presque blanc, chaud : le passage vers le bleu reste lumineux
const HOME = { x: 470, y: 1250, scale: 1.25 };
const POOP = { x: 785, y: 1258, s: 1.75 };

/** Avancement aube → jour (0 … 1) : soleil, nuages et sol. */
const dayK = (f: number) => kf(f, [[14, 0], [100, 1, E.inOut]]);

/** Ciel : pêche (aube) → jaune pâle chaud → crème → bleu du jour (jamais de gris). */
const SKY_END = 78;
const skyTint = (f: number) => {
  if (f >= SKY_END) return PAL.sky;
  if (f < 50) return mix(DAWN, GOLD, kf(f, [[8, 0], [46, 1, E.inOut]]));
  if (f < 62) return mix(GOLD, CREAM, kf(f, [[50, 0], [62, 1, E.inOut]]));
  // à mi-chemin, on éclaircit (lumière du matin) au lieu de passer par un vert-gris
  const u = kf(f, [[62, 0], [SKY_END, 1, E.inOut]]);
  return lighten(mix(CREAM, PAL.sky, u), 0.32 * Math.sin(Math.PI * u));
};

/** Caméra : rapproché sur la bouchée, puis sur le ventre, puis retour au plan maison
 *  (point visé fx,fy → placé à l'écran en ax,fy ; identité quand zoom = 1 et ax = fx). */
const camera = (f: number) => ({
  zoom: kf(f, [[22, 1], [38, 1.1, E.inOut], [92, 1.1], [112, 1.14, E.inOut], [164, 1.14], [186, 1, E.inOut]]),
  fx: kf(f, [[92, 560], [112, 470, E.inOut]]),
  fy: kf(f, [[92, 1100], [112, 1010, E.inOut]]),
  ax: kf(f, [[92, 560], [112, 440, E.inOut], [164, 440], [186, 470, E.inOut]]),
});

// ---------------------------------------------------------------- Capi : pose et visage, image par image
const chewStart = (f: number) => (f >= 39 && f < 50 ? 39 : f >= 58 && f < 95 ? 58 : -1);
const chewV = (f: number) => {
  const s = chewStart(f);
  return s < 0 ? 0 : 0.85 * (0.5 - 0.5 * Math.cos((2 * Math.PI * (f - s)) / 9));
};

const capiPose = (f: number): Required<CapiPose> => {
  const chewBob = chewV(f);
  const squash =
    kf(f, [
      [0, 0], [6, 0.07, E.out], [13, -0.14, E.out], [21, -0.12], [27, 0.03], [32, -0.04, E.out],
      [36, 0.08, E.in], [42, 0, E.out], [50, -0.04, E.out], [54, 0.08, E.in], [60, 0, E.out],
      [96, 0], [99, 0.05, E.in], [104, 0, E.out],
      [137, 0], [143, 0.12, E.out], [147, -0.1, E.out], [152, -0.04], [157, 0.12, E.in], [163, 0, E.out],
      [182, 0], [191, -0.05], [201, 0.04], [212, 0],
    ]) +
    wobble(f, 42, 0.035, 2.8) + wobble(f, 60, 0.035, 2.8) + wobble(f, 163, 0.05, 2.6) +
    0.014 * chewBob + 0.012 * Math.sin((2 * Math.PI * f) / 46);
  const headTilt =
    kf(f, [
      [0, 0], [6, 6], [13, -22, E.out], [21, -18], [27, 7], [32, -9, E.out], [36, 32, E.in], [38, 31],
      [46, -2, E.out], [50, -8, E.out], [54, 32, E.in], [56, 31], [64, 0, E.out],
      [95, 0], [99, 8, E.in], [104, -2, E.out], [112, 9], [137, 9], [143, -4, E.out], [150, -10, E.out],
      [157, 3, E.in], [166, 0, E.out],
      [182, 0], [191, -7], [201, 4], [212, 0],
    ]) +
    wobble(f, 46, 5, 2.2) + wobble(f, 64, 5, 2.2) + wobble(f, 166, 3, 2) +
    2.2 * chewBob + 1.4 * noise('c5h', f / 22) +
    // frisson du bâillement, mâchoire grande ouverte
    1.3 * bump(f, 11, 23) * Math.sin(f * 1.9);
  const hop = kf(f, [[143, 0], [150, 44, E.out], [157, 0, E.in]]);
  // petit balancement de plaisir pendant qu'il mâche
  const sway = bump(f, 58, 96) * 1.6 * Math.sin((2 * Math.PI * (f - 58)) / 19);
  const rot = kf(f, [[0, 0], [13, -2.5], [21, -2], [27, 0], [143, 0], [150, -3], [157, 1], [163, 0]]) + sway;
  return { ...HOME, flip: false, squash, headTilt, hop, rot };
};

const capiFace = (f: number): CapiFace => {
  const happy = (f >= 35 && f < 101) || f >= 141 ? 1 : 0;
  let lid = 0.45;
  let surprise = kf(f, [[26, 0], [28, 0.55, E.out], [33, 0.55], [35, 0]]);
  if (f < 4) lid = 0.8 + 0.06 * noise('c5l', f / 6);
  else if (f < 27) lid = 1; // yeux plissés pendant le bâillement (voir YawnMarks)
  else if (f < 37) lid = 0.08;
  else if (f >= 101 && f < 141) {
    // il regarde son ventre, les yeux ronds (avec un clignement)
    const b = blinkAt(f, 125);
    surprise = b < 0.6 ? 0 : 0.55 + 0.15 * bump(f, 101, 109);
    lid = b < 0.6 ? 1 - b : 0.2;
  }
  const look = f >= 26 && f < 37 ? 1 : f >= 101 && f < 141 ? -1 : 0.6;
  const puff =
    kf(f, [[36, 0], [39, 0.65, E.out], [50, 0.5], [54, 0.5], [57, 1, E.out], [93, 0.55], [99, 0, E.in]]) +
    wobble(f, 39, 0.12, 3) + wobble(f, 57, 0.15, 3);
  return { lid, happy, surprise, look, chew: chewV(f), puff: Math.max(0, puff) };
};

/** Bouche grande ouverte (bâillement, avant de croquer) : 0 fermée … 1 bâillement.
 *  Bâillement : s'ouvre de 4 à 12, pic tenu de 12 à 21 (avec un léger frisson), se referme à 26. */
const mouthOpen = (f: number) =>
  kf(f, [[4, 0], [12, 1, E.out], [16, 0.95], [21, 1], [26, 0, E.in], [30, 0], [33, 0.55, E.out], [35, 0.6], [36, 0, E.in],
    [48, 0], [51, 0.55, E.out], [53, 0.6], [54, 0, E.in]]) + 0.025 * bump(f, 12, 21) * Math.sin(f * 2.3);
/** Intensité « bâillement » (yeux plissés, traits d'étirement) : 0 … 1. */
const yawnK = (f: number) => kf(f, [[5, 0], [11, 1, E.out], [21, 1], [27, 0, E.in]]);

/** Même repère que <Capi> (translate / scale / rotate). */
const capiTf = (p: Required<CapiPose>) =>
  `translate(${p.x} ${p.y - p.hop * p.scale}) scale(${p.scale * (1 + p.squash * 0.6)} ${p.scale * (1 - p.squash)}) rotate(${p.rot})`;

/** Point du repère de Capi (tête comprise) → image. */
const capiToWorld = (p: Required<CapiPose>, lx: number, ly: number, head = true): [number, number] => {
  let x = lx, y = ly;
  if (head) {
    const a = (p.headTilt * Math.PI) / 180, dx = x - 140, dy = y + 230;
    x = 140 + dx * Math.cos(a) - dy * Math.sin(a);
    y = -230 + dx * Math.sin(a) + dy * Math.cos(a);
  }
  const r = (p.rot * Math.PI) / 180;
  [x, y] = [x * Math.cos(r) - y * Math.sin(r), x * Math.sin(r) + y * Math.cos(r)];
  return [p.x + x * p.scale * (1 + p.squash * 0.6), p.y - p.hop * p.scale + y * p.scale * (1 - p.squash)];
};

// ---------------------------------------------------------------- accessoires du chapitre
/** Grande bouche ouverte SOUS le museau, dessinée par-dessus la tête de Capi (repère de la tête) :
 *  la mâchoire du bas descend, on voit l'intérieur, la langue et les incisives. o : 0 fermée … 1 bâillement. */
const MOUTH_IN = '#5C1F22';
const TOOTH = '#FFF7E6';
const BigMouth: React.FC<{ o: number; yawn: number }> = ({ o, yawn }) => {
  const clipId = useSvgId('c5mouth');
  if (o < 0.04) return null;
  const d = 84 * o; // descente de la mâchoire (unités de Capi ; ×1,25 à l'écran)
  const B: [number, number] = [248, -204]; // coin de la bouche (articulation)
  const U: [number, number] = [339, -214]; // lèvre du haut, devant
  const L: [number, number] = [334 - 22 * o, -207 + d]; // lèvre du bas, devant
  const K: [number, number] = [266, -199 + 0.8 * d]; // fond de la bouche, sur la mâchoire
  const p = (q: [number, number]) => `${q[0].toFixed(1)} ${q[1].toFixed(1)}`;
  const cav =
    `M ${p(B)} Q 296 -221 ${p(U)} C ${U[0] + 20 * o} ${U[1] + 0.5 * d} ${L[0] + 18 * o} ${L[1] - 0.3 * d} ${p(L)} ` +
    `Q ${L[0] - 46} ${L[1] + 14 * o} ${p(K)} Q ${B[0] - 14} ${B[1] + 0.5 * d} ${p(B)} Z`;
  const jaw =
    `M 196 -184 C 186 ${-184 + 0.7 * d} 232 ${L[1] + 30 * o} 290 ${L[1] + 26 * o} ` +
    `C ${L[0] + 18} ${L[1] + 24 * o} ${L[0] + 21} ${L[1] + 6} ${p(L)} L 248 -198 Z`;
  // langue posée sur le plancher de la bouche ; la pointe se relève pendant le bâillement
  const ang = (Math.atan2(L[1] - K[1], L[0] - K[0]) * 180) / Math.PI;
  const tl = Math.hypot(L[0] - K[0], L[1] - K[1]) * 0.62 + 6;
  const th = 9 + 14 * o;
  const tc: [number, number] = [(K[0] + L[0]) / 2 - 6, (K[1] + L[1]) / 2 + 2];
  return (
    <g>
      <Fill d={jaw} color={PAL.capi} shade={null} />
      <clipPath id={clipId}><path d={cav} /></clipPath>
      <Fill d={cav} color={MOUTH_IN} shade={null} />
      <g clipPath={`url(#${clipId})`}>
        {/* gorge plus sombre au fond */}
        <Fill d={ell(B[0] + 4, (B[1] + K[1]) / 2 + 4, 30, 14 + 44 * o)} color="#2C0E10" shade={null} outline={false} detail />
        {/* langue */}
        <g transform={`translate(${tc[0].toFixed(1)} ${tc[1].toFixed(1)}) rotate(${(ang - 12 * yawn).toFixed(1)})`}>
          <Fill d={ell(0, 0, tl, th)} color={PAL.pink} shade={null} detail />
          <Stroke d={`M ${(-tl * 0.5).toFixed(1)} ${(-th * 0.15).toFixed(1)} Q 0 ${(-th * 0.35).toFixed(1)} ${(tl * 0.45).toFixed(1)} ${(-th * 0.3).toFixed(1)}`} color={darken(PAL.pink, 0.35)} width={3.5} />
        </g>
      </g>
      {/* incisives (les grandes dents de devant du capybara) */}
      <Fill d={rrect(U[0] - 26, U[1] - 5, 19, 26 + 4 * o, 7)} color={TOOTH} shade={null} detail />
      <Fill d={rrect(L[0] - 25, L[1] - 20 - 2 * o, 17, 22 + 2 * o, 7)} color={TOOTH} shade={null} detail />
    </g>
  );
};

/** Yeux plissés + traits d'étirement du bâillement. Repère de la tête (head) ou du corps (body). */
const HEAD_LINES = ['M 214 -394 L 205 -428', 'M 264 -400 L 268 -436', 'M 312 -388 L 330 -418', 'M 392 -232 L 426 -244', 'M 394 -176 L 428 -170'];
const BODY_LINES = ['M -266 -250 L -302 -264', 'M -272 -192 L -310 -194'];
const YawnMarks: React.FC<{ k: number; part: 'head' | 'body' }> = ({ k, part }) => {
  if (k < 0.04) return null;
  const draw = Math.min(1, k * 1.25);
  if (part === 'body')
    return <g opacity={Math.min(1, k * 1.6)}>{BODY_LINES.map((l, i) => <Stroke key={i} d={l} width={7} dash={draw} />)}</g>;
  return (
    <g opacity={Math.min(1, k * 1.6)}>
      {/* paupière plissée : pli au-dessus de l'œil fermé + petites rides au coin */}
      <Stroke d="M 218 -297 Q 236 -309 254 -296" width={5.5} />
      <Stroke d="M 211 -303 L 196 -311" width={4.5} />
      <Stroke d="M 210 -290 L 194 -289" width={4.5} />
      {HEAD_LINES.map((l, i) => <Stroke key={i} d={l} width={7} dash={draw} />)}
    </g>
  );
};

/** Soleil : disque, halo, rayons qui tournent. */
const Sun: React.FC<{ x: number; y: number; r: number; rays: number; spin: number; color: string; glow: number }> = ({ x, y, r, rays, spin, color, glow }) => {
  const ray = rrect(-12, -r * 1.68, 24, r * 0.46, 12);
  const rayS = rrect(-10, -r * 1.48, 20, r * 0.28, 10);
  return (
    <g transform={`translate(${x} ${y})`}>
      <Fill d={ell(0, 0, r * 1.95, r * 1.95)} color={lighten(color, 0.55)} shade={null} outline={false} opacity={0.28 * glow} />
      <Fill d={ell(0, 0, r * 1.45, r * 1.45)} color={lighten(color, 0.4)} shade={null} outline={false} opacity={0.35 * glow} />
      <g transform={`rotate(${spin}) scale(${rays})`}>
        {Array.from({ length: 12 }, (_, i) => (
          <g key={i} transform={`rotate(${i * 30})`}>
            <Fill d={i % 2 ? rayS : ray} color={color} shade={null} />
          </g>
        ))}
      </g>
      <Fill d={ell(0, 0, r, r)} color={color} shade={[-r * 0.16, -r * 0.14]} />
      <Fill d={ell(-r * 0.34, -r * 0.36, r * 0.26, r * 0.17)} color={lighten(color, 0.6)} shade={null} outline={false} opacity={0.85} detail />
    </g>
  );
};

const CLOUD = 'M -110 0 A 38 38 0 0 1 -62 -38 A 52 52 0 0 1 28 -58 A 44 44 0 0 1 96 -22 A 26 26 0 0 1 110 0 Z';
const Cloud: React.FC<{ x: number; y: number; s: number; color: string }> = ({ x, y, s, color }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <Fill d={CLOUD} color={color} shade={[0, 14]} />
  </g>
);

// ---------------------------------------------------------------- le ventre « radio » (rappel du ch. 3)
const WIN = '#2B4A5C';
const GUT = '#C98078';
const ARROW = '#FFE066';
const WIN_D = rrect(-222, -282, 384, 196, 92);
const WIN_C: [number, number] = [-30, -184];
const RING = { cx: -34, cy: -186, rx: 124, ry: 56 };
const POUCH: [number, number] = [-168, -188];
const ringPt = (deg: number): [number, number] => [RING.cx + RING.rx * Math.cos((deg * Math.PI) / 180), RING.cy + RING.ry * Math.sin((deg * Math.PI) / 180)];
// flèche : part en haut à l'avant, file vers l'arrière (cæcum), revient par le bas, remonte à l'avant
const ARC = Array.from({ length: 73 }, (_, i) => ringPt(-58 - (302 * i) / 72));
const ARC_CUM = ARC.reduce<number[]>((acc, p, i) => {
  acc.push(i === 0 ? 0 : acc[i - 1] + Math.hypot(p[0] - ARC[i - 1][0], p[1] - ARC[i - 1][1]));
  return acc;
}, []);
const ARC_LEN = ARC_CUM[ARC_CUM.length - 1];
const ARROW_D = 'M ' + ARC.map((p) => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(' L ');
const arcAt = (u: number): [number, number] => {
  const L = Math.max(0, Math.min(1, u)) * ARC_LEN;
  let i = 1;
  while (i < ARC_CUM.length - 1 && ARC_CUM[i] < L) i++;
  const k = (L - ARC_CUM[i - 1]) / (ARC_CUM[i] - ARC_CUM[i - 1] || 1);
  return [ARC[i - 1][0] + (ARC[i][0] - ARC[i - 1][0]) * k, ARC[i - 1][1] + (ARC[i][1] - ARC[i - 1][1]) * k];
};
const ESO = { a: [232, -206], c: [150, -262], b: ARC[0] };
const esoAt = (u: number): [number, number] => {
  const v = 1 - u;
  return [v * v * ESO.a[0] + 2 * u * v * ESO.c[0] + u * u * ESO.b[0], v * v * ESO.a[1] + 2 * u * v * ESO.c[1] + u * u * ESO.b[1]];
};
const ESO_D = `M ${ESO.a[0]} ${ESO.a[1]} Q ${ESO.c[0]} ${ESO.c[1]} ${ESO.b[0].toFixed(1)} ${ESO.b[1].toFixed(1)}`;
const star = (r: number) => {
  const q = r * 0.28;
  return `M 0 ${-r} C ${q} ${-q} ${q} ${-q} ${r} 0 C ${q} ${q} ${q} ${q} 0 ${r} C ${-q} ${q} ${-q} ${q} ${-r} 0 C ${-q} ${-q} ${-q} ${-q} 0 ${-r} Z`;
};
const NUTRI: [number, number][] = [[-196, -146], [-128, -262], [-36, -282], [58, -270], [-206, -96], [-96, -92], [26, -96], [128, -122], [-150, -205], [96, -210]];

const Belly: React.FC<{ f: number }> = ({ f }) => {
  const { fps } = useVideoConfig();
  const clipId = useSvgId('c5win');
  const irisId = useSvgId('c5iris');
  // ouverture en « iris » (loupe radio), sans jamais déborder du corps
  const open = f < 100 ? 0 : spring({ frame: f - 100, fps, config: { damping: 13, stiffness: 150 } });
  const wk = open * kf(f, [[164, 1], [176, 0, E.in]]);
  if (wk <= 0.002) return null;
  const irisR = 235 * wk;

  const dash = kf(f, [[T.loop, 0], [134, 1, E.inOut]]);
  // bol alimentaire : œsophage puis pointe de la flèche
  let ball: [number, number] = ARC[0];
  if (f < T.loop) ball = esoAt(E.inOut(Math.max(0, Math.min(1, (f - 100) / 8))));
  else ball = arcAt(dash - 0.075);
  const ballS = f < 101 ? 0 : kf(f, [[101, 0.6], [104, 1], [135, 1], [137, 1.3, E.out], [140, 0, E.in]]) * (1 + 0.12 * Math.sin(f * 0.9));
  // le cæcum s'illumine quand la nourriture y passe
  const prox = (g: number) => {
    if (g < T.loop || g > 136) return 0;
    const p = arcAt(kf(g, [[T.loop, 0], [134, 1, E.inOut]]) - 0.075);
    return Math.max(0, 1 - Math.hypot(p[0] - POUCH[0], p[1] - POUCH[1]) / 80);
  };
  let glow = 0;
  for (let d = 0; d <= 21; d += 3) glow = Math.max(glow, prox(f - d) * (1 - d / 26));
  glow = Math.min(1, glow * 1.9);
  const flash = bump(f, 140, 158);
  // pointe de flèche : elle avance avec le trait, puis claque à l'arrivée
  const tip = arcAt(dash), ta = arcAt(dash - 0.015), tb = arcAt(dash + 0.015);
  const ang = (Math.atan2(tb[1] - ta[1], tb[0] - ta[0]) * 180) / Math.PI + 90;
  const headK = Math.min(1, dash * 12) * (1 + wobble(f, 134, 0.3, 3));

  return (
    <g>
      <clipPath id={irisId}><circle cx={WIN_C[0]} cy={WIN_C[1]} r={irisR} /></clipPath>
      <g clipPath={`url(#${irisId})`}>
        <clipPath id={clipId}><path d={WIN_D} /></clipPath>
        <Fill d={WIN_D} color={mix(WIN, '#4F84A0', flash * 0.8)} shade={null} />
        <g clipPath={`url(#${clipId})`}>
          {/* tube digestif */}
          <Stroke d={ESO_D} color={darken(GUT, 0.3)} width={36} />
          <Stroke d={ell(RING.cx, RING.cy, RING.rx, RING.ry)} color={darken(GUT, 0.3)} width={42} />
          <Stroke d={ESO_D} color={GUT} width={25} />
          <Stroke d={ell(RING.cx, RING.cy, RING.rx, RING.ry)} color={GUT} width={29} />
          {/* le cæcum (poche) qui brille brièvement */}
          <Fill d={ell(POUCH[0], POUCH[1], 74, 80)} color={PAL.sun} shade={null} outline={false} opacity={0.8 * glow} />
          <g transform={`translate(${POUCH[0]} ${POUCH[1]}) scale(${1 + 0.18 * glow + wobble(f, 118, 0.06, 3)}) translate(${-POUCH[0]} ${-POUCH[1]})`}>
            <Fill d={ell(POUCH[0], POUCH[1], 40, 48)} color={mix(GUT, '#FFE27A', glow)} shade={[-8, -8]} />
            {[[-12, -14, 0], [12, 14, 1]].map(([dx, dy, i]) => (
              <g key={i} transform={`translate(${POUCH[0] + dx} ${POUCH[1] + dy + 3 * Math.sin(f * 0.4 + i * 2)})`}>
                <Fill d={ell(0, 0, 13, 12)} color={PAL.bact} shade={null} detail />
                <Fill d={ell(-4, -2, 2.4, 3)} color="#1E1410" shade={null} outline={false} detail />
                <Fill d={ell(4, -2, 2.4, 3)} color="#1E1410" shade={null} outline={false} detail />
              </g>
            ))}
          </g>
          {/* la flèche en boucle qui se dessine */}
          {dash > 0.001 && <Stroke d={ARROW_D} color={darken(ARROW, 0.62)} width={24 + 3 * flash} dash={dash} />}
          {dash > 0.001 && <Stroke d={ARROW_D} color={ARROW} width={14 + 3 * flash} dash={dash} />}
          {/* la nourriture qui repasse */}
          {ballS > 0.01 && (
            <g transform={`translate(${ball[0]} ${ball[1]}) scale(${ballS})`}>
              <Fill d={ell(0, 0, 21, 20)} color={PAL.poopSoft} shade={[-5, -5]} />
              <Fill d={ell(-7, -7, 6, 4)} color={PAL.white} shade={null} outline={false} opacity={0.85} detail />
            </g>
          )}
          {headK > 0.01 && (
            <g transform={`translate(${tip[0]} ${tip[1]}) rotate(${ang}) scale(${headK * (1 + 0.1 * flash)})`}>
              <Fill d="M 0 -44 Q 2 -44 32 6 Q 0 -2 -32 6 Q -2 -44 0 -44 Z" color={ARROW} shade={null} />
            </g>
          )}
        </g>
      </g>
      {/* la lueur du cæcum traverse le corps */}
      {glow > 0.02 && (
        <g>
          <Fill d={ell(POUCH[0], POUCH[1], 118, 112)} color={PAL.sun} shade={null} outline={false} opacity={0.3 * glow} />
          {[[-70, -78, 26], [52, -92, 20], [-84, 50, 18]].map(([dx, dy, r], i) => (
            <g key={i} transform={`translate(${POUCH[0] + dx} ${POUCH[1] + dy}) rotate(${f * 5 + i * 30}) scale(${Math.max(0, glow * 1.3 - 0.3) * (1 + 0.15 * Math.sin(f * 0.8 + i))})`}>
              <Fill d={star(r)} color={lighten(PAL.sun, 0.2)} shade={null} />
            </g>
          ))}
        </g>
      )}
      {/* nutriments libérés : ils filent dans tout le corps */}
      {f >= 137 && f < 176 &&
        NUTRI.map(([tx, ty], i) => {
          const u = E.out(Math.min(1, (f - 137 - (i % 3)) / 12));
          if (u <= 0) return null;
          const o = arcAt(0.925);
          const x = o[0] + (tx - o[0]) * u, y = o[1] + (ty - o[1]) * u;
          const op = kf(f, [[137, 1], [160, 1], [175, 0]]);
          const r = (17 + 4 * Math.sin(f * 0.7 + i)) * Math.min(1, u * 2.5);
          return (
            <g key={i} opacity={op} transform={`translate(${x} ${y}) rotate(${(f - 137) * 4 + i * 20})`}>
              <Fill d={star(r)} color={PAL.sun} shade={null} />
            </g>
          );
        })}
    </g>
  );
};

// ---------------------------------------------------------------- miettes (croc !)
const Crumbs: React.FC<{ f: number; t0: number; x: number; y: number; seed: string; n?: number }> = ({ f, t0, x, y, seed, n = 7 }) => {
  const dt = f - t0;
  if (dt < 0 || dt > 22) return null;
  return (
    <g opacity={Math.min(1, (22 - dt) / 8)}>
      {Array.from({ length: n }, (_, i) => {
        const vx = (random(`${seed}x${i}`) - 0.25) * 15;
        const vy = -7 - random(`${seed}y${i}`) * 9;
        const cx = x + vx * dt;
        const cy = Math.min(1246, y + vy * dt + 0.95 * dt * dt);
        const r = 6 + random(`${seed}r${i}`) * 6;
        return <Fill key={i} d={ell(cx, cy, r, r * 0.9)} color={i % 2 ? PAL.poopSoft : lighten(PAL.poopSoft, 0.12)} shade={null} detail />;
      })}
    </g>
  );
};

const BITE1: [number, number, number][] = [[-38, -60, 25], [-12, -76, 28], [18, -84, 26], [42, -66, 17]];

// ---------------------------------------------------------------- la scène (dessinée dans chaque ciel)
const Scene: React.FC = () => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const k = dayK(f);
  const biteId = useSvgId('c5bite');
  const sunClip = useSvgId('c5sun');

  // soleil qui se lève derrière Capi (ressort), rayons qui jaillissent
  const rise = spring({ frame: f, fps, config: { damping: 12, stiffness: 60 } });
  const sunY = 1360 - 870 * rise - 26 * kf(f, [[40, 0], [216, 1]]);
  const rays = spring({ frame: f - 8, fps, config: { damping: 8, stiffness: 160 } }) * (1 + 0.06 * Math.sin(f * 0.25) + 0.12 * bump(f, 142, 160));
  const sunC = mix('#F39C3E', PAL.sun, k);

  const { zoom, fx, fy, ax } = camera(f);

  const pose = capiPose(f);
  const face = capiFace(f);
  const mo = mouthOpen(f);
  const yk = yawnK(f);

  // crotte molle : claque à M14.2, croquée à M14.3, avalée à M14.4
  const pop = f < T.poop ? 0 : spring({ frame: f - T.poop, fps, config: { damping: 8, stiffness: 210 } });
  const jig = 0.035 * Math.sin(f * 0.55) + wobble(f, T.poop + 3, 0.12, 3.2) + wobble(f, T.bite1, 0.2, 3.4);
  const bitePt = capiToWorld(capiPose(T.bite1), 300, -196);
  const bitePt2 = capiToWorld(capiPose(T.bite2), 300, -196);
  const sparkOp = f < T.bite1 ? 1 : Math.max(0, 1 - (f - T.bite1) / 4);
  const boostOp = kf(f, [[160, 1], [178, 0]]);

  return (
    <g transform={`translate(${ax} ${fy}) scale(${zoom}) translate(${-fx} ${-fy})`}>
      {/* le soleil sort de derrière le dos de Capi (masqué sous son ventre) */}
      <clipPath id={sunClip}><path d="M -200 -200 H 1300 V 1240 H 690 V 1000 H 180 V 1240 H -200 Z" /></clipPath>
      <g clipPath={`url(#${sunClip})`}>
        <Sun x={292} y={sunY} r={92} rays={rays} spin={f * 0.5} color={sunC} glow={0.7 + 0.3 * k} />
      </g>
      <Cloud x={770 + f * 0.35} y={400 + 6 * Math.sin(f / 30)} s={0.95} color={mix('#FFE1CF', PAL.white, k)} />
      <Cloud x={575 - f * 0.25} y={625 + 5 * Math.sin(f / 26 + 1)} s={0.55} color={mix('#FFD9C4', PAL.white, k)} />
      <Ground y={1250} color={mix('#B7C67C', '#9CCB7A', k)} />
      <g transform={`rotate(${3 * Math.sin(f / 13)} 140 1270)`}><Tuft x={140} y={1270} /></g>
      <g transform={`rotate(${2.5 * Math.sin(f / 15 + 2)} 1010 1284)`}><Tuft x={1010} y={1284} scale={0.8} /></g>

      {/* la crotte molle */}
      {pop > 0.001 && f < T.bite2 && (
        <g transform={`translate(${POOP.x} ${POOP.y}) scale(${POOP.s * pop * (1 + jig)} ${POOP.s * pop * (1 - jig)})`}>
          <mask id={biteId} maskUnits="userSpaceOnUse" x={-160} y={-200} width={320} height={260}>
            <rect x={-160} y={-200} width={320} height={260} fill="#fff" />
            {f >= T.bite1 && BITE1.map(([cx, cy, r], i) => <circle key={i} cx={cx} cy={cy} r={r} fill="#000" />)}
          </mask>
          <g mask={`url(#${biteId})`}>
            <Poop x={0} y={0} kind="molle" shine={0.8 + 0.2 * Math.sin(f * 0.4)} />
          </g>
        </g>
      )}
      <g opacity={sparkOp}>
        <Sparkle x={890} y={1075} size={34} delay={T.poop + 4} />
        <Sparkle x={690} y={1105} size={24} delay={T.poop + 8} />
      </g>

      <Capi pose={pose} face={face}>
        <Belly f={f} />
      </Capi>
      <g transform={capiTf(pose)}>
        <YawnMarks k={yk} part="body" />
        <g transform={`rotate(${pose.headTilt} 140 -230)`}>
          <BigMouth o={mo} yawn={yk} />
          <YawnMarks k={yk} part="head" />
        </g>
      </g>

      <Crumbs f={f} t0={T.bite1} x={bitePt[0]} y={bitePt[1]} seed="c5a" />
      <Crumbs f={f} t0={T.bite2} x={bitePt2[0]} y={bitePt2[1]} seed="c5b" n={9} />
      {f >= T.bite2 && f < T.bite2 + 18 && (
        <g opacity={kf(f, [[T.bite2 + 8, 1], [T.bite2 + 18, 0]])}>
          <Sparkle x={POOP.x + 30} y={POOP.y - 70} size={34} delay={T.bite2} />
        </g>
      )}

      {/* il en tire bien plus : étincelles tout autour */}
      {f >= T.boost - 1 && f < 180 && (
        <g opacity={boostOp}>
          <Sparkle x={200} y={840} size={46} delay={T.boost} />
          <Sparkle x={835} y={782} size={48} delay={T.boost + 2} />
          <Sparkle x={460} y={792} size={38} delay={T.boost + 4} />
          <Sparkle x={150} y={1090} size={34} delay={T.boost + 6} />
          <Sparkle x={800} y={1165} size={36} delay={T.boost + 8} />
        </g>
      )}
    </g>
  );
};

export const Ch5: React.FC = () => {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill>
      <Frame tint={skyTint(f)} zoom={camera(f).zoom}><Scene /></Frame>
      <Caption text="Surtout le matin…" from={0} to={34} />
      <Caption text="…il remange les molles." from={T.bite1} to={104} />
      <Caption text={'Elle repasse dans son ventre : il en tire bien plus.'} from={T.loop} to={213} />
    </AbsoluteFill>
  );
};
