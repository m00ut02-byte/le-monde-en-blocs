import React from 'react';
import { AbsoluteFill } from 'remotion';
import { E, kf, noise, wobble, wobbleCos } from '../../../anim/motion';
import { valeurCompteur } from '../../pont/habillage/index';
import { COULEURS, CX_UTILE, Lettres, SAFE, unites } from '../../gibraltar/habillage/index';
import type { PointEcran } from '../../gibraltar/habillage/index';
import { clamp, clamp01, coinsPixel, traitPanneau } from '../../tunnel/habillage/index';
import { TEXTES } from './textes';

// Calques 2D de la vidéo « comment quatre murs deviennent une maison » (série CHANTIERS). Ton vif et propre : pop
// élastique à l'arrivée, un « ding » discret à l'instant clé, rien de criard. Lettrage de la vidéo 13 (« → ≈ / É È Ê ' : »),
// importé tel quel. Dessin neuf : hook à taille par mot (« → » que HookKaraoke ne sait pas écrire), étiquette
// « LIMITE DU GEL » au bout d'un pointillé, médaillon pixel du sucre trempé, « ≈ 1/3 » à flèche de chaleur, compteur
// goutte « 10 L / JOUR », plaque « VMC » à ventilateur qui tourne.
// Tout est une fonction pure de f (image GLOBALE) ; positions en px écran (1080 × 1920) ; aucun import de timing.

const W = 1080;
const H = 1920;
const CREME = '#F6E7C1';
const BLEU_EAU = '#3C8FD0';
const BLEU_CLAIR = '#8FD3F5';
const GLACE = '#CFEFFF';
const ORANGE = '#FF9A1F';

const h01 = (a: number, b: number, s = 0) => {
  const v = Math.sin(a * 127.1 + b * 311.7 + s * 74.7) * 43758.5453;
  return v - Math.floor(v);
};
type Cellule = [number, number, string];

/** Une grille de pixels : `cellules` = [x, y, couleur]. */
const Grille: React.FC<{ p: number; l: number; h: number; cellules: Cellule[]; style?: React.CSSProperties }> = ({ p, l, h, cellules, style }) => (
  <svg width={l * p} height={h * p} shapeRendering="crispEdges" style={{ display: 'block', flexShrink: 0, overflow: 'visible', ...style }}>
    {cellules.map(([x, y, c], i) => (
      <rect key={i} x={x * p} y={y * p} width={p + 0.3} height={p + 0.3} fill={c} />
    ))}
  </svg>
);
const motif = (lignes: readonly string[], teintes: Record<string, string>, dx = 0, dy = 0): Cellule[] =>
  lignes.flatMap((l, y) => [...l].flatMap((v, x) => (teintes[v] ? [[x + dx, y + dy, teintes[v]] as Cellule] : [])));

/** Losange qui s'ouvre et éclats carrés au « ding » (t = images depuis le ding), centré en (x, y) px écran. */
const Eclat: React.FC<{ x: number; y: number; t: number; couleur?: string; rayon?: number }> = ({ x, y, t, couleur = COULEURS.jaune, rayon = 150 }) => {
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

/** Coque des panneaux (celle de la vidéo 13) : lisere clair (chaud à l'instant clé), fond sombre, ombre, coins pixel. */
const Coque: React.FC<{ lisere: string; children: React.ReactNode; pad: string }> = ({ lisere, children, pad }) => (
  <div style={{ position: 'relative' }}>
    <div style={{ position: 'absolute', inset: 0, transform: 'translate(7px, 8px)', background: 'rgba(10,14,24,0.5)', clipPath: coinsPixel(6) }} />
    <div style={{ position: 'relative', background: lisere, padding: 5, clipPath: coinsPixel(6) }}>
      <div style={{ background: 'rgba(14,24,38,0.95)', boxShadow: 'inset 0 4px 0 rgba(255,255,255,0.08), inset 0 -5px 0 rgba(0,0,0,0.4)', padding: pad, clipPath: coinsPixel(4) }}>{children}</div>
    </div>
  </div>
);

/** Arrivée élastique (pop) et sortie (gonfle puis disparaît) communes ; null = rien à dessiner. */
function popSortie(f: number, debut: number, sortie: number | undefined, duree = 7): { echelle: number; opa: number } | null {
  if (f < debut) return null;
  if (sortie !== undefined && f >= sortie + duree) return null;
  const pop = kf(f, [[debut, 0.45], [debut + 7, 1, E.outBack]]);
  const opa = kf(f, [[debut, 0], [debut + 3, 1, E.linear]]);
  const s = sortie !== undefined ? kf(f, [[sortie, 1], [sortie + 2, 1.07, E.out], [sortie + duree, 0, E.in]]) : 1;
  return { echelle: pop * s, opa: opa * Math.min(1, s * 1.5) };
}

// ---------------------------------------------------------------------------------------------
// 0) POSITIONS PAR DÉFAUT
// ---------------------------------------------------------------------------------------------

/** Positions par défaut (px écran). Tout dans le HAUT (y ≤ 500) sauf la ligne du gel, qui suit la 3D. */
export const POSITIONS_DEFAUT = {
  /** S03 : tracé du pointillé « limite du gel » (du début au BOUT : l'étiquette se pose au bout) */
  gel: { points: [{ x: 70, y: 1090 }, { x: 930, y: 1090 }] as PointEcran[] },
  /** S04 : centre du médaillon du sucre (≈ 340 px de diamètre) */
  sucre: { x: CX_UTILE, y: 350 },
  /** S10, S12, S14 : centres des plaques */
  tiers: { x: CX_UTILE, y: 340 },
  litres: { x: CX_UTILE, y: 340 },
  vmc: { x: CX_UTILE, y: 340 },
} as const;

// ---------------------------------------------------------------------------------------------
// 1) HOOK « 4 MURS → / UNE MAISON » (mécanique de HookKaraoke, v3, + taille par mot et « → »)
// ---------------------------------------------------------------------------------------------

export type MotHookMaison = {
  texte: string;
  /** image (globale) où la voix dit ce mot : il saute (et s'allume s'il n'est pas clé) ; absent = jamais dit */
  allume?: number;
  /** pixel de lettre de ce mot (défaut : celui de la ligne) */
  px?: number;
  /** mot-clé : toujours jaune, gros coup de poing et éclat quand il est dit */
  cle?: boolean;
};
export type LigneHookMaison = { mots: MotHookMaison[]; px: number; rot?: number };
const CASCADE = 1; // = HOOK_CASCADE de la vidéo 3 (sortieHook / derniereImageHook sont repris tels quels)
const EFFACE = 4; // = HOOK_EFFACE
const ECART_MOT = 3.4;
const traitHook = (px: number) => ({ c: Math.max(4, Math.round(px * 0.5)), relief: Math.round(px * 0.75) });

/** Largeur (px écran) de chaque ligne, lettres seules (contrôle : < 884, la zone utile). */
export const largeursHookMaison = (lignes: LigneHookMaison[]) => lignes.map((l) => l.mots.reduce((s, m) => s + unites(m.texte) * (m.px ?? l.px), 0) + (l.mots.length - 1) * l.px * ECART_MOT);
/** Hauteur (px écran) d'une ligne du hook. */
const hauteurLigne = (l: LigneHookMaison) => Math.max(...l.mots.map((m) => { const px = m.px ?? l.px; const { c, relief } = traitHook(px); return 7 * px + 2 * c + relief; }));
/** Hauteur totale du bloc (lignes + marges de 14 px). */
export const hauteurHookMaison = (lignes: LigneHookMaison[]) => lignes.reduce((s, l, i) => s + hauteurLigne(l) + (i ? 14 : 0), 0);

export type HookMaisonProps = {
  f: number;
  lignes: LigneHookMaison[];
  /** début de la sortie en cascade (sortieHook de la vidéo 3) */
  sortie: number;
  /** première image du plan suivant : plus RIEN à partir d'elle */
  coupe: number;
  /** image d'un choc dans l'image (le hook sursaute) */
  impact?: number;
  haut?: number;
  cx?: number;
};

/** Hook karaoké : complet et lisible dès l'image 0 ; le mot dit s'allume en jaune et saute ; le mot-clé claque avec un éclat. */
export const HookMaison: React.FC<HookMaisonProps> = ({ f, lignes, sortie: debutSortie, coupe, impact, haut = 300, cx = CX_UTILE }) => {
  if (f >= coupe) return null;
  const choc = impact === undefined ? 0 : wobble(f, impact, 16, 3.6, 7.5);
  const chocEcr = impact === undefined ? 0 : wobbleCos(f, impact, 0.07, 3.6, 8);
  // mot allumé = le dernier mot DIT (hors mots-clés, toujours jaunes)
  let tAllume = -Infinity;
  for (const l of lignes) for (const m of l.mots) if (m.allume !== undefined && f >= m.allume && m.allume >= tAllume) tAllume = m.allume;
  return (
    <div style={{ position: 'absolute', left: cx - 470, width: 940, top: haut, display: 'flex', flexDirection: 'column', alignItems: 'center', transform: `translateY(${choc}px) scale(${1 + chocEcr * 0.6}, ${1 - chocEcr})`, transformOrigin: '50% 100%' }}>
      {lignes.map((l, i) => {
        const hauteur = hauteurLigne(l);
        const marge = i === 0 ? 0 : 14;
        const t0 = -12 + 2 * i;
        const e = debutSortie + i * CASCADE;
        if (f < t0 || f >= e + EFFACE) return <div key={i} style={{ height: hauteur, marginTop: marge }} />;
        const pop = kf(f, [[t0, 0.72], [t0 + 5, 1, E.outBack]]);
        const ecr = wobbleCos(f, t0, 0.38, 2.6, 6.5);
        const sortie = kf(f, [[e, 1], [e + 2, 1.1, E.out], [e + EFFACE, 0.55, E.in]]);
        const montee = kf(f, [[e + 2, 0], [e + EFFACE, -70, E.in]]);
        const flotte = noise(`hookMaison${i}`, f / 14) * 3;
        const cMax = traitHook(l.px).c;
        return (
          <div
            key={i}
            style={{
              height: hauteur,
              marginTop: marge,
              display: 'flex',
              justifyContent: 'center',
              alignItems: 'flex-end',
              columnGap: l.px * ECART_MOT,
              transform: `translateY(${montee + flotte}px) rotate(${l.rot ?? 0}deg) scale(${pop * sortie * (1 + ecr * 0.7)}, ${pop * sortie * (1 - ecr)})`,
              transformOrigin: '50% 90%',
              filter: `drop-shadow(0 ${cMax}px ${cMax * 2.4}px rgba(8,5,3,0.55)) drop-shadow(0 0 ${cMax * 7}px rgba(8,5,3,0.3))`,
            }}
          >
            {l.mots.map((m) => {
              const px = m.px ?? l.px;
              const { c, relief } = traitHook(px);
              const dit = m.allume !== undefined && f >= m.allume;
              const on = !m.cle && dit && m.allume === tAllume;
              const saut = dit ? wobbleCos(f, m.allume as number, m.cle ? 0.26 : 0.13, 3.2, 7) : 0;
              const leve = on ? -5 : m.cle && dit ? -kf(f, [[m.allume as number, 0], [(m.allume as number) + 3, 8, E.out], [(m.allume as number) + 10, 3, E.inOut]]) : 0;
              const couleur = m.cle || on ? COULEURS.jaune : COULEURS.blanc;
              const tc = dit && m.cle ? f - (m.allume as number) : -1;
              return (
                <div key={m.texte} style={{ position: 'relative', transform: `translateY(${leve}px) scale(${1 + saut * 0.6 + (on ? 0.04 : 0)}, ${1 - saut + (on ? 0.04 : 0)})`, transformOrigin: '50% 90%', flexShrink: 0 }}>
                  {tc >= 0 && tc < 12 ? (
                    <svg width={1} height={1} style={{ position: 'absolute', left: '50%', top: '50%', overflow: 'visible' }}>
                      <rect x={-(130 + tc * 30)} y={-(130 + tc * 30)} width={2 * (130 + tc * 30)} height={2 * (130 + tc * 30)} fill="none" stroke={COULEURS.jaune} strokeWidth={Math.max(1, 12 - tc)} opacity={0.8 * (1 - tc / 12)} transform="rotate(45)" />
                      {Array.from({ length: 12 }, (_, k) => {
                        const a = (k / 12) * Math.PI * 2 + (h01(k, 3) - 0.5) * 0.4;
                        const d = (190 + 120 * h01(k, 5)) * (1 - Math.pow(1 - clamp01(tc / 10), 3));
                        const s = (12 + 10 * h01(k, 8)) * (1 - tc / 12);
                        return <rect key={k} x={Math.cos(a) * d * 1.5 - s / 2} y={Math.sin(a) * d * 0.55 - s / 2} width={s} height={s} fill={k % 2 ? COULEURS.blanc : COULEURS.jaune} stroke={COULEURS.encre} strokeWidth={3} />;
                      })}
                    </svg>
                  ) : null}
                  <Lettres texte={m.texte} px={px} couleur={couleur} contour={c} couleurContour={COULEURS.encre} relief={relief} couleurRelief={COULEURS.relief} reflet />
                </div>
              );
            })}
          </div>
        );
      })}
    </div>
  );
};

// ---------------------------------------------------------------------------------------------
// 2) S03 : « LIMITE DU GEL » au bout d'un pointillé bleu glace
// ---------------------------------------------------------------------------------------------

export type EtiquetteGelProps = {
  f: number;
  /** le pointillé se déroule le long de `points`, de debut à `etiquette` */
  debut: number;
  /** l'étiquette se pose au BOUT de la ligne (pop élastique, petit éclat bleu) */
  etiquette: number;
  /** sortie (7 images) ; absent = reste */
  sortie?: number;
  /** tracé de la ligne (≥ 2 points, px écran, du début au bout ; peut bouger à chaque image) */
  points?: PointEcran[];
  /** milieu du BAS de l'étiquette (défaut : au-dessus du bout, côté intérieur de l'écran) */
  position?: PointEcran;
  /** false = pas de pointillé 2D (la brique 3D le dessine déjà) : seuls la borne du bout et l'étiquette */
  trait?: boolean;
  /** pixel de lettre (défaut 7 : capitales de 49 px) */
  px?: number;
};
// Flocon pixel (7 × 7) de l'étiquette.
const FLOCON = ['...#...', '.#.#.#.', '..###..', '#######', '..###..', '.#.#.#.', '...#...'];

/** Pointillé bleu glace qui se déroule (pavés carrés à contour sombre) ; au bout, une borne et l'étiquette « LIMITE DU GEL ». */
export const EtiquetteGel: React.FC<EtiquetteGelProps> = ({ f, debut, etiquette, sortie, points = POSITIONS_DEFAUT.gel.points, position, trait = true, px = 7 }) => {
  if (points.length < 2) return null;
  const ps = popSortie(f, trait ? debut : etiquette, sortie);
  if (!ps) return null;
  const cumul = [0];
  for (let i = 1; i < points.length; i++) cumul.push(cumul[i - 1] + Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y));
  const total = cumul[cumul.length - 1] || 1;
  const a = (d: number): PointEcran => {
    const dd = clamp(d, 0, total);
    let i = 1;
    while (i < points.length - 1 && cumul[i] < dd) i++;
    const u = (dd - cumul[i - 1]) / (cumul[i] - cumul[i - 1] || 1);
    return { x: points[i - 1].x + (points[i].x - points[i - 1].x) * u, y: points[i - 1].y + (points[i].y - points[i - 1].y) * u };
  };
  const p = trait ? 1 - Math.pow(1 - clamp01((f - debut) / Math.max(1, etiquette - debut)), 3) : 1;
  const pas = 34;
  const n = Math.max(2, Math.floor(total / pas));
  const bout = points[points.length - 1];
  const pose = f >= etiquette;
  const te = f - etiquette;
  // une lueur parcourt le pointillé après la pose (la ligne reste vivante)
  const onde = pose ? ((te * 0.05) % 1.5) - 0.25 : -1;
  // étiquette : mesure, puis placée au-dessus du bout, rentrée dans l'écran
  const largTexte = unites(TEXTES.S03.gel) * px + (traitPanneau(px, '').relief ?? 0);
  const pI = Math.round(px * 0.9);
  const largeur = 7 * pI + Math.round(px * 1.8) + largTexte + 2 * Math.round(px * 2.2) + 10;
  const versGauche = bout.x > W / 2;
  const voulu = position ?? { x: versGauche ? bout.x - largeur / 2 + 26 : bout.x + largeur / 2 - 26, y: bout.y - 26 };
  const ex = clamp(voulu.x, SAFE.gauche + largeur / 2, W - SAFE.droite - largeur / 2);
  const popE = pose ? kf(f, [[etiquette, 0.3], [etiquette + 7, 1, E.outBack]]) : 0;
  const ecr = pose ? wobbleCos(f, etiquette + 3, 0.2, 3, 6.5) : 0;
  const scint = Math.floor(f / 5) % 4;
  return (
    <AbsoluteFill style={{ pointerEvents: 'none', opacity: ps.opa }}>
      <svg width={W} height={H} style={{ position: 'absolute', inset: 0, overflow: 'visible' }}>
        {trait
          ? Array.from({ length: n }, (_, i) => {
              const u = (i + 0.5) / n;
              if (u > p) return null;
              const q = a(u * total);
              const neuf = clamp01((p - u) * n * 0.5);
              const lueur = pose ? Math.max(0, 1 - Math.abs(u - onde) * 8) : 0;
              const s = (12 + 6 * lueur) * (0.5 + 0.5 * neuf);
              return (
                <g key={i}>
                  <rect x={q.x - s / 2 - 4} y={q.y - s / 2 - 4} width={s + 8} height={s + 8} fill={COULEURS.encre} opacity={0.85} />
                  <rect x={q.x - s / 2} y={q.y - s / 2} width={s} height={s} fill={lueur > 0.4 ? '#FFFFFF' : BLEU_CLAIR} />
                </g>
              );
            })
          : null}
        {/* borne au bout de la ligne */}
        {pose ? (
          <g transform={`translate(${bout.x} ${bout.y}) scale(${popE * (1 + ecr * 0.5)})`}>
            <rect x={-17} y={-17} width={34} height={34} fill={COULEURS.encre} />
            <rect x={-11} y={-11} width={22} height={22} fill={GLACE} />
            <rect x={-11} y={-11} width={22} height={6} fill="#FFFFFF" />
          </g>
        ) : null}
      </svg>
      {pose ? (
        <div style={{ position: 'absolute', left: ex, top: voulu.y + noise('gel', f / 17) * 3, width: largeur, marginLeft: -largeur / 2, transform: `translateY(-100%) rotate(${wobble(f, etiquette, 5, 2.4, 6)}deg) scale(${ps.echelle * popE * (1 + ecr * 0.6)}, ${ps.echelle * popE * (1 - ecr)})`, transformOrigin: `${versGauche ? 85 : 15}% 100%` }}>
          <div style={{ position: 'relative' }}>
            <div style={{ position: 'absolute', inset: 0, transform: 'translate(6px, 7px)', background: 'rgba(8,14,26,0.5)', clipPath: coinsPixel(6) }} />
            <div style={{ position: 'relative', background: te < 10 ? '#FFFFFF' : GLACE, padding: 5, clipPath: coinsPixel(6) }}>
              <div style={{ background: 'rgba(12,30,54,0.96)', boxShadow: 'inset 0 4px 0 rgba(255,255,255,0.12), inset 0 -5px 0 rgba(0,0,0,0.4)', padding: `${Math.round(px * 1.7)}px ${Math.round(px * 2.2)}px`, clipPath: coinsPixel(4), display: 'flex', alignItems: 'center', gap: Math.round(px * 1.8) }}>
                <Grille p={pI} l={7} h={7} cellules={motif(FLOCON, { '#': BLEU_CLAIR }).map(([x, y, c]) => [x, y, (x + y + scint) % 4 === 0 ? '#FFFFFF' : c] as Cellule)} style={{ transform: `rotate(${Math.round(te / 4) * 15}deg)` }} />
                <Lettres texte={TEXTES.S03.gel} {...traitPanneau(px, '#E9FCFF')} />
              </div>
            </div>
          </div>
        </div>
      ) : null}
      {pose ? <Eclat x={bout.x} y={bout.y} t={te} couleur={BLEU_CLAIR} rayon={60} /> : null}
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------------------------------------
// 3) S04 : MÉDAILLON DU SUCRE — un sucre trempé dans un café brunit du bas vers le haut
// ---------------------------------------------------------------------------------------------

export type MedaillonSucreProps = {
  f: number;
  /** le médaillon arrive (pop élastique) ; le sucre est tenu au-dessus de la tasse */
  debut: number;
  /** le sucre plonge dans le café (plouf, gouttelettes) : le café commence à monter */
  trempe: number;
  /** le sucre est brun jusqu'en haut */
  fin: number;
  /** sortie (7 images) ; absent = reste */
  sortie?: number;
  x?: number;
  y?: number;
  /** pixel du dessin (défaut 13 : médaillon de 26 × 13 = 338 px) */
  p?: number;
};

const N_MED = 26;
const C_MED = (N_MED - 1) / 2;
// Tasse vue de côté, un peu d'en haut (x 7-21, rangs 10-20) : o = contour, c = café, k = reflet du café, w = faïence,
// s = ombre de la faïence, t = soucoupe, T = ombre de la soucoupe.
const TASSE = [
  '.ooooooooooo....', // 10 : bord arrière
  'occkkccccccco...', // 11 : surface du café
  'owwwwwwwwwwwo...', // 12 : bord avant
  'owwwwwwwwwwsoooo', // 13 : anse
  'owwwwwwwwwwso..o', // 14
  'owwwwwwwwwwso..o', // 15
  'owwwwwwwwwwsoooo', // 16
  '.owwwwwwwwso....', // 17
  '..oooooooooo....', // 18
];
const TEINTES_TASSE: Record<string, string> = { o: COULEURS.encre, c: '#4A2810', k: '#7A4A22', w: '#FBF8F1', s: '#D6CFC0' };

/** Médaillon rond en pixel : fond bleu cuisine, tasse de café sur sa soucoupe ; le sucre tombe, plonge et brunit rang par rang. ≈ 340 px. */
export const MedaillonSucre: React.FC<MedaillonSucreProps> = ({ f, debut, trempe, fin, sortie, x = POSITIONS_DEFAUT.sucre.x, y = POSITIONS_DEFAUT.sucre.y, p = 13 }) => {
  const ps = popSortie(f, debut, sortie);
  if (!ps) return null;
  const cel: Cellule[] = [];
  const dans = (cx: number, cy: number) => Math.hypot(cx - C_MED, cy - C_MED);
  // fond, anneau crème, contour
  for (let j = 0; j < N_MED; j++)
    for (let i = 0; i < N_MED; i++) {
      const d = dans(i, j);
      if (d > 12.9) continue;
      if (d > 11.9) cel.push([i, j, COULEURS.encre]);
      else if (d > 10.4) {
        const dir = (i - C_MED) + (j - C_MED); // haut-gauche éclairé, bas-droite dans l'ombre
        cel.push([i, j, dir < -6 ? '#FFFFFF' : dir > 6 ? '#D9C08A' : CREME]);
      } else if (j >= 21) cel.push([i, j, (i + (j % 2)) % 4 === 0 ? '#9A6431' : '#B07A4A']); // table
      else cel.push([i, j, j < 11 ? '#BFDDEE' : '#A9CFE4']);
    }
  // soucoupe
  for (let i = 5; i <= 20; i++) cel.push([i, 19, i === 5 || i === 20 ? COULEURS.encre : '#FBF8F1']);
  for (let i = 6; i <= 19; i++) cel.push([i, 20, i === 6 || i === 19 ? COULEURS.encre : '#D6CFC0']);
  // tasse (les reflets du café bougent un peu)
  const ride = Math.floor(f / 4) % 3;
  cel.push(...motif(TASSE, TEINTES_TASSE, 7, 10).map(([cx, cy, c]) => (cy === 11 && c !== COULEURS.encre ? ([cx, cy, (cx + ride) % 5 === 0 ? '#7A4A22' : '#4A2810'] as Cellule) : ([cx, cy, c] as Cellule))));
  // le sucre : 6 × 7 au-dessus de la surface (contour en x 9 et 16) ; il tombe du haut du médaillon (rogné par le
  // cercle) et plonge dans le café à `trempe`, puis le café le brunit rang par rang, du bas vers le haut
  const descente = Math.round(kf(f, [[debut + 3, 9], [trempe, 0, E.inQuad]]));
  const tt = f - trempe;
  const imbibe = f < trempe ? 0 : kf(f, [[trempe, 0.1], [fin, 1, E.out]]);
  const rangsBruns = imbibe * 7;
  const rebond = tt >= 0 && tt < 6 ? (tt < 3 ? 1 : 0) : 0;
  const pose = (cx: number, cy: number, c: string) => dans(cx, cy) <= 10.4 && cel.push([cx, cy, c]);
  for (let r = 0; r < 7; r++) {
    const cy = 5 + r - descente + rebond; // rang 11 = surface du café
    if (cy > 11) continue;
    const depuisBas = 6 - r; // 0 = rang de la surface
    for (let c = 0; c < 6; c++) {
      const cx = 10 + c;
      const grain = h01(cx, r, 3) > 0.7;
      let couleur: string;
      if (depuisBas < Math.floor(rangsBruns)) couleur = c === 5 ? '#6E3B18' : grain ? '#B8783E' : '#9C5B2A';
      else if (depuisBas < rangsBruns + 0.6 && imbibe > 0) couleur = c === 5 ? '#B98A55' : '#D9A86A';
      else couleur = c === 5 ? '#D3CEC3' : r === 0 ? '#FFFFFF' : grain ? '#E6E3DC' : '#FFFFFF';
      if (cy === 11) couleur = c === 5 ? '#5A2F12' : '#7E4A22';
      pose(cx, cy, couleur);
    }
    // contour du sucre pour qu'il se détache du fond clair
    pose(9, cy, COULEURS.encre);
    pose(16, cy, COULEURS.encre);
    if (r === 0) for (let c = 9; c <= 16; c++) pose(c, cy - 1, COULEURS.encre);
  }
  // plouf : gouttelettes de café
  if (tt >= 0 && tt < 9) {
    const h = Math.round(tt < 4 ? tt : 8 - tt);
    if (h >= 0) cel.push([8, 10 - h, '#7A4A22'], [17, 10 - h, '#7A4A22'], [7, 11 - Math.round(h / 2), '#4A2810'], [18, 11 - Math.round(h / 2), '#4A2810']);
  }
  // vapeur du café (deux volutes qui montent sans arrêt)
  for (let k = 0; k < 2; k++) {
    const x0 = k === 0 ? 17 : 19;
    for (let s = 0; s < 3; s++) {
      const ph = (f / 5 + s * 2.3 + k * 1.1) % 7;
      const cy = Math.round(9 - ph);
      const cx = x0 + Math.round(Math.sin((f / 7) + s + k) * 0.8);
      if (cy >= 3 && dans(cx, cy) < 10.4 && !(cx >= 9 && cx <= 16)) cel.push([cx, cy, `rgba(255,255,255,${(0.9 * (1 - ph / 7)).toFixed(2)})`]);
    }
  }
  const ecr = tt >= 0 ? wobbleCos(f, trempe, 0.1, 3, 7) : 0;
  const tourne = kf(f, [[debut, -10], [debut + 9, 0, E.outBack]]);
  const souffle = noise('sucre', f / 18) * 3;
  const taille = N_MED * p;
  return (
    <AbsoluteFill style={{ pointerEvents: 'none' }}>
      <div style={{ position: 'absolute', left: x, top: y, opacity: ps.opa, transform: `translate(-50%, -50%) translateY(${souffle}px) rotate(${tourne}deg) scale(${ps.echelle * (1 + ecr * 0.5)}, ${ps.echelle * (1 - ecr * 0.5)})`, filter: 'drop-shadow(6px 9px 0 rgba(10,14,24,0.45))' }}>
        <Grille p={p} l={N_MED} h={N_MED} cellules={cel} style={{ width: taille, height: taille }} />
      </div>
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------------------------------------
// 4) PLAQUES À ICÔNE : S10 « ≈ 1/3 », S12 « 10 L / JOUR », S14 « VMC »
// ---------------------------------------------------------------------------------------------

/** Plaque commune : pop élastique à `debut`, CLAQUE (écrasement, lisere chaud, éclat) à `claque`, sortie. */
const Plaque: React.FC<{ f: number; debut: number; claque: number; sortie?: number; x: number; y: number; nom: string; px: number; couleurEclat: string; children: (fini: boolean) => React.ReactNode }> = ({ f, debut, claque, sortie, x, y, nom, px, couleurEclat, children }) => {
  const ps = popSortie(f, debut, sortie);
  if (!ps) return null;
  const fini = f >= claque;
  const ding = fini ? wobbleCos(f, claque, 0.22, 3.2, 7) : 0;
  const souffle = noise(`plaque${nom}`, f / 18) * 3;
  return (
    <AbsoluteFill style={{ pointerEvents: 'none' }}>
      {fini ? <Eclat x={x} y={y} t={f - claque} couleur={couleurEclat} rayon={170} /> : null}
      <div style={{ position: 'absolute', left: x, top: y, opacity: ps.opa, transform: `translate(-50%, -50%) translateY(${souffle}px) scale(${ps.echelle * (1 + ding * 0.4)}, ${ps.echelle * (1 - ding * 0.6)})`, transformOrigin: '50% 70%' }}>
        <Coque lisere={fini && f < claque + 14 ? '#FFE9A6' : '#D9E6EE'} pad={`${Math.round(px * 1.3)}px ${Math.round(px * 2)}px`}>
          <div style={{ display: 'flex', alignItems: 'center', gap: Math.round(px * 1.8) }}>{children(fini)}</div>
        </Coque>
      </div>
    </AbsoluteFill>
  );
};

export type EtiquetteTiersProps = {
  f: number;
  /** la plaque arrive (pop) et CLAQUE à debut + 5 */
  debut: number;
  sortie?: number;
  x?: number;
  y?: number;
  /** pixel de lettre (défaut 16) */
  px?: number;
};
// Flèche de chaleur (7 × 7), répétée et qui défile vers le haut.
const FLECHE_CHAUDE = ['...#...', '..###..', '.#####.', '#######', '..###..', '..###..', '..###..'];

/** « ≈ 1/3 » orange sur plaque sombre, flèche de chaleur qui file vers le haut (flèches qui montent sans arrêt). ≈ 710 × 190 px. */
export const EtiquetteTiers: React.FC<EtiquetteTiersProps> = ({ f, debut, sortie, x = POSITIONS_DEFAUT.tiers.x, y = POSITIONS_DEFAUT.tiers.y, px = 16 }) => {
  const claque = debut + 5;
  const p = Math.round(px * 0.95);
  const HT = 14;
  const PERIODE = 11; // 7 rangs de flèche + 4 rangs vides : les flèches se suivent sans se toucher
  const dec = Math.floor((f - debut) * 0.6) % PERIODE;
  const cel: Cellule[] = [];
  for (let k = -1; k < 2; k++)
    FLECHE_CHAUDE.forEach((l, j) =>
      [...l].forEach((v, i) => {
        const r = k * PERIODE + j - dec + 3;
        if (v !== '#' || r < 0 || r >= HT) return;
        const bord = i === 0 || l[i - 1] !== '#';
        const droite = i === l.length - 1 || l[i + 1] !== '#';
        cel.push([i, r, j === 0 || bord ? COULEURS.jaune : droite ? '#D9480F' : ORANGE]);
      }),
    );
  return (
    <Plaque f={f} debut={debut} claque={claque} sortie={sortie} x={x} y={y} nom="tiers" px={px} couleurEclat={ORANGE}>
      {(fini) => (
        <>
          <Grille p={p} l={7} h={HT} cellules={cel} style={{ margin: `${-Math.round(px * 0.6)}px 0` }} />
          <Lettres texte={TEXTES.S10.tiers} {...traitPanneau(px, fini ? ORANGE : COULEURS.blanc)} reflet />
        </>
      )}
    </Plaque>
  );
};

export type CompteurLitresProps = {
  f: number;
  /** la plaque arrive (pop) ; le nombre défile de 0 */
  debut: number;
  /** le nombre atteint 10 (la voix dit « 10 ») */
  dix: number;
  /** CLAQUE (jaune, éclat bleu) : la voix dit « litres » */
  fin: number;
  /** valeur continue imposée ; absent = défilé régulier de debut à dix */
  valeur?: number;
  sortie?: number;
  x?: number;
  y?: number;
  /** pixel de lettre (défaut 10 : plaque de ≈ 810 px) */
  px?: number;
};
// Goutte (9 × 12) : '#' = intérieur de la forme (le contour est calculé).
const GOUTTE = ['....#....', '...###...', '...###...', '..#####..', '..#####..', '.#######.', '.#######.', '#########', '#########', '#########', '.#######.', '..#####..'];

/** Goutte pixel qui se remplit pendant que le nombre défile 0 → 10, puis « 10 L / JOUR » claque. ≈ 810 × 170 px. */
export const CompteurLitres: React.FC<CompteurLitresProps> = ({ f, debut, dix, fin, valeur, sortie, x = POSITIONS_DEFAUT.litres.x, y = POSITIONS_DEFAUT.litres.y, px = 10 }) => {
  const total = TEXTES.S12.total;
  const v = f >= dix ? total : Math.max(0, Math.min(total, valeur ?? valeurCompteur(f, debut, dix, total)));
  const n = Math.floor(v + 1e-6);
  const affiche = String(n).padStart(2, ' ');
  const p = Math.round(px * 1.05);
  const plein = (i: number, j: number) => GOUTTE[j]?.[i] === '#';
  const niveau = 12 - Math.round((v / total) * 10) - (f >= dix ? 1 : 0); // rang de la surface de l'eau
  const cel: Cellule[] = [];
  GOUTTE.forEach((l, j) =>
    [...l].forEach((ch, i) => {
      if (ch !== '#') return;
      const bord = !plein(i - 1, j) || !plein(i + 1, j) || !plein(i, j - 1) || !plein(i, j + 1);
      if (bord) return void cel.push([i, j, '#123A5C']);
      if (j > niveau) cel.push([i, j, j === niveau + 1 ? ((i + Math.floor(f / 3)) % 3 === 0 ? '#FFFFFF' : BLEU_CLAIR) : BLEU_EAU]);
      else cel.push([i, j, '#E9F6FC']);
    }),
  );
  cel.push([3, 6, '#FFFFFF'], [3, 7, '#FFFFFF']);
  const caseChiffre = (unites('0') + 1) * px;
  return (
    <Plaque f={f} debut={debut} claque={fin} sortie={sortie} x={x} y={y} nom="litres" px={px} couleurEclat={BLEU_CLAIR}>
      {(fini) => (
        <>
          <Grille p={p} l={9} h={12} cellules={cel} style={{ transform: `translateY(${f >= dix ? wobble(f, dix, -6, 3, 7) : 0}px)` }} />
          <div style={{ display: 'flex', alignItems: 'flex-end' }}>
            {[...affiche].map((ch, i) => (
              <div key={i} style={{ width: caseChiffre, display: 'flex', justifyContent: 'center' }}>
                {ch === ' ' ? null : <Lettres texte={ch} {...traitPanneau(px, fini ? COULEURS.jaune : COULEURS.blanc)} />}
              </div>
            ))}
            <Lettres texte={TEXTES.S12.apres} {...traitPanneau(px, CREME)} style={{ marginLeft: Math.round(px * 2.6) }} />
          </div>
        </>
      )}
    </Plaque>
  );
};

export type EtiquetteVMCProps = {
  f: number;
  /** la plaque arrive (pop), le ventilateur tourne */
  debut: number;
  /** « VMC » CLAQUE (jaune, éclat bleu clair) ; défaut debut + 4 */
  claque?: number;
  sortie?: number;
  x?: number;
  y?: number;
  /** pixel de lettre (défaut 18) */
  px?: number;
};

/** Ventilateur pixel (11 × 11) : cadre gris, quatre pales qui tournent (rayons arrondis à la grille), moyeu. */
const Ventilateur: React.FC<{ p: number; f: number; vitesse: number }> = ({ p, f, vitesse }) => {
  const cel: Cellule[] = [];
  for (let i = 0; i < 11; i++) {
    cel.push([i, 0, '#E6EDF2'], [0, i, '#E6EDF2'], [i, 10, '#7F8E9C'], [10, i, '#7F8E9C']);
  }
  for (let j = 1; j < 10; j++) for (let i = 1; i < 10; i++) cel.push([i, j, '#22303E']);
  const th = f * vitesse;
  for (let k = 0; k < 4; k++) {
    const a = th + (k * Math.PI) / 2;
    for (const r of [1.3, 2.3, 3.3, 4.1]) cel.push([Math.round(5 + r * Math.cos(a)), Math.round(5 + r * Math.sin(a)), '#E9FCFF']);
    for (const r of [2.0, 3.0]) cel.push([Math.round(5 + r * Math.cos(a + 0.45)), Math.round(5 + r * Math.sin(a + 0.45)), BLEU_CLAIR]);
  }
  cel.push([5, 5, '#9AA7B3']);
  return <Grille p={p} l={11} h={11} cellules={cel} />;
};

/** « VMC » sur plaque sombre, ventilateur pixel qui tourne (plus vite à la claque). ≈ 680 × 190 px. */
export const EtiquetteVMC: React.FC<EtiquetteVMCProps> = ({ f, debut, claque, sortie, x = POSITIONS_DEFAUT.vmc.x, y = POSITIONS_DEFAUT.vmc.y, px = 18 }) => {
  const c = claque ?? debut + 4;
  const p = Math.round(px * 0.72);
  return (
    <Plaque f={f} debut={debut} claque={c} sortie={sortie} x={x} y={y} nom="vmc" px={px} couleurEclat={BLEU_CLAIR}>
      {(fini) => (
        <>
          <Ventilateur p={p} f={f} vitesse={fini ? 0.55 : 0.3} />
          <Lettres texte={TEXTES.S14.vmc} {...traitPanneau(px, fini ? COULEURS.jaune : COULEURS.blanc)} reflet />
        </>
      )}
    </Plaque>
  );
};
