import React from 'react';
import { AbsoluteFill } from 'remotion';
import { E, kf, noise, wobble, wobbleCos } from '../../../anim/motion';
import { COULEURS, CX_UTILE, Lettres, largeurLettres } from '../../gibraltar/habillage/index';
import { clamp01, coinsPixel, traitPanneau } from '../../tunnel/habillage/index';
import type { PointEcran } from '../../tunnel/habillage/index';
import { TEXTES } from './textes';

// Calques 2D neufs de la vidéo « et si tu étais téléporté chez les dinosaures ? » (série ET SI… ?). Ton aventure
// joueuse. Coque, pop élastique et « claque » des plaques des vidéos 14-15 (dessin privé : recopié ici, les vidéos
// précédentes ne sont pas modifiées) :
//  - PastillePriorite : « PRIORITÉ » + gros chiffre 1…4 (S02, S04, S07, S09), en haut à gauche sous la pastille de série ;
//  - Etiquette10M : « 10 M » + règle à double flèche qui se déplie (S05, position pilotable) ;
//  - TamponsBarres : HERBE, BLÉ, FRUITS tombent l'un après l'autre puis se barrent d'un trait rouge (S09) ;
//  - PanneauToxique : panneau jaune à chevrons, petite tête de mort pixel (ronde, yeux brillants, pas effrayante) (S10).
// Fonctions pures de f (image GLOBALE), px écran (1080 × 1920), aucun import de timing.

const W = 1080;
const H = 1920;
const CREME = '#F6E7C1';
const ROUGE = '#E0372A';
const JAUNE_DANGER = '#FFC627';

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
/** Motif → cellules, décalé de (1, 1), avec un contour sombre autour de tout ce qui est plein. */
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

/** Losange qui s'ouvre + éclats carrés (t = images depuis le claque). */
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

/** Coque sombre à liseré clair (chaud au claque), ombre portée, coins pixel. */
const Coque: React.FC<{ chaud: boolean; pad: string; children: React.ReactNode }> = ({ chaud, pad, children }) => (
  <div style={{ position: 'relative' }}>
    <div style={{ position: 'absolute', inset: 0, transform: 'translate(7px, 8px)', background: 'rgba(10,14,24,0.5)', clipPath: coinsPixel(6) }} />
    <div style={{ position: 'relative', background: chaud ? '#FFE9A6' : '#D9E6EE', padding: 5, clipPath: coinsPixel(6) }}>
      <div style={{ background: 'rgba(14,24,38,0.95)', boxShadow: 'inset 0 4px 0 rgba(255,255,255,0.08), inset 0 -5px 0 rgba(0,0,0,0.4)', padding: pad, clipPath: coinsPixel(4) }}>{children}</div>
    </div>
  </div>
);

// ---------------------------------------------------------------------------------------------
// POSITIONS PAR DÉFAUT
// ---------------------------------------------------------------------------------------------

/**
 * Positions par défaut (px écran). Tout dans le HAUT, loin de la bande des sous-titres (1180-1420) et du bord droit.
 * `priorite` = coin HAUT-GAUCHE de la pastille (sous la pastille de série, rangée en y ≈ 134-182) ; les autres = centres.
 */
export const POSITIONS_DEFAUT = {
  priorite: { x: 56, y: 222 } as PointEcran,
  dix: { x: CX_UTILE, y: 420 } as PointEcran,
  tampons: [
    { x: 470, y: 520 },
    { x: 760, y: 690 },
    { x: 450, y: 860 },
  ] as PointEcran[],
  toxique: { x: CX_UTILE, y: 400 } as PointEcran,
};

// ---------------------------------------------------------------------------------------------
// PastillePriorite (S02, S04, S07, S09)
// ---------------------------------------------------------------------------------------------

export type PastillePrioriteProps = {
  f: number;
  /** 1 … 4 */
  numero: number;
  /** la pastille arrive (pop) */
  debut: number;
  /** le chiffre CLAQUE (jaune, éclat) ; défaut debut + 4 */
  claque?: number;
  /** sortie (7 images) ; absent = reste */
  sortie?: number;
  /** coin HAUT-GAUCHE (px écran) */
  x?: number;
  y?: number;
  /** pixel du chiffre (le mot PRIORITÉ est à px / 3,4) */
  px?: number;
};
/** « PRIORITÉ » + gros chiffre. (x, y) = coin haut-gauche ; ≈ 250 × 215 px à px 16. */
export const PastillePriorite: React.FC<PastillePrioriteProps> = ({ f, numero, debut, claque = debut + 4, sortie, x = POSITIONS_DEFAUT.priorite.x, y = POSITIONS_DEFAUT.priorite.y, px = 16 }) => {
  const ps = popSortie(f, debut, sortie);
  if (!ps) return null;
  const fini = f >= claque;
  const coup = fini ? wobbleCos(f, claque, 0.3, 3.2, 7) : 0;
  const saut = fini ? wobble(f, claque, -16, 3.4, 8) : 0;
  const souffle = noise(`priorite${numero}`, f / 20) * 2.5;
  const petit = Math.round((px / 3.4) * 2) / 2;
  const chiffre = String(numero);
  const larg = Math.max(largeurLettres(TEXTES.priorite, petit), largeurLettres(chiffre, px)) + 2 * Math.round(px * 1.1) + 10;
  const cx = x + larg / 2;
  const cy = y + 120;
  return (
    <AbsoluteFill style={{ pointerEvents: 'none' }}>
      {fini ? <Eclat x={cx} y={cy + 20} t={f - claque} couleur={COULEURS.jaune} rayon={110} /> : null}
      <div style={{ position: 'absolute', left: x, top: y + souffle, opacity: ps.opa, transform: `scale(${ps.echelle})`, transformOrigin: '0% 0%' }}>
        <Coque chaud={fini && f < claque + 14} pad={`${Math.round(px * 0.9)}px ${Math.round(px * 1.1)}px`}>
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: Math.round(px * 0.9) }}>
            <Lettres texte={TEXTES.priorite} {...traitPanneau(petit, COULEURS.blanc)} style={{ marginTop: Math.round(petit * 2) }} />
            <div style={{ transform: `translateY(${saut}px) scale(${(fini ? 1 : 0.7) * (1 + coup * 0.5)}, ${(fini ? 1 : 0.7) * (1 - coup)})`, transformOrigin: '50% 100%', opacity: fini ? 1 : 0.35 }}>
              <Lettres texte={chiffre} {...traitPanneau(px, fini ? COULEURS.jaune : COULEURS.blanc)} reflet />
            </div>
          </div>
        </Coque>
      </div>
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------------------------------------
// Etiquette10M (S05)
// ---------------------------------------------------------------------------------------------

export type Etiquette10MProps = {
  f: number;
  /** la plaque arrive */
  debut: number;
  /** « 10 M » claque (jaune) et la règle finit de se déplier ; défaut debut + 4 */
  claque?: number;
  sortie?: number;
  /** centre (px écran) */
  x?: number;
  y?: number;
  px?: number;
  /** longueur (px) de la règle à double flèche sous le texte */
  regle?: number;
};
/** « 10 M » sur plaque, et dessous une règle à double flèche qui se déplie de `debut` à `claque`. ≈ 420 × 250 px. */
export const Etiquette10M: React.FC<Etiquette10MProps> = ({ f, debut, claque = debut + 4, sortie, x = POSITIONS_DEFAUT.dix.x, y = POSITIONS_DEFAUT.dix.y, px = 18, regle = 360 }) => {
  const ps = popSortie(f, debut, sortie);
  if (!ps) return null;
  const fini = f >= claque;
  const ding = fini ? wobbleCos(f, claque, 0.24, 3.2, 7) : 0;
  const souffle = noise('dixM', f / 18) * 3;
  const ouvre = kf(f, [[debut, 0.08], [claque + 2, 1, E.outBack]]);
  const L = regle * ouvre;
  const e = 10; // épaisseur
  const pointe = 26;
  return (
    <AbsoluteFill style={{ pointerEvents: 'none' }}>
      {fini ? <Eclat x={x} y={y - 30} t={f - claque} couleur={COULEURS.jaune} /> : null}
      <div style={{ position: 'absolute', left: x, top: y, opacity: ps.opa, transform: `translate(-50%, -50%) translateY(${souffle}px) scale(${ps.echelle * (1 + ding * 0.4)}, ${ps.echelle * (1 - ding * 0.6)})`, transformOrigin: '50% 70%', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 14 }}>
        <Coque chaud={fini && f < claque + 14} pad={`${Math.round(px * 1.1)}px ${Math.round(px * 1.8)}px`}>
          <Lettres texte={TEXTES.S05.dix} {...traitPanneau(px, fini ? COULEURS.jaune : COULEURS.blanc)} reflet />
        </Coque>
        <svg width={regle + 2 * pointe + 12} height={pointe * 2 + 8} style={{ display: 'block', overflow: 'visible' }}>
          <g transform={`translate(${(regle + 2 * pointe + 12) / 2}, ${pointe + 4})`}>
            {[COULEURS.encre, COULEURS.jaune].map((c, k) => {
              const o = k === 0 ? 6 : 0;
              return (
                <g key={k}>
                  <rect x={-L / 2 - o} y={-e / 2 - o} width={L + 2 * o} height={e + 2 * o} fill={c} />
                  <polygon points={`${-L / 2 - pointe - o * 1.6},0 ${-L / 2 + 2},${-pointe / 1.3 - o} ${-L / 2 + 2},${pointe / 1.3 + o}`} fill={c} />
                  <polygon points={`${L / 2 + pointe + o * 1.6},0 ${L / 2 - 2},${-pointe / 1.3 - o} ${L / 2 - 2},${pointe / 1.3 + o}`} fill={c} />
                </g>
              );
            })}
          </g>
        </svg>
      </div>
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------------------------------------
// TamponsBarres (S09)
// ---------------------------------------------------------------------------------------------

/** Images entre l'arrivée d'un tampon et son claquement. */
const CLAQUE_T = 5;

export type TamponsBarresProps = {
  f: number;
  /** image où CLAQUE chaque tampon (HERBE, BLÉ, FRUITS) : le mot dit ; il arrive 5 images avant */
  claques: readonly number[];
  /** image où chaque trait rouge commence à barrer (défaut claque + 6) ; il se trace en 5 images */
  barres?: readonly number[];
  /** sortie (8 images) de tous les tampons ; absent = restent */
  sortie?: number;
  /** centres (px écran) */
  positions?: readonly PointEcran[];
  textes?: readonly string[];
  px?: number;
};
const ROTS = [-6, 4, -3];
const UnTampon: React.FC<{ f: number; claque: number; barre: number; sortie?: number; x: number; y: number; texte: string; px: number; rot: number; i: number }> = ({ f, claque, barre, sortie, x, y, texte, px, rot, i }) => {
  const debut = claque - CLAQUE_T;
  if (f < debut) return null;
  if (sortie !== undefined && f >= sortie + 8) return null;
  const plaque = kf(f, [[debut, 2.4], [claque, 1, E.inQuad]]);
  const opa = kf(f, [[debut, 0], [debut + 2, 1, E.linear]]);
  const ecr = f >= claque ? wobbleCos(f, claque, 0.26, 2.8, 6.5) : 0;
  const r = f >= claque ? rot + wobble(f, claque, 6, 2.2, 5) : rot - 10 + 10 * clamp01((f - debut) / CLAQUE_T);
  const sort = sortie !== undefined ? kf(f, [[sortie, 1], [sortie + 2, 1.08, E.out], [sortie + 8, 0, E.in]]) : 1;
  const flotte = f >= claque + 10 ? noise(`tamponDino${i}`, f / 18) * 3 : 0;
  const filet = Math.max(4, Math.round(px * 0.55));
  const padX = Math.round(px * 2.2);
  const padY = Math.round(px * 1.6);
  const accent = /[ÀÉÈÊÎÔÂÙÛ]/.test(texte);
  const largeur = largeurLettres(texte, px) + 2 * (padX + 2 * filet + 6);
  // trait rouge : se trace de gauche à droite en 5 images, petit rebond d'épaisseur
  const trace = clamp01((f - barre) / 5);
  const traitL = (largeur + 40) * E.out(trace);
  const coupTrait = f >= barre + 5 ? wobbleCos(f, barre + 5, 0.3, 3, 6) : 0;
  const ep = Math.round(px * 2.4) * (1 + coupTrait);
  // milieu des lettres (accent ignoré) : bord 6 + liseré crème + filet vert + padY + marge d'accent + 3,5 pixels de lettre
  const milieuLettres = 6 + 2 * filet + padY + (accent ? Math.round(px * 2) : 0) + 3.5 * px;
  return (
    <div style={{ position: 'absolute', left: x, top: y + flotte, opacity: opa, transform: `translate(-50%, -50%) rotate(${r}deg) scale(${plaque * sort * (1 + ecr * 0.6)}, ${plaque * sort * (1 - ecr)})` }}>
      <div style={{ position: 'absolute', inset: 0, transform: 'translate(8px, 8px)', background: 'rgba(20,12,6,0.45)', clipPath: coinsPixel(8) }} />
      <div style={{ position: 'relative', background: COULEURS.encre, padding: 6, clipPath: coinsPixel(8) }}>
        <div style={{ position: 'relative', background: CREME, boxShadow: 'inset 0 5px 0 #FFFFFF, inset 0 -6px 0 #D9C48E', padding: filet, clipPath: coinsPixel(5) }}>
          <div style={{ border: `${filet}px solid #3D5A2A`, padding: `${padY}px ${padX}px`, display: 'flex', justifyContent: 'center' }}>
            <Lettres texte={texte} px={px} couleur={COULEURS.encre} contour={Math.max(2, Math.round(px * 0.25))} couleurContour="#FFF8E6" relief={Math.round(px * 0.45)} couleurRelief="#8A6A3A" style={{ marginTop: accent ? Math.round(px * 2) : 0 }} />
          </div>
        </div>
      </div>
      {trace > 0 ? (
        <div style={{ position: 'absolute', left: -20, top: milieuLettres, width: traitL, height: ep, transform: `translateY(-50%) rotate(-2deg)`, transformOrigin: '0% 50%', background: ROUGE, border: `5px solid ${COULEURS.encre}`, boxShadow: 'inset 0 4px 0 rgba(255,255,255,0.35)' }} />
      ) : null}
    </div>
  );
};
/** HERBE, BLÉ, FRUITS : tampons crème à encre verte qui tombent l'un après l'autre, puis chacun se barre d'un trait rouge. */
export const TamponsBarres: React.FC<TamponsBarresProps> = ({ f, claques, barres, sortie, positions = POSITIONS_DEFAUT.tampons, textes = TEXTES.S09.tampons, px = 12 }) => (
  <AbsoluteFill style={{ pointerEvents: 'none' }}>
    {textes.map((t, i) => {
      const claque = claques[i];
      if (claque === undefined) return null;
      const p = positions[i] ?? positions[positions.length - 1];
      return (
        <React.Fragment key={t}>
          {f >= claque ? <Eclat x={p.x} y={p.y} t={f - claque} couleur={ROUGE} rayon={120} /> : null}
          <UnTampon f={f} claque={claque} barre={barres?.[i] ?? claque + 6} sortie={sortie} x={p.x} y={p.y} texte={t} px={px} rot={ROTS[i % ROTS.length]} i={i} />
        </React.Fragment>
      );
    })}
  </AbsoluteFill>
);

// ---------------------------------------------------------------------------------------------
// PanneauToxique (S10)
// ---------------------------------------------------------------------------------------------

/** Petite tête de mort pixel, ronde et sympathique (yeux brillants, sourire à dents). */
const CRANE = [
  '..ooooo..',
  '.ooooooo.',
  'ooooooooo',
  'owwoooweo',
  'oeeoooeeo',
  'ooooeoooo',
  '.ooooooo.',
  '..oeoeo..',
  '..ooooo..',
] as const;
const TEINTES_CRANE: Record<string, string> = { o: '#EDE3C8', e: '#2A1A2E', w: '#FFFFFF' };
const CELLULES_CRANE = avecContour(CRANE, TEINTES_CRANE);

export type PanneauToxiqueProps = {
  f: number;
  /** le panneau arrive (pop) */
  debut: number;
  /** « TOXIQUE » claque (secousse, éclat) ; défaut debut + 4 */
  claque?: number;
  sortie?: number;
  /** centre (px écran) */
  x?: number;
  y?: number;
  px?: number;
};
/** Panneau jaune à bord de chevrons noirs, crâne pixel qui dodeline + « TOXIQUE ». ≈ 640 × 200 px. */
export const PanneauToxique: React.FC<PanneauToxiqueProps> = ({ f, debut, claque = debut + 4, sortie, x = POSITIONS_DEFAUT.toxique.x, y = POSITIONS_DEFAUT.toxique.y, px = 12 }) => {
  const ps = popSortie(f, debut, sortie);
  if (!ps) return null;
  const fini = f >= claque;
  const ding = fini ? wobbleCos(f, claque, 0.26, 3.2, 7) : 0;
  const secousse = fini ? wobble(f, claque, 6, 3, 6) : 0;
  const souffle = noise('toxique', f / 18) * 3;
  const pc = Math.round(px * 1.1);
  const dodeline = Math.sin((f - debut) / 5) * 6;
  const machoire = fini && f < claque + 12 ? Math.round(Math.abs(Math.sin((f - claque) / 1.6)) * 2) : 0;
  return (
    <AbsoluteFill style={{ pointerEvents: 'none' }}>
      {fini ? <Eclat x={x} y={y} t={f - claque} couleur={JAUNE_DANGER} rayon={200} /> : null}
      <div style={{ position: 'absolute', left: x, top: y, opacity: ps.opa, transform: `translate(-50%, -50%) translateY(${souffle}px) rotate(${secousse - 2}deg) scale(${ps.echelle * (1 + ding * 0.4)}, ${ps.echelle * (1 - ding * 0.6)})`, transformOrigin: '50% 70%' }}>
        <div style={{ position: 'relative' }}>
          <div style={{ position: 'absolute', inset: 0, transform: 'translate(8px, 9px)', background: 'rgba(10,8,4,0.5)', clipPath: coinsPixel(8) }} />
          <div style={{ position: 'relative', padding: 12, clipPath: coinsPixel(8), background: `repeating-linear-gradient(-45deg, ${COULEURS.encre} 0 18px, ${JAUNE_DANGER} 18px 36px)` }}>
            <div style={{ background: COULEURS.encre, padding: 5, clipPath: coinsPixel(5) }}>
              <div style={{ background: fini && f < claque + 10 ? '#FFE27A' : JAUNE_DANGER, boxShadow: 'inset 0 5px 0 rgba(255,255,255,0.45), inset 0 -6px 0 rgba(120,70,0,0.35)', padding: `${Math.round(px * 1.2)}px ${Math.round(px * 2)}px`, display: 'flex', alignItems: 'center', gap: Math.round(px * 1.8), clipPath: coinsPixel(4) }}>
                <div style={{ position: 'relative', transform: `rotate(${dodeline}deg) translateY(${machoire}px)`, transformOrigin: '50% 90%' }}>
                  <Grille p={pc} l={CRANE[0].length + 2} h={CRANE.length + 2} cellules={CELLULES_CRANE} />
                </div>
                <Lettres texte={TEXTES.S10.toxique} {...traitPanneau(px, COULEURS.encre)} couleurRelief="#B07A00" />
              </div>
            </div>
          </div>
        </div>
      </div>
    </AbsoluteFill>
  );
};
