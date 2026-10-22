import React, { createContext, useContext, useId } from 'react';
import { random, useCurrentFrame } from 'remotion';

// ============================================================================
// MOTEUR DE STYLE PARTAGÉ — une forme est décrite UNE fois, le style change son rendu.
// Styles : flat (aplats nets) · crayon (crayon + hachures, traits qui tremblent)
//          papier (papier découpé, fibres, ombre portée) · aquarelle (lavis aux bords qui bavent)
// ============================================================================

export type StyleId = 'flat' | 'crayon' | 'papier' | 'aquarelle';
export const STYLE_IDS: StyleId[] = ['flat', 'crayon', 'papier', 'aquarelle'];

const Ctx = createContext<StyleId>('flat');
export const StyleProvider: React.FC<{ style: StyleId; children: React.ReactNode }> = ({ style, children }) => (
  <Ctx.Provider value={style}>{children}</Ctx.Provider>
);
export const useStyle = () => useContext(Ctx);

/** Identifiant SVG unique et sûr (useId donne des « : » interdits dans url(#…)). */
export const useSvgId = (prefix: string) => prefix + useId().replace(/[^a-zA-Z0-9]/g, '');

// ---------------------------------------------------------------- couleurs
const hex2rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const rgb2hex = (c: number[]) => '#' + c.map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('');
export const mix = (a: string, b: string, t: number) => { const A = hex2rgb(a), B = hex2rgb(b); return rgb2hex(A.map((v, i) => v + (B[i] - v) * t)); };
export const darken = (c: string, k: number) => mix(c, '#000000', k);
export const lighten = (c: string, k: number) => mix(c, '#ffffff', k);
/** Luminance 0…1 d'une couleur. */
export const lum = (c: string) => { const [r, g, b] = hex2rgb(c); return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255; };
/** Couleur apparente d'un lavis d'aquarelle (pour accorder un détail net avec une forme lavée). */
export const washColor = (c: string) => mix('#FBF8F1', lighten(c, 0.08), 0.86);

/** Palette commune (mêmes teintes dans tous les styles, chaque style les interprète). */
export const PAL = {
  capi: '#B5804F', capiBelly: '#CFA57A', capiDark: '#6E4A2E', nose: '#3B2A22',
  grass: '#6FAE4E', grassDark: '#3F7A34', sky: '#BFE3EE', sun: '#F6C445', pink: '#EE8E8A',
  bact: '#9AD0C2', poopHard: '#8A7A6A', poopSoft: '#7A9A4A', rabbit: '#D9D2C8', white: '#FFFFFF', red: '#D9483B',
};

export const THEME: Record<StyleId, { paper: string; ink: string; font: string; capBg: string; capInk: string }> = {
  flat: { paper: '#F6EEDF', ink: '#2E2A33', font: '"Arial Black", "Segoe UI Black", sans-serif', capBg: '#FFFFFF', capInk: '#2E2A33' },
  crayon: { paper: '#F1ECE2', ink: '#2A221D', font: '"Ink Free", "Segoe Print", cursive', capBg: 'transparent', capInk: '#2A221D' },
  papier: { paper: '#D5BE98', ink: '#33281D', font: 'Bahnschrift, "Arial Narrow", sans-serif', capBg: '#FBF7EE', capInk: '#2B2118' },
  aquarelle: { paper: '#FBF8F1', ink: '#34405A', font: '"Segoe Print", Georgia, serif', capBg: 'transparent', capInk: '#34405A' },
};

// ---------------------------------------------------------------- définitions SVG (une fois par image)
const HATCH = Array.from({ length: 70 }, (_, i) => ({
  x: random(`hx${i}`) * 160, w: 0.8 + random(`hw${i}`) * 1.8, o: 0.05 + random(`ho${i}`) * 0.14,
  dark: random(`hd${i}`) > 0.28, tilt: (random(`ht${i}`) - 0.5) * 6,
}));

export const StyleDefs: React.FC<{ zoom?: number }> = ({ zoom = 1 }) => {
  const s = useStyle();
  const f = useCurrentFrame();
  const boil = Math.floor(f / 3);
  const z = Math.max(0.2, zoom); // les paramètres de filtre sont en unités du dessin : on divise par le zoom
  return (
    <defs>
      {/* crayon : hachures + tremblement des traits */}
      <pattern id="k-hatch" width="160" height="160" patternUnits="userSpaceOnUse" patternTransform={`scale(${1 / z}) rotate(-32)`}>
        {HATCH.map((l, i) => (
          <line key={i} x1={l.x} y1={-10} x2={l.x + l.tilt} y2={170} stroke={l.dark ? '#000' : '#fff'} strokeOpacity={l.o} strokeWidth={l.w} strokeLinecap="round" />
        ))}
      </pattern>
      <pattern id="k-cross" width="90" height="90" patternUnits="userSpaceOnUse" patternTransform={`scale(${1 / z}) rotate(40)`}>
        {HATCH.slice(0, 30).map((l, i) => (
          <line key={i} x1={l.x * 0.56} y1={-5} x2={l.x * 0.56 + l.tilt} y2={95} stroke="#000" strokeOpacity={0.16 + l.o} strokeWidth={l.w + 0.4} strokeLinecap="round" />
        ))}
      </pattern>
      <filter id="k-boil" x="-5%" y="-5%" width="110%" height="110%">
        <feTurbulence type="fractalNoise" baseFrequency="0.02" numOctaves="2" seed={s === 'crayon' ? boil : 1} result="n" />
        <feDisplacementMap in="SourceGraphic" in2="n" scale={s === 'crayon' ? 6 : 0} xChannelSelector="R" yChannelSelector="G" />
      </filter>
      {/* papier : bord découpé irrégulier (fixe) + ombre portée */}
      <filter id="k-cut" x="-8%" y="-8%" width="116%" height="116%">
        <feTurbulence type="fractalNoise" baseFrequency={0.045 * z} numOctaves="2" seed="5" result="n" />
        <feDisplacementMap in="SourceGraphic" in2="n" scale={5 / z} xChannelSelector="R" yChannelSelector="G" result="cut" />
        <feGaussianBlur in="cut" stdDeviation={5 / z} result="b" />
        <feOffset in="b" dx={7 / z} dy={10 / z} result="o" />
        <feColorMatrix in="o" type="matrix" values="0 0 0 0 0.12  0 0 0 0 0.08  0 0 0 0 0.04  0 0 0 0.42 0" result="sh" />
        <feMerge><feMergeNode in="sh" /><feMergeNode in="cut" /></feMerge>
      </filter>
      <filter id="k-drop" x="-20%" y="-20%" width="140%" height="140%">
        <feDropShadow dx={3 / z} dy={5 / z} stdDeviation={2.5 / z} floodColor="#1E140A" floodOpacity="0.35" />
      </filter>
      <filter id="k-soft" x="-20%" y="-20%" width="140%" height="140%">
        <feGaussianBlur stdDeviation={0.7 / z} />
      </filter>
      {/* texture de fibres (papier) : grain en motif réutilisable */}
      <pattern id="k-fiber" width="300" height="300" patternUnits="userSpaceOnUse" patternTransform={`scale(${1 / z})`}>
        <rect width="300" height="300" filter="url(#k-fiberNoise)" />
      </pattern>
      <filter id="k-fiberNoise" x="0" y="0" width="100%" height="100%">
        <feTurbulence type="fractalNoise" baseFrequency="0.75 0.25" numOctaves="3" seed="11" stitchTiles="stitch" />
        <feColorMatrix type="matrix" values="0 0 0 0 0.25  0 0 0 0 0.2  0 0 0 0 0.12  0 0 0 1.4 -0.62" />
      </filter>
      {/* aquarelle : bords qui bavent + granulation */}
      <filter id="k-bleed" x="-10%" y="-10%" width="120%" height="120%">
        <feTurbulence type="fractalNoise" baseFrequency={0.018 * z} numOctaves="3" seed="3" result="n" />
        <feDisplacementMap in="SourceGraphic" in2="n" scale={16 / z} xChannelSelector="R" yChannelSelector="G" result="d" />
        <feGaussianBlur in="d" stdDeviation={1.3 / z} />
      </filter>
      <filter id="k-edge" x="-10%" y="-10%" width="120%" height="120%">
        <feTurbulence type="fractalNoise" baseFrequency={0.018 * z} numOctaves="3" seed="3" result="n" />
        <feDisplacementMap in="SourceGraphic" in2="n" scale={16 / z} xChannelSelector="R" yChannelSelector="G" result="d" />
        <feGaussianBlur in="d" stdDeviation={2.4 / z} />
      </filter>
      <pattern id="k-gran" width="260" height="260" patternUnits="userSpaceOnUse" patternTransform={`scale(${1 / z})`}>
        <rect width="260" height="260" filter="url(#k-granNoise)" />
      </pattern>
      <filter id="k-granNoise" x="0" y="0" width="100%" height="100%">
        <feTurbulence type="fractalNoise" baseFrequency="0.5" numOctaves="2" seed="21" stitchTiles="stitch" />
        <feColorMatrix type="matrix" values="0 0 0 0 0.2  0 0 0 0 0.18  0 0 0 0 0.3  0 0 0 1.6 -0.75" />
      </filter>
      {/* versions à l'échelle de l'écran pour le fond (qui n'est pas zoomé par la caméra) */}
      <filter id="k-cut-s" x="-8%" y="-8%" width="116%" height="116%">
        <feTurbulence type="fractalNoise" baseFrequency="0.045" numOctaves="2" seed="5" result="n" />
        <feDisplacementMap in="SourceGraphic" in2="n" scale="5" xChannelSelector="R" yChannelSelector="G" result="cut" />
        <feGaussianBlur in="cut" stdDeviation="5" result="b" />
        <feOffset in="b" dx="7" dy="10" result="o" />
        <feColorMatrix in="o" type="matrix" values="0 0 0 0 0.12  0 0 0 0 0.08  0 0 0 0 0.04  0 0 0 0.42 0" result="sh" />
        <feMerge><feMergeNode in="sh" /><feMergeNode in="cut" /></feMerge>
      </filter>
      <filter id="k-edge-s" x="-10%" y="-10%" width="120%" height="120%">
        <feTurbulence type="fractalNoise" baseFrequency="0.018" numOctaves="3" seed="3" result="n" />
        <feDisplacementMap in="SourceGraphic" in2="n" scale="16" xChannelSelector="R" yChannelSelector="G" result="d" />
        <feGaussianBlur in="d" stdDeviation="2.4" />
      </filter>
      <pattern id="k-fiber-s" width="300" height="300" patternUnits="userSpaceOnUse">
        <rect width="300" height="300" filter="url(#k-fiberNoise)" />
      </pattern>
      {/* grain du support (fond) */}
      <filter id="k-grain" x="0" y="0" width="100%" height="100%">
        <feTurbulence type="fractalNoise" baseFrequency="0.8" numOctaves="3" seed="7" stitchTiles="stitch" />
        <feColorMatrix type="saturate" values="0" />
      </filter>
    </defs>
  );
};

// ---------------------------------------------------------------- primitives
export type FillProps = {
  d: string;
  color: string;
  /** ombre propre : décalage du « trou » de lumière (lumière en haut à gauche). null = pas d'ombre. */
  shade?: [number, number] | null;
  outline?: boolean;
  opacity?: number;
  /** petit détail (œil, narine, reflet…) : rendu plus net, sans hachures ni bavure */
  detail?: boolean;
};

/** Forme pleine, rendue selon le style courant. */
export const Fill: React.FC<FillProps> = ({ d, color, shade = [-26, -22], outline = true, opacity = 1, detail = false }) => {
  const s = useStyle();
  const id = useSvgId('m');
  const shadeMask = shade && (
    <mask id={id}>
      <path d={d} fill="#fff" />
      <path d={d} fill="#000" transform={`translate(${shade[0]} ${shade[1]})`} />
    </mask>
  );
  if (s === 'flat') {
    return (
      <g opacity={opacity}>
        <path d={d} fill={color} />
        {shade && <>{shadeMask}<rect x={-3000} y={-3000} width={6000} height={6000} fill={darken(color, 0.13)} mask={`url(#${id})`} /></>}
        {outline && <path d={d} fill="none" stroke={darken(color, 0.42)} strokeWidth={5} strokeLinejoin="round" />}
      </g>
    );
  }
  if (s === 'crayon') {
    return (
      <g opacity={opacity}>
        <path d={d} fill={detail ? color : lighten(color, 0.12)} />
        {!detail && <path d={d} fill="url(#k-hatch)" />}
        {shade && <>{shadeMask}<rect x={-3000} y={-3000} width={6000} height={6000} fill="url(#k-cross)" mask={`url(#${id})`} /></>}
        {outline && <path d={d} fill="none" stroke={THEME.crayon.ink} strokeWidth={5.5} strokeLinejoin="round" strokeLinecap="round" />}
      </g>
    );
  }
  if (s === 'papier') {
    return (
      <g opacity={opacity} filter={detail ? 'url(#k-drop)' : 'url(#k-cut)'}>
        <path d={d} fill={color} />
        <path d={d} fill="url(#k-fiber)" opacity={0.5} />
        {shade && <>{shadeMask}<rect x={-3000} y={-3000} width={6000} height={6000} fill={darken(color, 0.1)} mask={`url(#${id})`} /></>}
      </g>
    );
  }
  // aquarelle : lavis transparent, bords foncés qui bavent, granulation
  if (detail)
    return <path d={d} fill={color} opacity={0.92 * opacity} filter="url(#k-soft)" />;
  return (
    <g opacity={opacity}>
      <g filter="url(#k-bleed)">
        <path d={d} fill={THEME.aquarelle.paper} />
        <path d={d} fill={lighten(color, 0.08)} fillOpacity={0.86} />
        <path d={d} fill="url(#k-gran)" opacity={0.55} />
        {shade && <>{shadeMask}<rect x={-3000} y={-3000} width={6000} height={6000} fill={darken(color, 0.22)} fillOpacity={0.45} mask={`url(#${id})`} /></>}
      </g>
      <path d={d} fill="none" stroke={darken(color, 0.28)} strokeOpacity={0.5} strokeWidth={6} filter="url(#k-edge)" />
    </g>
  );
};

/** Trait (lignes, flèches, bouche, moustaches…). */
export const Stroke: React.FC<{ d: string; color?: string; width?: number; opacity?: number; dash?: number }> = ({ d, color, width = 6, opacity = 1, dash }) => {
  const s = useStyle();
  const c = color ?? THEME[s].ink;
  const dashProps = dash !== undefined ? { pathLength: 1, strokeDasharray: 1, strokeDashoffset: 1 - dash } : {};
  if (s === 'aquarelle')
    return <path d={d} fill="none" stroke={c} strokeOpacity={0.8 * opacity} strokeWidth={width * 1.1} strokeLinecap="round" strokeLinejoin="round" filter="url(#k-bleed)" {...dashProps} />;
  if (s === 'papier')
    return <path d={d} fill="none" stroke={c} strokeOpacity={opacity} strokeWidth={width * 1.15} strokeLinecap="round" strokeLinejoin="round" filter="url(#k-cut)" {...dashProps} />;
  return <path d={d} fill="none" stroke={c} strokeOpacity={opacity} strokeWidth={s === 'crayon' ? width * 1.05 : width} strokeLinecap="round" strokeLinejoin="round" {...dashProps} />;
};

/** Ellipse en chemin (pour Fill). */
export const ell = (cx: number, cy: number, rx: number, ry: number) =>
  `M ${cx - rx} ${cy} C ${cx - rx} ${cy - ry * 0.552} ${cx - rx * 0.552} ${cy - ry} ${cx} ${cy - ry} C ${cx + rx * 0.552} ${cy - ry} ${cx + rx} ${cy - ry * 0.552} ${cx + rx} ${cy} C ${cx + rx} ${cy + ry * 0.552} ${cx + rx * 0.552} ${cy + ry} ${cx} ${cy + ry} C ${cx - rx * 0.552} ${cy + ry} ${cx - rx} ${cy + ry * 0.552} ${cx - rx} ${cy} Z`;

/** Rectangle arrondi en chemin. */
export const rrect = (x: number, y: number, w: number, h: number, r: number) => {
  r = Math.min(r, w / 2, h / 2);
  return `M ${x + r} ${y} L ${x + w - r} ${y} Q ${x + w} ${y} ${x + w} ${y + r} L ${x + w} ${y + h - r} Q ${x + w} ${y + h} ${x + w - r} ${y + h} L ${x + r} ${y + h} Q ${x} ${y + h} ${x} ${y + h - r} L ${x} ${y + r} Q ${x} ${y} ${x + r} ${y} Z`;
};

/** Sol / colline : bande de terrain à partir de y (légèrement bombée). */
export const Ground: React.FC<{ y: number; color?: string; bulge?: number }> = ({ y, color = '#9CCB7A', bulge = 40 }) => (
  <Fill d={`M -60 ${y + 20} Q 540 ${y - bulge} 1140 ${y + 20} L 1140 2000 L -60 2000 Z`} color={color} shade={null} outline={false} />
);

// ---------------------------------------------------------------- fond + calques de l'image
/** Fond d'une scène : couleur d'ambiance `tint` interprétée par le style. */
export const Backdrop: React.FC<{ tint?: string }> = ({ tint }) => {
  const s = useStyle();
  const T = THEME[s];
  const specks = s === 'crayon' || s === 'papier';
  return (
    <g>
      <rect width={1080} height={1920} fill={T.paper} />
      {tint && s === 'flat' && <rect width={1080} height={1920} fill={tint} />}
      {tint && s === 'crayon' && <rect width={1080} height={1920} fill={tint} opacity={lum(tint) < 0.4 ? 0.88 : 0.35} />}
      {tint && s === 'papier' && <rect x={40} y={40} width={1000} height={1840} fill={tint} filter="url(#k-cut-s)" />}
      {tint && s === 'aquarelle' && <rect x={60} y={80} width={960} height={1760} fill={tint} fillOpacity={0.55} filter="url(#k-edge-s)" />}
      {s === 'papier' && <rect width={1080} height={1920} fill="url(#k-fiber-s)" opacity={0.6} />}
      {specks && Array.from({ length: 160 }, (_, i) => (
        <circle key={i} cx={random(`bx${i}`) * 1080} cy={random(`by${i}`) * 1920} r={0.6 + random(`br${i}`) ** 3 * 2} fill="#5f574c" opacity={0.1 + random(`bo${i}`) * 0.3} />
      ))}
    </g>
  );
};

/** Calque de dessin : applique le tremblement des traits (crayon) à tout ce qu'il contient. */
export const Ink: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const s = useStyle();
  return s === 'crayon' ? <g filter="url(#k-boil)">{children}</g> : <g>{children}</g>;
};

/** Grain par-dessus toute l'image (selon le style). */
export const Grain: React.FC = () => {
  const s = useStyle();
  if (s === 'flat') return null;
  const o = s === 'crayon' ? 0.3 : s === 'aquarelle' ? 0.22 : 0.18;
  return (
    <g style={{ pointerEvents: 'none' }}>
      <rect width={1080} height={1920} filter="url(#k-grain)" opacity={o} style={{ mixBlendMode: s === 'aquarelle' ? 'multiply' : 'overlay' }} />
    </g>
  );
};

/** Image complète d'un plan : <svg> 1080×1920 avec défs, fond, calque d'encre, grain. */
/** `zoom` = zoom de caméra appliqué par le chapitre au dessin (pour garder les textures/bavures à taille constante). */
export const Frame: React.FC<{ tint?: string; zoom?: number; children: React.ReactNode; overlay?: React.ReactNode }> = ({ tint, zoom = 1, children, overlay }) => (
  <svg viewBox="0 0 1080 1920" width={1080} height={1920} style={{ position: 'absolute', inset: 0 }}>
    <StyleDefs zoom={zoom} />
    <Backdrop tint={tint} />
    <Ink>{children}</Ink>
    {overlay}
    <Grain />
  </svg>
);
