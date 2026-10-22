import { random, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { INK } from '../style/textures';

// Petits effets dessinés à la main, réutilisables : poussière, vitesse, impact, étoiles.

/** Nuage de poussière qui gonfle et s'efface (dir : -1 vers la gauche, 1 vers la droite, 0 les deux côtés). */
export const DustPuff: React.FC<{ x: number; y: number; t0: number; dir?: number; size?: number; seed?: string }> = ({ x, y, t0, dir = 0, size = 1, seed = 'd' }) => {
  const f = useCurrentFrame();
  const age = f - t0;
  if (age < 0 || age > 18) return null;
  const u = age / 18;
  const puffs = [0, 1, 2, 3].map((i) => {
    const side = dir === 0 ? (i % 2 ? 1 : -1) : dir;
    const spread = (20 + i * 16) * side * (0.4 + u * 1.2);
    return { cx: x + spread, cy: y - 8 - i * 4 - u * 22 * (0.6 + random(`${seed}${t0}${i}`) * 0.6), r: size * (9 + i * 3) * (0.5 + u * 1.1) };
  });
  return (
    <g opacity={1 - u * u}>
      {puffs.map((p, i) => (
        <g key={i}>
          <circle cx={p.cx} cy={p.cy} r={p.r} fill="#E4DFD5" stroke={INK} strokeOpacity={0.55} strokeWidth={3} />
          <circle cx={p.cx} cy={p.cy} r={p.r} fill="url(#hatch)" opacity={0.6} />
        </g>
      ))}
    </g>
  );
};

/** Traits de vitesse derrière un personnage. */
export const SpeedLines: React.FC<{ x: number; y: number; amount: number }> = ({ x, y, amount }) => {
  const f = useCurrentFrame();
  if (amount < 0.05) return null;
  return (
    <g opacity={amount} stroke={INK} strokeWidth={4} strokeLinecap="round">
      {[0, 1, 2].map((i) => {
        const j = random(`sl${Math.floor(f / 2)}${i}`);
        const l = 70 + j * 70;
        const yy = y + (i - 1) * 46 + (j - 0.5) * 10;
        const xx = x - 40 - i * 18 - j * 30;
        return <line key={i} x1={xx - l} y1={yy} x2={xx} y2={yy} opacity={0.5 + j * 0.4} />;
      })}
    </g>
  );
};

/** Petits traits d'impact qui jaillissent en étoile. */
export const ImpactLines: React.FC<{ x: number; y: number; t0: number; r?: number; n?: number }> = ({ x, y, t0, r = 90, n = 7 }) => {
  const f = useCurrentFrame();
  const age = f - t0;
  if (age < 0 || age > 9) return null;
  const u = age / 9;
  return (
    <g stroke={INK} strokeWidth={5} strokeLinecap="round" opacity={1 - u}>
      {Array.from({ length: n }, (_, i) => {
        const a = -Math.PI / 2 + ((i - (n - 1) / 2) / n) * Math.PI * 1.3;
        const r0 = r * (0.6 + u * 0.6), r1 = r0 + 34 * (1 - u * 0.6);
        return <line key={i} x1={x + Math.cos(a) * r0} y1={y + Math.sin(a) * r0} x2={x + Math.cos(a) * r1} y2={y + Math.sin(a) * r1} />;
      })}
    </g>
  );
};

/** Étoile jaune qui apparaît avec un ressort. */
export const Sparkle: React.FC<{ x: number; y: number; delay: number; size: number; life?: number }> = ({ x, y, delay, size, life }) => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const out = life ? spring({ frame: f - delay - life, fps, config: { damping: 14, stiffness: 200 } }) : 0;
  const s = spring({ frame: f - delay, fps, config: { damping: 9, stiffness: 160 } }) * (1 - out);
  if (s <= 0.001) return null;
  const r = size, k = r * 0.28;
  const d = `M 0 ${-r} C ${k} ${-k} ${k} ${-k} ${r} 0 C ${k} ${k} ${k} ${k} 0 ${r} C ${-k} ${k} ${-k} ${k} ${-r} 0 C ${-k} ${-k} ${-k} ${-k} 0 ${-r} Z`;
  const twinkle = 1 + 0.12 * Math.sin((f - delay) * 0.5);
  return (
    <g transform={`translate(${x} ${y}) rotate(${(f - delay) * 1.5}) scale(${s * twinkle})`}>
      <path d={d} fill="#F2C230" />
      <path d={d} fill="url(#hatch)" />
      <path d={d} fill="none" stroke={INK} strokeWidth={4} strokeLinejoin="round" />
    </g>
  );
};
