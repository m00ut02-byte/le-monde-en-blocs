import { spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { Fill, PAL, THEME, darken, ell, lighten, useStyle } from './style';

// Accessoires partagés entre chapitres (même rendu de style que Capi).

/** Brin d'herbe (feuille), base en (0,0), pointe vers le haut. */
export const Blade: React.FC<{ x: number; y: number; h?: number; w?: number; rot?: number; color?: string }> = ({ x, y, h = 160, w = 34, rot = 0, color = PAL.grass }) => (
  <g transform={`translate(${x} ${y}) rotate(${rot})`}>
    <Fill d={`M ${-w / 2} 0 Q ${-w * 0.7} ${-h * 0.55} ${w * 0.1} ${-h} Q ${w * 0.55} ${-h * 0.5} ${w / 2} 0 Z`} color={color} shade={[-8, -6]} />
  </g>
);

/** Touffe d'herbe. */
export const Tuft: React.FC<{ x: number; y: number; scale?: number }> = ({ x, y, scale = 1 }) => (
  <g transform={`translate(${x} ${y}) scale(${scale})`}>
    {[-26, -8, 10, 26].map((a, i) => (
      <Blade key={i} x={(i - 1.5) * 16} y={0} h={110 + (i % 2) * 40} w={26} rot={a} color={i % 2 ? PAL.grass : PAL.grassDark} />
    ))}
  </g>
);

/** Crotte « dure » (petite, sèche) ou « molle » (luisante, pleine de nutriments). */
export const Poop: React.FC<{ x: number; y: number; kind: 'dure' | 'molle'; scale?: number; shine?: number }> = ({ x, y, kind, scale = 1, shine = 1 }) => (
  <g transform={`translate(${x} ${y}) scale(${scale})`}>
    {kind === 'dure' ? (
      <Fill d={ell(0, -26, 44, 30)} color={PAL.poopHard} />
    ) : (
      <g>
        <Fill d={ell(-26, -30, 30, 28)} color={PAL.poopSoft} />
        <Fill d={ell(22, -30, 30, 28)} color={PAL.poopSoft} />
        <Fill d={ell(-2, -60, 30, 26)} color={lighten(PAL.poopSoft, 0.06)} />
        <Fill d={ell(-14, -70, 9, 6)} color={PAL.white} shade={null} outline={false} opacity={0.8 * shine} detail />
        <Fill d={ell(-36, -40, 7, 5)} color={PAL.white} shade={null} outline={false} opacity={0.7 * shine} detail />
      </g>
    )}
  </g>
);

/** Étoile scintillante (apparaît avec un ressort à `delay`, image locale). */
export const Sparkle: React.FC<{ x: number; y: number; size?: number; delay?: number; color?: string }> = ({ x, y, size = 40, delay = 0, color = PAL.sun }) => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const k = f < delay ? 0 : spring({ frame: f - delay, fps, config: { damping: 9, stiffness: 170 } });
  if (k <= 0.001) return null;
  const r = size, q = r * 0.28;
  const d = `M 0 ${-r} C ${q} ${-q} ${q} ${-q} ${r} 0 C ${q} ${q} ${q} ${q} 0 ${r} C ${-q} ${q} ${-q} ${q} ${-r} 0 C ${-q} ${-q} ${-q} ${-q} 0 ${-r} Z`;
  return (
    <g transform={`translate(${x} ${y}) rotate(${(f - delay) * 1.6}) scale(${k * (1 + 0.1 * Math.sin((f - delay) * 0.5))})`}>
      <Fill d={d} color={color} shade={null} />
    </g>
  );
};

/** Sous-titre, rendu selon le style. `from`/`to` en images locales. */
export const Caption: React.FC<{ text: string; from: number; to: number; y?: number; size?: number; strong?: boolean }> = ({ text, from, to, y = 1430, size = 56, strong = false }) => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const s = useStyle();
  const T = THEME[s];
  if (f < from || f > to) return null;
  const pop = spring({ frame: f - from, fps, config: { damping: 12, stiffness: 220 } });
  const out = Math.min(1, (to - f) / 4);
  const fs = strong ? size * 1.45 : size;
  const base: React.CSSProperties = {
    position: 'absolute', left: 70, right: 70, top: y, display: 'flex', justifyContent: 'center',
    transform: `translateY(-50%) scale(${0.86 + 0.14 * pop})`, opacity: Math.min(pop * 1.4, out),
  };
  const txt: React.CSSProperties = { fontFamily: T.font, fontSize: fs, color: T.capInk, lineHeight: 1.15, textAlign: 'center', fontWeight: 700 };
  if (s === 'flat')
    return (
      <div style={base}>
        <div style={{ ...txt, background: T.capBg, borderRadius: 26, padding: '18px 30px', boxShadow: '0 6px 0 rgba(46,42,51,0.18)' }}>{text}</div>
      </div>
    );
  if (s === 'papier')
    return (
      <div style={base}>
        <div style={{
          ...txt, fontWeight: 800, fontStretch: 'condensed', letterSpacing: 0.5, background: T.capBg, padding: '20px 34px',
          clipPath: 'polygon(0% 6%, 4% 0%, 12% 5%, 22% 1%, 35% 6%, 48% 0%, 61% 5%, 74% 1%, 86% 6%, 96% 1%, 100% 8%, 99% 92%, 94% 100%, 82% 95%, 70% 100%, 57% 94%, 44% 100%, 31% 95%, 18% 100%, 7% 94%, 0% 98%)',
          filter: 'drop-shadow(6px 9px 6px rgba(40,25,10,0.35))', transform: 'rotate(-1.2deg)',
        }}>{text}</div>
      </div>
    );
  if (s === 'crayon')
    return (
      <div style={base}>
        <div style={{ ...txt, fontSize: fs * 1.12, textShadow: '0 0 1px rgba(0,0,0,0.3)', transform: 'rotate(-1.5deg)', padding: '14px 34px', borderRadius: 30, background: 'radial-gradient(closest-side, rgba(245,240,229,0.94) 70%, rgba(245,240,229,0))' }}>{text}</div>
      </div>
    );
  return (
    <div style={base}>
      <div style={{ ...txt, padding: '20px 40px', background: 'radial-gradient(closest-side, rgba(238,244,249,0.94) 65%, rgba(238,244,249,0))' }}>{text}</div>
    </div>
  );
};

/** Couleur d'encre/texte du style courant (utile pour des chiffres, des flèches…). */
export const useInk = () => THEME[useStyle()].ink;
export { darken, lighten };
