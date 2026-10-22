import React from 'react';
import { AbsoluteFill } from 'remotion';
import { E, kf, noise, wobble, wobbleCos } from '../../../anim/motion';
import { COULEURS, CX_UTILE, Lettres, SAFE, unites } from '../../gibraltar/habillage/index';
import type { PointEcran } from '../../gibraltar/habillage/index';
import { clamp, clamp01, coinsPixel, traitPanneau } from '../../tunnel/habillage/index';
import { TEXTES } from './textes';

// Calques 2D neufs de la vidéo « comment 100 étages deviennent un gratte-ciel » (série CHANTIERS). Même coque, même pop
// élastique et même « claque » (lisere chaud, écrasement, éclat) que les plaques des vidéos 14-15 (dessin commun privé :
// recopié ici, rien d'antérieur n'est modifié).
//  - S09 « 660 T » : plaque à boule-pendule pixel bronze qui se balance sous son câble ;
//  - `EtiquetteNom` : étiquette à POINTE générique (PIEUX, OSSATURE, NOYAU, AMORTISSEUR, SKY LOBBY) : plaque + queue pixel,
//    et, si on lui donne un point visé, un pointillé jaune qui se déroule jusqu'à lui avec une borne au bout.
// Fonctions pures de f (image GLOBALE) ; px écran (1080 × 1920) ; aucun import de timing.

const W = 1080;
const H = 1920;
const BRONZE = '#C08A3E';
const BRONZE_CLAIR = '#E8B865';
const BRONZE_SOMBRE = '#7A5523';
const LISERE = '#D9E6EE';
const LISERE_CHAUD = '#FFE9A6';

const h01 = (a: number, b: number, s = 0) => {
  const v = Math.sin(a * 127.1 + b * 311.7 + s * 74.7) * 43758.5453;
  return v - Math.floor(v);
};
type Cellule = [number, number, string];

const Grille: React.FC<{ p: number; l: number; h: number; cellules: Cellule[] }> = ({ p, l, h, cellules }) => (
  <svg width={l * p} height={h * p} shapeRendering="crispEdges" style={{ display: 'block', flexShrink: 0, overflow: 'visible' }}>
    {cellules.map(([x, y, c], i) => (
      <rect key={i} x={x * p} y={y * p} width={p + 0.3} height={p + 0.3} fill={c} />
    ))}
  </svg>
);

const Eclat: React.FC<{ x: number; y: number; t: number; couleur: string; rayon?: number }> = ({ x, y, t, couleur, rayon = 160 }) => {
  if (t < 0 || t >= 12) return null;
  const r = rayon + t * 24;
  return (
    <svg width={W} height={H} style={{ position: 'absolute', inset: 0, overflow: 'visible' }}>
      <rect x={x - r} y={y - r} width={2 * r} height={2 * r} fill="none" stroke={couleur} strokeWidth={Math.max(1, 11 - t)} opacity={0.8 * (1 - t / 12)} transform={`rotate(45 ${x} ${y})`} />
      {Array.from({ length: 10 }, (_, i) => {
        const a = (i / 10) * Math.PI * 2 + (h01(i, 7) - 0.5) * 0.5;
        const d = (rayon * 0.9 + (0.4 + 0.6 * h01(i, 9)) * rayon * 1.1) * (1 - Math.pow(1 - clamp01(t / 10), 3));
        const s = (10 + 8 * h01(i, 11)) * (1 - t / 12);
        return <rect key={i} x={x + Math.cos(a) * d - s / 2} y={y + Math.sin(a) * d - s / 2} width={s} height={s} fill={i % 2 ? COULEURS.blanc : couleur} stroke={COULEURS.encre} strokeWidth={3} />;
      })}
    </svg>
  );
};

function popSortie(f: number, debut: number, sortie: number | undefined, duree = 7): { echelle: number; opa: number } | null {
  if (f < debut) return null;
  if (sortie !== undefined && f >= sortie + duree) return null;
  const pop = kf(f, [[debut, 0.45], [debut + 7, 1, E.outBack]]);
  const opa = kf(f, [[debut, 0], [debut + 3, 1, E.linear]]);
  const s = sortie !== undefined ? kf(f, [[sortie, 1], [sortie + 2, 1.07, E.out], [sortie + duree, 0, E.in]]) : 1;
  return { echelle: pop * s, opa: opa * Math.min(1, s * 1.5) };
}

/** Coque des plaques 13-15 : lisere clair (chaud au claque), fond sombre, ombre portée, coins pixel. */
const Coque: React.FC<{ chaud: boolean; px: number; children: React.ReactNode }> = ({ chaud, px, children }) => (
  <div style={{ position: 'relative' }}>
    <div style={{ position: 'absolute', inset: 0, transform: 'translate(7px, 8px)', background: 'rgba(10,14,24,0.5)', clipPath: coinsPixel(6) }} />
    <div style={{ position: 'relative', background: chaud ? LISERE_CHAUD : LISERE, padding: 5, clipPath: coinsPixel(6) }}>
      <div style={{ background: 'rgba(14,24,38,0.95)', boxShadow: 'inset 0 4px 0 rgba(255,255,255,0.08), inset 0 -5px 0 rgba(0,0,0,0.4)', padding: `${Math.round(px * 1.3)}px ${Math.round(px * 2)}px`, clipPath: coinsPixel(4) }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: Math.round(px * 1.8) }}>{children}</div>
      </div>
    </div>
  </div>
);

export type PositionNom = PointEcran & {
  /** point visé (px écran) : un pointillé jaune se déroule du bout de la pointe jusqu'à lui ; absent = courte pointe vers le bas */
  pointe?: PointEcran;
};
export type NomEtiquette = keyof typeof TEXTES.noms;

/** Positions par défaut (px écran) : tout dans le TIERS HAUT (y ≈ 360), loin de la bande des sous-titres (1180-1420). */
export const POSITIONS_DEFAUT = {
  /** S09 : centre de la plaque « 660 T » */
  masse: { x: CX_UTILE, y: 360 } as PointEcran,
  /** centres des étiquettes à pointe (sans point visé par défaut : courte pointe vers le bas) */
  pieux: { x: CX_UTILE, y: 360 } as PositionNom,
  ossature: { x: CX_UTILE, y: 360 } as PositionNom,
  noyau: { x: CX_UTILE, y: 360 } as PositionNom,
  amortisseur: { x: CX_UTILE, y: 360 } as PositionNom,
  skyLobby: { x: CX_UTILE, y: 360 } as PositionNom,
} as const;

type PropsPlaque = {
  f: number;
  /** la plaque arrive (pop élastique) */
  debut: number;
  /** le mot CLAQUE (jaune, éclat) ; défaut debut + 4 */
  claque?: number;
  /** sortie (7 images) ; absent = reste jusqu'à la coupe */
  sortie?: number;
  x?: number;
  y?: number;
  /** pixel de lettre */
  px?: number;
};

// ---------------------------------------------------------------------------------------------
// S09 « 660 T »
// ---------------------------------------------------------------------------------------------
export type Etiquette660TProps = PropsPlaque;
// Boule pixel (7 × 7) : b = bronze, c = reflet, s = ombre.
const BOULE = ['..bbb..', '.bccbb.', 'bccbbbb', 'bcbbbbs', 'bbbbbss', '.bbbss.', '..sss..'];

/** « 660 T » + boule-pendule bronze qui se balance sous son câble (elle s'ébroue au claque). ≈ 520 × 200 px. */
export const Etiquette660T: React.FC<Etiquette660TProps> = ({ f, debut, claque, sortie, x = POSITIONS_DEFAUT.masse.x, y = POSITIONS_DEFAUT.masse.y, px = 18 }) => {
  const c = claque ?? debut + 4;
  const ps = popSortie(f, debut, sortie);
  if (!ps) return null;
  const fini = f >= c;
  const ding = fini ? wobbleCos(f, c, 0.22, 3.2, 7) : 0;
  const souffle = noise('plaque660', f / 18) * 3;
  const p = Math.round(px * 0.72);
  // balancier : décalage horizontal de la boule en cellules (−2 … 2), plus ample juste après le claque
  const ampl = fini ? 1 + Math.max(0, 1 - (f - c) / 20) : 1;
  const dx = Math.round(Math.sin((f - debut) / 7) * 1.6 * ampl);
  const cel: Cellule[] = [];
  // traverse du cadre
  for (let i = 0; i < 11; i++) cel.push([i, 0, i % 2 ? '#8E99A3' : '#B9C3CC']);
  // câble : de (5, 1) à (5 + dx, 4)
  for (let j = 1; j <= 4; j++) cel.push([5 + Math.round((dx * j) / 4), j, '#5C6670']);
  BOULE.forEach((l, yy) => [...l].forEach((v, xx) => {
    const col = v === 'b' ? BRONZE : v === 'c' ? BRONZE_CLAIR : v === 's' ? BRONZE_SOMBRE : null;
    if (col) cel.push([2 + dx + xx, 5 + yy, fini && f < c + 6 && v === 'c' ? '#FFF2C8' : col]);
  }));
  return (
    <AbsoluteFill style={{ pointerEvents: 'none' }}>
      {fini ? <Eclat x={x} y={y} t={f - c} couleur={BRONZE_CLAIR} /> : null}
      <div style={{ position: 'absolute', left: x, top: y, opacity: ps.opa, transform: `translate(-50%, -50%) translateY(${souffle}px) scale(${ps.echelle * (1 + ding * 0.4)}, ${ps.echelle * (1 - ding * 0.6)})`, transformOrigin: '50% 70%' }}>
        <Coque chaud={fini && f < c + 14} px={px}>
          <Grille p={p} l={11} h={12} cellules={cel} />
          <Lettres texte={TEXTES.S09.masse} {...traitPanneau(px, fini ? COULEURS.jaune : COULEURS.blanc)} reflet />
        </Coque>
      </div>
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------------------------------------
// Étiquette à pointe générique (PIEUX, OSSATURE, NOYAU, AMORTISSEUR, SKY LOBBY)
// ---------------------------------------------------------------------------------------------
export type EtiquetteNomProps = PropsPlaque & {
  /** texte (défaut : TEXTES.noms[nom]) */
  texte?: string;
  nom?: NomEtiquette;
  /** point visé (px écran) : pointillé jaune déroulé de la pointe jusqu'à lui, borne au bout */
  pointe?: PointEcran;
  /** couleur de l'éclat et de la borne (défaut jaune) */
  couleur?: string;
};

/**
 * Plaque des vidéos 14-15 (lettres blanches → JAUNES au claque) avec une POINTE pixel sous elle ; si `pointe` est donné,
 * un pointillé jaune se déroule (de debut à claque) jusqu'au point visé, où une borne pulse. La plaque reste dans l'écran
 * (marges TikTok). Hauteur ≈ 12,5 × px ; largeur ≈ unités × px + 4 px + 30.
 */
export const EtiquetteNom: React.FC<EtiquetteNomProps> = ({ f, debut, claque, sortie, nom = 'noyau', texte, x, y, pointe, couleur = COULEURS.jaune, px = 13 }) => {
  const c = claque ?? debut + 4;
  const ps = popSortie(f, debut, sortie);
  if (!ps) return null;
  const mot = texte ?? TEXTES.noms[nom];
  const defaut = POSITIONS_DEFAUT[nom];
  const fini = f >= c;
  const ding = fini ? wobbleCos(f, c, 0.22, 3.2, 7) : 0;
  const larg = unites(mot) * px + Math.round(px * 0.75) + 2 * Math.round(px * 2) + 10;
  const haut = 7 * px + 2 * Math.round(px * 1.3) + 10;
  const cx = clamp(x ?? defaut.x, SAFE.gauche + larg / 2, W - SAFE.droite - larg / 2);
  const cy = y ?? defaut.y;
  const souffle = noise(`nom${mot}`, f / 18) * 3;
  // pointe : triangle pixel sous la plaque, orienté vers le point visé (ou droit vers le bas)
  const bas = cy + haut / 2;
  const cible = pointe ?? { x: cx, y: bas + 70 };
  const ang = Math.atan2(cible.y - bas, cible.x - cx);
  const dirX = clamp(Math.cos(ang) * 1.6, -0.9, 0.9);
  const q = 9; // cellule de la pointe
  const tri: [number, number][] = [];
  for (let r = 0; r < 5; r++) {
    const demi = 4 - r;
    const decal = Math.round(dirX * r);
    for (let k = -demi; k <= demi; k++) tri.push([cx + (k + decal) * q, bas - 6 + r * q]);
  }
  const bout = { x: cx + Math.round(dirX * 5) * q, y: bas - 6 + 5 * q };
  // pointillé (seulement si un point est visé)
  const longueur = pointe ? Math.hypot(pointe.x - bout.x, pointe.y - bout.y) : 0;
  const deroule = pointe ? 1 - Math.pow(1 - clamp01((f - debut - 3) / Math.max(4, c - debut)), 3) : 0;
  const n = Math.max(2, Math.floor(longueur / 30));
  const pulse = fini ? 1 + 0.18 * Math.max(0, Math.sin((f - c) / 3)) : 0;
  return (
    <AbsoluteFill style={{ pointerEvents: 'none' }}>
      <svg width={W} height={H} style={{ position: 'absolute', inset: 0, overflow: 'visible', opacity: ps.opa }}>
        {pointe
          ? Array.from({ length: n }, (_, i) => {
              const u = (i + 0.5) / n;
              if (u > deroule) return null;
              const px2 = bout.x + (pointe.x - bout.x) * u;
              const py2 = bout.y + (pointe.y - bout.y) * u;
              const s = 11;
              return (
                <g key={i}>
                  <rect x={px2 - s / 2 - 4} y={py2 - s / 2 - 4} width={s + 8} height={s + 8} fill={COULEURS.encre} opacity={0.85} />
                  <rect x={px2 - s / 2} y={py2 - s / 2} width={s} height={s} fill={couleur} />
                </g>
              );
            })
          : null}
        {pointe && fini ? (
          <g transform={`translate(${pointe.x} ${pointe.y}) scale(${kf(f, [[c, 0.3], [c + 6, 1, E.outBack]]) * pulse})`}>
            <rect x={-16} y={-16} width={32} height={32} fill={COULEURS.encre} />
            <rect x={-10} y={-10} width={20} height={20} fill={couleur} />
            <rect x={-10} y={-10} width={20} height={6} fill="#FFF6D0" />
          </g>
        ) : null}
        <g transform={`translate(${cx} ${bas}) scale(${ps.echelle}) translate(${-cx} ${-bas})`}>
          {tri.map(([tx, ty], i) => (
            <rect key={`o${i}`} x={tx - q / 2 - 4} y={ty - 4} width={q + 8} height={q + 8} fill={COULEURS.encre} />
          ))}
          {tri.map(([tx, ty], i) => (
            <rect key={`t${i}`} x={tx - q / 2} y={ty} width={q + 0.3} height={q + 0.3} fill={fini && f < c + 14 ? LISERE_CHAUD : LISERE} />
          ))}
        </g>
      </svg>
      {fini ? <Eclat x={cx} y={cy} t={f - c} couleur={couleur} rayon={130} /> : null}
      <div style={{ position: 'absolute', left: cx, top: cy, opacity: ps.opa, transform: `translate(-50%, -50%) translateY(${souffle}px) rotate(${fini ? wobble(f, c, 4, 2.4, 6) : 0}deg) scale(${ps.echelle * (1 + ding * 0.4)}, ${ps.echelle * (1 - ding * 0.6)})`, transformOrigin: '50% 90%' }}>
        <Coque chaud={fini && f < c + 14} px={px}>
          <Lettres texte={mot} {...traitPanneau(px, fini ? COULEURS.jaune : COULEURS.blanc)} reflet />
        </Coque>
      </div>
    </AbsoluteFill>
  );
};
