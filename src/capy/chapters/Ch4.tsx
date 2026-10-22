import { AbsoluteFill, random, spring, useCurrentFrame } from 'remotion';
import { E, blinkAt, bump, kf, noise, saccade, wobble, wobbleCos } from '../../anim/motion';
import { Capi } from '../Capi';
import { Caption, Sparkle } from '../props';
import { Fill, Frame, PAL, Stroke, darken, ell, lighten, rrect } from '../style';
import { beatClock } from '../timing';

// ============================================================================
// Chapitre 4 — « Deux sortes de crottes » — M11.1 → M13.4 (216 images)
// Plateau « présentation de produits » : rideaux, projecteurs, deux podiums flottants.
//  M11.1  la caméra recule, Capi (plus petit, en bas) présente fièrement deux « produits »
//  M11.4  une poubelle arrive · M12.1 la DURE est catapultée dedans (« plonk »)
//  M12.3  la MOLLE brille, scintille, prend la vedette au centre · M13.3 retour à la pose maison
// ============================================================================

const START_BAR = 11;
const t = beatClock(START_BAR);

// temps clés (images locales)
const T_TRASH = t(11, 4) - 4; // 50 : la poubelle entre
const T_LAUNCH = t(11, 4, 0.56); // 64 : la dure décolle
const T_PLONK = t(12, 1); // 72 : « plonk »
const T_SLAM = t(12, 2); // 90 : couvercle
const T_SHINE = t(12, 3); // 108 : la molle brille
const T_CENTER = t(12, 4); // 126 : la molle glisse au centre
const T_RAYS = t(13, 1); // 144 : rayons
const T_HOME = t(13, 3); // 180 : retour pose maison
const T_LAND = t(13, 4); // 198 : atterrissage

const C = {
  tint: '#F3D9A4',
  floor: '#E8A08A',
  curtain: '#B9343C',
  gold: '#E2B13C',
  podium: '#3F5DA8',
  podiumTop: '#F8F0DE',
  beam: '#FFF0B8',
  lamp: '#3B3540',
  trash: '#6B7A8E',
  glow: '#FFFBEE',
  plus: '#3B9A48',
};

const sp = (f: number, t0: number, damping = 11, stiffness = 160) =>
  f < t0 ? 0 : spring({ frame: f - t0, fps: 30, config: { damping, stiffness } });
const lerp = (a: number, b: number, u: number) => a + (b - a) * u;
const flickOn = (f: number, t0: number) => (f < t0 ? 0 : f - t0 < 6 ? [0.55, 0.05, 0.9, 0.3, 1, 0.85][f - t0] : 1);
const flickOff = (f: number, t0: number) => (f < t0 ? 1 : f - t0 < 5 ? [0.4, 0.95, 0.15, 0.5, 0][f - t0] : 0);

// ---------------------------------------------------------------- accessoires du plateau

/** Crotte du kit (mêmes formes et couleurs que Poop) dessinée à la taille voulue, sans épaissir les traits. */
const BigPoop: React.FC<{ kind: 'dure' | 'molle'; s: number; shine?: number }> = ({ kind, s, shine = 1 }) => {
  const sh: [number, number] = [-26 * s, -22 * s];
  if (kind === 'dure') {
    const crack = darken(PAL.poopHard, 0.45);
    return (
      <g>
        <Fill d={ell(0, -26 * s, 44 * s, 30 * s)} color={PAL.poopHard} shade={sh} />
        <Stroke d={`M ${-10 * s} ${-49 * s} l ${6 * s} ${9 * s} l ${-5 * s} ${8 * s}`} color={crack} width={5} opacity={0.75} />
        <Stroke d={`M ${14 * s} ${-36 * s} l ${10 * s} ${5 * s}`} color={crack} width={5} opacity={0.75} />
      </g>
    );
  }
  return (
    <g>
      <Fill d={ell(-26 * s, -30 * s, 30 * s, 28 * s)} color={PAL.poopSoft} shade={sh} />
      <Fill d={ell(22 * s, -30 * s, 30 * s, 28 * s)} color={PAL.poopSoft} shade={sh} />
      <Fill d={ell(-2 * s, -60 * s, 30 * s, 26 * s)} color={lighten(PAL.poopSoft, 0.06)} shade={sh} />
      <Fill d={ell(-14 * s, -70 * s, 9 * s, 6 * s)} color={PAL.white} shade={null} outline={false} opacity={Math.min(1, 0.8 * shine)} detail />
      <Fill d={ell(-36 * s, -40 * s, 7 * s, 5 * s)} color={PAL.white} shade={null} outline={false} opacity={Math.min(1, 0.7 * shine)} detail />
      {shine > 1.05 && <Fill d={ell(14 * s, -40 * s, 6 * s, 4 * s)} color={PAL.white} shade={null} outline={false} opacity={Math.min(1, shine - 1) * 0.9} detail />}
    </g>
  );
};

/** Podium cylindrique (origine = centre du plateau du dessus). sq > 0 : tassé (pivot en bas). */
const Podium: React.FC<{ x: number; y: number; sq?: number; lit?: number }> = ({ x, y, sq = 0, lit = 1 }) => (
  <g transform={`translate(${x} ${y + 130}) scale(${1 + sq * 0.5} ${1 - sq}) translate(0 -130)`}>
    <Fill d="M -150 0 L -150 96 A 150 34 0 0 0 150 96 L 150 0 Z" color={C.podium} shade={[-44, 0]} />
    <Fill d="M -150 0 L -150 22 A 150 34 0 0 0 150 22 L 150 0 Z" color={C.gold} shade={null} />
    <Fill d={ell(0, 0, 150, 34)} color={C.podiumTop} shade={null} />
    <Fill d={ell(0, 1, 112, 22)} color={PAL.white} shade={null} outline={false} opacity={0.65 * lit} />
  </g>
);

/** Ombre portée d'un objet posé sur le plateau d'un podium. */
const TopShadow: React.FC<{ x: number; y: number; w: number; o?: number }> = ({ x, y, w, o = 1 }) => (
  <Fill d={ell(x, y + 6, w, w * 0.16)} color={darken(C.podiumTop, 0.5)} shade={null} outline={false} opacity={0.3 * o} />
);

/** Poubelle (origine = au sol, au centre). Le contenu (`children`) est dessiné dans l'ouverture. */
/** `lid` : 0 = couvercle fermé, 1 = couvercle relevé debout derrière l'ouverture (vue 3/4). */
const Trash: React.FC<{ sq: number; rot: number; lid: number; children?: React.ReactNode }> = ({ sq, rot, lid, children }) => {
  const o = Math.max(-0.1, lid);
  const lcy = -224 - 82 * o, lry = 20 + 66 * Math.max(0, o), lrx = 106 - 8 * Math.max(0, o);
  const lidC = lighten(C.trash, 0.12);
  const lidShape = (
    <g>
      {o < 0.5 && <Fill d={rrect(-lrx, lcy, lrx * 2, 16, 8)} color={darken(C.trash, 0.05)} shade={null} />}
      <Fill d={ell(0, lcy, lrx, lry)} color={lidC} shade={o > 0.5 ? [-16, -12] : null} />
      <Fill d={rrect(-26, lcy - 10 - lry * 0.25, 52, 20, 9)} color={darken(C.trash, 0.18)} shade={null} />
    </g>
  );
  return (
    <g transform={`rotate(${rot}) scale(${1 + sq * 0.5} ${1 - sq})`}>
      {o >= 0.5 && lidShape}
      <Fill d={ell(0, -206, 98, 22)} color={lighten(C.trash, 0.2)} shade={null} />
      <Fill d={ell(0, -207, 82, 14)} color="#2C313B" shade={null} outline={false} />
      {children}
      <Fill d="M -96 -206 A 96 22 0 0 0 96 -206 L 74 -10 Q 72 0 62 0 L -62 0 Q -72 0 -74 -10 Z" color={C.trash} shade={[-34, 0]} />
      {[-46, 0, 46].map((x) => (
        <Stroke key={x} d={`M ${x} -165 L ${x * 0.8} -26`} color={darken(C.trash, 0.32)} width={7} opacity={0.6} />
      ))}
      <Stroke d="M -94 -205 A 94 21 0 0 0 94 -205" color={lighten(C.trash, 0.35)} width={8} />
      {o < 0.5 && lidShape}
    </g>
  );
};

/** Contour de petit nuage festonné (un seul tracé : un seul contour, un seul filtre). */
const cloudPath = (cx: number, cy: number, r: number, key: string) => {
  const n = 5 + Math.floor(random(`${key}n`) * 3); // 5 à 7 bosses irrégulières (pas une fleur)
  const a0 = random(`${key}a`) * Math.PI * 2;
  const pts = Array.from({ length: n }, (_, i) => {
    const a = a0 + ((i + 0.35 * (random(`${key}j${i}`) - 0.5)) / n) * Math.PI * 2;
    const rr = r * (0.7 + 0.3 * random(`${key}r${i}`));
    return [cx + rr * Math.cos(a), cy + rr * 0.78 * Math.sin(a)];
  });
  let d = `M ${pts[0][0]} ${pts[0][1]}`;
  for (let i = 0; i < n; i++) {
    const [x0, y0] = pts[i], [x1, y1] = pts[(i + 1) % n];
    const hx = (x0 + x1) / 2, hy = (y0 + y1) / 2;
    const L = Math.hypot(hx - cx, hy - cy) || 1;
    const b = r * (0.3 + 0.22 * random(`${key}b${i}`));
    d += ` Q ${hx + ((hx - cx) / L) * b} ${hy + ((hy - cy) / L) * b} ${x1} ${y1}`;
  }
  return `${d} Z`;
};

/** Un flocon de poussière : départ → arrivée, rayon r0 → r1, retard dl (images), nuage festonné ou simple grain. */
type Mote = { x0: number; y0: number; x1: number; y1: number; r0: number; r1: number; dl: number; cloud: boolean };
const DUST_C = '#FBF4E6';
// couvercle qui claque : l'air chassé fuse à l'horizontale le long du bord, de chaque côté
// (ordre de dessin : grains, puis nuages du plus lointain au plus proche du bord → la grosse bouffée passe devant)
const DUST_SLAM: Mote[] = [-1, 1].flatMap((sd) => [
  ...[0, 1, 2].map((j) => ({ x0: sd * 100, y0: -6, x1: sd * (270 + 50 * j + 30 * random(`dk${sd}${j}`)), y1: -40 - 38 * j, r0: 9, r1: 6, dl: 0.5 * j, cloud: false })),
  ...[4, 3, 2, 1, 0].map((j) => ({
    x0: sd * (92 + 6 * j), y0: 2, x1: sd * (140 + 58 * j + 24 * random(`dx${sd}${j}`)), y1: 6 - 8 * j - 40 * random(`ds${sd}${j}`),
    r0: 24 - 2 * j, r1: 52 - 7 * j + 8 * random(`dr${sd}${j}`), dl: j * 0.7, cloud: true,
  })),
  { x0: sd * 96, y0: -4, x1: sd * 150, y1: -86, r0: 18, r1: 38, dl: 1, cloud: true },
]);
// la crotte tombe au fond : bouffée qui remonte par l'ouverture et s'évase
const DUST_PLONK: Mote[] = [
  ...[-60, -16, 26, 66].map((x, j) => ({ x0: x * 0.4, y0: -16, x1: x * 3.2, y1: -200 - 30 * (j % 2), r0: 9, r1: 6, dl: 0.5 * j, cloud: false })),
  ...[-58, 58, -24, 24, 0].map((x, j) => ({ x0: x, y0: -2, x1: x * 2.0, y1: j === 4 ? -150 : -96 - 26 * (j % 2), r0: 20, r1: j === 4 ? 44 : 38, dl: j === 4 ? 1.5 : (j % 2) * 0.8, cloud: true })),
];

/** Bouffée de poussière (choc) : petits nuages qui fusent, s'évasent, se dispersent et s'effacent en ~12 images. */
const Dust: React.FC<{ f: number; t0: number; y: number; motes: Mote[]; tag: string }> = ({ f, t0, y, motes, tag }) => {
  const age = f - t0;
  if (age < 0 || age > 14) return null;
  return (
    <g>
      {motes.map((m, i) => {
        const u = Math.min(1, Math.max(0, (age - m.dl) / (m.cloud ? 12 : 10)));
        if (u <= 0 || u >= 1) return null;
        const e = 1 - (1 - u) ** 3; // part vite puis ralentit (freiné par l'air)
        const x = lerp(m.x0, m.x1, e), py = y + lerp(m.y0, m.y1, e);
        const r = lerp(m.r0, m.r1, e) * (1 - 0.4 * u ** 3);
        const o = Math.min(1, u * 5) * (1 - u ** 1.5);
        return m.cloud ? (
          <Fill key={i} d={cloudPath(x, py, r, `${tag}${i}`)} color={DUST_C} shade={[-r * 0.32, -r * 0.3]} opacity={o} />
        ) : (
          <Fill key={i} d={ell(x, py, r, r * 0.85)} color={DUST_C} shade={null} outline={false} opacity={o} detail />
        );
      })}
    </g>
  );
};

/** Projecteur suspendu, orienté vers sa cible. */
const Lamp: React.FC<{ x: number; y: number; ang: number; on: number }> = ({ x, y, ang, on }) => (
  <g>
    <Stroke d={`M ${x} 110 L ${x} ${y - 24}`} color={C.lamp} width={9} />
    <g transform={`translate(${x} ${y}) rotate(${ang})`}>
      <Fill d={rrect(-46, -12, 92, 20, 10)} color={darken(C.lamp, 0.1)} shade={null} />
      <Fill d={rrect(-33, -46, 66, 70, 18)} color={C.lamp} shade={[-14, -10]} />
      <Fill d={rrect(-39, 14, 78, 20, 9)} color={lighten(C.lamp, 0.25)} shade={null} />
      <Fill d={ell(0, 32, 31, 9)} color={on > 0.5 ? '#FFF7D6' : '#7E788A'} shade={null} outline={false} detail />
    </g>
  </g>
);

const conePath = (lx: number, ly: number, tx: number, ty: number, w: number) =>
  `M ${lx - 24} ${ly} L ${tx - w} ${ty} A ${w} ${w * 0.24} 0 0 0 ${tx + w} ${ty} L ${lx + 24} ${ly} Z`;
const aim = (lx: number, ly: number, tx: number, ty: number) => (-Math.atan2(tx - lx, ty - ly) * 180) / Math.PI;

/** Rayons de mise en valeur (un seul chemin = un seul filtre). */
const raysPath = (cx: number, cy: number, R: number, n: number, rot: number) => {
  let d = '';
  for (let i = 0; i < n; i++) {
    const a0 = rot + (i * 2 * Math.PI) / n, a1 = a0 + (Math.PI / n) * 0.95;
    d += `M ${cx} ${cy} L ${cx + R * Math.cos(a0)} ${cy + R * Math.sin(a0)} L ${cx + R * Math.cos(a1)} ${cy + R * Math.sin(a1)} Z `;
  }
  return d;
};

/** Rideaux de scène (lambrequin festonné + deux pans retenus). */
const Curtains: React.FC<{ f: number }> = ({ f }) => {
  const base = 112;
  let val = `M -30 -30 L -30 ${base}`;
  let trim = `M -30 ${base}`;
  for (let i = 0; i < 8; i++) {
    const x0 = -30 + i * 142.5;
    const seg = ` Q ${x0 + 71} ${base + 72 + 4 * noise(`v${i}`, f / 22)} ${x0 + 142.5} ${base}`;
    val += seg;
    trim += seg;
  }
  val += ' L 1110 -30 Z';
  const drape = (m: boolean) => {
    const X = (x: number) => (m ? 1080 - x : x);
    const sw = 6 * noise(m ? 'dR' : 'dL', f / 26);
    return {
      d: `M ${X(-30)} -30 L ${X(178)} -30 C ${X(152 + sw)} 170 ${X(96 + sw)} 360 ${X(40)} 470 C ${X(62)} 530 ${X(72 + sw)} 610 ${X(46)} 700 L ${X(-30)} 720 Z`,
      folds: [`M ${X(70)} 0 C ${X(70 + sw)} 200 ${X(52)} 360 ${X(36)} 462`, `M ${X(126)} 0 C ${X(118 + sw)} 180 ${X(82)} 360 ${X(40)} 466`],
      tie: X(42),
    };
  };
  return (
    <g>
      {[false, true].map((m) => {
        const D = drape(m);
        return (
          <g key={String(m)}>
            <Fill d={D.d} color={lighten(C.curtain, 0.06)} shade={[m ? -22 : 22, 0]} />
            {D.folds.map((fd, i) => <Stroke key={i} d={fd} color={darken(C.curtain, 0.32)} width={6} opacity={0.55} />)}
            <Fill d={rrect(D.tie - 34, 458, 68, 26, 12)} color={C.gold} shade={null} />
          </g>
        );
      })}
      <Fill d={val} color={C.curtain} shade={[0, -20]} />
      <Stroke d={trim} color={C.gold} width={10} />
    </g>
  );
};

// ---------------------------------------------------------------- le chapitre

const PL = { x: 255, y: 685 }; // podium de la dure
const PR = { x: 690, y: 685 }; // podium de la molle
const PC = { x: 425, y: 630 }; // centre (mise en valeur finale)
const LAMP_L = { x: 205, y: 222 };
const LAMP_R = { x: 772, y: 222 };
const TRASH = { x: 140, y: 1290, z: 1.2 };
const S_POOP = 2.6;

const SPK: [number, number, number, number][] = [
  [-190, -70, 44, 0], [178, -122, 38, 2], [-118, -196, 30, 5], [208, 28, 30, 8], [58, -228, 40, 11], [-214, 70, 26, 14],
];
const SPK2: [number, number, number, number][] = [
  [-252, -186, 26, 0], [246, -214, 32, 2], [-36, -290, 24, 5], [256, 104, 22, 8], [-150, 140, 22, 11],
];
const PLUS_X = [-120, 95, -40, 150, -165, 30, 125, -90, 5, 170];

export const Ch4: React.FC = () => {
  const f = useCurrentFrame();

  // ---- caméra : recul au début (Capi plus petit, en bas), retour à la pose maison à la fin
  const pOut = sp(f, 0, 14, 110);
  const pIn = kf(f, [[T_HOME, 0], [T_LAND, 1, E.inOut]]);
  const a = pOut * (1 - pIn);
  const k = 1 - 0.22 * a, cx = 177.4 * a, cy = 315 * a; // Capi : (470,1250)×1.25 → (545,1290)×0.975
  // NB : ce « zoom » (k ≤ 1, léger recul) ne s'applique qu'au sol + Capi ; podiums, poubelle, rideaux restent à l'échelle 1
  // (ils occupent l'essentiel de l'image). On laisse donc <Frame zoom> à 1 : passer k grossirait de ~28 % les bavures,
  // découpes et tremblements de tout le reste, pour un gain nul sur Capi (un recul ne rend rien flou).

  // ---- podium gauche (dure)
  const bobL = 7 * Math.sin((2 * Math.PI * f) / 52);
  const popL = sp(f, 2, 10, 170) * kf(f, [[86, 1], [90, 1.1, E.out], [97, 0, E.in]]);
  const sqL = (f < T_LAUNCH ? kf(f, [[54, 0], [T_LAUNCH - 1, 0.2, E.out]]) : wobbleCos(f, T_LAUNCH, -0.24, 3, 6)) + wobbleCos(f, 12, 0.1, 3, 7);
  const topL = PL.y + bobL + 130 * sqL;

  // ---- podium droit (molle), qui glisse au centre
  const bobR = 7 * Math.sin((2 * Math.PI * f) / 52 + 1.9);
  const popR = sp(f, 5, 10, 170);
  const gl = kf(f, [[T_CENTER, 0], [T_CENTER + 16, 1, E.inOut]]);
  const rx = lerp(PR.x, PC.x, gl);
  const ps = lerp(1, 1.06, gl);
  const sqR = (f < T_SHINE ? kf(f, [[100, 0], [T_SHINE - 1, 0.14, E.out]]) : wobbleCos(f, T_SHINE, -0.16, 3, 6)) + wobbleCos(f, 16, 0.1, 3, 7) + wobbleCos(f, 121, 0.08, 3, 7);
  const ry = lerp(PR.y, PC.y, gl) - 50 * bump(f, T_CENTER, T_CENTER + 16) + bobR * (1 - 0.4 * gl);
  const tiltR = -7 * bump(f, T_CENTER, T_CENTER + 12) + wobble(f, T_CENTER + 14, 5, 2, 5);
  const topR = ry + 130 * sqR * ps;

  // ---- la dure
  const dropD = kf(f, [[4, -260], [12, 0, E.in]]);
  const popD = sp(f, 4, 9, 200);
  const rotD = wobble(f, 12, 14, 1.3, 3);
  const sqD = (f < T_LAUNCH ? kf(f, [[54, 0], [T_LAUNCH - 1, 0.24, E.out]]) : 0) + wobbleCos(f, 12, 0.25, 3, 6) + 0.025 * Math.sin(f * 0.21);
  const trem = f >= 55 && f < T_LAUNCH ? 5 * noise('tr', f * 0.9) : 0;

  // ---- la molle
  const dropM = kf(f, [[8, -260], [16, 0, E.in]]);
  const popM = sp(f, 8, 9, 200);
  const rotM = wobble(f, 16, 12, 1.3, 3) + 3 * Math.sin(f * 0.13) * (f > 130 ? 1 : 0);
  const hopM = kf(f, [[T_SHINE, 0], [T_SHINE + 6, -58, E.out], [121, 0, E.in]]);
  const sqM = (f < T_SHINE ? kf(f, [[100, 0], [T_SHINE - 1, 0.18, E.out]]) : -0.16 * bump(f, T_SHINE, 121)) + wobbleCos(f, 16, 0.25, 3, 6) + wobbleCos(f, 121, 0.22, 3, 6) + 0.03 * Math.sin((2 * Math.PI * f) / 36);
  const shine = 1 + 0.6 * kf(f, [[T_SHINE - 1, 0], [T_SHINE + 2, 1]]) + 0.15 * Math.sin(f * 0.4) * (f > T_SHINE ? 1 : 0);
  const sM = S_POOP * ps;
  const mx = rx, my = topR + hopM - 30 * sM; // centre visuel de la molle

  // ---- projecteurs
  const swL = kf(f, [[100, 0], [107, 1, E.inOut]]);
  const tgL = { x: lerp(PL.x, rx, swL), y: lerp(topL, topR, swL) };
  const tgR = { x: rx, y: topR };
  const onL = f < 100 ? flickOn(f, 0) * flickOff(f, 80) : flickOn(f, T_SHINE);
  const onR = flickOn(f, 2);
  const boost = 1 + 0.45 * kf(f, [[T_SHINE, 0], [T_SHINE + 3, 1]]);
  const swayL = 1.5 * Math.sin(f * 0.07), swayR = 1.5 * Math.sin(f * 0.07 + 2);

  // ---- poubelle
  const pT = sp(f, T_TRASH, 15, 150);
  const exitX = kf(f, [[140, 0], [145, 18, E.out], [157, -380, E.in]]);
  const trashX = lerp(-200, TRASH.x, pT) + exitX;
  const trashY = TRASH.y - 46 * bump(f, T_TRASH, T_TRASH + 8);
  const trashRot = (1 - pT) * -16 + kf(f, [[140, 0], [145, 7, E.out], [157, -16, E.in]]) + 1.2 * Math.sin(f * 0.15) * (f > 92 && f < 140 ? 1 : 0);
  const trashSq = wobbleCos(f, T_TRASH + 8, 0.14, 3, 7) + wobbleCos(f, T_PLONK, 0.2, 3, 6) + wobbleCos(f, T_SLAM, 0.13, 3.5, 7);
  const lidT = f < 86 ? kf(f, [[60, 0], [66, 1, E.outBack]]) + wobble(f, T_PLONK, 0.12, 4, 8) : kf(f, [[86, 1], [T_SLAM, 0, E.in]]) + Math.abs(wobble(f, T_SLAM, 0.12, 4, 9));

  // ---- vol de la dure (catapulte → poubelle, atterrit sur M12.1)
  const flyU = (f - T_LAUNCH) / (T_PLONK - T_LAUNCH);
  const endY = TRASH.y + TRASH.z * -164;
  const flyAt = (u: number) => ({
    x: lerp(PL.x, TRASH.x, u), y: lerp(PL.y - 24, endY, u) - 4 * 300 * u * (1 - u), s: lerp(S_POOP, 2.0, u), r: -340 * u,
  });
  const fly = flyU >= 0 && flyU < 1 ? flyAt(flyU) : null;
  // traînée : deux « fantômes » de la crotte (flou de mouvement dessiné)
  const ghosts = fly ? [2, 1].map((g) => ({ g, ...flyAt(Math.max(0, flyU - g * 0.1)) })) : [];
  const sIn = 2.0 / TRASH.z;
  const inY = -164 - Math.abs(wobble(f, T_PLONK, 22, 3, 6)) + kf(f, [[85, 0], [89, 70, E.in]]);

  // ---- Capi (dans le repère du monde, la caméra le rend plus petit)
  const breath = 0.014 * Math.sin((2 * Math.PI * f) / 42);
  const ph = (f % 18) / 18;
  const nod = 2.4 * Math.sin(Math.PI * Math.min(1, ph * 3));
  const squash = breath
    + kf(f, [[0, 0], [5, 0.1, E.out], [11, -0.12, E.out], [19, 0.04], [26, -0.03], [48, -0.03], [54, 0]])
    + wobbleCos(f, T_PLONK, 0.08, 3, 7)
    + kf(f, [[98, 0], [106, 0.14, E.out], [109, -0.14, E.out], [119, -0.04], [121, 0.12, E.out], [128, -0.04], [168, -0.03], [176, 0]])
    + kf(f, [[178, 0], [185, 0.1, E.out], [188, -0.07, E.out], [196, -0.02], [T_LAND, 0.1, E.out], [205, -0.03], [212, 0]]);
  const hop = kf(f, [[107, 0], [114, 34, E.out], [121, 0, E.in]]) + kf(f, [[186, 0], [192, 28, E.out], [T_LAND, 0, E.in]]);
  const rot = -3 * bump(f, 107, 121) - 3 * bump(f, 186, T_LAND);
  const headTilt = nod + kf(f, [
    [0, 0], [6, 4], [13, -12, E.outBack], [46, -10], [54, -3], [71, -3], [75, 8, E.out], [83, -1], [91, 4], [99, -2], [106, 4],
    [113, -14, E.outBack], [168, -10], [178, -10], [185, 5], [191, -8], [T_LAND, 2], [206, -3], [215, -2],
  ]);
  const happy = (f >= 9 && f < 46) || (f >= 110 && f < 150) ? 1 : 0;
  const baseLid = f < 9 ? 0.45 : f < 72 ? 0.3 : f < 82 ? 0.3 : f < 100 ? 0.62 : f < 192 ? 0.28 : 0.42;
  const blink = Math.min(blinkAt(f, 62), blinkAt(f, 96), blinkAt(f, 160), blinkAt(f, 207));
  const lid = baseLid + (1 - baseLid) * (1 - blink);
  const surprise = kf(f, [[71, 0], [72, 1], [79, 1], [83, 0]]);
  const look = saccade(f, [[0, 0.6], [46, 0], [57, -1], [100, 0], [178, 0.7], [200, 0]]);
  const chew = f >= 200 && f < 212 ? (Math.floor((f - 200) / 3) % 2) * 0.45 : 0;

  // ---- mise en valeur
  const glowK = sp(f, T_SHINE, 9, 140);
  const raysK = sp(f, T_RAYS, 12, 110);

  return (
    <AbsoluteFill>
      <Frame tint={C.tint}>
        {/* rayons + halo derrière la molle */}
        {raysK > 0.01 && (
          <g transform={`translate(${mx} ${my}) scale(${raysK}) translate(${-mx} ${-my})`}>
            <Fill d={raysPath(mx, my, 560, 14, f * 0.008)} color={C.glow} shade={null} outline={false} opacity={0.55} />
          </g>
        )}
        {glowK > 0.01 && (
          <g>
            {[1, 0.72, 0.46].map((r, i) => {
              const R = (235 + 10 * Math.sin(f * 0.18)) * r * glowK;
              return <Fill key={i} d={ell(mx, my, R, R * 0.96)} color={C.glow} shade={null} outline={false} opacity={0.42 + 0.1 * i} />;
            })}
          </g>
        )}

        {/* faisceaux des projecteurs */}
        {onL > 0 && <Fill d={conePath(LAMP_L.x, LAMP_L.y, tgL.x + swayL, tgL.y, 172 * (swL > 0.5 ? ps : 1))} color={C.beam} shade={null} outline={false} opacity={0.4 * onL * (f >= T_SHINE ? boost : 1)} />}
        {onR > 0 && <Fill d={conePath(LAMP_R.x, LAMP_R.y, tgR.x + swayR, tgR.y, 172 * ps)} color={C.beam} shade={null} outline={false} opacity={0.4 * onR * boost} />}

        {/* podium gauche + la dure */}
        {popL > 0.001 && (
          <g transform={`translate(${PL.x} ${PL.y + bobL + 65}) scale(${popL}) translate(${-PL.x} ${-(PL.y + bobL + 65)})`}>
            <Podium x={PL.x} y={PL.y + bobL} sq={sqL} lit={onL} />
            {f >= 4 && f < T_LAUNCH && (
              <g>
                <TopShadow x={PL.x} y={topL} w={100} o={popD * (1 + dropD / 300)} />
                <g transform={`translate(${PL.x + (rotD * Math.PI / 180) * 70 + trem} ${topL + 6 + dropD}) rotate(${rotD}) scale(${popD * (1 + sqD * 0.6)} ${popD * (1 - sqD)})`}>
                  <BigPoop kind="dure" s={S_POOP} />
                </g>
              </g>
            )}
          </g>
        )}

        {/* podium droit + la molle */}
        {popR > 0.001 && (
          <g transform={`rotate(${tiltR} ${rx} ${ry + 65}) translate(${rx} ${ry + 65}) scale(${popR * ps}) translate(${-rx} ${-(ry + 65)})`}>
            <Podium x={rx} y={ry} sq={sqR} lit={onR} />
            {f >= 8 && (
              <g>
                <TopShadow x={rx} y={ry + 130 * sqR} w={110} o={popM * (1 + (dropM + hopM) / 300)} />
                <g transform={`translate(${rx + (rotM * Math.PI / 180) * 70} ${ry + 130 * sqR + 6 + dropM + hopM}) rotate(${rotM}) scale(${popM * (1 + sqM * 0.6)} ${popM * (1 - sqM)})`}>
                  <BigPoop kind="molle" s={S_POOP} shine={shine} />
                </g>
              </g>
            )}
          </g>
        )}

        {/* le monde : sol de scène + Capi (cadré par la caméra) */}
        <g transform={`translate(${cx} ${cy}) scale(${k})`}>
          <Fill d="M -900 1262 Q 540 1222 2000 1262 L 2000 3200 L -900 3200 Z" color={C.floor} shade={null} outline={false} />
          <Stroke d="M -900 1262 Q 540 1222 2000 1262" color={lighten(C.floor, 0.35)} width={9} />
          <Fill d={ell(560, 1290, 470, 62)} color={lighten(C.floor, 0.3)} shade={null} outline={false} opacity={0.55} />
          {[1330, 1430, 1560, 1720].map((y, i) => (
            <Stroke key={y} d={`M -900 ${y} Q 540 ${y - 34 + i * 4} 2000 ${y}`} color={darken(C.floor, 0.14)} width={5} opacity={0.4} />
          ))}
          {[-260, 120, 500, 880, 1260].map((x, i) => (
            <Stroke key={x} d={`M ${x + (i % 2) * 190} ${1338 + (i % 2) * 100} l 0 ${i % 2 ? 26 : 88}`} color={darken(C.floor, 0.14)} width={5} opacity={0.32} />
          ))}
          <Fill d={ell(540, 1250, 300 * (1 - hop / 240), 24 * (1 - hop / 240))} color={darken(C.floor, 0.4)} shade={null} outline={false} opacity={0.3} />
          <Capi
            pose={{ x: 470, y: 1250, scale: 1.25, squash, rot, headTilt, hop }}
            face={{ lid, happy, surprise, look, chew }}
          />
        </g>

        {/* poubelle (+ la dure dedans) */}
        {f >= T_TRASH && f < 157 && (
          <g transform={`translate(${trashX} ${trashY}) scale(${TRASH.z})`}>
            <Fill d={ell(0, 2, 108, 14)} color={darken(C.floor, 0.4)} shade={null} outline={false} opacity={0.3} />
            <Trash sq={trashSq} rot={trashRot} lid={lidT}>
              {f >= T_PLONK && f < 89 && (
                <g transform={`translate(0 ${inY}) rotate(${wobble(f, T_PLONK, 12, 2.5, 5)} 0 ${-26 * sIn})`}>
                  <BigPoop kind="dure" s={sIn} />
                </g>
              )}
            </Trash>
            <Dust f={f} t0={T_PLONK} y={-206} motes={DUST_PLONK} tag="p" />
            <Dust f={f} t0={T_SLAM} y={-224} motes={DUST_SLAM} tag="s" />
          </g>
        )}

        {/* la dure en vol */}
        {fly && (
          <g>
            {ghosts.map((p) => (
              <g key={p.g} opacity={p.g === 1 ? 0.32 : 0.15} transform={`translate(${p.x} ${p.y - 26 * p.s}) rotate(${p.r}) scale(0.92 1.1) translate(0 ${26 * p.s})`}>
                <BigPoop kind="dure" s={p.s} />
              </g>
            ))}
            <g transform={`translate(${fly.x} ${fly.y - 26 * fly.s}) rotate(${fly.r}) scale(0.92 1.1) translate(0 ${26 * fly.s})`}>
              <BigPoop kind="dure" s={fly.s} />
            </g>
          </g>
        )}

        {/* étincelles + « nutriments » */}
        {f >= T_SHINE && SPK.map(([dx, dy, size, dl], i) => (
          <g key={`a${i}`} transform={`translate(${mx + dx} ${my + dy}) scale(${0.78 + 0.28 * Math.sin(f * 0.3 + i * 1.7)})`}>
            <Sparkle x={0} y={0} size={size} delay={T_SHINE + dl} color={i % 2 ? PAL.sun : '#FFE07A'} />
          </g>
        ))}
        {f >= T_RAYS && SPK2.map(([dx, dy, size, dl], i) => (
          <g key={`b${i}`} transform={`translate(${mx + dx} ${my + dy}) scale(${0.78 + 0.28 * Math.sin(f * 0.27 + i * 2.3)})`}>
            <Sparkle x={0} y={0} size={size} delay={T_RAYS + dl} color={i % 2 ? '#FFE07A' : PAL.sun} />
          </g>
        ))}
        {PLUS_X.map((dx, i) => {
          const t0 = T_SHINE + 24 + i * 8;
          const u = (f - t0) / 30;
          if (u < 0 || u > 1) return null;
          const r = 19 * sp(f, t0, 9, 220);
          const px = mx + dx + 10 * Math.sin(u * 6 + i), py = my - 50 - u * 190;
          return <Stroke key={`p${i}`} d={`M ${px - r} ${py} L ${px + r} ${py} M ${px} ${py - r} L ${px} ${py + r}`} color={C.plus} width={12} opacity={u > 0.65 ? 1 - (u - 0.65) / 0.35 : 1} />;
        })}

        {/* projecteurs + rideaux (cadre de scène) */}
        <Lamp x={LAMP_L.x} y={LAMP_L.y} ang={aim(LAMP_L.x, LAMP_L.y, tgL.x + swayL, tgL.y)} on={onL} />
        <Lamp x={LAMP_R.x} y={LAMP_R.y} ang={aim(LAMP_R.x, LAMP_R.y, tgR.x + swayR, tgR.y)} on={onR} />
        <Curtains f={f} />
      </Frame>
      <Caption text="Résultat : deux sortes de crottes." from={t(11, 1)} to={t(11, 4, 0.95)} />
      <Caption text="Des dures (les déchets)…" from={T_PLONK} to={t(12, 2, 0.95)} />
      <Caption text="…et des molles, pleines de nutriments." from={T_SHINE} to={t(13, 4, 1) + 3} />
    </AbsoluteFill>
  );
};
