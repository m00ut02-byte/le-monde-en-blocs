import { INK } from '../style/textures';
import { add, closedSmooth, ellD, mid, mul, normalAt, P, quadPts, rot, tube } from '../anim/geometry';
import { deg } from '../anim/motion';

// Loutre de profil (tournée vers la droite), squelette procédural.
// Origine : centre du corps au niveau du sol (y = 0, y négatif = vers le haut).
// Démarche « en bonds » des loutres : dos qui se voûte puis s'étire.

const BROWN = '#7A4B31', BROWN_D = '#653E28', FAR = '#4E2F1E', DARK = '#4A2C1C', TAIL = '#5E3A25';
const HEAD = '#C99B70', MASK = '#EBD6B4', PAD = '#F6EAD6';
const L = 290; // longueur hanche → épaule
const SPINE_H = 118; // hauteur de la colonne au repos

export type ProfilPose = {
  phase: number; // phase du cycle de bond (tours)
  gait: number; // 0 = immobile, 1 = pleine course
  stretch: number; // 1 = neutre
  arch: number; // dos voûté (px)
  lift: number; // hauteur du corps (px)
  pitch: number; // bascule avant/arrière (degrés)
  headTilt: number;
  headBob: number;
  blink: number;
  browY: number;
  browA: number;
  eyeX: number;
  t: number; // temps (images) pour les mouvements au repos
};

const STANCE = 0.4;
function pawOffset(phase: number, off: number, R: number, lift: number): P {
  const u = (((phase - off) % 1) + 1) % 1;
  if (u < STANCE) return { x: R - (2 * R * u) / STANCE, y: 0 };
  const s = (u - STANCE) / (1 - STANCE);
  const e = s * s * (3 - 2 * s);
  return { x: -R + 2 * R * e, y: -lift * Math.sin(Math.PI * s) };
}

const Leg: React.FC<{ joint: P; paw: P; color: string; front: boolean; outline: number }> = ({ joint, paw, color, front, outline }) => {
  const knee = add(mid(joint, paw), { x: front ? -7 : 9, y: 0 });
  const foot = add(paw, { x: 0, y: -13 });
  const d = closedSmooth(tube([joint, knee, foot], [25, 21, 18], 5));
  const pawD = ellD(paw.x + 9, paw.y - 11, 25, 13);
  return (
    <g>
      <path d={d} fill="none" stroke={INK} strokeWidth={outline * 2} strokeLinejoin="round" />
      <path d={pawD} fill="none" stroke={INK} strokeWidth={outline * 2} />
      <path d={d} fill={color} />
      <path d={d} fill="url(#hatch)" opacity={0.8} />
      <path d={pawD} fill={DARK} />
      <path d={`M ${paw.x + 16} ${paw.y - 18} l 3 9 M ${paw.x + 25} ${paw.y - 16} l 2 8`} stroke={INK} strokeWidth={3} strokeLinecap="round" />
    </g>
  );
};

export const LoutreProfil: React.FC<{ p: ProfilPose }> = ({ p }) => {
  const a = deg(p.pitch);
  const g = p.gait;
  const c: P = { x: 0, y: -(SPINE_H + p.lift) };
  const half = (L * p.stretch) / 2;
  const H = add(c, rot({ x: -half, y: 0 }, a));
  const S = add(c, rot({ x: half, y: 0 }, a));
  const up = rot({ x: 0, y: -1 }, a);
  const spine = quadPts(H, add(mid(H, S), mul(up, 2 * p.arch)), S, 12);
  const radii = spine.map((_, i) => { const t = i / 11; return 78 + 9 * Math.sin(Math.PI * t) - 8 * t; });
  const body = closedSmooth(tube(spine, radii, 7));

  // articulations sous le corps
  const joint = (i: number, k: number) => add(spine[i], mul(normalAt(spine, i), radii[i] * k));
  const hipJ = joint(2, 0.45), shJ = joint(9, 0.45);
  const R = 31 * g, LIFT = 36 * g;
  const paw = (j: P, off: number, front: boolean): P => {
    const o = pawOffset(p.phase, off, R, LIFT);
    return { x: j.x + (front ? 8 : -6) + o.x, y: o.y };
  };

  // queue : chaîne de segments qui ondule avec retard
  const tailBase = add(H, rot({ x: -38, y: 14 }, a));
  const w = 2 * Math.PI * p.phase * g + p.t * 0.13 * (1 - g);
  const amp = deg(5 + 9 * g);
  const tailPts: P[] = [tailBase];
  let ang = Math.PI + 0.1 + a * 0.6;
  for (let i = 0; i < 8; i++) {
    ang += amp * Math.sin(w - i * 0.65) * 0.45 + 0.025;
    tailPts.push(add(tailPts[i], { x: 27 * Math.cos(ang), y: 27 * Math.sin(ang) }));
  }
  const tailD = closedSmooth(tube(tailPts, tailPts.map((_, i) => 40 - i * 3.5), 5));

  // tête
  const headPos = add(S, rot({ x: 54, y: -60 }, a));
  const headAng = p.pitch * 0.55 + p.headTilt;
  const eye = { x: 30 + p.eyeX, y: -16 };
  const ry = Math.max(2, 15 * p.blink);

  const OUT = 6;
  return (
    <g>
      {/* pattes du fond (plus sombres, légèrement décalées) */}
      <Leg joint={add(hipJ, { x: -12, y: -6 })} paw={paw(hipJ, 0.56, false)} color={FAR} front={false} outline={OUT - 1} />
      <Leg joint={add(shJ, { x: -12, y: -6 })} paw={paw(shJ, 0.31, true)} color={FAR} front outline={OUT - 1} />
      {/* queue */}
      <path d={tailD} fill={TAIL} stroke={INK} strokeWidth={OUT} strokeLinejoin="round" />
      <path d={tailD} fill="url(#hatch)" />
      {/* corps */}
      <path d={body} fill="none" stroke={INK} strokeWidth={OUT * 2} strokeLinejoin="round" />
      <path d={body} fill={BROWN} />
      <path d={body} fill="url(#hatch)" />
      <mask id="profilShade">
        <path d={body} fill="#fff" />
        <path d={body} fill="#000" transform="translate(-18 -34)" />
      </mask>
      <rect x={-600} y={-600} width={1200} height={700} fill="url(#crosshatch)" mask="url(#profilShade)" />
      {/* touffes de poils sur le dos */}
      {[0.35, 0.55, 0.72].map((t, i) => {
        const k = Math.round(t * 11), q = add(spine[k], mul(normalAt(spine, k), -radii[k] * 0.55));
        return <path key={i} d={`M ${q.x - 10} ${q.y} q 6 8 12 0`} stroke={INK} strokeOpacity={0.5} strokeWidth={4} fill="none" strokeLinecap="round" />;
      })}
      {/* pattes de devant (premier plan) */}
      <Leg joint={hipJ} paw={paw(hipJ, 0.5, false)} color={BROWN_D} front={false} outline={OUT} />
      <Leg joint={shJ} paw={paw(shJ, 0.25, true)} color={BROWN_D} front outline={OUT} />
      {/* tête */}
      <g transform={`translate(${headPos.x} ${headPos.y + p.headBob}) rotate(${headAng})`}>
        <path d={ellD(-40, -60, 19, 15)} fill="#8A5E3E" stroke={INK} strokeWidth={5} />
        {/* silhouette tête + museau : contours d'abord, aplats ensuite (union propre) */}
        <path d={ellD(0, 0, 80, 72)} fill="none" stroke={INK} strokeWidth={12} />
        <path d={ellD(72, 20, 42, 31)} fill="none" stroke={INK} strokeWidth={12} />
        <path d={ellD(0, 0, 80, 72)} fill={HEAD} />
        <path d={ellD(0, 0, 80, 72)} fill="url(#hatch)" opacity={0.8} />
        <path d={ellD(28, 14, 58, 50)} fill={MASK} />
        <path d={ellD(72, 20, 42, 31)} fill={PAD} />
        <path d={ellD(28, 14, 58, 50)} fill="url(#hatch)" opacity={0.5} />
        <mask id="headShadeP">
          <path d={ellD(0, 0, 80, 72)} fill="#fff" />
          <path d={ellD(-14, -26, 80, 72)} fill="#000" />
        </mask>
        <rect x={-100} y={-100} width={220} height={200} fill="url(#crosshatch)" mask="url(#headShadeP)" opacity={0.7} />
        <ellipse cx={44} cy={24} rx={17} ry={9} fill="#E58A7C" opacity={0.5} />
        <path d="M 110 6 C 112 -6 92 -10 90 2 C 89 12 104 16 110 6 Z" fill={INK} />
        <path d="M 106 26 C 100 38 86 42 74 37" stroke={INK} strokeWidth={5} fill="none" strokeLinecap="round" />
        <path d="M 84 26 C 110 20 130 16 152 14 M 86 32 C 110 32 132 34 154 38 M 84 38 C 104 44 122 52 140 60" stroke={INK} strokeOpacity={0.6} strokeWidth={3} fill="none" strokeLinecap="round" />
        {/* œil + sourcil */}
        {p.blink < 0.25 ? (
          <path d={`M ${eye.x - 12} ${eye.y + 2} Q ${eye.x} ${eye.y + 8} ${eye.x + 12} ${eye.y + 2}`} stroke={INK} strokeWidth={6} fill="none" strokeLinecap="round" />
        ) : (
          <g>
            <ellipse cx={30} cy={-16} rx={13} ry={ry} fill="#1E120C" />
            <ellipse cx={eye.x - 1} cy={eye.y - 6 * p.blink} rx={4.5} ry={4.5 * p.blink} fill="#fff" />
          </g>
        )}
        <path d="M 12 -46 Q 30 -56 48 -46" transform={`translate(0 ${p.browY}) rotate(${p.browA} 30 -50)`} stroke={INK} strokeWidth={7} fill="none" strokeLinecap="round" />
      </g>
    </g>
  );
};
