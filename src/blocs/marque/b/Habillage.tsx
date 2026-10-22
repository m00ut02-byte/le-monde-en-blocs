import React from 'react';
import { PAL_B, Schema, SCHEMA_ENCRE } from './palette';
import { couleurTon, pixelsTexte } from './textures';
import { EtatVisage, MARGE_X, pixelsVisage, VH, VW } from './visage';

// Piste B — pièces 2D de la marque « Bloc-Notes » (SVG en pixels, nets à toutes les tailles) :
// texte en blocs (police maison), icône de Mémo (version simplifiée de la mascotte), logotype, filigrane.

type Rect = { x: number; y: number; c: string; w?: number; h?: number };

/** Dessine des pixels carrés avec contour épais et relief « en escalier » (comme les titres des vidéos). */
const Pixels: React.FC<{
  rects: Rect[];
  /** taille d'un pixel à l'écran */
  px: number;
  /** boîte de la grille (en pixels de grille) */
  gx: number;
  gy: number;
  gw: number;
  gh: number;
  /** épaisseur du contour, en pixels de grille (0 = aucun) */
  contour?: number;
  /** nombre de marches du relief (0 = aucun), une marche = `contour` */
  marches?: number;
  couleurContour?: string;
  couleurRelief?: string;
  style?: React.CSSProperties;
}> = ({ rects, px, gx, gy, gw, gh, contour = 0.5, marches = 0, couleurContour = PAL_B.encre, couleurRelief = PAL_B.marqueSombre, style }) => {
  const m = contour + marches * contour; // marge pour le contour et le relief
  const W = gw + 2 * m, H = gh + 2 * m;
  const fond: React.ReactNode[] = [];
  for (let k = marches; k >= 1; k--) {
    const col = k === marches ? couleurContour : couleurRelief;
    const d = k * contour;
    rects.forEach((r, i) => fond.push(<rect key={`r${k}:${i}`} x={r.x - contour + d} y={r.y - contour + d} width={(r.w ?? 1) + 2 * contour} height={(r.h ?? 1) + 2 * contour} fill={col} />));
  }
  if (contour > 0) rects.forEach((r, i) => fond.push(<rect key={`c${i}`} x={r.x - contour} y={r.y - contour} width={(r.w ?? 1) + 2 * contour} height={(r.h ?? 1) + 2 * contour} fill={couleurContour} />));
  return (
    <svg width={W * px} height={H * px} viewBox={`${gx - m} ${gy - m} ${W} ${H}`} shapeRendering="crispEdges" style={{ display: 'block', flexShrink: 0, ...style }}>
      {fond}
      {rects.map((r, i) => (
        <rect key={i} x={r.x} y={r.y} width={(r.w ?? 1) + 0.02} height={(r.h ?? 1) + 0.02} fill={r.c} />
      ))}
    </svg>
  );
};

/** Texte dans la police pixel maison. `couleur` peut dépendre de la lettre. */
export const TexteBlocs: React.FC<{
  texte: string;
  px: number;
  couleur?: string | ((car: string, i: number) => string);
  contour?: number;
  marches?: number;
  couleurContour?: string;
  couleurRelief?: string;
  /** dessine le tiret comme un petit crayon (gomme, corps jaune, bois) : réservé au grand logotype */
  tiretCrayon?: boolean;
  style?: React.CSSProperties;
}> = ({ texte, px, couleur = PAL_B.blanc, contour = 0.5, marches = 2, couleurContour, couleurRelief, tiretCrayon = false, style }) => {
  const { pts, largeur, parLettre } = pixelsTexte(texte);
  const rects: Rect[] = [];
  let haut = 0;
  for (const [x, y, i] of pts) {
    const car = parLettre[i].car;
    if (car === '-' && tiretCrayon) continue;
    haut = Math.min(haut, y);
    rects.push({ x, y, c: typeof couleur === 'string' ? couleur : couleur(car, i) });
  }
  if (tiretCrayon)
    parLettre.forEach((l) => {
      if (l.car !== '-') return;
      // petit crayon couché, 2 pixels d'épaisseur : gomme, corps, bois
      const tons = [PAL_B.gomme, PAL_B.accent, PAL_B.accent, '#E9C79A'];
      for (let k = 0; k < 4; k++) for (const y of [3, 4]) rects.push({ x: l.x + k, y, c: tons[k] });
    });
  return (
    <Pixels rects={rects} px={px} gx={0} gy={haut} gw={largeur} gh={7 - haut} contour={contour} marches={marches} couleurContour={couleurContour} couleurRelief={couleurRelief} style={style} />
  );
};

/** Grille de l'icône : 19 × 19 pixels (anneaux, reliure, page, pieds, crayon à droite). */
export const ICONE = { w: 19, h: 19 };

/**
 * Icône de Mémo vue de face, à plat : c'est la version simplifiée de la mascotte (filigrane, logotype,
 * favicon). Même visage, mêmes couleurs et mêmes proportions que la mascotte 3D.
 */
export const IconeMemo: React.FC<{
  px: number;
  etat?: EtatVisage;
  schema?: Schema;
  contour?: number;
  marches?: number;
  /** sans les joues ni les lignes du carnet (très petites tailles) */
  simple?: boolean;
  style?: React.CSSProperties;
}> = ({ px, etat = { expr: 'neutre' }, schema: s = SCHEMA_ENCRE, contour = 0.6, marches = 0, simple = false, style }) => {
  const rects: Rect[] = [];
  const R = (x: number, y: number, w: number, h: number, c: string) => rects.push({ x, y, w, h, c });
  const X0 = 0, Y0 = 3;
  // crayon derrière l'oreille (côté droit) : mine, bois, corps à deux facettes, virole, gomme
  R(18, 2, 1, 1, s.reliure[0]);
  R(17, 3, 2, 1, '#E9C79A');
  R(17, 4, 1, 7, s.crayon);
  R(18, 4, 1, 7, s.crayonOmbre);
  R(17, 11, 2, 1, PAL_B.metal);
  R(17, 12, 2, 2, PAL_B.gomme);
  // pieds
  R(2, 17, 4, 2, s.pieds);
  R(10, 17, 4, 2, s.pieds);
  // page : papier, lignes du carnet, marge d'écolier, puis le visage au stylo
  R(X0, Y0, VW, VH, s.papier[0]);
  if (!simple) for (const y of [3, 6, 9, 12]) R(X0 + MARGE_X + 1, Y0 + y, VW - MARGE_X - 2, 1, s.ligne);
  R(X0 + MARGE_X, Y0, 1, VH, s.marge);
  pixelsVisage(etat).forEach((t, k) => {
    if (simple && t === 'j') return;
    // l'encre 2D est le bleu stylo de la palette : c'est la couleur que donne l'encre 3D une fois éclairée
    R(X0 + (k % VW), Y0 + Math.floor(k / VW), 1, 1, t === 'e' && s.id === 'encre' ? PAL_B.stylo : couleurTon(s, t));
  });
  // reliure, puis les 5 anneaux qui passent par-dessus et redescendent jusqu'à leur trou
  R(X0, 1, VW, 2, s.reliure[0]);
  for (const x of [-6, -3, 0, 3, 6]) {
    R(X0 + 7.5 + x, 0, 1, 4, s.anneau);
    R(X0 + 7.5 + x, 4, 1, 1, s.reliureOmbre);
  }
  return <Pixels rects={rects} px={px} gx={0} gy={0} gw={ICONE.w} gh={ICONE.h} contour={contour} marches={marches} style={style} />;
};

/**
 * Logotype horizontal : l'icône + « BLOC-NOTES » (BLOC en papier, NOTES en jaune crayon).
 * - `surClair` : variante pour fond clair, BLOC passe en bleu de marque (crème sur clair ne se lisait pas).
 * - le tiret devient un petit crayon seulement en grand (lettres ≥ 60 px de haut) ;
 * - le relief est limité à une marche sous 40 px de haut (deux marches bouchaient B, O et E).
 * - `promesse` : ligne de promesse sous le nom.
 */
export const Logotype: React.FC<{ px: number; contour?: number; avecIcone?: boolean; surClair?: boolean; promesse?: boolean; couleurRelief?: string }> = ({
  px,
  contour = 0.5,
  avecIcone = true,
  surClair = false,
  promesse = false,
  couleurRelief,
}) => {
  const hauteur = px * 7;
  const marches = hauteur < 40 ? 1 : 2;
  const premier = surClair ? PAL_B.marque : PAL_B.papier;
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: px * 2.4 }}>
      {avecIcone ? <IconeMemo px={(px * (promesse ? 13 : 11)) / ICONE.h} contour={contour * (ICONE.h / 13)} simple={hauteur < 40} /> : null}
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: px * 0.9 }}>
        <TexteBlocs texte="BLOC-NOTES" px={px} couleur={(_c, i) => (i >= 5 ? PAL_B.accent : premier)} contour={contour} marches={marches} couleurRelief={couleurRelief} tiretCrayon={hauteur >= 56} />
        {promesse ? <TexteBlocs texte="UNE HISTOIRE PAR JOUR, EN BLOCS" px={px * 0.3} couleur={surClair ? PAL_B.encre : PAL_B.papier} contour={0} marches={0} style={{ marginLeft: px * 0.5, opacity: 0.92 }} /> : null}
      </div>
    </div>
  );
};

/** Les deux coins du filigrane, pour une image de 1080 px de large. */
export type CoinFiligrane = 'haut-droit' | 'haut-gauche';
/**
 * Coin du filigrane pour le plan n° `plan` : il change de coin à chaque plan (un coin fixe se recadre en
 * dix secondes). Fonction pure : même plan → même coin.
 */
export const coinFiligrane = (plan: number): CoinFiligrane => (plan % 2 === 0 ? 'haut-droit' : 'haut-gauche');
/** Position CSS du filigrane : sous la pastille de série à gauche, sous la zone de la loupe à droite. */
export const placeFiligrane = (coin: CoinFiligrane): React.CSSProperties => (coin === 'haut-droit' ? { position: 'absolute', right: 48, top: 196 } : { position: 'absolute', left: 48, top: 232 });

/**
 * Filigrane anti-repost : l'icône simplifiée + le nom sur deux lignes, sur un cartouche encre nuit.
 * Dessiné pour une image de 1080 px de large : environ 290 × 124 px, lettres de 30 px de haut
 * (≈ 11 px sur un téléphone de 390 px de large : le nom reste lisible).
 */
export const Filigrane: React.FC<{ px?: number; opacite?: number }> = ({ px = 5.4, opacite = 0.9 }) => {
  const t = px * 0.8; // pixel des lettres
  const c = px * 1.2; // coin en escalier du cartouche
  return (
    <div
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: px * 1.6,
        padding: `${px * 1.1}px ${px * 2.2}px ${px * 1.1}px ${px * 1.3}px`,
        opacity: opacite,
        background: 'rgba(20,26,60,0.6)',
        clipPath: `polygon(${c}px 0, calc(100% - ${c}px) 0, calc(100% - ${c}px) ${c}px, 100% ${c}px, 100% calc(100% - ${c}px), calc(100% - ${c}px) calc(100% - ${c}px), calc(100% - ${c}px) 100%, ${c}px 100%, ${c}px calc(100% - ${c}px), 0 calc(100% - ${c}px), 0 ${c}px, ${c}px ${c}px)`,
      }}
    >
      <IconeMemo px={px} simple contour={0.7} />
      <div style={{ display: 'flex', flexDirection: 'column', gap: t * 0.4 }}>
        <TexteBlocs texte="BLOC-" px={t} couleur={PAL_B.blanc} contour={0.9} marches={0} />
        <TexteBlocs texte="NOTES" px={t} couleur={PAL_B.accent} contour={0.9} marches={0} />
      </div>
    </div>
  );
};
