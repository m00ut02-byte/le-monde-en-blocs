import React from 'react';
import { AbsoluteFill } from 'remotion';
import { E, kf, noise, wobbleCos } from '../../../anim/motion';
import { COULEURS, CX_UTILE, Lettres } from '../../gibraltar/habillage/index';
import type { PointEcran } from '../../gibraltar/habillage/index';
import { clamp01, coinsPixel, traitPanneau } from '../../tunnel/habillage/index';
import { TEXTES } from './textes';

// Calques 2D neufs de la vidéo « comment un trou devient des toilettes » (série CHANTIERS) : trois plaques à icône
// pixel animée, même coque, même pop élastique et même « claque » que les plaques de la vidéo 14 (dont le dessin
// commun est privé : recopié ici, la vidéo 14 n'est pas modifiée).
//  - S06 « SIPHON » : tuyau en U, bouchon d'eau bleue qui ondule, volute verte qui bute dessus ;
//  - S10 « 1 À 3 CM / M » : tuyau en pente douce, petit cube qui glisse avec l'eau (position pilotable) ;
//  - S11 « FOSSE / SEPTIQUE » : cuve en coupe, trois couches, bactéries pixel qui bougent.
// Bon goût : eau stylisée, cube gris-brun minuscule, rien de répugnant. Fonctions pures de f (image GLOBALE), px écran.

const W = 1080;
const H = 1920;
const BLEU_EAU = '#3C8FD0';
const BLEU_CLAIR = '#8FD3F5';
const VERT_ODEUR = '#B8E986';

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
/** Motif → cellules, décalé de (1, 1), avec un contour sombre calculé autour de tout ce qui est plein. */
const avecContour = (lignes: readonly string[], teintes: Record<string, string>): Cellule[] => {
  const plein = (x: number, y: number) => !!teintes[lignes[y]?.[x] ?? '.'];
  const out: Cellule[] = [];
  for (let y = -1; y <= lignes.length; y++)
    for (let x = -1; x <= lignes[0].length; x++) {
      if (plein(x, y)) out.push([x + 1, y + 1, teintes[lignes[y][x]]]);
      else if (plein(x - 1, y) || plein(x + 1, y) || plein(x, y - 1) || plein(x, y + 1)) out.push([x + 1, y + 1, COULEURS.encre]);
    }
  return out;
};

const Eclat: React.FC<{ x: number; y: number; t: number; couleur: string; rayon?: number }> = ({ x, y, t, couleur, rayon = 170 }) => {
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

/** Plaque des vidéos 14-15 : coque sombre à lisere clair, pop à `debut`, CLAQUE (écrasement, lisere chaud, éclat) à `claque`. */
const Plaque: React.FC<{ f: number; debut: number; claque: number; sortie?: number; x: number; y: number; nom: string; px: number; couleurEclat: string; children: (fini: boolean) => React.ReactNode }> = ({ f, debut, claque, sortie, x, y, nom, px, couleurEclat, children }) => {
  const ps = popSortie(f, debut, sortie);
  if (!ps) return null;
  const fini = f >= claque;
  const ding = fini ? wobbleCos(f, claque, 0.22, 3.2, 7) : 0;
  const souffle = noise(`plaqueWc${nom}`, f / 18) * 3;
  return (
    <AbsoluteFill style={{ pointerEvents: 'none' }}>
      {fini ? <Eclat x={x} y={y} t={f - claque} couleur={couleurEclat} /> : null}
      <div style={{ position: 'absolute', left: x, top: y, opacity: ps.opa, transform: `translate(-50%, -50%) translateY(${souffle}px) scale(${ps.echelle * (1 + ding * 0.4)}, ${ps.echelle * (1 - ding * 0.6)})`, transformOrigin: '50% 70%' }}>
        <div style={{ position: 'relative' }}>
          <div style={{ position: 'absolute', inset: 0, transform: 'translate(7px, 8px)', background: 'rgba(10,14,24,0.5)', clipPath: coinsPixel(6) }} />
          <div style={{ position: 'relative', background: fini && f < claque + 14 ? '#FFE9A6' : '#D9E6EE', padding: 5, clipPath: coinsPixel(6) }}>
            <div style={{ background: 'rgba(14,24,38,0.95)', boxShadow: 'inset 0 4px 0 rgba(255,255,255,0.08), inset 0 -5px 0 rgba(0,0,0,0.4)', padding: `${Math.round(px * 1.3)}px ${Math.round(px * 2)}px`, clipPath: coinsPixel(4) }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: Math.round(px * 1.8) }}>{children(fini)}</div>
            </div>
          </div>
        </div>
      </div>
    </AbsoluteFill>
  );
};

/** Positions par défaut (px écran) : tout dans le HAUT (y ≈ 340), loin de la bande des sous-titres. */
export const POSITIONS_DEFAUT = {
  siphon: { x: CX_UTILE, y: 340 } as PointEcran,
  pente: { x: CX_UTILE, y: 340 } as PointEcran,
  fosse: { x: CX_UTILE, y: 340 } as PointEcran,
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
// S06 « SIPHON »
// ---------------------------------------------------------------------------------------------
export type EtiquetteSiphonProps = PropsPlaque;
// Tuyau en U (11 × 8) : g = paroi, i = intérieur vide, w = eau.
const SIPHON = ['gig.....gig', 'gig.....gig', 'gig.....gig', 'gwg.....gwg', 'gwg.....gwg', 'gwgggggggwg', 'gwwwwwwwwwg', 'ggggggggggg'];

/** « SIPHON » + tuyau en U pixel : le bouchon d'eau ondule, une volute verte monte dans la branche droite et bute sur l'eau. ≈ 560 × 170 px. */
export const EtiquetteSiphon: React.FC<EtiquetteSiphonProps> = ({ f, debut, claque, sortie, x = POSITIONS_DEFAUT.siphon.x, y = POSITIONS_DEFAUT.siphon.y, px = 16 }) => {
  const c = claque ?? debut + 4;
  const p = Math.round(px * 0.85);
  const ride = Math.floor(f / 4) % 3;
  const cel = avecContour(SIPHON, { g: '#B9C3CC', i: '#22303E', w: BLEU_EAU }).map(([cx, cy, col]) =>
    // reflets de la surface (rang 3 du motif = rang 4 avec le contour)
    (cy === 4 && col === BLEU_EAU && (cx + ride) % 2 === 0 ? [cx, cy, BLEU_CLAIR] : [cx, cy, col]) as Cellule,
  );
  // volute verte qui monte (côté fosse = branche droite) et rebondit sur le bouchon d'eau
  const ph = ((f - debut) / 6) % 3;
  const vy = 1 + Math.round(Math.abs(1.5 - ph)); // 1 … 2 … 3 (juste au-dessus de l'eau, rang 4)
  cel.push([10, Math.min(3, vy), VERT_ODEUR]);
  // la paroi gauche brille au claque
  if (f >= c && f < c + 8) cel.push([2, 5, '#FFFFFF'], [2, 6, '#FFFFFF']);
  return (
    <Plaque f={f} debut={debut} claque={c} sortie={sortie} x={x} y={y} nom="siphon" px={px} couleurEclat={BLEU_CLAIR}>
      {(fini) => (
        <>
          <Grille p={p} l={13} h={10} cellules={cel} />
          <Lettres texte={TEXTES.S06.siphon} {...traitPanneau(px, fini ? COULEURS.jaune : COULEURS.blanc)} reflet />
        </>
      )}
    </Plaque>
  );
};

// ---------------------------------------------------------------------------------------------
// S10 « 1 À 3 CM / M »
// ---------------------------------------------------------------------------------------------
export type EtiquettePenteProps = PropsPlaque;
const L_PENTE = 15;
const H_PENTE = 9;

/** « 1 À 3 CM / M » + tuyau pixel en pente douce : l'eau coule et un petit cube glisse avec elle, sans fin. ≈ 850 × 140 px (bords 73-923 au centre par défaut). */
export const EtiquettePente: React.FC<EtiquettePenteProps> = ({ f, debut, claque, sortie, x = POSITIONS_DEFAUT.pente.x, y = POSITIONS_DEFAUT.pente.y, px = 9 }) => {
  const c = claque ?? debut + 4;
  const p = Math.round(px * 1.1);
  const cel: Cellule[] = [];
  const haut = (i: number) => 1 + Math.floor((i * 4) / (L_PENTE - 1)); // 4 rangs de chute sur 15 colonnes
  const flot = Math.floor((f - debut) * 0.5);
  for (let i = 0; i < L_PENTE; i++) {
    const y0 = haut(i);
    cel.push([i, y0 - 1, COULEURS.encre], [i, y0, '#B9C3CC'], [i, y0 + 1, (i + flot) % 4 === 0 ? BLEU_CLAIR : BLEU_EAU], [i, y0 + 2, '#7F8E9C'], [i, y0 + 3, COULEURS.encre]);
  }
  // le petit cube (2 × 1) glisse avec l'eau, de gauche à droite
  const cx = Math.floor(((f - debut) * 0.35) % (L_PENTE - 1));
  cel.push([cx, haut(cx) + 1, '#8A7A66'], [cx + 1, haut(cx + 1) + 1, '#6E604F']);
  // équerre de mesure jaune sous le tuyau (horizontale + verticale)
  for (let i = 0; i < L_PENTE; i++) cel.push([i, H_PENTE - 1, i % 2 ? COULEURS.jaune : '#C9A21E']);
  for (let j = 6; j < H_PENTE; j++) cel.push([L_PENTE - 1, j, COULEURS.jaune]);
  return (
    <Plaque f={f} debut={debut} claque={c} sortie={sortie} x={x} y={y} nom="pente" px={px} couleurEclat={COULEURS.jaune}>
      {(fini) => (
        <>
          <Grille p={p} l={L_PENTE} h={H_PENTE} cellules={cel} />
          <Lettres texte={TEXTES.S10.pente} {...traitPanneau(px, fini ? COULEURS.jaune : COULEURS.blanc)} reflet />
        </>
      )}
    </Plaque>
  );
};

// ---------------------------------------------------------------------------------------------
// S11 « FOSSE / SEPTIQUE »
// ---------------------------------------------------------------------------------------------
export type EtiquetteFosseProps = PropsPlaque;
// Cuve en coupe (12 × 10) : g = béton, r = regard, k = croûte, e = eau, d = dépôt, '.' = vide.
const CUVE = ['....rr......', '....rr......', 'gggggggggggg', 'g..........g', 'gkkkkkkkkkkg', 'geeeeeeeeeeg', 'geeeeeeeeeeg', 'gddddddddddg', 'gddddddddddg', 'gggggggggggg'];

/** « FOSSE / SEPTIQUE » (deux rangs) + cuve pixel en coupe : croûte, eau, dépôt ; deux bactéries vertes qui se promènent. ≈ 760 × 210 px. */
export const EtiquetteFosse: React.FC<EtiquetteFosseProps> = ({ f, debut, claque, sortie, x = POSITIONS_DEFAUT.fosse.x, y = POSITIONS_DEFAUT.fosse.y, px = 12 }) => {
  const c = claque ?? debut + 4;
  const p = Math.round(px * 1.1);
  const cel = avecContour(CUVE, { g: '#A7A29A', r: '#7F7A72', k: '#C9B98F', e: '#8FA6A8', d: '#6E604F' });
  for (let k = 0; k < 2; k++) {
    const bx = 2 + Math.round(4.5 + 4.5 * Math.sin((f - debut) / (9 + k * 4) + k * 2.1));
    const by = k === 0 ? 7 : 8; // dans l'eau, puis au ras du dépôt (rangs du motif + 1)
    cel.push([bx, by, '#7DD957'], [bx, by - 1, (Math.floor(f / 5) + k) % 2 ? '#2C6B1F' : '#7DD957']);
  }
  const [r1, r2] = TEXTES.S11.fosse;
  return (
    <Plaque f={f} debut={debut} claque={c} sortie={sortie} x={x} y={y} nom="fosse" px={px} couleurEclat="#7DD957">
      {(fini) => (
        <>
          <Grille p={p} l={14} h={12} cellules={cel} />
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: Math.round(px * 1.4) }}>
            <Lettres texte={r1} {...traitPanneau(px, fini ? COULEURS.jaune : COULEURS.blanc)} reflet />
            <Lettres texte={r2} {...traitPanneau(px, fini ? COULEURS.jaune : COULEURS.blanc)} reflet />
          </div>
        </>
      )}
    </Plaque>
  );
};
