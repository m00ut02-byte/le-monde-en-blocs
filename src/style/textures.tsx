import { random } from 'remotion';

// Style « dessiné à la main sur papier » : à réutiliser dans toutes les vidéos.
export const PAPER = '#ECE9E3';
export const INK = '#2A221D';

// Hachures au crayon : traits diagonaux irréguliers, clairs et foncés
const hatchLines = (seed: string, count: number, size: number) =>
  Array.from({ length: count }, (_, i) => {
    const x = random(`${seed}x${i}`) * size;
    const dark = random(`${seed}d${i}`) > 0.25;
    return {
      x,
      w: 0.8 + random(`${seed}w${i}`) * 1.8,
      o: dark ? 0.04 + random(`${seed}o${i}`) * 0.12 : 0.04 + random(`${seed}o${i}`) * 0.08,
      c: dark ? '#000' : '#fff',
      y0: -20 + random(`${seed}a${i}`) * 30,
      y1: size + 20 - random(`${seed}b${i}`) * 30,
      tilt: (random(`${seed}t${i}`) - 0.5) * 6,
    };
  });

const HATCH = hatchLines('hatch', 95, 180);
const CROSS = hatchLines('cross', 48, 120);

// Taches de papier (petits points sombres)
const SPECKS = Array.from({ length: 420 }, (_, i) => ({
  x: random(`sx${i}`) * 1080,
  y: random(`sy${i}`) * 1920,
  r: 0.5 + random(`sr${i}`) ** 3 * 2.2,
  o: 0.12 + random(`so${i}`) * 0.4,
}));
const FIBERS = Array.from({ length: 40 }, (_, i) => {
  const x = random(`fx${i}`) * 1080, y = random(`fy${i}`) * 1920, a = random(`fa${i}`) * Math.PI * 2, l = 8 + random(`fl${i}`) * 18;
  return `M ${x} ${y} q ${Math.cos(a) * l * 0.5 + 4} ${Math.sin(a) * l * 0.5 - 3} ${Math.cos(a) * l} ${Math.sin(a) * l}`;
});

/** Définitions SVG partagées. `boilSeed` change toutes les quelques images → traits qui « vibrent ». */
export const TextureDefs: React.FC<{ boilSeed: number }> = ({ boilSeed }) => (
  <defs>
    <pattern id="hatch" width="180" height="180" patternUnits="userSpaceOnUse" patternTransform="rotate(-32)">
      {HATCH.map((l, i) => (
        <line key={i} x1={l.x} y1={l.y0} x2={l.x + l.tilt} y2={l.y1} stroke={l.c} strokeOpacity={l.o} strokeWidth={l.w} strokeLinecap="round" />
      ))}
    </pattern>
    <pattern id="crosshatch" width="120" height="120" patternUnits="userSpaceOnUse" patternTransform="rotate(38)">
      {CROSS.map((l, i) => (
        <line key={i} x1={l.x} y1={l.y0} x2={l.x + l.tilt} y2={l.y1} stroke="#000" strokeOpacity={0.12 + l.o} strokeWidth={l.w + 0.5} strokeLinecap="round" />
      ))}
    </pattern>
    {/* tremblement des traits (line boil) */}
    <filter id="boil" x="-10%" y="-10%" width="120%" height="120%">
      <feTurbulence type="fractalNoise" baseFrequency="0.022" numOctaves="2" seed={boilSeed} result="n" />
      <feDisplacementMap in="SourceGraphic" in2="n" scale="7" xChannelSelector="R" yChannelSelector="G" />
    </filter>
    {/* grain fin du papier */}
    <filter id="grain" x="0" y="0" width="100%" height="100%">
      <feTurbulence type="fractalNoise" baseFrequency="0.8" numOctaves="3" seed="7" stitchTiles="stitch" />
      <feColorMatrix type="saturate" values="0" />
    </filter>
    {/* marbrure large du papier */}
    <filter id="mottle" x="0" y="0" width="100%" height="100%">
      <feTurbulence type="fractalNoise" baseFrequency="0.005 0.008" numOctaves="3" seed="2" />
      <feColorMatrix type="saturate" values="0" />
    </filter>
    <radialGradient id="vignette" cx="50%" cy="48%" r="75%">
      <stop offset="60%" stopColor="#000" stopOpacity="0" />
      <stop offset="100%" stopColor="#3a2e22" stopOpacity="0.18" />
    </radialGradient>
  </defs>
);

/** Fond papier : couleur + marbrure + taches + fibres */
export const Paper: React.FC = () => (
  <g>
    <rect width="1080" height="1920" fill={PAPER} />
    <rect width="1080" height="1920" filter="url(#mottle)" opacity="0.10" style={{ mixBlendMode: 'multiply' }} />
    {SPECKS.map((s, i) => (
      <circle key={i} cx={s.x} cy={s.y} r={s.r} fill="#5f574c" opacity={s.o} />
    ))}
    {FIBERS.map((d, i) => (
      <path key={i} d={d} stroke="#7c7366" strokeWidth="1" fill="none" opacity="0.18" />
    ))}
  </g>
);

/** Grain posé par-dessus TOUT (le dessin a l'air imprimé sur le papier) */
export const GrainOverlay: React.FC = () => (
  <g style={{ pointerEvents: 'none' }}>
    <rect width="1080" height="1920" filter="url(#grain)" opacity="0.32" style={{ mixBlendMode: 'overlay' }} />
    <rect width="1080" height="1920" fill="url(#vignette)" />
  </g>
);

/** Une forme « au crayon » : aplat + hachures + contour à l'encre */
export const Inked: React.FC<{ d: string; fill: string; stroke?: number; hatch?: number }> = ({ d, fill, stroke = 6, hatch = 1 }) => (
  <g>
    <path d={d} fill={fill} />
    {hatch > 0 && <path d={d} fill="url(#hatch)" opacity={hatch} />}
    {stroke > 0 && <path d={d} fill="none" stroke={INK} strokeWidth={stroke} strokeLinejoin="round" strokeLinecap="round" />}
  </g>
);

/** Ombre propre hachurée : la forme moins elle-même décalée vers le haut-gauche (lumière en haut à gauche) */
export const Shade: React.FC<{ id: string; d: string; dx?: number; dy?: number; opacity?: number }> = ({ id, d, dx = -46, dy = -30, opacity = 0.9 }) => (
  <g>
    <mask id={id}>
      <path d={d} fill="#fff" />
      <path d={d} fill="#000" transform={`translate(${dx} ${dy})`} />
    </mask>
    <rect x="-200" y="-200" width="1600" height="2400" fill="url(#crosshatch)" mask={`url(#${id})`} opacity={opacity} />
  </g>
);

// Symétrie : moitié gauche (du haut-centre au bas-centre) → forme complète miroir autour de cx
export const sym = (cx: number, start: [number, number], segs: number[][]) => {
  let d = `M ${start[0]} ${start[1]} `;
  for (const s of segs) d += `C ${s.join(' ')} `;
  const pts = [start, ...segs.map((s) => [s[4], s[5]])];
  const m = (x: number) => 2 * cx - x;
  for (let k = segs.length - 1; k >= 0; k--) {
    const s = segs[k], f = pts[k];
    d += `C ${m(s[2])} ${s[3]} ${m(s[0])} ${s[1]} ${m(f[0])} ${f[1]} `;
  }
  return d + 'Z';
};
