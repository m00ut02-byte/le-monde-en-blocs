import { Img, random, staticFile, useCurrentFrame } from 'remotion';

// Éléments « collage Vox » réutilisables : stickers, papier déchiré, scotch, feutre, étoiles.

/** Petit tremblement image par image (style stop-motion) : change toutes les `every` images. */
export const jitter = (f: number, seed: string, every = 3, px = 1.6, degMax = 0.45) => {
  const k = Math.floor(f / every);
  return {
    x: (random(`${seed}x${k}`) - 0.5) * 2 * px,
    y: (random(`${seed}y${k}`) - 0.5) * 2 * px,
    r: (random(`${seed}r${k}`) - 0.5) * 2 * degMax,
  };
};

/** Ombre papier : plus décollée quand `lift` monte (0 = posé, 1 = en l'air). */
export const paperShadow = (lift = 0) =>
  `drop-shadow(${3 + lift * 14}px ${5 + lift * 26}px ${2 + lift * 14}px rgba(40,28,15,${0.28 - lift * 0.08}))`;

/** Contour déchiré (polygone irrégulier) d'une bande de papier w×h. */
export function tornPath(w: number, h: number, seed: string, rough = 7, step = 14) {
  const pts: string[] = [];
  const n = (k: string) => (random(`${seed}${k}`) - 0.5) * 2 * rough;
  for (let x = 0; x <= w; x += step) pts.push(`${x},${Math.max(0, n(`t${x}`) + rough * 0.6)}`);
  for (let y = 0; y <= h; y += step) pts.push(`${w - Math.abs(n(`r${y}`)) * 0.5},${y}`);
  for (let x = w; x >= 0; x -= step) pts.push(`${x},${h - Math.max(0, n(`b${x}`) + rough * 0.6)}`);
  for (let y = h; y >= 0; y -= step) pts.push(`${Math.abs(n(`l${y}`)) * 0.5},${y}`);
  return `M ${pts.join(' L ')} Z`;
}

/** Bande de papier déchiré avec texture (paper.jpg teinté). */
export const TornPaper: React.FC<{ w: number; h: number; color: string; seed: string; children?: React.ReactNode }> = ({ w, h, color, seed, children }) => {
  const id = `tp-${seed}`;
  return (
    <div style={{ position: 'relative', width: w, height: h }}>
      <svg width={w} height={h} style={{ position: 'absolute', inset: 0, overflow: 'visible' }}>
        <defs>
          <clipPath id={id}>
            <path d={tornPath(w, h, seed)} />
          </clipPath>
        </defs>
        <g clipPath={`url(#${id})`}>
          <rect width={w} height={h} fill={color} />
          <image href={staticFile('vox/paper.jpg')} width={Math.max(w, h)} height={Math.max(w, h)} preserveAspectRatio="xMidYMid slice" style={{ mixBlendMode: 'multiply' }} opacity={0.9} />
        </g>
      </svg>
      <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>{children}</div>
    </div>
  );
};

/** Morceau de scotch crêpe (bords en dents de scie). */
export const Tape: React.FC<{ w?: number; h?: number; seed: string }> = ({ w = 170, h = 52, seed }) => {
  const z = (side: number) =>
    Array.from({ length: 7 }, (_, i) => {
      const y = (i / 6) * h;
      const x = side === 0 ? (i % 2 ? 5 : 0) + random(`${seed}a${i}`) * 3 : w - (i % 2 ? 5 : 0) - random(`${seed}b${i}`) * 3;
      return `${x},${y}`;
    });
  const left = z(0), right = z(1).reverse();
  return (
    <svg width={w} height={h} style={{ overflow: 'visible', filter: 'drop-shadow(1px 2px 1px rgba(0,0,0,0.15))' }}>
      <path d={`M ${left.join(' L ')} L ${right.join(' L ')} Z`} fill="#E9DDB8" opacity={0.86} />
      <path d={`M ${left.join(' L ')} L ${right.join(' L ')} Z`} fill="url(#tapeLines)" opacity={0.35} />
      <defs>
        <pattern id="tapeLines" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(80)">
          <line x1="0" y1="0" x2="0" y2="6" stroke="#B8A57A" strokeWidth="1" />
        </pattern>
      </defs>
    </svg>
  );
};

/** Trait de feutre qui se dessine (0 → 1). Deux passes légèrement décalées = vrai feutre. */
export const Marker: React.FC<{ d: string; progress: number; color?: string; width?: number; w: number; h: number }> = ({ d, progress, color = '#D63A25', width = 10, w, h }) => (
  <svg width={w} height={h} style={{ position: 'absolute', left: 0, top: 0, overflow: 'visible' }}>
    {[0, 1].map((k) => (
      <path key={k} d={d} fill="none" stroke={color} strokeWidth={width - k * 3} strokeLinecap="round" strokeLinejoin="round" opacity={0.88 - k * 0.25}
        pathLength={1} strokeDasharray={1} strokeDashoffset={1 - Math.min(1, Math.max(0, progress - k * 0.04))}
        transform={k ? 'translate(2 -2)' : undefined} />
    ))}
  </svg>
);

/** Cercle à main levée autour d'un point (dépasse un peu son point de départ, comme à la main). */
export function handCircle(cx: number, cy: number, rx: number, ry: number, seed: string) {
  const pts: string[] = [];
  const N = 40;
  for (let i = 0; i <= N + 6; i++) {
    const a = -Math.PI * 0.6 + (i / N) * Math.PI * 2;
    const wob = 1 + (random(`${seed}${i % N}`) - 0.5) * 0.06 + (i > N ? 0.08 : 0);
    pts.push(`${(cx + Math.cos(a) * rx * wob).toFixed(1)},${(cy + Math.sin(a) * ry * wob).toFixed(1)}`);
  }
  return `M ${pts.join(' L ')}`;
}

/** Étoile en papier jaune avec contour blanc. */
export const StarSticker: React.FC<{ size: number }> = ({ size }) => {
  const r = size / 2, k = r * 0.3;
  const d = `M ${r} 0 C ${r + k} ${r - k} ${r + k} ${r - k} ${2 * r} ${r} C ${r + k} ${r + k} ${r + k} ${r + k} ${r} ${2 * r} C ${r - k} ${r + k} ${r - k} ${r + k} 0 ${r} C ${r - k} ${r - k} ${r - k} ${r - k} ${r} 0 Z`;
  return (
    <svg width={size} height={size} style={{ overflow: 'visible', filter: paperShadow(0.2) }}>
      <path d={d} fill="#fff" stroke="#fff" strokeWidth={14} strokeLinejoin="round" />
      <path d={d} fill="#F2C230" />
      <path d={d} fill="#D9A21B" opacity={0.35} transform={`translate(${r * 0.15} ${r * 0.15}) scale(0.85)`} />
    </svg>
  );
};

/** Image PNG détourée (sticker). */
export const StickerImg: React.FC<{ src: string; w: number; style?: React.CSSProperties }> = ({ src, w, style }) => (
  <Img src={staticFile(src)} style={{ width: w, display: 'block', ...style }} />
);

export const useF = useCurrentFrame;
