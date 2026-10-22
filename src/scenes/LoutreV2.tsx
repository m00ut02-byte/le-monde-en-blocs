import { AbsoluteFill, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { Loutre, LoutrePose, RockState } from '../characters/Loutre';
import { LoutreProfil, ProfilPose } from '../characters/LoutreProfil';
import { DustPuff, ImpactLines, Sparkle, SpeedLines } from '../effects/Effects';
import { blinkAt, bump, E, kf, noise, saccade, wobble, wobbleCos } from '../anim/motion';
import { GrainOverlay, Paper, TextureDefs } from '../style/textures';

// Test v2 (10 s) : arrivée en bonds de profil → freinage → demi-tour vers la caméra →
// sort son caillou de sa « poche » → le lance → le rattrape → saute de joie → coucou.

const GROUND = 1560;
const FRONT_K = 0.8;
const FX = 520;

// --- déplacement de profil ---
const X0 = -560, STRIDE = 154;
const runX = (f: number) => kf(f, [[0, X0], [66, 360, E.linear], [86, 500, E.outQuad]]);
const speed = (f: number) => runX(f + 0.5) - runX(f - 0.5);
const gaitOf = (f: number) => Math.min(1, Math.max(0, speed(f) / 14));
const phaseOf = (f: number) => (runX(f) - X0) / STRIDE;

// contacts des pattes au sol (pour la poussière), calculés une fois
const CONTACTS: { t: number; x: number }[] = [];
for (let i = 0; i < 90; i++) {
  for (const [off, dx] of [[0.25, 165], [0.5, -110]] as const) {
    if (Math.floor(phaseOf(i) - off) < Math.floor(phaseOf(i + 1) - off) && gaitOf(i) > 0.35) CONTACTS.push({ t: i + 1, x: runX(i + 1) + dx });
  }
}

// --- saut sur place (vue de face) ---
function hop(f: number, t0: number, dur: number, h: number) {
  let y = 0, sq = 0;
  sq += kf(f, [[t0 - 6, 0], [t0 - 1, 0.12, E.out], [t0 + 1, -0.04, E.in]]) * (f < t0 + 1 ? 1 : 0);
  if (f >= t0 && f <= t0 + dur) {
    const u = (f - t0) / dur;
    y = 4 * h * u * (1 - u);
    sq += -0.08 * Math.sin(Math.PI * u);
  }
  sq += wobble(f, t0 + dur, 0.14, 2.6, 6);
  return { y, sq };
}

export const LoutreV2: React.FC = () => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();

  // ================= VUE DE PROFIL (0 → 114) =================
  const x = runX(f);
  const g = gaitOf(f);
  const ph = phaseOf(f);
  const c = Math.cos(2 * Math.PI * ph), s = Math.sin(2 * Math.PI * ph);
  const turnS = kf(f, [[106, 1], [110, 1.04, E.out], [114, 0.04, E.inQuad]]);
  const sideSq =
    0.07 * g * Math.cos(2 * Math.PI * (ph - 0.25)) +
    wobble(f, 84, 0.1, 2.2, 5) +
    kf(f, [[100, 0], [106, 0.09, E.out], [110, -0.06, E.in], [114, 0]]);
  const side: ProfilPose = {
    phase: ph,
    gait: g,
    stretch: 1 + 0.16 * g * c,
    arch: 12 + 52 * g * (1 - c) / 2 + wobble(f, 84, -14, 2, 5),
    lift: 6 + 20 * g * c,
    pitch: 7 * g * s + wobble(f, 80, 13, 1.7, 4.2),
    headTilt: wobble(f, 84, 12, 2.2, 4.5) + kf(f, [[94, 0], [100, -10, E.outBack], [106, -10], [110, 0]]),
    headBob: -10 * g * Math.cos(2 * Math.PI * (ph - 0.12)),
    blink: blinkAt(f, 101),
    browY: kf(f, [[94, 0], [99, -9, E.outBack]]),
    browA: kf(f, [[94, 0], [99, 10]]),
    eyeX: kf(f, [[90, 0], [96, 4]]),
    t: f,
  };

  // ================= VUE DE FACE (114 → 300) =================
  const appear = f < 114 ? 0 : spring({ frame: f - 114, fps, config: { damping: 9, stiffness: 210 } });

  // lancer du caillou
  const L0 = 172, L1 = 208, H = 900;
  const flying = f >= L0 && f < L1;
  const u = flying ? (f - L0) / (L1 - L0) : f < L0 ? 0 : 1;

  // petits pas pour se placer sous le caillou
  const sway = kf(f, [[176, 0], [184, 20], [192, 38], [200, 48], [300, 48]]);
  const steps = (t: number) => bump(f, t, t + 8) * 24;

  const h1 = hop(f, 236, 13, 120), h2 = hop(f, 254, 11, 80);
  const sqF =
    wobble(f, 114, 0.13, 2.4, 5) +
    wobble(f, 152, 0.06) +
    kf(f, [[158, 0], [168, 0.15, E.out], [171, -0.16, E.in], [182, 0, E.out]]) +
    wobble(f, L1, 0.18, 2.6, 5) +
    kf(f, [[210, 0], [218, -0.06, E.outBack], [228, -0.06], [232, 0]]) +
    h1.sq + h2.sq +
    (f > 120 ? 0.012 * Math.sin(f * 0.12) : 0);
  const hopY = h1.y + h2.y;

  // caillou : sort de sous le bras (144 → 154), lancé (172), rattrapé (208)
  const armsY =
    kf(f, [[158, 0], [168, 24, E.out], [171, -50, E.in], [182, 0, E.outBack]]) +
    wobble(f, L1, 30, 2.2, 5) +
    -12 * (bump(f, 236, 249) + bump(f, 254, 265));
  const drift = 50 * u; // le lancer part un peu à droite
  const rock: RockState = {
    visible: f >= 144,
    inFront: flying && u > 0.06 && u < 0.94,
    x: f < 156 ? kf(f, [[144, -130], [154, 0, E.outBack]]) : flying ? (drift - sway) / FRONT_K : 0,
    y: f < 156 ? kf(f, [[144, -150], [149, -190, E.out], [154, 0, E.inQuad]]) : flying ? -4 * H * u * (1 - u) + Math.min(0, armsY) * (1 - u) : armsY,
    rot: f < 156 ? kf(f, [[144, -120], [154, 0, E.out]]) : flying ? 720 * u : 0,
    scale: f < 156 ? kf(f, [[144, 0.35], [154, 1, E.outBack]]) : 1,
  };
  const ghosts: RockState[] = [];
  if (flying && (u < 0.3 || u > 0.7))
    for (const k of [2, 4]) {
      const uu = Math.max(0, (f - k - L0) / (L1 - L0));
      ghosts.push({ ...rock, inFront: true, x: (50 * uu - sway) / FRONT_K, y: -4 * H * uu * (1 - uu), rot: 720 * uu });
    }

  const happy = f >= 211 && f < 284 ? 1 : 0;
  const lookUp = flying ? -16 * Math.sin(Math.PI * u) : kf(f, [[160, 0], [166, -9], [172, -9]]) * (f < L0 ? 1 : 0);
  const wave = f >= 268 ? 16 * Math.sin((f - 268) * 0.62) : 0;

  const front: LoutrePose = {
    armL: kf(f, [[138, 0], [144, 40, E.out], [150, 40], [156, 0, E.outBack]]) + 10 * (bump(f, 236, 249) + bump(f, 254, 265)),
    armR: kf(f, [[262, 0], [268, -135, E.outBack]]) + wave - 10 * (bump(f, 236, 249) + bump(f, 254, 265)),
    armsY,
    eyeX: saccade(f, [[0, 0], [120, -9], [127, 9], [134, 0], [186, -4], [195, 4], [201, 0], [286, -7], [293, 0]]),
    eyeY: lookUp,
    blink: Math.min(blinkAt(f, 123), blinkAt(f, 156), blinkAt(f, 290)),
    happy,
    browY: kf(f, [[114, 0], [118, -14, E.outBack], [136, -14], [142, -4], [160, -4], [164, 6], [171, 6], [175, -16, E.outBack], [206, -16], [211, -22], [232, -14], [300, -10]]),
    browA: kf(f, [[114, 0], [118, 10], [136, 10], [142, 0], [160, 0], [164, -14], [171, -14], [175, 8], [206, 8], [212, 12], [300, 6]]),
    mouth: f >= 211 ? 1 : 0,
    headTilt: kf(f, [[114, 0], [120, 8, E.outBack], [136, 8], [142, 0]]) - 9 * Math.sin(Math.PI * u) * (flying ? 1 : 0) + (f >= 268 ? 5 * Math.sin((f - 268) * 0.31) : 0) + 2 * noise('ht', f / 20),
    headY: wobble(f, 115, -18) + wobble(f, 171, 22, 2.4, 5) + wobble(f, L1, 26) + wobble(f, 249, 18) + wobble(f, 265, 14),
    earWiggle: wobble(f, 114, 14, 3) + wobble(f, 140, 9, 4) + wobble(f, L1, 12, 3) + wobble(f, 249, 10, 3) + 3 * noise('ear', f / 12),
    whisker: (f > 124 && f < 138 ? 5 * Math.sin(f * 1.5) : 0) + 2 * noise('wh', f / 8),
    tailRot: 6 * Math.sin(f * 0.16) + (happy ? 9 * Math.sin(f * 0.55) : 0) + wobble(f, 114, 10),
    footL: steps(178) + steps(194),
    footR: steps(186),
    rock,
  };
  const rotF = 3 * (bump(f, 178, 186) - bump(f, 186, 194) + bump(f, 194, 202)) + (f >= 262 ? kf(f, [[262, 0], [270, 4]]) : 0) - 4 * bump(f, 236, 249) + 4 * bump(f, 254, 265);
  const fx = FX + sway;

  // ================= CAMÉRA =================
  const follow = f < 114 ? -(x - 500) * 0.1 : 0;
  const shakeX = wobbleCos(f, 84, 6, 7, 9) + wobbleCos(f, L1, 10, 7, 8) + wobbleCos(f, 249, 5, 7, 9);
  const shakeY = wobbleCos(f, 84, 4, 9, 9) + wobbleCos(f, L1, 7, 9, 8) + wobbleCos(f, 249, 4, 9, 9);
  const zoom = kf(f, [[0, 1], [110, 1.02], [150, 1.07], [300, 1.1]]);
  const pivotY = GROUND - 420;
  const boilSeed = Math.floor(f / 3);
  const groundDraw = kf(f, [[0, 1], [10, 0, E.out]]);

  return (
    <AbsoluteFill>
      <svg viewBox="0 0 1080 1920" width="1080" height="1920">
        <TextureDefs boilSeed={boilSeed} />
        <Paper />
        <g transform={`translate(${540 + follow + shakeX} ${pivotY + shakeY}) scale(${zoom}) translate(-540 ${-pivotY})`}>
          <g filter="url(#boil)">
            <path d={`M -100 ${GROUND} C 300 ${GROUND - 3} 780 ${GROUND + 3} 1180 ${GROUND}`} fill="none" stroke="#8B847A" strokeWidth={3} strokeLinecap="round"
              pathLength={1} strokeDasharray={1} strokeDashoffset={groundDraw} />

            {f < 114 && (
              <>
                {/* ombre */}
                <ellipse cx={x} cy={GROUND + 4} rx={260 * turnS} ry={18} fill="#5b5248" opacity={0.16} />
                <ellipse cx={x} cy={GROUND + 4} rx={260 * turnS} ry={18} fill="url(#crosshatch)" opacity={0.45} />
                <SpeedLines x={x - 330} y={GROUND - 150} amount={g * 0.9} />
                <g transform={`translate(${x} ${GROUND}) scale(${turnS * (1 + sideSq)} ${1 - sideSq})`}>
                  <LoutreProfil p={side} />
                </g>
              </>
            )}

            {f >= 114 && (
              <>
                <g transform={`translate(${fx} ${GROUND + 4}) scale(${1 - Math.min(hopY, 160) / 280} 1)`}>
                  <ellipse cx={0} cy={0} rx={210} ry={20} fill="#5b5248" opacity={0.16} />
                  <ellipse cx={0} cy={0} rx={210} ry={20} fill="url(#crosshatch)" opacity={0.45} />
                </g>
                <g transform={`translate(${fx} ${GROUND - hopY}) rotate(${rotF}) scale(${FRONT_K * (0.04 + 0.96 * appear) * (1 + sqF)} ${FRONT_K * (1 - sqF)}) translate(-540 -1645)`}>
                  <Loutre p={front} ghosts={ghosts} />
                </g>
              </>
            )}

            {/* poussière, impacts, étoiles */}
            {CONTACTS.map((k, i) => <DustPuff key={i} x={k.x} y={GROUND} t0={k.t} dir={-1} size={0.8} seed={`c${i}`} />)}
            <DustPuff x={x + 190} y={GROUND} t0={80} dir={1} size={1.4} seed="brake" />
            <DustPuff x={x + 150} y={GROUND} t0={84} dir={-1} size={1.1} seed="brake2" />
            <ImpactLines x={FX} y={GROUND - 420} t0={113} r={170} n={9} />
            <ImpactLines x={fx} y={GROUND - (1645 - 1188) * FRONT_K} t0={L1} r={80} />
            <DustPuff x={fx} y={GROUND} t0={249} size={1} seed="h1" />
            <DustPuff x={fx} y={GROUND} t0={265} size={0.8} seed="h2" />
            <Sparkle x={fx + 70} y={GROUND - 440} delay={152} size={28} life={16} />
            <Sparkle x={250} y={760} delay={214} size={40} />
            <Sparkle x={850} y={690} delay={220} size={50} />
            <Sparkle x={190} y={1080} delay={226} size={30} />
          </g>
        </g>
        <GrainOverlay />
      </svg>
    </AbsoluteFill>
  );
};
