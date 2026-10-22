import { INK, Inked, Shade, sym } from '../style/textures';

// Loutre de mer de face. Coordonnées locales : 1080 de large, pieds au sol à y = 1645.
// Chaque partie est animable séparément (tête, bras, sourcils, yeux, queue, pieds, caillou).

const BROWN = '#7A4B31', BROWN_D = '#653E28', DARK = '#4A2C1C', TAIL = '#5E3A25';
const HEAD = '#C99B70', MASK = '#EBD6B4', PAD = '#F6EAD6', ROCK = '#8C8F96';
const m = (x: number) => 1080 - x;
const id = (x: number) => x;

const BODY = sym(540, [540, 880], [[440, 880, 375, 940, 368, 1050], [360, 1170, 318, 1290, 326, 1420], [334, 1555, 430, 1612, 540, 1612]]);
const BELLY = sym(540, [540, 1000], [[470, 1000, 425, 1080, 420, 1180], [412, 1300, 405, 1440, 430, 1520], [455, 1580, 500, 1590, 540, 1590]]);
const HEAD_D = sym(540, [540, 578], [[425, 578, 318, 640, 310, 765], [302, 885, 410, 962, 540, 962]]);
const MASK_D = sym(540, [540, 685], [[470, 685, 400, 722, 395, 800], [390, 880, 460, 932, 540, 932]]);
const TAIL_D = 'M 640 1500 C 720 1520 800 1500 860 1440 C 900 1400 905 1360 880 1350 C 850 1340 830 1380 790 1410 C 740 1445 690 1450 640 1440 Z';
const foot = (f: (x: number) => number) =>
  `M ${f(520)} 1585 C ${f(500)} 1560 ${f(420)} 1555 ${f(370)} 1575 C ${f(330)} 1590 ${f(335)} 1630 ${f(370)} 1640 C ${f(420)} 1652 ${f(500)} 1640 ${f(520)} 1615 Z`;
const arm = (f: (x: number) => number) =>
  `M ${f(392)} 925 C ${f(362)} 1040 ${f(380)} 1160 ${f(440)} 1210 C ${f(470)} 1235 ${f(505)} 1225 ${f(505)} 1200 C ${f(505)} 1180 ${f(480)} 1170 ${f(465)} 1150 C ${f(440)} 1110 ${f(448)} 1010 ${f(470)} 925 C ${f(462)} 880 ${f(400)} 880 ${f(392)} 925 Z`;
const ROCK_D = 'M 465 1185 C 460 1140 510 1120 550 1125 C 600 1130 625 1160 618 1200 C 610 1240 570 1255 530 1250 C 485 1245 468 1220 465 1185 Z';
const ell = (cx: number, cy: number, rx: number, ry: number) =>
  `M ${cx - rx} ${cy} C ${cx - rx} ${cy - ry * 0.55} ${cx - rx * 0.55} ${cy - ry} ${cx} ${cy - ry} C ${cx + rx * 0.55} ${cy - ry} ${cx + rx} ${cy - ry * 0.55} ${cx + rx} ${cy} C ${cx + rx} ${cy + ry * 0.55} ${cx + rx * 0.55} ${cy + ry} ${cx} ${cy + ry} C ${cx - rx * 0.55} ${cy + ry} ${cx - rx} ${cy + ry * 0.55} ${cx - rx} ${cy} Z`;

export type RockState = { x: number; y: number; rot: number; scale: number; visible: boolean; inFront: boolean };

export type LoutrePose = {
  armL: number; // rotation du bras gauche autour de l'épaule (degrés, + = vers l'extérieur)
  armR: number; // rotation du bras droit (degrés, - = vers l'extérieur/le haut)
  armsY: number;
  eyeX: number;
  eyeY: number;
  blink: number; // 1 ouvert, 0 fermé
  happy: number; // yeux « ^^ »
  browY: number; // sourcils (négatif = levés)
  browA: number; // angle des sourcils (+ = surpris/curieux, - = concentré)
  mouth: number; // 0 sourire fermé, 1 bouche ouverte
  headTilt: number;
  headY: number; // retard de la tête (rebond secondaire)
  earWiggle: number;
  whisker: number;
  tailRot: number;
  footL: number;
  footR: number;
  rock: RockState; // décalage par rapport à la position « tenu contre la poitrine »
};

const Rock: React.FC<{ r: RockState; ghost?: number }> = ({ r, ghost }) => (
  <g transform={`translate(${r.x} ${r.y}) rotate(${r.rot} 541 1188) translate(541 1188) scale(${r.scale}) translate(-541 -1188)`} opacity={ghost ?? 1}>
    <Inked d={ROCK_D} fill={ROCK} stroke={5} />
    {!ghost && <Shade id="rockShade" d={ROCK_D} dx={-18} dy={-14} opacity={0.8} />}
    <path d="M 495 1160 C 505 1145 530 1140 550 1145 C 535 1150 515 1160 505 1175 Z" fill="#C3C6CB" />
  </g>
);

const Arm: React.FC<{ f: (x: number) => number; r: number; pivot: string; y: number }> = ({ f, r, pivot, y }) => (
  <g transform={`translate(0 ${y}) rotate(${r} ${pivot})`}>
    <Inked d={arm(f)} fill={BROWN_D} stroke={5} />
    <Inked d={ell(f(492), 1198, 36, 28)} fill={DARK} stroke={5} hatch={0.6} />
    <path d={`M ${f(478)} 1180 L ${f(472)} 1196 M ${f(496)} 1176 L ${f(493)} 1194`} stroke={INK} strokeWidth={4} strokeLinecap="round" />
  </g>
);

const Eye: React.FC<{ x: number; p: LoutrePose }> = ({ x, p }) => {
  if (p.happy > 0.5)
    return <path d={`M ${x - 24} 742 Q ${x} 708 ${x + 24} 742`} fill="none" stroke={INK} strokeWidth={9} strokeLinecap="round" />;
  if (p.blink < 0.25) return <path d={`M ${x - 22} 738 Q ${x} 746 ${x + 22} 738`} fill="none" stroke={INK} strokeWidth={7} strokeLinecap="round" />;
  const cx = x + p.eyeX, cy = 735 + p.eyeY;
  const b = p.blink;
  return (
    <g>
      <ellipse cx={cx} cy={cy} rx={25} ry={29 * b} fill="#1E120C" />
      <ellipse cx={cx - 8} cy={cy - 11 * b} rx={8} ry={8 * b} fill="#fff" />
      <ellipse cx={cx + 7} cy={cy + 11 * b} rx={3.5} ry={3.5 * b} fill="#fff" opacity={0.8} />
    </g>
  );
};

export const Loutre: React.FC<{ p: LoutrePose; ghosts?: RockState[] }> = ({ p, ghosts = [] }) => (
  <g>
    {/* queue */}
    <g transform={`rotate(${p.tailRot} 650 1470)`}>
      <Inked d={TAIL_D} fill={TAIL} />
      <Shade id="tailShade" d={TAIL_D} dx={-10} dy={-22} />
    </g>
    {/* pieds */}
    <g transform={`translate(0 ${-p.footL}) rotate(${-p.footL * 0.4} 445 1600)`}>
      <Inked d={foot(id)} fill={DARK} stroke={5} />
    </g>
    <g transform={`translate(0 ${-p.footR}) rotate(${p.footR * 0.4} 635 1600)`}>
      <Inked d={foot(m)} fill={DARK} stroke={5} />
    </g>
    {/* corps */}
    <Inked d={BODY} fill={BROWN} />
    <path d={BELLY} fill="#93633F" />
    <path d={BELLY} fill="url(#hatch)" opacity={0.7} />
    <Shade id="bodyShade" d={BODY} dx={-60} dy={-36} />
    <path d="M 500 1330 C 510 1345 520 1345 530 1330 M 550 1400 C 560 1415 570 1415 580 1400 M 495 1470 C 505 1485 515 1485 525 1470" stroke={INK} strokeOpacity={0.55} strokeWidth={4} fill="none" strokeLinecap="round" />
    {/* caillou (derrière les pattes quand il est tenu) */}
    {p.rock.visible && !p.rock.inFront && <Rock r={p.rock} />}
    {/* bras + pattes */}
    <Arm f={id} r={p.armL} pivot="430 935" y={p.armsY} />
    <Arm f={m} r={p.armR} pivot="650 935" y={p.armsY} />
    {/* tête */}
    <g transform={`translate(0 ${p.headY}) rotate(${p.headTilt} 540 950)`}>
      {[
        { x: 338, s: 1 },
        { x: 742, s: -1 },
      ].map(({ x, s }) => (
        <g key={x} transform={`rotate(${p.earWiggle * s} ${x} 700)`}>
          <Inked d={ell(x, 690, 30, 26)} fill="#8A5E3E" stroke={5} />
          <path d={ell(x, 693, 14, 12)} fill={TAIL} />
        </g>
      ))}
      <Inked d={HEAD_D} fill={HEAD} />
      <Shade id="headShade" d={HEAD_D} dx={-50} dy={-40} opacity={0.7} />
      <path d={MASK_D} fill={MASK} />
      <path d={MASK_D} fill="url(#hatch)" opacity={0.6} />
      <path d="M 520 590 C 528 610 536 615 540 605 C 546 617 556 611 562 593" stroke={INK} strokeOpacity={0.5} strokeWidth={4} fill="none" strokeLinecap="round" />
      {[420, 660].map((x) => (
        <ellipse key={x} cx={x} cy={815} rx={32} ry={18} fill="#E58A7C" opacity={0.45 + 0.35 * p.happy} />
      ))}
      <path d={ell(502, 840, 52, 44)} fill={PAD} />
      <path d={ell(578, 840, 52, 44)} fill={PAD} />
      {[id, m].map((f, i) => (
        <path key={i} transform={`rotate(${p.whisker * (i ? -1 : 1)} ${f(470)} 850)`}
          d={`M ${f(470)} 838 C ${f(440)} 832 ${f(410)} 830 ${f(372)} 832 M ${f(470)} 852 C ${f(440)} 853 ${f(410)} 858 ${f(378)} 868 M ${f(472)} 864 C ${f(445)} 872 ${f(420)} 884 ${f(400)} 898`}
          stroke={INK} strokeOpacity={0.6} strokeWidth={3} fill="none" strokeLinecap="round" />
      ))}
      {p.mouth > 0.5 ? (
        <g>
          <path d="M 540 825 L 540 846" stroke={INK} strokeWidth={6} strokeLinecap="round" />
          <path d="M 504 852 C 512 900 568 900 576 852 C 560 862 520 862 504 852 Z" fill="#7A2E2A" stroke={INK} strokeWidth={5} strokeLinejoin="round" />
          <path d="M 524 880 C 532 868 548 868 556 880 C 548 888 532 888 524 880 Z" fill="#D9776E" />
        </g>
      ) : (
        <path d="M 540 825 L 540 850 M 540 850 C 530 868 505 870 495 856 M 540 850 C 550 868 575 870 585 856" stroke={INK} strokeWidth={6} fill="none" strokeLinecap="round" />
      )}
      <path d="M 505 790 C 505 768 575 768 575 790 C 575 812 555 825 540 825 C 525 825 505 812 505 790 Z" fill={INK} />
      <ellipse cx={527} cy={784} rx={10} ry={6} fill="#fff" opacity={0.75} />
      <Eye x={452} p={p} />
      <Eye x={628} p={p} />
      {/* sourcils */}
      {[
        { x: 452, s: 1 },
        { x: 628, s: -1 },
      ].map(({ x, s }) => (
        <path key={x} d={`M ${x - 26} 690 Q ${x} 676 ${x + 26} 690`} transform={`translate(0 ${p.browY}) rotate(${-p.browA * s} ${x} 686)`}
          stroke={INK} strokeWidth={9} fill="none" strokeLinecap="round" />
      ))}
    </g>
    {ghosts.map((g, i) => <Rock key={i} r={g} ghost={0.25 - i * 0.1} />)}
    {p.rock.visible && p.rock.inFront && <Rock r={p.rock} />}
  </g>
);
