import React from 'react';
import { MARQUE, STYLE_PLAT } from './palette';
import { Expression, horsCadran, visagePixels } from './textures';
import { MotPixel } from './glyphes';

// Versions à plat de Dring, en pixels :
// — IconeDring : le pictogramme en couleurs (20 × 23), même silhouette que la 3D vue de face ;
// — TeteDring : la silhouette en deux tons (16 × 16), pour le filigrane ;
// — Logotype, Filigrane.

const GABARIT = [
  '.LLGG..........LLGG.',
  'GGGGGG..KKKK..GGGGGG',
  'GGGGGG..KKKK..GGGGGG',
  'gggggg...KK...gggggg',
  '....KK...KK...KK....',
  '....KKRRRRRRRRKK....',
  '....RRRRRRRRRRRR....',
  '...RRRRRRRRRRRRRR...',
  '...RRRRRRRRRRRRRR...',
  '..RRRRRRRRRRRRRRRR..',
  '..RRRRRRRRRRRRRRRR..',
  '..RRRRRRRRRRRRRRRR..',
  '..RRRRRRRRRRRRRRRR..',
  '..RRRRRRRRRRRRRRRR..',
  '..RRRRRRRRRRRRRRRR..',
  '..RRRRRRRRRRRRRRRR..',
  '..RRRRRRRRRRRRRRRR..',
  '...RRRRRRRRRRRRRR...',
  '...RRRRRRRRRRRRRR...',
  '....rrrrrrrrrrrr....',
  '......rrrrrrrr......',
  '....GGGG....GGGG....',
  '....gggg....gggg....',
];
export const ICONE_L = 20;
export const ICONE_H = GABARIT.length;

/** Grille du pictogramme en couleurs : une couleur par pixel (null = transparent). */
export function iconePixels(expr: Expression = 'neutre'): (string | null)[][] {
  const visage = visagePixels(STYLE_PLAT, expr);
  const C: Record<string, string> = {
    G: MARQUE.or, L: MARQUE.orClair, g: MARQUE.orSombre, R: MARQUE.rouge, r: MARQUE.rougeSombre, K: MARQUE.encre,
  };
  return GABARIT.map((row, y) =>
    [...row].map((ch, x) => {
      const vx = x - 4, vy = y - 7;
      if (vx >= 0 && vx < 12 && vy >= 0 && vy < 12 && !horsCadran(vx, vy)) return visage[vy][vx] ?? MARQUE.creme;
      return ch === '.' ? null : C[ch];
    }),
  );
}

const Pixels: React.FC<{ g: (string | null)[][]; px: number; style?: React.CSSProperties }> = ({ g, px, style }) => (
  <svg width={g[0].length * px} height={g.length * px} viewBox={`0 0 ${g[0].length} ${g.length}`} shapeRendering="crispEdges" style={{ display: 'block', flexShrink: 0, ...style }}>
    {g.flatMap((row, y) => row.map((c, x) => (c ? <rect key={`${x},${y}`} x={x} y={y} width={1.02} height={1.02} fill={c} /> : null)))}
  </svg>
);

export const IconeDring: React.FC<{ px: number; expression?: Expression; style?: React.CSSProperties }> = ({ px, expression = 'neutre', style }) => (
  <Pixels g={iconePixels(expression)} px={px} style={style} />
);

/**
 * Silhouette deux tons (16 × 16) pour le filigrane : corps rond, deux cloches écartées et détachées
 * du corps, petit marteau, deux pieds (c'est ce qui dit « réveil » et pas « ourson »),
 * yeux et bouche pleins. '#' et '+' = clair, 'K' = sombre.
 */
const TETE = [
  '.###...##...###.',
  '#####..##..#####',
  '.......##.......',
  '....########....',
  '..############..',
  '.##############.',
  '####+KK##+KK####', // '+' = reflet de l'œil (clair)
  '####KKK##KKK####',
  '####KKK##KKK####',
  '####KKK##KKK####',
  '################',
  '######K##K######',
  '.######KK######.',
  '..############..',
  '....########....',
  '...##......##...',
];
export const TETE_COTE = 16;

export const TeteDring: React.FC<{ px: number; clair?: string; sombre?: string; style?: React.CSSProperties }> = ({ px, clair = MARQUE.creme, sombre = MARQUE.encre, style }) => (
  <Pixels g={TETE.map((row) => [...row].map((ch) => (ch === '.' ? null : ch === 'K' ? sombre : clair)))} px={px} style={style} />
);

/** Le mot « DRiNG » seul : lettres pleines + une marche d'extrusion vers l'extérieur, sans contour. */
export const Mot: React.FC<{ px: number; clair?: boolean }> = ({ px, clair = false }) => (
  <MotPixel texte="DRiNG" px={px} espace={2} couleur={clair ? MARQUE.rouge : MARQUE.creme} accent={clair ? MARQUE.encre : MARQUE.or} contour={null} relief={clair ? MARQUE.encre : MARQUE.rouge} marches={1} />
);

/** Logotype horizontal : pictogramme + « DRiNG » (graphie réservée au logotype ; le point du i est une cloche). */
export const Logotype: React.FC<{ px: number; clair?: boolean; style?: React.CSSProperties }> = ({ px, clair = false, style }) => (
  <div style={{ display: 'flex', alignItems: 'flex-end', gap: px * 4, flexShrink: 0, ...style }}>
    <IconeDring px={px} />
    <div style={{ paddingBottom: px * 2, flexShrink: 0 }}>
      <Mot px={px * 2} clair={clair} />
    </div>
  </div>
);

/** Positions sûres du filigrane dans une vidéo 1080 × 1920 (hors des icônes des applis et des sous-titres). */
export const POSITIONS_FILIGRANE: React.CSSProperties[] = [
  { left: 366, top: 124 }, // collé à la pastille de série : une seule signature, impossible à rogner sans abîmer l'image
  { right: 150, top: 264 }, // variante à alterner d'un chapitre à l'autre (gêne le recadrage des reposteurs)
];

/**
 * Filigrane anti-repost : la tête de Dring en deux tons + l'identifiant, sur une plaque sombre aux
 * coins en marches (comme la pastille de série). Lisible sur ciel clair comme sur scène de nuit.
 * `px` = taille d'un pixel du dessin (4 → tête de 64 px, lettres de 28 px sur une vidéo 1080 × 1920).
 */
export const Filigrane: React.FC<{ px?: number; identifiant?: string; plaque?: number; style?: React.CSSProperties }> = ({ px = 4, identifiant = MARQUE.identifiant, plaque = 0.5, style }) => {
  const m = px; // marche des coins
  const coins = `polygon(${m}px 0, calc(100% - ${m}px) 0, calc(100% - ${m}px) ${m}px, 100% ${m}px, 100% calc(100% - ${m}px), calc(100% - ${m}px) calc(100% - ${m}px), calc(100% - ${m}px) 100%, ${m}px 100%, ${m}px calc(100% - ${m}px), 0 calc(100% - ${m}px), 0 ${m}px, ${m}px ${m}px)`;
  return (
    <div style={{ position: 'relative', display: 'flex', alignItems: 'center', gap: px * 3, padding: `${px * 2}px ${px * 3.5}px ${px * 2}px ${px * 3}px`, flexShrink: 0, ...style }}>
      <div style={{ position: 'absolute', inset: 0, background: MARQUE.encre, opacity: plaque, clipPath: coins }} />
      <TeteDring px={px} style={{ position: 'relative', opacity: 0.92 }} />
      <div style={{ position: 'relative', opacity: 0.92, filter: `drop-shadow(${px / 4}px ${px / 4}px 0 rgba(26,18,12,0.4))` }}>
        <MotPixel texte={identifiant.toUpperCase()} px={px} couleur={MARQUE.creme} accent={MARQUE.creme} contour={null} relief={null} marches={0} />
      </div>
    </div>
  );
};
