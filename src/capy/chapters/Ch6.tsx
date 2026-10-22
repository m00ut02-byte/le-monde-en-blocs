import React from 'react';
import { AbsoluteFill, spring, useCurrentFrame } from 'remotion';
import { Capi } from '../Capi';
import { Caption, Sparkle, Tuft } from '../props';
import { Fill, Frame, Ground, PAL, Stroke, darken, ell, lighten, rrect, useSvgId } from '../style';
import { beatClock } from '../timing';
import { E, blinkAt, bump, kf, noise, saccade, wobble, wobbleCos } from '../../anim/motion';

// ============================================================================
// Chapitre 6 — La chute (M17.1 → M19.4, 216 images)
//  M17.1  un lapin jaillit de son terrier à côté de Capi, gobe sa crotte molle, clin d'œil
//  M18.1  gros plan : Capi regarde la caméra, blasé et sûr de lui
//  M19.1  carte de fin « Le capybara : vrai ou faux ? » → M19.2 tampon VRAI → M19.3 Capi cligne de l'œil
// ============================================================================

const START_BAR = 17;
const t = beatClock(START_BAR);

const POP = t(17, 1); // 0   : le lapin surgit (« pouic »)
const LAND = t(17, 2); // 18  : il retombe devant son terrier
const WINK = t(17, 3); // 36  : clin d'œil
const EXIT = t(17, 4, 1 / 3); // 60 : il replonge dans le terrier
const LOOK = t(18, 1); // 72  : Capi regarde la caméra
const SMUG = t(18, 3); // 108 : lent clignement satisfait
const CARD = t(19, 1); // 144 : carte de fin
const STAMP = t(19, 2); // 162 : le tampon claque
const CWINK = t(19, 3); // 180 : Capi cligne de l'œil

// terrier (repère du monde) et point d'atterrissage du lapin (devant le trou).
// Placé à gauche et un peu en avant de Capi : le lapin ne recouvre que l'arrière-train,
// et son oreille rabattue au clin d'œil n'atteint pas la tête de Capi.
const HX = 150, HY = 1318;
const LX = 150, LY = 1374;
const RS = 1.3; // échelle du lapin (au premier plan, plus près de la caméra)
const HS = 1.12; // échelle du terrier

// carte de fin (repère de l'image) : hors des zones interdites (haut 220, droite 140) et au-dessus de l'oreille de Capi
const CX = 524; // centre horizontal de la carte
const CT = 234, CB = 722; // haut / bas
const CW = 772;
const CPIV_Y = (CT + CB) / 2; // pivot des rotations de la carte
const Q1 = 306, Q2 = 420; // lignes de la question
// tampon (repère de la carte)
const SX = CX, SY = 598;
const SW = 252, SH = 101, SIN = 22; // demi-largeur, demi-hauteur, bord rouge

// ---------------------------------------------------------------------------- lapin
const RAB = PAL.rabbit;
const RAB_LIGHT = lighten(PAL.rabbit, 0.6);

type RabbitLook = {
  blink: number; // 1 ouvert … 0 fermé
  wink: number; // > 0.5 : œil droit fermé en arc (clin d'œil)
  puff: number; // joues pleines
  chew: number;
  earL: number; earR: number; // rotation additionnelle des oreilles (°)
  nose: number; // frémissement du nez
  gaze: number; // -1 … 1 (gauche/droite)
  pellet: { x: number; y: number; s: number } | null;
};

/** Lapin vu de 3/4 face (même famille de formes que Capi). Origine = au sol sous le corps. */
const Rabbit: React.FC<{ x: number; y: number; scale: number; squash: number; rot: number; look: RabbitLook }> = ({ x, y, scale, squash, rot, look }) => {
  const { blink, wink, puff, chew, earL, earR, nose, gaze, pellet } = look;
  const eyeL = { x: -26, y: -276 }, eyeR = { x: 48, y: -276 };
  const g = gaze * 4;
  const eye = (ex: number, ey: number, open: number) =>
    open < 0.22 ? (
      <Stroke d={`M ${ex - 17} ${ey + 2} Q ${ex} ${ey + 8} ${ex + 17} ${ey + 2}`} width={6} />
    ) : (
      <g>
        <Fill d={ell(ex + g, ey, 18, 23 * open)} color="#1E1410" shade={null} outline={false} detail />
        <Fill d={ell(ex + g - 6, ey - 8 * open, 6.5, 6.5 * open)} color={PAL.white} shade={null} outline={false} detail />
        <Fill d={ell(ex + g + 6, ey + 8 * open, 3, 3 * open)} color={PAL.white} shade={null} outline={false} detail />
      </g>
    );
  const cheekR = 30 + 12 * puff, cheekRy = 22 + 10 * puff;
  const winkLift = wink > 0.5 ? 7 : 0;
  return (
    <g transform={`translate(${x} ${y}) scale(${scale * (1 + squash * 0.6)} ${scale * (1 - squash)}) rotate(${rot})`}>
      {/* queue (pompon) */}
      <Fill d={ell(-96, -66, 30, 28)} color={RAB_LIGHT} shade={null} />
      {/* oreilles */}
      <g transform={`rotate(${-12 + earL} -34 -322)`}>
        <Fill d={ell(-40, -420, 32, 110)} color={RAB} shade={[-10, -8]} />
        <Fill d={ell(-38, -408, 15, 80)} color={PAL.pink} shade={null} outline={false} />
      </g>
      <g transform={`rotate(${14 + earR} 38 -322)`}>
        <Fill d={ell(42, -420, 32, 110)} color={RAB} shade={[-10, -8]} />
        <Fill d={ell(40, -408, 15, 80)} color={PAL.pink} shade={null} outline={false} />
      </g>
      {/* corps rond */}
      <Fill d={ell(0, -114, 104, 112)} color={RAB} />
      <Fill d={ell(6, -90, 64, 70)} color={RAB_LIGHT} shade={null} outline={false} />
      {/* pattes arrière */}
      <Fill d={ell(-56, -14, 46, 19)} color={RAB} shade={null} />
      <Fill d={ell(62, -14, 46, 19)} color={RAB} shade={null} />
      {/* crotte molle tenue dans les pattes */}
      {pellet && pellet.s > 0.02 && (
        <g transform={`translate(${pellet.x} ${pellet.y}) scale(${pellet.s})`}>
          <Fill d={ell(0, 0, 26, 24)} color={PAL.poopSoft} shade={[-6, -6]} />
          <Fill d={ell(-9, -9, 7, 5.5)} color={PAL.white} shade={null} outline={false} opacity={0.85} detail />
        </g>
      )}
      {/* pattes avant */}
      <Fill d={ell(-26, -150, 25, 21)} color={RAB} shade={null} />
      <Fill d={ell(40, -150, 25, 21)} color={RAB} shade={null} />
      {/* tête */}
      <Fill d={ell(4, -262, 100, 88)} color={RAB} />
      {/* joues */}
      <Fill d={ell(-40, -226 + chew * 3, cheekR, cheekRy)} color={lighten(RAB, 0.35)} shade={null} outline={false} />
      <Fill d={ell(62, -226 + chew * 3 - winkLift, cheekR, cheekRy)} color={lighten(RAB, 0.35)} shade={null} outline={false} />
      <Fill d={ell(-46, -242, 16, 9)} color={PAL.pink} shade={null} outline={false} opacity={0.65} detail />
      <Fill d={ell(70, -244 - winkLift, 16, 9)} color={PAL.pink} shade={null} outline={false} opacity={0.65} detail />
      {/* yeux */}
      {eye(eyeL.x, eyeL.y, blink)}
      {wink > 0.5 ? (
        <Stroke d={`M ${eyeR.x - 19} ${eyeR.y + 6} Q ${eyeR.x} ${eyeR.y - 16} ${eyeR.x + 19} ${eyeR.y + 6}`} width={7} />
      ) : (
        eye(eyeR.x, eyeR.y, blink)
      )}
      {/* moustaches */}
      {[[-34, -232, -104, -246], [-34, -224, -108, -222], [74, -232, 142, -246], [74, -224, 146, -222]].map(([a, b, c, d2], i) => (
        <Stroke key={i} d={`M ${a} ${b} L ${c} ${d2}`} width={3.5} opacity={0.55} />
      ))}
      {/* dents + bouche */}
      <Fill d={rrect(4, -224 + chew * 4, 16, 15, 3)} color={PAL.white} shade={null} detail />
      <Stroke d={`M 12 -236 L 12 ${-226 + chew * 3}`} width={4.5} />
      <Stroke d={`M -6 ${-222 + chew * 2} Q 3 ${-212 + chew * 5} 12 ${-226 + chew * 3} Q 21 ${-212 + chew * 5} 30 ${-222 + chew * 2}`} width={4.5} />
      {/* nez */}
      <g transform={`translate(12 -240) scale(${1 + 0.12 * nose} ${1 - 0.14 * nose})`}>
        <Fill d="M -13 -4 Q 0 -10 13 -4 Q 4 9 0 9 Q -4 9 -13 -4 Z" color={PAL.pink} shade={null} detail />
      </g>
    </g>
  );
};

/** État du lapin à l'image f (null = invisible). */
function rabbitAt(f: number) {
  if (f < POP + 1 || f >= LOOK) return null;
  let x = LX, y = LY, squash = 0, rot = 0, clip = false;
  let earL = 0, earR = 0;
  const lk: RabbitLook = { blink: 1, wink: 0, puff: 0, chew: 0, earL: 0, earR: 0, nose: 0, gaze: 0, pellet: { x: 7, y: -156, s: 1 } };

  if (f < 9) {
    // jaillit du terrier, étiré par la vitesse
    x = HX;
    y = kf(f, [[1, HY + 790], [9, HY - 230, E.out]]);
    squash = kf(f, [[1, -0.26], [7, -0.2], [9, -0.02]]);
    rot = kf(f, [[1, -2], [9, 3]]);
    earL = -22; earR = 22;
    clip = true;
  } else if (f < LAND) {
    // retombe devant le trou
    x = kf(f, [[9, HX], [LAND, LX, E.linear]]);
    y = kf(f, [[9, HY - 230], [LAND, LY, E.in]]);
    squash = kf(f, [[9, 0.04], [LAND, -0.16, E.in]]);
    rot = kf(f, [[9, 3], [LAND, 0]]);
    earL = kf(f, [[9, -22], [LAND, 10]]); earR = -earL;
  } else if (f < EXIT) {
    // posé : rebond d'atterrissage, respiration, gobe la crotte, clin d'œil
    squash = wobbleCos(f, LAND, 0.3, 2.3, 6.5) + 0.02 * Math.sin(f * 0.3) + 0.08 * bump(f, WINK - 1, WINK + 8);
    earL = wobble(f, LAND, -28, 2, 4.2) + 3 * noise('rl', f / 9);
    earR = wobble(f, LAND + 2, 28, 2, 4.2) + 3 * noise('rr', f / 9);
    // anticipation du clin d'œil (se penche), puis bascule vers Capi
    rot = -5 * bump(f, WINK - 6, WINK + 1) + (f >= WINK ? 7 * kf(f, [[WINK, 0], [WINK + 4, 1, E.outBack], [WINK + 15, 1], [WINK + 20, 0]]) + wobble(f, WINK, 2, 3, 6) : 0);
    // l'oreille droite retombe pendant le clin d'œil
    earR += kf(f, [[WINK - 1, 0], [WINK + 3, 38, E.outBack], [WINK + 14, 32], [WINK + 20, 0]]) + wobble(f, WINK + 3, 8, 3, 5);
    // gobe la crotte molle : elle monte vers la bouche et disparaît
    if (f < 22) lk.pellet = { x: 7, y: -156, s: 1 };
    else if (f < 27) lk.pellet = { x: kf(f, [[22, 7], [27, 12]]), y: kf(f, [[22, -156], [27, -222, E.in]]), s: kf(f, [[22, 1], [27, 0.3, E.in]]) };
    else lk.pellet = null;
    lk.puff = kf(f, [[26, 0], [29, 0.9, E.outBack], [50, 0.75], [EXIT, 0.35]]);
    lk.chew = f >= 29 ? 0.5 - 0.5 * Math.cos((2 * Math.PI * (f - 29)) / 8) : 0;
    lk.wink = f >= WINK && f < WINK + 15 ? 1 : 0;
    lk.blink = blinkAt(f, 22);
    lk.nose = Math.sin(f * 1.4) * bump(f, LAND + 2, LAND + 14);
    lk.gaze = saccade(f, [[0, 0], [20, -0.6], [28, 0], [52, 1]]);
  } else {
    // ressort puis plonge dans le terrier
    lk.pellet = null;
    lk.puff = 0.3;
    lk.gaze = 1;
    if (f < EXIT + 4) {
      squash = kf(f, [[EXIT, 0], [EXIT + 4, 0.26, E.out]]);
      earL = kf(f, [[EXIT, 0], [EXIT + 4, -12]]); earR = -earL;
    } else if (f < EXIT + 7) {
      x = kf(f, [[EXIT + 4, LX], [EXIT + 7, HX]]);
      y = kf(f, [[EXIT + 4, LY], [EXIT + 7, HY - 210, E.out]]);
      squash = -0.22; rot = 6;
      earL = -20; earR = 20;
    } else {
      x = HX;
      y = kf(f, [[EXIT + 7, HY - 210], [LOOK, HY + 800, E.in]]);
      squash = -0.26; rot = 4;
      earL = 10; earR = -10;
      clip = true;
    }
  }
  lk.earL = earL; lk.earR = earR;
  return { x, y, squash, rot, clip, look: lk };
}

// ---------------------------------------------------------------------------- terrier
const DIRT = '#9A7450';
const HOLE_D = '#2E2018';
const HoleBack: React.FC<{ s: number }> = ({ s }) => (
  <g transform={`translate(${HX} ${HY}) scale(${s * HS})`}>
    <Fill d={ell(0, 0, 128, 34)} color={DIRT} shade={null} />
    <Fill d={ell(0, 3, 106, 23)} color={HOLE_D} shade={null} outline={false} />
  </g>
);
const HoleLip: React.FC<{ s: number }> = ({ s }) => (
  <g transform={`translate(${HX} ${HY}) scale(${s * HS})`}>
    <Fill d="M -128 0 A 128 34 0 0 0 128 0 L 106 3 A 106 23 0 0 1 -106 3 Z" color={DIRT} shade={null} outline={false} />
  </g>
);
const CLODS = [[-9, 27], [-5, 33], [-1.5, 24], [3, 31], [6.5, 25], [10, 30], [13, 21]];

// ---------------------------------------------------------------------------- décor
// Raccord avec le ch. 5 : on reprend EXACTEMENT son ciel de fin (soleil, nuages, touffes)
// et on le prolonge avec les mêmes formules, en temps « ch. 5 » = 216 + f.
const CH5_LEN = 216;
const CLOUD = 'M -110 0 A 38 38 0 0 1 -62 -38 A 52 52 0 0 1 28 -58 A 44 44 0 0 1 96 -22 A 26 26 0 0 1 110 0 Z';
const Cloud: React.FC<{ x: number; y: number; s: number }> = ({ x, y, s }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <Fill d={CLOUD} color={PAL.white} shade={[0, 14]} />
  </g>
);

/** Soleil (même dessin que le ch. 5) : disque, halo, rayons qui tournent. */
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
// état du soleil sur la dernière image du ch. 5 (locale 215)
const SUN5_Y = 1360 - 870 * spring({ frame: CH5_LEN - 1, fps: 30, config: { damping: 12, stiffness: 60 } }) - 26 * kf(CH5_LEN - 1, [[40, 0], [216, 1]]);
const SUN5_RAYS = spring({ frame: CH5_LEN - 1 - 8, fps: 30, config: { damping: 8, stiffness: 160 } });
// pose de Capi sur la dernière image du ch. 5 (respiration et micro-inclinaison), pour un raccord exact
const CAPI5_TILT = 1.4 * noise('c5h', (CH5_LEN - 1) / 22);
const CAPI5_SQUASH = 0.012 * Math.sin((2 * Math.PI * (CH5_LEN - 1)) / 46);

const CARD_COLOR = lighten(PAL.sun, 0.22);

/** Petite fleur (pousse en ressort). Base au sol en (0,0). */
const Flower: React.FC<{ x: number; y: number; s: number; sway: number; petal: string }> = ({ x, y, s, sway, petal }) => (
  <g transform={`translate(${x} ${y}) rotate(${sway}) scale(${s})`}>
    <Stroke d="M 0 0 Q -6 -40 0 -78" color={PAL.grassDark} width={7} />
    <g transform="translate(-2 -26) rotate(-40)">
      <Fill d="M 0 0 Q -14 -20 0 -40 Q 14 -20 0 0 Z" color={PAL.grass} shade={null} />
    </g>
    {[0, 1, 2, 3, 4].map((i) => (
      <g key={i} transform={`rotate(${i * 72} 0 -84)`}>
        <Fill d={ell(0, -108, 14, 21)} color={petal} shade={null} />
      </g>
    ))}
    <Fill d={ell(0, -84, 14, 14)} color={PAL.sun} shade={[-4, -4]} />
  </g>
);

/** Ressort d'apparition 0 → 1 (avec dépassement) à partir de t0. */
const popIn = (f: number, t0: number) => (f < t0 ? 0 : 1 - wobbleCos(f, t0, 1, 1.6, 5.5));

// ---------------------------------------------------------------------------- caméra
type Cam = { z: number; px: number; py: number; cx: number; cy: number };
const CAM_HOME: Cam = { z: 1, px: 540, py: 1150, cx: 540, cy: 1150 };
const CAM_DRIFT: Cam = { z: 1.04, px: 540, py: 1150, cx: 540, cy: 1150 }; // lente poussée pendant M17
const CAM_CLOSE: Cam = { z: 1.75, px: 752, py: 960, cx: 540, cy: 820 }; // gros plan sur la tête (M18)
const lerpCam = (a: Cam, b: Cam, u: number): Cam => ({
  z: a.z + (b.z - a.z) * u, px: a.px + (b.px - a.px) * u, py: a.py + (b.py - a.py) * u, cx: a.cx + (b.cx - a.cx) * u, cy: a.cy + (b.cy - a.cy) * u,
});
function camAt(f: number): Cam {
  if (f < 64) return lerpCam(CAM_HOME, CAM_DRIFT, kf(f, [[0, 0], [64, 1, E.linear]]));
  if (f < 110) return lerpCam(CAM_DRIFT, CAM_CLOSE, kf(f, [[64, 0], [LOOK, 1.04, E.inOut], [LOOK + 6, 1]]));
  return lerpCam(CAM_HOME, CAM_CLOSE, kf(f, [[134, 1], [145, -0.03, E.inOut], [152, 0]]));
}

// ---------------------------------------------------------------------------- chapitre
export const Ch6: React.FC = () => {
  const f = useCurrentFrame();
  const clipId = useSvgId('c6hole');

  // --- caméra : légère poussée (M17), gros plan sur la tête de Capi (M18), retour au cadre « maison » (M19)
  const C = camAt(f);
  // secousses : atterrissage du lapin, arrivée de la carte, tampon
  const shx = wobbleCos(f, STAMP, 12, 6, 8);
  const shy = wobbleCos(f, LAND, 5, 7, 10) + wobbleCos(f, CARD + 8, 5, 6, 9) + wobble(f, STAMP, 9, 7, 8);
  const cam = `translate(${C.cx + shx} ${C.cy + shy}) scale(${C.z}) translate(${-C.px} ${-C.py})`;
  // ciel : suit la caméra avec un parallaxe (plus lointain) ; au gros plan, le soleil sort du cadre par le haut à gauche
  const SKY = lerpCam(CAM_HOME, C, 0.75);
  const skyT = `translate(${SKY.cx} ${SKY.cy}) scale(${SKY.z}) translate(${-SKY.px} ${-SKY.py})`;

  // --- Capi
  const breath = Math.sin((f / 44) * Math.PI * 2);
  let squash = 0.016 * breath;
  let hop = 0;
  let headTilt = 1.6 * noise('c6h', f / 20);
  // raccord : on part exactement de la pose de fin du ch. 5, puis on rejoint la nôtre
  const join = kf(f, [[0, 1], [8, 0]]);
  headTilt += (CAPI5_TILT - 1.6 * noise('c6h', 0)) * join;
  squash += CAPI5_SQUASH * join;
  // M17 : sursaut au « pouic », puis hoche la tête au clin d'œil
  squash += 0.07 * bump(f, 0, 5) + (f >= 5 ? wobbleCos(f, 5, -0.1, 2.6, 6) : 0);
  hop += 34 * bump(f, 5, 15);
  headTilt += -9 * bump(f, 4, 22) + 8 * bump(f, WINK + 4, WINK + 15);
  const surprise = kf(f, [[3, 0], [5, 1, E.out], [15, 1], [21, 0]]);
  // M18 : se redresse (poitrail bombé), menton levé, mâche tranquillement, lent clignement satisfait
  const proud = kf(f, [[66, 0], [76, 1, E.outBack], [134, 1], [146, 0]]);
  squash += 0.07 * bump(f, 62, 71) + (f >= 71 ? wobbleCos(f, 71, -0.08, 2.2, 5) : 0) - 0.04 * proud;
  headTilt += -7 * proud;
  headTilt += 5 * bump(f, SMUG, SMUG + 18);
  const chewOn = (f >= 80 && f < 107) || (f >= 126 && f < 135) || (f >= 199 && f < 217);
  const chew = chewOn ? 0.45 - 0.45 * Math.cos((2 * Math.PI * (f - 80)) / 9) : 0;
  // M19 : encaisse la secousse du tampon, puis clin d'œil
  squash += f >= STAMP ? wobbleCos(f, STAMP + 1, 0.09, 3, 7) : 0;
  hop += 9 * bump(f, STAMP + 1, STAMP + 10);
  squash += 0.06 * bump(f, CWINK - 2, CWINK + 8);
  headTilt += -4 * bump(f, CWINK - 6, CWINK + 1) + 7 * bump(f, CWINK, CWINK + 16);
  let lid = 0.45;
  if (f >= SMUG - 2 && f < SMUG + 18) lid = kf(f, [[SMUG - 2, 0.45], [SMUG + 3, 1, E.inOut], [SMUG + 9, 1], [SMUG + 17, 0.45]]);
  if (f >= CWINK - 2 && f < CWINK + 13) lid = kf(f, [[CWINK - 2, 0.45], [CWINK + 1, 1, E.out], [CWINK + 8, 1], [CWINK + 12, 0.45]]);
  const blink = Math.min(blinkAt(f, 30), blinkAt(f, CARD + 6), blinkAt(f, 206));
  lid = 1 - (1 - lid) * blink;
  const look = saccade(f, [[0, 0.6], [4, -1], [58, -1], [66, 0.6], [LOOK, 0]]);
  // sourcil « sûr de lui » (M18) : se lève sur M18.1, s'efface au retour du cadre maison
  const brow = f < CWINK - 4 ? kf(f, [[LOOK - 2, 0], [LOOK + 4, 1, E.outBack], [132, 1], [140, 0]]) : kf(f, [[CWINK - 4, 0], [CWINK + 2, 1, E.outBack]]);
  const browRaise = 9 * (f < CWINK - 4
    ? kf(f, [[LOOK - 2, 0], [LOOK + 5, 1, E.outBack], [SMUG - 2, 1], [SMUG + 4, 0.2], [SMUG + 18, 0.2], [SMUG + 24, 1, E.outBack]])
    : kf(f, [[CWINK - 4, 0.2], [CWINK + 11, 0.2], [CWINK + 17, 1, E.outBack]]));
  // raccord : Capi finit le ch. 5 content (yeux en arcs) ; le « pouic » lui rouvre les yeux (surpris), puis blasé
  const happy = f < 4 ? 1 : 0;
  const capiPose = { x: 470, y: 1250, scale: 1.25, squash, hop, headTilt };
  const capiT = `translate(${capiPose.x} ${capiPose.y - hop * capiPose.scale}) scale(${capiPose.scale * (1 + squash * 0.6)} ${capiPose.scale * (1 - squash)}) rotate(${headTilt} 140 -230)`;

  // --- lapin + terrier
  const r = rabbitAt(f);
  const holeS = f < 70 ? kf(f, [[0, 0], [3, 1.18, E.out], [6, 0.95], [9, 1]]) : kf(f, [[70, 1], [73, 1.12], [79, 0, E.in]]);

  // --- carte de fin
  // (rebonds dosés pour que la carte ne touche jamais la zone du haut ni l'oreille de Capi)
  const cardDY = f < CARD + 8 ? kf(f, [[CARD, -820], [CARD + 8, 0, E.inQuad]]) : wobble(f, CARD + 8, -12, 2.2, 6) + wobbleCos(f, STAMP, 5, 5, 9);
  const cardRot = f < CARD + 8 ? kf(f, [[CARD, -7], [CARD + 8, 0]]) : wobble(f, CARD + 8, 1.2, 1.8, 4);
  const cardT = `translate(${shx} ${cardDY + shy}) rotate(${cardRot} ${CX} ${CPIV_Y})`;
  // tampon : arrive en grand, claque sur M19.2, s'écrase et rebondit
  const stampOp = kf(f, [[STAMP - 6, 0], [STAMP - 4, 1]]);
  const stampS = f < STAMP ? kf(f, [[STAMP - 6, 2.5], [STAMP, 1, E.in]]) : 1 + 0.012 * Math.sin((f - STAMP) / 6);
  const sq = f >= STAMP ? wobbleCos(f, STAMP, 0.14, 3.2, 7) : 0;
  const stampSX = stampS * (1 + sq), stampSY = stampS * (1 - sq);
  const stampRot = kf(f, [[STAMP - 6, -24], [STAMP, -4, E.in]]) + wobble(f, STAMP, 2.5, 3, 6);
  const stampT = `translate(${SX} ${SY}) rotate(${stampRot}) scale(${stampSX} ${stampSY})`;

  // --- touffes du ch. 5 (elles restent), fleurs de la carte de fin qui poussent en ressort
  const sway = (seed: string) => 3.5 * noise(seed, f / 14);
  const F5 = CH5_LEN + f; // temps « ch. 5 » prolongé
  // la touffe de gauche est juste derrière le terrier : le lapin la fouette en jaillissant et en retombant
  const tuftLRot = 3 * Math.sin(F5 / 13) + wobble(f, 1, -24, 2.3, 4.5) + wobble(f, LAND, 10, 2.6, 5) + wobble(f, EXIT + 5, 12, 2.4, 5);
  const tuftRRot = 2.5 * Math.sin(F5 / 15 + 2);
  const flowers = [
    { x: 112, y: 1440, s: 1.7, t0: CARD + 7, petal: PAL.white, seed: 'f1' },
    { x: 815, y: 1455, s: 1.55, t0: CARD + 10, petal: PAL.pink, seed: 'f2' },
    { x: 430, y: 1545, s: 1.3, t0: CARD + 13, petal: PAL.pink, seed: 'f3' },
    { x: 640, y: 1430, s: 1.05, t0: CARD + 15, petal: PAL.white, seed: 'f4' },
  ];

  // ciel du ch. 5 prolongé : le soleil reste en place (rayons qui tournent), les nuages continuent de dériver
  const sunRays = SUN5_RAYS * (1 + 0.06 * Math.sin(F5 * 0.25));

  return (
    <AbsoluteFill>
      <Frame tint={PAL.sky} zoom={C.z}>
        <defs>
          <clipPath id={clipId}>
            <rect x={-3000} y={-3000} width={7000} height={3000 + HY + 3} />
          </clipPath>
        </defs>

        {/* ciel : soleil + nuages du ch. 5 (léger parallaxe) */}
        <g transform={skyT}>
          <Sun x={292} y={SUN5_Y} r={92} rays={sunRays} spin={F5 * 0.5} color={PAL.sun} glow={1} />
          <Cloud x={770 + F5 * 0.35} y={400 + 6 * Math.sin(F5 / 30)} s={0.95} />
          <Cloud x={575 - F5 * 0.25} y={625 + 5 * Math.sin(F5 / 26 + 1)} s={0.55} />
        </g>

        {/* carte de fin (derrière Capi) */}
        {f >= CARD && (
          <g transform={cardT}>
            <Fill d={rrect(CX - CW / 2, CT, CW, CB - CT, 46)} color={CARD_COLOR} />
            <Stroke d={rrect(CX - CW / 2 + 13, CT + 13, CW - 26, CB - CT - 26, 34)} color={darken(PAL.sun, 0.3)} width={5} opacity={0.55} />
            {f >= STAMP - 6 && (
              <g opacity={stampOp} transform={stampT}>
                <Fill d={rrect(-SW, -SH, 2 * SW, 2 * SH, 33)} color={PAL.red} />
                <Fill d={rrect(-SW + SIN, -SH + SIN, 2 * (SW - SIN), 2 * (SH - SIN), 20)} color={PAL.white} shade={null} />
              </g>
            )}
            {/* traits d'impact */}
            {f >= STAMP && f < STAMP + 11 &&
              Array.from({ length: 8 }, (_, i) => {
                // traits sur les côtés seulement (ne barrent ni la question ni Capi), sans entrer dans la marge de droite
                const a = (i < 4 ? 0 : Math.PI) + ((i % 4) - 1.5) * 0.3;
                const u = (f - STAMP) / 11;
                const dx = Math.cos(a), dy = Math.sin(a) * 0.6;
                const r0 = 282 + 50 * u, r1 = r0 + 56 * (1 - u) + 10;
                return <Stroke key={i} d={`M ${SX + dx * r0} ${SY + dy * r0} L ${SX + dx * r1} ${SY + dy * r1}`} width={9} opacity={1 - u} />;
              })}
            {f >= STAMP + 3 && <Sparkle x={CX - CW / 2 + 40} y={CB - 44} size={38} delay={STAMP + 3} color={PAL.white} />}
            {f >= STAMP + 6 && <Sparkle x={CX + CW / 2 - 40} y={CT + 52} size={32} delay={STAMP + 6} color={PAL.white} />}
          </g>
        )}

        {/* monde */}
        <g transform={cam}>
          <Ground y={1250} />
          {/* touffes du ch. 5 (mêmes places, même balancement) */}
          <g transform={`rotate(${tuftLRot} 140 1270)`}><Tuft x={140} y={1270} /></g>
          <g transform={`rotate(${tuftRRot} 1010 1284)`}><Tuft x={1010} y={1284} scale={0.8} /></g>

          <Capi pose={capiPose} face={{ lid, look, chew, surprise, happy }} />
          {brow > 0.01 && (
            <g transform={capiT} opacity={Math.min(1, brow)}>
              <Stroke d={`M 212 ${-333 - browRaise * 0.3} Q 234 ${-347 - browRaise} 260 ${-338 - browRaise * 0.7}`} color={darken(PAL.capi, 0.5)} width={8} />
            </g>
          )}

          {flowers.map((fl) => {
            const k2 = popIn(f, fl.t0);
            return k2 > 0.01 ? <Flower key={fl.seed} x={fl.x} y={fl.y} s={fl.s * k2} sway={sway(fl.seed)} petal={fl.petal} /> : null;
          })}

          {/* terrier + lapin */}
          {holeS > 0.01 && <HoleBack s={holeS} />}
          {/* mottes de terre projetées */}
          {f >= 1 && f < 17 &&
            CLODS.map(([vx, vy], i) => {
              const tau = f - 1;
              const px = HX + vx * tau * 1.6;
              const py = HY - 10 - vy * tau * 1.1 + 1.85 * tau * tau;
              return <Fill key={i} d={ell(px, py, 13 + (i % 3) * 3, 10 + (i % 2) * 3)} color={i % 2 ? DIRT : darken(DIRT, 0.2)} shade={null} />;
            })}
          {holeS > 0.01 && !(r && r.clip) && <HoleLip s={holeS} />}
          {r && (
            <g clipPath={r.clip ? `url(#${clipId})` : undefined}>
              <Rabbit x={r.x} y={r.y} scale={RS} squash={r.squash} rot={r.rot} look={r.look} />
            </g>
          )}
          {holeS > 0.01 && r && r.clip && <HoleLip s={holeS} />}

          {/* petits nuages de poussière à l'atterrissage */}
          {f >= LAND && f < LAND + 14 &&
            [-1, 1].map((sgn) => {
              const u = (f - LAND) / 14;
              return (
                <Fill key={sgn} d={ell(LX + sgn * (150 + 80 * u), LY - 16 - 20 * u, 26 + 30 * u, 16 + 16 * u)} color="#F7F3EA" shade={null} outline={false} opacity={0.9 * (1 - u)} />
              );
            })}
          {/* étincelle du clin d'œil du lapin */}
          {f >= WINK + 1 && f < WINK + 20 && (
            <g opacity={kf(f, [[WINK + 13, 1], [WINK + 19, 0]])}>
              <Sparkle x={310} y={930} size={36} delay={WINK + 1} />
            </g>
          )}
          {/* étincelle du clin d'œil de Capi */}
          {f >= CWINK + 1 && f < CWINK + 24 && (
            <g opacity={kf(f, [[CWINK + 16, 1], [CWINK + 23, 0]])}>
              <Sparkle x={820} y={836} size={42} delay={CWINK + 1} />
            </g>
          )}
        </g>
      </Frame>

      {/* sous-titres */}
      <Caption text="Le lapin fait pareil." from={POP} to={LOOK - 3} y={1460} />
      <Caption text="C'est pas dégoûtant." from={LOOK} to={CARD - 4} y={1400} />
      <Caption text="C'est une 2ᵉ digestion." from={LOOK + 9} to={CARD - 4} y={1512} />

      {/* carte de fin : question + tampon (suivent la carte) */}
      {f >= CARD && (
        <div style={{ position: 'absolute', inset: 0, transformOrigin: `${CX}px ${CPIV_Y}px`, transform: `translate(${shx}px, ${cardDY + shy}px) rotate(${cardRot}deg)` }}>
          <div style={{ position: 'absolute', inset: 0, transform: `translateX(${CX - 540}px)` }}>
            <Caption text="Le capybara :" from={CARD} to={99999} y={Q1} size={50} strong />
            <Caption text="vrai ou faux ?" from={CARD + 3} to={99999} y={Q2} size={50} strong />
          </div>
          {f >= STAMP - 6 && (
            <div style={{ position: 'absolute', inset: 0, opacity: stampOp, transformOrigin: `540px ${SY}px`, transform: `translate(${SX - 540}px, 0px) rotate(${stampRot}deg) scale(${stampSX}, ${stampSY})` }}>
              <Caption text="VRAI" from={STAMP - 6} to={99999} y={SY} size={74} strong />
            </div>
          )}
        </div>
      )}
    </AbsoluteFill>
  );
};
