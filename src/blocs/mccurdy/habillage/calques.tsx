import React from 'react';
import { AbsoluteFill } from 'remotion';
import { E, kf, noise, wobble, wobbleCos } from '../../../anim/motion';
import { COULEURS, CX_UTILE, Lettres, TAMPON_CLAQUE, clamp01, coinsPixel, pxQuiTient } from '../../tunnel/habillage/index';
import { CompteurDollars, TamponAnnee as TamponAnneeV5, boiteCompteurDollars } from '../../pont/habillage/index';
import type { CompteurDollarsProps, TamponAnneeProps as TamponAnneeV5Props } from '../../pont/habillage/index';
import { TEXTES } from './textes';

// Calques 2D de la vidéo « le mannequin du train fantôme » (Elmer McCurdy), posés par les chapitres après leur <Stage>.
// Réglages des calques des vidéos 3 à 6 (importés, NON modifiés) + deux dessins neufs : l'étiquette « MANNEQUIN » collée
// de travers (S10) et l'affiche INVENTÉE « SHE FREAK · 1967 » (S13, à poser sur l'écran du cinéma).
// Tout est une fonction pure de f (image GLOBALE) ; positions en px écran (1080 × 1920) ; aucun import de timing.

/** Orange Halloween de la série HISTOIRES VRAIES (et du « mannequin » fluo). */
export const ORANGE_HALLOWEEN = '#FF7A1A';

// ---------------------------------------------------------------------------------------------
// 1) SÉRIE « HISTOIRES VRAIES » (nouvelle série : orange Halloween, icône crâne simple)
// ---------------------------------------------------------------------------------------------

/** Crâne cartoon (8 × 8) : '#' = blanc, '.' = vide (le fond orange passe par les yeux, le nez et entre les dents). */
export const ICONE_CRANE = ['.######.', '########', '#..##..#', '#..##..#', '########', '###..###', '.######.', '.#.##.#.'];
/** Série HISTOIRES VRAIES : orange Halloween. À passer tel quel à `PastilleSerie` (même gabarit que les autres séries). */
export const SERIE_HISTOIRES_VRAIES = { texte: TEXTES.serie, icone: ICONE_CRANE, fond: ORANGE_HALLOWEEN, clair: '#FFA65C', sombre: '#A8460A', demiTeinte: '#FFD9B0' };

// ---------------------------------------------------------------------------------------------
// 2) TAMPONS DATEURS (1976, 1911, 1977 ; suite 1916 → 1933 → 1967 → 1976 de S09)
// ---------------------------------------------------------------------------------------------

export type TamponAnneeProps = TamponAnneeV5Props;
/**
 * Tampon dateur (plaque crème, encre rouge, vidéo 3) : « 1976 » par défaut ; `texte={TEXTES.annees.S04}` (1911),
 * `TEXTES.annees.S12` (1977). (x, y) = centre (défaut 748, 800) ; il claque à `debut + TAMPON_CLAQUE` (5).
 */
export const TamponAnnee: React.FC<TamponAnneeProps> = ({ texte = TEXTES.annees.S01, ...r }) => <TamponAnneeV5 {...r} texte={texte} />;

export type SuiteTamponsProps = {
  f: number;
  /** image de DÉBUT de chaque coup de tampon (il claque à + TAMPON_CLAQUE) : une par année, dans l'ordre */
  debuts: number[];
  /** années (défaut 1916, 1933, 1967, 1976) */
  annees?: readonly string[];
  /** début de la sortie de toute la pile (8 images) ; absent = reste */
  fin?: number;
  /** centre du PREMIER tampon (défaut 700, 560) ; les suivants descendent en escalier vers la gauche */
  x?: number;
  y?: number;
  /** pas de l'escalier entre deux tampons (défaut −46, 112 px) */
  dx?: number;
  dy?: number;
  /** pixel de lettre (défaut 9) */
  px?: number;
};
/** Inclinaisons de la pile (le coup de tampon n'est jamais droit). */
const ROT_SUITE = [-7, 5, -4, 8];
/**
 * S09 : les années qui défilent. Chaque tampon claque sur son mot et s'EMPILE sur les précédents (escalier), les
 * anciens pâlissent un peu : on lit le temps qui passe d'un lieu à l'autre. Encombrement de la pile par défaut :
 * x ≈ 400-890, y ≈ 480-990.
 */
export const SuiteTampons: React.FC<SuiteTamponsProps> = ({ f, debuts, annees = TEXTES.annees.S09, fin, x = 700, y = 560, dx = -46, dy = 112, px = 9 }) => {
  if (!debuts.length || f < debuts[0]) return null;
  if (fin !== undefined && f >= fin + 8) return null;
  return (
    <AbsoluteFill style={{ pointerEvents: 'none' }}>
      {debuts.map((d, i) => {
        if (f < d || !annees[i]) return null;
        const suivant = debuts[i + 1];
        const pali = suivant !== undefined && f >= suivant + TAMPON_CLAQUE ? kf(f, [[suivant + TAMPON_CLAQUE, 1], [suivant + TAMPON_CLAQUE + 4, 0.62, E.out]]) : 1;
        return (
          <AbsoluteFill key={i} style={{ opacity: pali }}>
            <TamponAnneeV5 f={f} debut={d} fin={fin} texte={annees[i]} x={x + i * dx} y={y + i * dy} px={px} rot={ROT_SUITE[i % ROT_SUITE.length]} />
          </AbsoluteFill>
        );
      })}
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------------------------------------
// 3) COMPTEUR « 46 $ » (S05)
// ---------------------------------------------------------------------------------------------

export type Compteur46Props = CompteurDollarsProps;
/**
 * Compteur du butin de S05 : le billet vert de la vidéo 5, monte de 0 à « 46 $ » et CLAQUE à `fin` (ding de caisse,
 * jaune, éclats). Le chapitre peut le faire sortir (`sortie`) avant la grange. Défaut px 12.
 */
export const Compteur46: React.FC<Compteur46Props> = ({ total = TEXTES.S05.total, px = 12, ...r }) => <CompteurDollars {...r} total={total} px={px} />;
/** Encombrement (px écran) du compteur « 46 $ », centré sur (x, y). */
export const boiteCompteur46 = (p: { px?: number } = {}) => boiteCompteurDollars({ px: p.px ?? 12, total: TEXTES.S05.total });

// ---------------------------------------------------------------------------------------------
// 4) ÉTIQUETTE « MANNEQUIN » (S10 : collée sur Elmer, de travers)
// ---------------------------------------------------------------------------------------------

export type EtiquetteMannequinProps = {
  f: number;
  /** début du coup : elle arrive de face, se plaque à `debut + ETIQUETTE_COLLE` (5) = image du son (papier claqué) */
  debut: number;
  /** début de la sortie (6 images) ; absent = reste */
  fin?: number;
  /** centre de l'étiquette, px écran (le chapitre la pose sur la poitrine d'Elmer projetée) */
  x?: number;
  y?: number;
  /** pixel de lettre (défaut 9 : capitales de 63 px ; étiquette ≈ 600 × 150) */
  px?: number;
  /** inclinaison au repos, degrés (défaut −9 : de travers) */
  rot?: number;
  texte?: string;
};
export const ETIQUETTE_COLLE = 5;
const CREME = '#FFF1C9';
const KRAFT = '#C9A46A';
const ROUGE_ENCRE = '#C23426';

/**
 * Étiquette de papier crème bordée de kraft, « MANNEQUIN » à l'encre rouge, deux bouts de ruban adhésif aux coins.
 * Elle arrive grande et de face, se PLAQUE (écrasement, rebond), puis frémit à peine (le coin droit se soulève).
 */
export const EtiquetteMannequin: React.FC<EtiquetteMannequinProps> = ({ f, debut, fin, x = CX_UTILE, y = 820, px = 9, rot = -9, texte = TEXTES.S10.etiquette }) => {
  if (f < debut) return null;
  if (fin !== undefined && f >= fin + 6) return null;
  const imp = debut + ETIQUETTE_COLLE;
  const p = pxQuiTient(texte, px, 760);
  const plaque = kf(f, [[debut, 1.9], [imp, 1, E.inQuad]]);
  const opa = kf(f, [[debut, 0], [debut + 2, 1, E.linear]]);
  const ecr = wobbleCos(f, imp, 0.22, 3.2, 7);
  const r = rot + kf(f, [[debut, rot * -1.4], [imp, 0, E.inQuad]]) + wobble(f, imp, 3, 2.8, 6) + noise('etiq', f / 30) * 0.5;
  const sortie = fin !== undefined ? kf(f, [[fin, 1], [fin + 2, 1.06, E.out], [fin + 6, 0, E.in]]) : 1;
  const coin = f >= imp ? 4 + 3 * Math.max(0, noise('coin', f / 22)) : 0; // le coin se soulève un peu
  const ruban = (style: React.CSSProperties) => <div style={{ position: 'absolute', width: Math.round(p * 9), height: Math.round(p * 3.2), background: 'rgba(240,228,190,0.78)', boxShadow: '0 2px 3px rgba(0,0,0,0.18)', ...style }} />;
  return (
    <AbsoluteFill style={{ pointerEvents: 'none' }}>
      <div style={{ position: 'absolute', left: x, top: y, opacity: opa, transform: `translate(-50%, -50%) rotate(${r}deg) scale(${plaque * sortie * (1 + ecr * 0.6)}, ${plaque * sortie * (1 - ecr)})`, transformOrigin: '50% 50%' }}>
        <div style={{ position: 'relative', filter: `drop-shadow(${5 + coin}px ${7 + coin}px 0 rgba(20,12,6,0.45))` }}>
          <div style={{ background: KRAFT, padding: Math.round(p * 0.7), clipPath: coinsPixel(4) }}>
            <div style={{ background: CREME, boxShadow: `inset 0 0 0 ${Math.round(p * 0.45)}px ${ROUGE_ENCRE}, inset 0 0 0 ${Math.round(p * 0.9)}px ${CREME}, inset 0 0 0 ${Math.round(p * 1.1)}px ${ROUGE_ENCRE}`, padding: `${Math.round(p * 2.2)}px ${Math.round(p * 3)}px ${Math.round(p * 2)}px` }}>
              <Lettres texte={texte} px={p} couleur={ROUGE_ENCRE} />
            </div>
          </div>
          {ruban({ left: -p * 3, top: -p * 1.2, transform: 'rotate(-32deg)' })}
          {ruban({ right: -p * 3, bottom: -p * 1.2, transform: 'rotate(-28deg)' })}
        </div>
      </div>
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------------------------------------
// 5) AFFICHE INVENTÉE « SHE FREAK · 1967 » (S13)
// ---------------------------------------------------------------------------------------------

/** Silhouette menaçante du film (12 × 16) : 'k' = ombre violette, 'e' = yeux verts qui luisent. */
const FIGURE = [
  '....kkkk....',
  '...kkkkkk...',
  '..kkkkkkkk..',
  '..kkekkekk..',
  '..kkkkkkkk..',
  '.kkkkkkkkkk.',
  'kkkk.kk.kkkk',
  'kkk.kkkk.kkk',
  'kk..kkkk..kk',
  'k..kkkkkk..k',
  '...kkkkkk...',
  '..kkkkkkkk..',
  '..kkkkkkkk..',
  '.kkkkkkkkkk.',
  '.kkkkkkkkkk.',
  'kkkkkkkkkkkk',
];
/** La petite silhouette orange d'Elmer (5 × 12), raide, bras le long du corps. */
const ELMER = ['.###.', '.###.', '..#..', '#####', '#####', '#####', '#####', '.###.', '.#.#.', '.#.#.', '.#.#.', '##.##'];

const Pixels: React.FC<{ motif: string[]; p: number; couleurs: Record<string, string>; contour?: string; style?: React.CSSProperties }> = ({ motif, p, couleurs, contour, style }) => {
  const w = motif[0].length * p;
  const h = motif.length * p;
  const c = contour ? Math.max(2, Math.round(p * 0.35)) : 0;
  return (
    <svg width={w + 2 * c} height={h + 2 * c} viewBox={`${-c} ${-c} ${w + 2 * c} ${h + 2 * c}`} shapeRendering="crispEdges" style={{ display: 'block', overflow: 'visible', ...style }}>
      {contour ? motif.flatMap((l, y) => [...l].map((v, x) => (couleurs[v] ? <rect key={`o${x},${y}`} x={x * p - c} y={y * p - c} width={p + 2 * c} height={p + 2 * c} fill={contour} /> : null))) : null}
      {motif.flatMap((l, y) => [...l].map((v, x) => (couleurs[v] ? <rect key={`${x},${y}`} x={x * p} y={y * p} width={p + 0.3} height={p + 0.3} fill={couleurs[v]} /> : null)))}
    </svg>
  );
};

export type AfficheSheFreakProps = {
  /** largeur de l'affiche en px (défaut 600) ; hauteur = 1,5 × largeur (format affiche de cinéma) */
  largeur?: number;
  /** éclat 0…1 (défaut 1) : 0 = affiche à peine éclairée, 1 = écran plein feu (luminosité + halo orangé autour) */
  lueur?: number;
  /** image courante (facultatif) : les ampoules du cadre clignotent en chenillard ; absent = ampoules fixes */
  f?: number;
  style?: React.CSSProperties;
};
/** Hauteur de l'affiche pour une largeur donnée. */
export const hauteurAffiche = (largeur: number) => Math.round(largeur * 1.5);

/**
 * Affiche de film d'horreur INVENTÉE, en 2D, style affiche de foire des années 60 : ciel violet-magenta à rayons de
 * soleil, silhouette aux yeux verts dans un projecteur, chapiteau rayé rouge et crème, cadre d'ampoules, titre en
 * lettrage pixel de la chaîne (« SHE » vert acide, « FREAK » jaune à relief rouge), ruban « 1967 ». Dans le coin bas
 * gauche, la PETITE silhouette orange immobile (Elmer). Boîte : largeur × 1,5 largeur, coin haut-gauche à la position
 * du parent (le chapitre la pose sur `repereEcran`, ou la centre avec `style`).
 */
export const AfficheSheFreak: React.FC<AfficheSheFreakProps> = ({ largeur = 600, lueur = 1, f, style }) => {
  const L = largeur;
  const H = hauteurAffiche(L);
  const u = L / 600;
  const lu = clamp01(lueur);
  const bord = Math.round(16 * u);
  const iw = L - 2 * bord;
  const ih = H - 2 * bord;
  // titre
  const pxFreak = pxQuiTient(TEXTES.S13.titre[1], 17 * u, iw * 0.86, 2);
  const pxShe = pxFreak * 0.92;
  const reliefT = Math.max(2, Math.round(pxFreak * 0.6));
  const contourT = Math.max(2, Math.round(pxFreak * 0.4));
  // ampoules du cadre (chenillard si f est fourni)
  const nbH = 9;
  const nbV = 14;
  const ampoules: { x: number; y: number }[] = [];
  for (let i = 0; i < nbH; i++) ampoules.push({ x: bord / 2 + ((L - bord) * i) / (nbH - 1), y: bord / 2 });
  for (let i = 1; i < nbV; i++) ampoules.push({ x: L - bord / 2, y: bord / 2 + ((H - bord) * i) / (nbV - 1) });
  for (let i = nbH - 2; i >= 0; i--) ampoules.push({ x: bord / 2 + ((L - bord) * i) / (nbH - 1), y: H - bord / 2 });
  for (let i = nbV - 2; i >= 1; i--) ampoules.push({ x: bord / 2, y: bord / 2 + ((H - bord) * i) / (nbV - 1) });
  const pas = f === undefined ? -1 : Math.floor(f / 4);
  // chapiteau (bas)
  const tY = ih * 0.74; // pied du toit
  const tSommet = ih * 0.6;
  const tBas = ih * 0.94;
  const nbBandes = 8;
  const pFig = Math.round(12 * u);
  const pElmer = Math.max(2, Math.round(5.5 * u));
  return (
    <div style={{ position: 'relative', width: L, height: H, flexShrink: 0, ...style }}>
      {/* halo de l'écran (la lumière de l'affiche « déborde ») */}
      <div style={{ position: 'absolute', left: -L * 0.12, top: -L * 0.12, width: L * 1.24, height: H + L * 0.24, borderRadius: L * 0.2, background: `radial-gradient(closest-side, rgba(255,140,60,${0.5 * lu}), rgba(255,90,40,0))`, filter: `blur(${Math.round(20 * u)}px)` }} />
      <div style={{ position: 'absolute', inset: 0, filter: `brightness(${0.55 + 0.5 * lu}) saturate(${0.8 + 0.3 * lu})` }}>
        {/* cadre crème */}
        <div style={{ position: 'absolute', inset: 0, background: '#F3E2B8', boxShadow: `inset 0 0 0 ${Math.round(4 * u)}px #8A2A12` }} />
        {/* le tableau */}
        <div style={{ position: 'absolute', left: bord, top: bord, width: iw, height: ih, overflow: 'hidden', background: 'linear-gradient(180deg, #1E0836 0%, #4A0C5E 30%, #A3166E 58%, #FF5A1F 78%, #FFB13B 100%)' }}>
          {/* rayons de soleil de foire, partant du projecteur */}
          <div style={{ position: 'absolute', left: -iw, top: ih * 0.4 - iw * 1.2, width: iw * 3, height: iw * 2.4, background: `repeating-conic-gradient(from 0deg at 50% 50%, rgba(255,212,59,0.22) 0deg 7deg, rgba(255,212,59,0) 7deg 15deg)` }} />
          {/* projecteur jaune derrière la silhouette */}
          <div style={{ position: 'absolute', left: iw / 2 - iw * 0.34, top: ih * 0.27, width: iw * 0.68, height: iw * 0.68, borderRadius: '50%', background: 'radial-gradient(circle, #FFF2A8 0%, #FFD43B 45%, #FF9A1F 75%, rgba(255,120,30,0) 100%)' }} />
          {/* la silhouette du film */}
          <div style={{ position: 'absolute', left: iw / 2 - (FIGURE[0].length * pFig) / 2, top: ih * 0.36 }}>
            <Pixels motif={FIGURE} p={pFig} couleurs={{ k: '#2A0838', e: '#9CFF3A' }} />
          </div>
          {/* chapiteau rayé rouge et crème */}
          <svg width={iw} height={ih} viewBox={`0 0 ${iw} ${ih}`} style={{ position: 'absolute', left: 0, top: 0 }} shapeRendering="crispEdges">
            {Array.from({ length: nbBandes }, (_, i) => {
              const x0 = (iw * i) / nbBandes;
              const x1 = (iw * (i + 1)) / nbBandes;
              return <polygon key={`t${i}`} points={`${iw / 2},${tSommet} ${x0},${tY} ${x1},${tY}`} fill={i % 2 ? '#F3E2B8' : '#D7261E'} />;
            })}
            {Array.from({ length: nbBandes }, (_, i) => (
              <rect key={`m${i}`} x={(iw * i) / nbBandes} y={tY} width={iw / nbBandes + 0.5} height={tBas - tY} fill={i % 2 ? '#C9B98E' : '#A81C17'} />
            ))}
            {/* festons du toit */}
            {Array.from({ length: nbBandes }, (_, i) => (
              <rect key={`f${i}`} x={(iw * i) / nbBandes + 4 * u} y={tY} width={iw / nbBandes - 8 * u} height={14 * u} fill={i % 2 ? '#D7261E' : '#F3E2B8'} />
            ))}
            {/* entrée sombre du chapiteau */}
            <polygon points={`${iw * 0.4},${tBas} ${iw * 0.5},${tY + 30 * u} ${iw * 0.6},${tBas}`} fill="#1E0836" />
            {/* drapeau au sommet */}
            <rect x={iw / 2 - 2 * u} y={tSommet - 46 * u} width={4 * u} height={46 * u} fill="#2A0838" />
            <polygon points={`${iw / 2 + 2 * u},${tSommet - 46 * u} ${iw / 2 + 34 * u},${tSommet - 36 * u} ${iw / 2 + 2 * u},${tSommet - 26 * u}`} fill="#9CFF3A" />
            {/* sol */}
            <rect x={0} y={tBas} width={iw} height={ih - tBas} fill="#2A0838" />
          </svg>
          {/* titre */}
          <div style={{ position: 'absolute', left: 0, width: iw, top: ih * 0.035, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: Math.round(pxFreak * 0.9) }}>
            <div style={{ transform: 'rotate(-4deg)' }}>
              <Lettres texte={TEXTES.S13.titre[0]} px={pxShe} couleur="#9CFF3A" contour={contourT} couleurContour="#1A0820" relief={reliefT} couleurRelief="#2E6B12" reflet />
            </div>
            <div style={{ transform: 'rotate(-2deg) scale(1.02, 1.08)' }}>
              <Lettres texte={TEXTES.S13.titre[1]} px={pxFreak} couleur={COULEURS.jaune} contour={contourT} couleurContour="#1A0820" relief={reliefT} couleurRelief="#D7261E" reflet />
            </div>
          </div>
          {/* la petite silhouette orange immobile, dans le coin bas gauche */}
          <div style={{ position: 'absolute', left: iw * 0.07, top: tBas - ELMER.length * pElmer - 2 * u, filter: `drop-shadow(0 0 ${Math.round(6 * u)}px rgba(255,122,26,0.9))` }}>
            <Pixels motif={ELMER} p={pElmer} couleurs={{ '#': ORANGE_HALLOWEEN }} contour="#1A0820" />
          </div>
          {/* ruban « 1967 » */}
          <div style={{ position: 'absolute', left: iw / 2, top: ih * 0.835, transform: 'translateX(-50%) rotate(-3deg)' }}>
            <div style={{ position: 'relative', background: '#1A0820', padding: Math.round(4 * u), clipPath: coinsPixel(Math.max(2, Math.round(4 * u))) }}>
              <div style={{ background: '#D7261E', padding: `${Math.round(10 * u)}px ${Math.round(22 * u)}px`, boxShadow: `inset 0 ${Math.round(4 * u)}px 0 rgba(255,255,255,0.2)` }}>
                <Lettres texte={TEXTES.S13.annee} px={7 * u} couleur={COULEURS.blanc} relief={Math.max(2, Math.round(3.5 * u))} couleurRelief="#5A0A0A" />
              </div>
            </div>
          </div>
          {/* grain d'affiche usée */}
          <div style={{ position: 'absolute', inset: 0, background: 'radial-gradient(ellipse at 50% 45%, rgba(0,0,0,0) 55%, rgba(20,4,20,0.45) 100%)' }} />
        </div>
        {/* ampoules de foire */}
        <svg width={L} height={H} style={{ position: 'absolute', left: 0, top: 0, overflow: 'visible' }}>
          {ampoules.map((a, i) => {
            const on = pas < 0 ? true : (i + pas) % 3 !== 0;
            const r = 5.5 * u;
            return (
              <g key={i}>
                {on ? <circle cx={a.x} cy={a.y} r={r * 2.2} fill="rgba(255,220,120,0.35)" /> : null}
                <circle cx={a.x} cy={a.y} r={r} fill={on ? '#FFF2B0' : '#8A6A3A'} stroke="#5A2A10" strokeWidth={1.5 * u} />
              </g>
            );
          })}
        </svg>
      </div>
      {/* reflet de l'écran (très léger, il bouge avec la lueur) */}
      <div style={{ position: 'absolute', inset: 0, background: `linear-gradient(115deg, rgba(255,255,255,${0.1 * lu}) 0%, rgba(255,255,255,0) 35%)`, pointerEvents: 'none' }} />
    </div>
  );
};
