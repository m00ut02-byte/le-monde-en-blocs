import React from 'react';
import { DIAMETRE, LUNE, couleurLune, surPlaque, vueDeFace } from './corps';
import { MARQUE, TONS_PLAT, Tons } from './palette';
import { EtatVisage, Expression, VH, VW, pixelsVisage } from './visage';

// La mascotte en 2D à plat : la même planète vue de face, pixel pour pixel (silhouette, continents, modelé,
// visage tirés des mêmes données que la 3D), aux couleurs exactes de la marque. Sert de filigrane dans les
// vidéos, d'icône, de signature à côté du nom. Aplats sans dégradé, contour bleu nuit : tient à 24 px.

/** Hauteur du corps en pixels de grille. */
export const MINI_CORPS = DIAMETRE;
/** Marge de la grille autour du corps (la lune dépasse d'un pixel à droite). */
const MARGE = 1;
const N = DIAMETRE + 2 * MARGE;
/** Coin haut-gauche de la lune dans la grille du corps : à cheval sur le bord haut-droit. */
const LUNE_XY: [number, number] = [19, 0];

/** Version simplifiée pour les très petites tailles : aplats (un seul anneau plus sombre sur le pourtour). */
const TONS_SIMPLE: Tons = {
  ...TONS_PLAT,
  mer: [MARQUE.bleu, MARQUE.bleu, '#1F5AD6', '#1F5AD6', '#1F5AD6'],
  terre: [MARQUE.vertClair, MARQUE.vert, MARQUE.vert, MARQUE.vert],
  glace: [MARQUE.creme, MARQUE.creme],
};

export type MiniProps = {
  /** hauteur du corps en pixels écran (la lune dépasse un peu) */
  taille: number;
  expression?: Expression;
  etat?: Partial<EtatVisage>;
  /** couleur du contour (false = sans) */
  contour?: string | false;
  /** épaisseur du contour, en pixels de grille */
  epaisseur?: number;
  lune?: boolean;
  /** 'simple' = aplats sans modelé : pour les très petites tailles (filigrane, icône de 24 px) */
  detail?: 'complet' | 'simple';
  style?: React.CSSProperties;
};

type Case = { x: number; y: number; w: number; c: string };
const cacheVue = new Map<Tons, (string | null)[]>();

function cases(expression: Expression, etat: Partial<EtatVisage> | undefined, detail: 'complet' | 'simple', lune: boolean): Case[] {
  const tons = detail === 'simple' ? TONS_SIMPLE : TONS_PLAT;
  let vue = cacheVue.get(tons);
  if (!vue) cacheVue.set(tons, (vue = vueDeFace(tons)));
  const grille: (string | null)[] = new Array(N * N).fill(null);
  for (let y = 0; y < DIAMETRE; y++) for (let x = 0; x < DIAMETRE; x++) grille[(y + MARGE) * N + x + MARGE] = vue[y * DIAMETRE + x];
  // le visage, sur la plaque ronde (coin haut-gauche en (2, 2) du corps)
  const visage = pixelsVisage({ expression, ...etat });
  const d = (DIAMETRE - VW) / 2 + MARGE;
  for (let y = 0; y < VH; y++)
    for (let x = 0; x < VW; x++) {
      const e = visage.get(y * VW + x);
      if (e && surPlaque(x, y)) grille[(y + d) * N + x + d] = tons.visage[e];
    }
  if (lune) for (let y = 0; y < LUNE; y++) for (let x = 0; x < LUNE; x++) grille[(LUNE_XY[1] + y + MARGE) * N + LUNE_XY[0] + x + MARGE] = couleurLune(x, y, tons);
  // regroupe les pixels voisins de même couleur sur une ligne (moins de rectangles)
  const out: Case[] = [];
  for (let y = 0; y < N; y++) {
    let x = 0;
    while (x < N) {
      const c = grille[y * N + x];
      if (!c) {
        x++;
        continue;
      }
      let w = 1;
      while (x + w < N && grille[y * N + x + w] === c) w++;
      out.push({ x, y, w, c });
      x += w;
    }
  }
  return out;
}

export const Mini: React.FC<MiniProps> = ({ taille, expression = 'joie', etat, contour = MARQUE.nuit, epaisseur = 1, lune = true, detail = 'complet', style }) => {
  const px = taille / MINI_CORPS;
  const liste = cases(expression, etat, detail, lune);
  const e = contour ? epaisseur : 0;
  const cote = (N + 2 * e) * px;
  return (
    <svg width={cote} height={cote} viewBox={`${-e} ${-e} ${N + 2 * e} ${N + 2 * e}`} shapeRendering="crispEdges" style={{ display: 'block', overflow: 'visible', flexShrink: 0, ...style }}>
      {contour ? liste.map((k, i) => <rect key={`c${i}`} x={k.x - e} y={k.y - e} width={k.w + 2 * e} height={1 + 2 * e} fill={contour} />) : null}
      {liste.map((k, i) => (
        <rect key={i} x={k.x} y={k.y} width={k.w + 0.02} height={1.02} fill={k.c} />
      ))}
    </svg>
  );
};

/** Marge (px écran) entre le bord du SVG et le corps : la marge de la grille + le contour. */
export const margeMini = (taille: number, epaisseur = 1) => (taille / MINI_CORPS) * (MARGE + epaisseur);
