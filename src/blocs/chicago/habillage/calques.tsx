import React from 'react';
import { AbsoluteFill } from 'remotion';
import { E, kf, noise, wobble, wobbleCos } from '../../../anim/motion';
import { COULEURS, CX_UTILE, EtiquetteSurtitre, Lettres, SAFE, TamponEncre, clamp, clamp01, coinsPixel, largeurLettres, pxQuiTient, traitEncre, traitPanneau } from '../../tunnel/habillage/index';
import type { EtiquetteSurtitreProps, PointEcran, TamponEncreProps } from '../../tunnel/habillage/index';
import { TamponAnnee as TamponAnneeV5, valeurCompteur } from '../../pont/habillage/index';
import type { TamponAnneeProps as TamponAnneeV5Props } from '../../pont/habillage/index';
import { TEXTES } from './textes';

// Calques 2D de la vidéo « Chicago a soulevé ses immeubles », posés par les chapitres après leur <Stage>.
// Réglages des calques des vidéos 3 à 7 (importés, NON modifiés) + quelques dessins neufs : compteur à icône (vérins,
// ouvriers), ligne de mesure VERTICALE à virgule (« 1,40 M »), compteur de jours piloté, grande flèche ↑ qui pousse.
// Tout est une fonction pure de f (image GLOBALE) ; positions en px écran (1080 × 1920) ; aucun import de timing.

const W = 1080;
const H = 1920;
const CREME = '#FFF1C9';
/** Haut de la zone où un panneau peut monter (sous la pastille et le filigrane). */
const HAUT_LIBRE = 205;

const h01 = (a: number, b: number, s = 0) => {
  const v = Math.sin(a * 127.1 + b * 311.7 + s * 74.7) * 43758.5453;
  return v - Math.floor(v);
};

/** Éclats de pixels autour d'un point (impact) : t = images depuis l'impact. */
const Eclats: React.FC<{ x: number; y: number; t: number; n?: number; rayon?: number; couleurs?: string[]; graine?: number; duree?: number }> = ({ x, y, t, n = 10, rayon = 150, couleurs = [COULEURS.jaune, COULEURS.blanc], graine = 1, duree = 16 }) => {
  if (t < 0 || t > duree) return null;
  const u = t / duree;
  const sortie = 1 - Math.pow(1 - clamp01(u * 1.3), 3);
  return (
    <svg width={W} height={H} style={{ position: 'absolute', left: 0, top: 0, overflow: 'visible', pointerEvents: 'none' }}>
      {Array.from({ length: n }, (_, i) => {
        const ang = (i / n) * Math.PI * 2 + (h01(i, graine) - 0.5) * 0.5;
        const r = (0.35 + 0.65 * h01(i, graine, 2)) * rayon * sortie;
        const s = (10 + 8 * h01(i, graine, 3)) * (1 - u);
        return (
          <g key={i}>
            <rect x={x + Math.cos(ang) * r - s / 2 - 3} y={y + Math.sin(ang) * r - s / 2 - 3} width={s + 6} height={s + 6} fill={COULEURS.encre} opacity={0.8} />
            <rect x={x + Math.cos(ang) * r - s / 2} y={y + Math.sin(ang) * r - s / 2} width={s} height={s} fill={couleurs[i % couleurs.length]} />
          </g>
        );
      })}
    </svg>
  );
};

/** Dessin en pixels (rangs de caractères, '.' = vide), en SVG net. */
const Pixels: React.FC<{ rangs: readonly string[]; px: number; couleurs: Record<string, string> }> = ({ rangs, px, couleurs }) => (
  <svg width={rangs[0].length * px} height={rangs.length * px} shapeRendering="crispEdges" style={{ display: 'block', flexShrink: 0 }}>
    {rangs.flatMap((rang, y) => [...rang].map((v, x) => (couleurs[v] ? <rect key={`${x}-${y}`} x={x * px} y={y * px} width={px + 0.3} height={px + 0.3} fill={couleurs[v]} /> : null)))}
  </svg>
);

/** Panneau sombre de la chaîne (liseré d'encre, coins en pixels, ombre portée) ; `chaud` = fond chaud du « ding ». */
const Panneau: React.FC<{ chaud?: boolean; padding: string; children: React.ReactNode }> = ({ chaud, padding, children }) => (
  <div style={{ position: 'relative' }}>
    <div style={{ position: 'absolute', inset: 0, transform: 'translate(7px, 7px)', background: 'rgba(20,12,6,0.5)', clipPath: coinsPixel(6) }} />
    <div style={{ position: 'relative', background: COULEURS.encre, padding: 5, clipPath: coinsPixel(6) }}>
      <div style={{ background: chaud ? COULEURS.panneauChaud : COULEURS.panneau, boxShadow: 'inset 0 5px 0 rgba(255,255,255,0.14), inset 0 -6px 0 rgba(0,0,0,0.35)', padding, clipPath: coinsPixel(4) }}>{children}</div>
    </div>
  </div>
);

/** Le « ding » commun : halo, losange qui s'ouvre, flash léger (t = images depuis le ding). */
const Ding: React.FC<{ x: number; y: number; t: number; echelle?: number; graine?: number; couleur?: string }> = ({ x, y, t, echelle = 1, graine = 7, couleur = COULEURS.jaune }) => {
  if (t < 0) return null;
  const r = (230 + t * 22) * echelle;
  return (
    <>
      <div style={{ position: 'absolute', left: x - 480 * echelle, top: y - 480 * echelle, width: 960 * echelle, height: 960 * echelle, borderRadius: '50%', background: 'radial-gradient(circle, rgba(255,236,160,0.9) 0%, rgba(255,205,80,0.5) 28%, rgba(255,190,60,0.16) 52%, rgba(255,190,60,0) 70%)', opacity: 0.25 + 0.75 * Math.exp(-t / 5), transform: `scale(${kf(t, [[0, 0.35], [6, 1.1, E.out], [16, 0.9, E.inOut]])})` }} />
      {t < 14 ? (
        <svg width={W} height={H} style={{ position: 'absolute', inset: 0, overflow: 'visible' }}>
          <rect x={x - r} y={y - r} width={2 * r} height={2 * r} fill="none" stroke={couleur} strokeWidth={Math.max(1, 12 - t * 0.8)} opacity={0.9 * (1 - t / 14)} transform={`rotate(45 ${x} ${y})`} />
        </svg>
      ) : null}
      <Eclats x={x} y={y} t={t} n={14} rayon={420 * echelle} duree={18} graine={graine} couleurs={[couleur, COULEURS.blanc, COULEURS.jaune]} />
      {t < 8 ? <AbsoluteFill style={{ background: '#FFF4C8', opacity: 0.2 * Math.exp(-t / 2.2) }} /> : null}
    </>
  );
};

// ---------------------------------------------------------------------------------------------
// 1) TAMPONS : « 1861 » (S01) et « CHOLÉRA » (S04)
// ---------------------------------------------------------------------------------------------

export type TamponAnneeProps = TamponAnneeV5Props;
/** Tampon dateur de la vidéo 3 (plaque crème, encre rouge) réglé « 1861 ». (x, y) = centre (défaut 748, 800) ; claque à `debut + TAMPON_CLAQUE` (5). */
export const TamponAnnee: React.FC<TamponAnneeProps> = ({ texte = TEXTES.S01.annee, ...r }) => <TamponAnneeV5 {...r} texte={texte} />;

export type TamponCholeraProps = Omit<TamponEncreProps, 'texte' | 'x' | 'y' | 'variante'> & { x?: number; y?: number; texte?: string };
/**
 * Tampon rouge « CHOLÉRA » de S04 : le tampon à l'encre de la vidéo 3, plus gros et franchement de travers (−12°).
 * (x, y) = centre (défaut CX_UTILE, 760) ; claque à `debut + TAMPON_CLAQUE` (5) = image du son. ≈ 700 × 240.
 */
export const TamponCholera: React.FC<TamponCholeraProps> = ({ texte = TEXTES.S04.tampon, x = CX_UTILE, y = 760, px = 15, rot = -12, largeurMax = 800, ...r }) => (
  <TamponEncre {...r} texte={texte} x={x} y={y} px={px} rot={rot} largeurMax={largeurMax} variante="date" />
);

// ---------------------------------------------------------------------------------------------
// 2) COMPTEURS À ICÔNE : « 6 000 VÉRINS » (S07), « 600 OUVRIERS » (S08)
// ---------------------------------------------------------------------------------------------

/** Vérin à vis (12 × 12) : barre de manœuvre (b, B) passée dans la tête (H), vis (S, s), fût de fonte (F, f), contour k. */
export const ICONE_VERIN = [
  '....kkkk....',
  'bbbbkHHkbbbb',
  'BBBBkHhkBBBB',
  '....kkkk....',
  '.....SS.....',
  '.....ss.....',
  '.....SS.....',
  '...kkkkkk...',
  '...kFffFk...',
  '..kFFffFFk..',
  '..kFFffFFk..',
  '.kkkkkkkkkk.',
];
const TEINTES_VERIN: Record<string, string> = { k: '#14181D', b: '#E0A04A', B: '#9A5A1E', H: '#A9B2BC', h: '#E8EDF2', S: '#C9D1D9', s: '#66707B', F: '#5B6470', f: '#9AA4AF' };
/** Ouvrier de 1860 (10 × 12) : casquette plate (c, C), visage (p), yeux (k), moustache (m), chemise (w), bretelles (b). */
export const ICONE_OUVRIER = [
  '..cccccc..',
  '.cccccccc.',
  'CCCCCCCCCC',
  '.pppppppp.',
  '.pkpppkpp.',
  '.pppppppp.',
  '.ppmmmmpp.',
  '.pppppppp.',
  '..pppppp..',
  'wwwwwwwwww',
  'wbwwwwwwbw',
  'wbwwwwwwbw',
];
const TEINTES_OUVRIER: Record<string, string> = { c: '#7A6650', C: '#4A3A2A', p: '#F2C6A0', k: '#2A1A10', m: '#7A4A2A', w: '#EDE6D6', b: '#8A4E26' };

export type CompteurIconeProps = {
  f: number;
  /** le compteur apparaît (pop) */
  debut: number;
  /** il atteint `total` et CLAQUE (jaune, halo, losange, éclats, flash) : image du « ding » */
  fin: number;
  /** nombre final */
  total?: number;
  /** nombre de départ (défaut 0) */
  de?: number;
  /** valeur continue imposée par le chapitre ; absent = montée régulière (départ franc, arrivée freinée) */
  valeur?: number;
  /** mention sous le nombre ; '' = sans */
  mention?: string;
  /** image où la mention se plaque par-dessus la jauge (défaut : `fin`) */
  mentionDebut?: number;
  /** début de la sortie (8 images) ; absent = reste */
  sortie?: number;
  /** centre du panneau (défaut CX_UTILE, 400) */
  x?: number;
  y?: number;
  /** pixel de lettre des chiffres (défaut 13) */
  px?: number;
};
type Habit = { icone: readonly string[]; teintes: Record<string, string>; jauge: string; nom: string };
export const COMPTEUR_POS = { x: CX_UTILE, y: 400 };
const ECART_CHIFFRES = 5;

function geometrieCompteur(px: number, total: number, mention: string, icone: readonly string[]) {
  const relief = traitPanneau(px, '').relief ?? 0;
  const nb = String(Math.round(total)).length;
  const largCase = 6 * px + relief + Math.round(px * 0.5);
  const hCase = 9 * px + relief;
  const ecartGroupe = Math.round(px * 2.6);
  const nbGroupes = Math.ceil(nb / 3);
  const pxIcone = Math.max(4, Math.round((px * 9) / icone.length));
  const ecart = Math.round(px * 1.6);
  const padX = Math.round(px * 2);
  const padY = Math.round(px * 1.4);
  const pxMention = Math.max(5, Math.round(px * 0.55));
  // un accent (« VÉRINS ») dépasse de 2 pixels au-dessus des capitales : la bande grandit et le texte descend d'autant
  const accent = /[ÀÉÈÊÔÂÙÛ]/.test(mention) ? 2 * pxMention : 0;
  const hBas = mention ? 7 * pxMention + 2 * Math.round(pxMention * 2.6) + accent : 24;
  const largNombre = nb * largCase + (nb - nbGroupes) * ECART_CHIFFRES + (nbGroupes - 1) * ecartGroupe;
  const interieur = icone[0].length * pxIcone + ecart + largNombre;
  return { relief, nb, largCase, hCase, ecartGroupe, pxIcone, ecart, padX, padY, pxMention, accent, hBas, interieur, largeur: interieur + 2 * padX + 10, hauteur: padY * 2 + hCase + Math.round(px * 1.1) + hBas + 10 };
}

const CompteurIcone: React.FC<Required<Pick<CompteurIconeProps, 'total' | 'mention'>> & CompteurIconeProps & { habit: Habit }> = ({ f, debut, fin, total, de = 0, valeur, mention, mentionDebut, sortie, x = COMPTEUR_POS.x, y = COMPTEUR_POS.y, px = 13, habit }) => {
  if (f < debut) return null;
  if (sortie !== undefined && f >= sortie + 8) return null;
  const g = geometrieCompteur(px, total, mention, habit.icone);
  const fini = f >= fin;
  const v = fini ? total : clamp(valeur ?? valeurCompteur(f, debut, fin, total, de), Math.min(de, total), Math.max(de, total));
  const n = Math.floor(v + 1e-6);
  const u = clamp01((v - de) / Math.max(1e-6, total - de));
  const pop = kf(f, [[debut, 0], [debut + 6, 1, E.outBack]]);
  const flash = fini ? wobbleCos(f, fin, 0.24, 3, 6) : 0;
  const echS = sortie !== undefined ? kf(f, [[sortie, 1], [sortie + 2, 1.08, E.out], [sortie + 8, 0, E.in]]) : 1;
  const trait = traitPanneau(px, fini ? COULEURS.jaune : COULEURS.blanc);
  const chiffres = String(n).padStart(g.nb, ' ').split('');
  // l'icône sautille tant que ça compte (jamais figée), sursaute au ding
  const saute = fini ? wobble(f, fin, -26, 3, 6) : -Math.round(px * 0.8 * Math.abs(Math.sin(f * 0.9)));
  const ecrIcone = fini ? wobbleCos(f, fin, 0.2, 3.4, 7) : 0.1 * Math.cos(f * 1.8);
  const nbCases = 20;
  const tm = mentionDebut ?? fin;
  const mentionLa = mention !== '' && f >= tm;
  const plaque = kf(f, [[tm, 1.7], [tm + 4, 1, E.inQuad]]);
  const ecrM = f >= tm + 4 ? wobbleCos(f, tm + 4, 0.22, 3, 7) : 0;
  return (
    <AbsoluteFill style={{ pointerEvents: 'none' }}>
      {fini ? (
        <div style={{ position: 'absolute', inset: 0, opacity: echS }}>
          <Ding x={x} y={y} t={f - fin} graine={habit.nom.length * 13} couleur={habit.jauge} />
        </div>
      ) : null}
      <div style={{ position: 'absolute', left: x, top: y, transform: `translate(-50%, -50%) translateY(${noise(`${habit.nom}Y`, f / 18) * 3}px) rotate(${noise(`${habit.nom}R`, f / 26) * 0.8}deg) scale(${pop * echS * (1 + flash * 0.6)}, ${pop * echS * (1 - flash)})`, transformOrigin: '50% 60%' }}>
        <Panneau chaud={fini} padding={`${g.padY}px ${g.padX}px`}>
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: Math.round(px * 1.1) }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: g.ecart }}>
              <div style={{ transform: `translateY(${saute}px) scale(${1 + ecrIcone * 0.6}, ${1 - ecrIcone})`, transformOrigin: '50% 100%' }}>
                <Pixels rangs={habit.icone} px={g.pxIcone} couleurs={habit.teintes} />
              </div>
              <div style={{ display: 'flex' }}>
                {chiffres.map((ch, i) => {
                  const rang = g.nb - 1 - i; // 0 = unités
                  const s = fini || ch === ' ' ? 0 : -Math.round(px * 0.45 * h01(f, rang, 3) * Math.min(1, (rang + 3) / g.nb + 0.2));
                  const marge = i === 0 ? 0 : rang % 3 === 2 ? g.ecartGroupe : ECART_CHIFFRES; // espace des milliers
                  return (
                    <div key={i} style={{ marginLeft: marge, width: g.largCase, height: g.hCase, background: 'rgba(0,0,0,0.35)', boxShadow: 'inset 0 6px 0 rgba(0,0,0,0.4)', display: 'flex', justifyContent: 'center', alignItems: 'center' }}>
                      {ch === ' ' ? null : (
                        <div style={{ transform: `translateY(${s}px)` }}>
                          <Lettres texte={ch} {...trait} />
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
            {/* en bas : la jauge (20 cases) pendant la montée, puis la mention qui se plaque par-dessus */}
            <div style={{ position: 'relative', width: g.interieur, height: g.hBas, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', width: g.interieur - 12, height: 24, opacity: mentionLa ? 0 : 1 }}>
                {Array.from({ length: nbCases }, (_, i) => {
                  const seuil = (i + 1) / nbCases;
                  const atteint = u >= seuil - 1e-6;
                  const neuf = atteint && u < seuil + 1 / nbCases;
                  const saut = fini ? 1 + 0.7 * Math.max(0, wobbleCos(f, fin + i * 0.6, 1, 3, 7)) : neuf ? 1.5 : 1;
                  return <div key={i} style={{ width: Math.round((g.interieur - 12) / nbCases) - 8, height: Math.min(24, 14 * saut), background: atteint ? (fini ? COULEURS.jaune : habit.jauge) : 'rgba(233,252,255,0.25)', boxShadow: `3px 3px 0 ${COULEURS.encre}` }} />;
                })}
              </div>
              {mentionLa ? (
                <div style={{ position: 'absolute', inset: 0, background: CREME, boxShadow: 'inset 0 4px 0 #FFFFFF, inset 0 -5px 0 #D9C48E', display: 'flex', alignItems: 'center', justifyContent: 'center', transform: `scale(${plaque * (1 + ecrM * 0.5)}, ${plaque * (1 - ecrM)})`, opacity: kf(f, [[tm, 0.4], [tm + 2, 1, E.linear]]) }}>
                  <Lettres texte={mention} {...traitEncre(pxQuiTient(mention, g.pxMention, g.interieur - 24))} style={{ marginTop: g.accent }} />
                </div>
              ) : null}
            </div>
          </div>
        </Panneau>
      </div>
    </AbsoluteFill>
  );
};

const HABIT_VERINS: Habit = { icone: ICONE_VERIN, teintes: TEINTES_VERIN, jauge: '#E0A04A', nom: 'verins' };
const HABIT_OUVRIERS: Habit = { icone: ICONE_OUVRIER, teintes: TEINTES_OUVRIER, jauge: '#9BD3F0', nom: 'ouvriers' };

/**
 * S07 : « 6 000 VÉRINS ». Vérin à vis en pixels (sa barre orange), le nombre monte de 0 à 6 000 (milliers séparés par
 * une espace) et CLAQUE à `fin` (ding) ; « VÉRINS » se plaque sur la jauge à `mentionDebut` (défaut `fin`). 754 × 284 à px 13.
 */
export const CompteurVerins: React.FC<CompteurIconeProps> = ({ total = TEXTES.S07.total, mention = TEXTES.S07.mention, ...r }) => <CompteurIcone {...r} total={total} mention={mention} habit={HABIT_VERINS} />;
/** S08 : « 600 OUVRIERS ». Tête d'ouvrier à casquette plate ; mêmes props que CompteurVerins (défaut total 600). */
export const CompteurOuvriers: React.FC<CompteurIconeProps> = ({ total = TEXTES.S08.total, mention = TEXTES.S08.mention, ...r }) => <CompteurIcone {...r} total={total} mention={mention} habit={HABIT_OUVRIERS} />;
/** Encombrement (px écran) d'un compteur à icône, centré sur (x, y). */
export function boiteCompteur(p: { px?: number; type?: 'verins' | 'ouvriers' } = {}): { largeur: number; hauteur: number } {
  const ouv = p.type === 'ouvriers';
  const g = geometrieCompteur(p.px ?? 13, ouv ? TEXTES.S08.total : TEXTES.S07.total, ouv ? TEXTES.S08.mention : TEXTES.S07.mention, ouv ? ICONE_OUVRIER : ICONE_VERIN);
  return { largeur: g.largeur, hauteur: g.hauteur };
}

// ---------------------------------------------------------------------------------------------
// 3) LIGNE DE MESURE VERTICALE « 1,40 M » (S09)
// ---------------------------------------------------------------------------------------------

export type LigneMetresProps = {
  f: number;
  /** bas de la mesure, px écran : l'ANCIEN niveau (repère fixe : trottoir, seuil d'origine) */
  bas: PointEcran;
  /** haut de la mesure complète, px écran : le NOUVEAU niveau (bas + 1,40 m projeté) */
  haut: PointEcran;
  /** la ligne apparaît et commence à monter */
  debut: number;
  /** elle atteint le haut et l'étiquette CLAQUE (jaune, éclats) : image du son */
  fin: number;
  /** début de la sortie (6 images) ; absent = reste */
  sortie?: number;
  /** mètres déjà montés, PILOTÉS par le chapitre (ex. la levée de l'îlot) ; absent = montée régulière de debut à fin */
  valeur?: number;
  /** hauteur totale en mètres (défaut 1,4) et unité (défaut « M ») */
  total?: number;
  unite?: string;
  /** chiffres après la virgule (défaut 2 : « 0,85 M » … « 1,40 M ») */
  decimales?: number;
  /** côté de l'étiquette (défaut 'gauche') ; elle monte avec la tête de la ligne */
  cote?: 'droite' | 'gauche';
  /** écart entre la ligne et l'étiquette, px (défaut 34) */
  ecart?: number;
  /** pixel de lettre de l'étiquette (défaut 9 : capitales de 63 px) */
  px?: number;
  couleur?: string;
  /** épaisseur du trait (défaut 12) */
  epaisseur?: number;
  /** une graduation tous les `pas` mètres (défaut 0,2) */
  pas?: number;
};
/** Nombre à virgule, à la française : 1.4 → « 1,40 ». */
export const virgule = (v: number, decimales = 2) => v.toFixed(decimales).replace('.', ',');

/** Tête de la ligne : une flèche en pixels (7 × 4) qui pointe vers le haut. */
const TETE = ['...#...', '..###..', '.#####.', '#######'];

/**
 * Ligne de mesure VERTICALE (dessin neuf, à la manière de la ligne de la vidéo 4) : elle part de l'ancien niveau et
 * MONTE jusqu'au nouveau (pointillés et butée fantôme = la cible), une graduation tous les 20 cm, une flèche en tête.
 * L'étiquette monte avec la tête et compte « 0,00 M » → « 1,40 M » (virgule), puis CLAQUE à `fin`.
 */
export const LigneMetres: React.FC<LigneMetresProps> = ({ f, bas, haut, debut, fin, sortie, valeur, total = TEXTES.S09.metres, unite = TEXTES.S09.unite, decimales = 2, cote = 'gauche', ecart = 34, px = 9, couleur = COULEURS.jaune, epaisseur = 12, pas = 0.2 }) => {
  if (f < debut) return null;
  if (sortie !== undefined && f >= sortie + 6) return null;
  const dx = haut.x - bas.x;
  const dy = haut.y - bas.y;
  const long = Math.hypot(dx, dy);
  if (long < 1) return null;
  const ux = dx / long;
  const uy = dy / long;
  const nx = -uy;
  const ny = ux;
  const fini = f >= fin;
  const tf = f - fin;
  const u = fini ? 1 : valeur !== undefined ? clamp01(valeur / total) : kf(f, [[debut, 0], [fin, 1, E.inOut]]);
  const tete = { x: bas.x + dx * u, y: bas.y + dy * u };
  const opa = sortie !== undefined ? kf(f, [[sortie, 1], [sortie + 6, 0, E.in]]) : 1;
  const echS = sortie !== undefined ? kf(f, [[sortie, 1], [sortie + 2, 1.08, E.out], [sortie + 6, 0, E.in]]) : 1;
  // étiquette : largeur du texte FINAL, texte calé à droite (l'unité ne bouge pas quand le nombre grandit)
  const final = `${virgule(total, decimales)} ${unite}`;
  const affiche = `${virgule(u * total, decimales)} ${unite}`;
  const p = pxQuiTient(final, px, 600);
  const relief = traitPanneau(p, '').relief ?? 0;
  const largTexte = largeurLettres(final, p) + relief;
  const padX = Math.round(p * 2.4);
  const padY = Math.round(p * 2.2);
  const largeur = largTexte + 2 * padX + 10;
  const hauteur = 7 * p + relief + Math.round(p * 1.5) + 2 * padY + 10; // + la virgule qui descend
  const voulu = cote === 'gauche' ? tete.x - ecart - largeur / 2 : tete.x + ecart + largeur / 2;
  const ex = clamp(voulu, SAFE.gauche + largeur / 2, W - SAFE.droite - largeur / 2);
  const ey = Math.max(HAUT_LIBRE + hauteur / 2, tete.y);
  const pop = kf(f, [[debut, 0], [debut + 6, 1, E.outBack]]);
  const ecr = fini ? wobbleCos(f, fin, 0.24, 3, 6.5) : 0;
  const tic = fini ? 0 : Math.sin(Math.PI * ((u * total) / pas));
  const nGrad = Math.max(0, Math.round(total / pas) - 1);
  const taquet = (q: { x: number; y: number }, l: number, cle: string, c = couleur, o = 1) => (
    <g key={cle} opacity={o}>
      <line x1={q.x - nx * l} y1={q.y - ny * l} x2={q.x + nx * l} y2={q.y + ny * l} stroke={COULEURS.encre} strokeWidth={epaisseur + 10} strokeLinecap="square" />
      <line x1={q.x - nx * l} y1={q.y - ny * l} x2={q.x + nx * l} y2={q.y + ny * l} stroke={c} strokeWidth={epaisseur - 2} strokeLinecap="square" />
    </g>
  );
  const pt = Math.max(5, Math.round(epaisseur * 0.75)); // pixel de la tête
  const angle = (Math.atan2(uy, ux) * 180) / Math.PI + 90; // la tête pointe le long de la ligne
  return (
    <AbsoluteFill style={{ pointerEvents: 'none', opacity: opa }}>
      <svg width={W} height={H} style={{ position: 'absolute', inset: 0, overflow: 'visible' }}>
        {/* la cible : pointillés et butée fantôme au nouveau niveau */}
        {!fini ? <line x1={tete.x} y1={tete.y} x2={haut.x} y2={haut.y} stroke={COULEURS.blanc} strokeWidth={5} strokeDasharray="10 12" opacity={0.55 * pop} /> : null}
        {!fini ? taquet(haut, 26 * pop, 'cible', COULEURS.blanc, 0.45) : null}
        {/* le tracé parcouru */}
        <line x1={bas.x} y1={bas.y} x2={tete.x} y2={tete.y} stroke={COULEURS.encre} strokeWidth={epaisseur + 12} strokeLinecap="square" />
        <line x1={bas.x} y1={bas.y} x2={tete.x} y2={tete.y} stroke={couleur} strokeWidth={epaisseur} strokeLinecap="square" />
        {Array.from({ length: nGrad }, (_, k) => {
          const dk = (k + 1) / (nGrad + 1);
          return dk <= u ? taquet({ x: bas.x + dx * dk, y: bas.y + dy * dk }, 15 * clamp01(((u - dk) * total) / pas * 3), `g${k}`) : null;
        })}
        {taquet(bas, 30 * clamp01((f - debut + 1) / 4), 'b0')}
        {fini ? taquet(haut, 30 * (1 + wobbleCos(f, fin, 0.5, 3, 7)), 'b1') : null}
        {fini && tf < 10 ? <rect x={tete.x - (16 + tf * 9)} y={tete.y - (16 + tf * 9)} width={2 * (16 + tf * 9)} height={2 * (16 + tf * 9)} fill="none" stroke={couleur} strokeWidth={Math.max(1, 9 - tf * 0.8)} opacity={0.9 * (1 - tf / 10)} transform={`rotate(45 ${tete.x} ${tete.y})`} /> : null}
      </svg>
      {/* la flèche de tête, qui pousse (jamais immobile) */}
      {!fini ? (
        <div style={{ position: 'absolute', left: tete.x, top: tete.y, transform: `translate(-50%, -100%) rotate(${angle}deg) translateY(${-3 - 3 * Math.abs(Math.sin(f * 0.5))}px)`, transformOrigin: '50% 100%', filter: `drop-shadow(0 0 0 ${COULEURS.encre}) drop-shadow(3px 0 0 ${COULEURS.encre}) drop-shadow(-3px 0 0 ${COULEURS.encre}) drop-shadow(0 -3px 0 ${COULEURS.encre})` }}>
          <Pixels rangs={TETE} px={pt} couleurs={{ '#': couleur }} />
        </div>
      ) : null}
      <div style={{ position: 'absolute', left: ex, top: ey + noise('metresV', f / 17) * 3, width: largeur, marginLeft: -largeur / 2, transform: `translateY(-50%) rotate(${fini ? wobble(f, fin, 4, 2.4, 6) : 0}deg) scale(${pop * echS * (1 + 0.03 * tic + ecr * 0.6)}, ${pop * echS * (1 + 0.03 * tic - ecr)})`, transformOrigin: cote === 'gauche' ? '100% 50%' : '0% 50%' }}>
        <Panneau chaud={fini} padding={`${padY}px ${padX}px ${padY + Math.round(p * 1.5)}px`}>
          <div style={{ width: largTexte, display: 'flex', justifyContent: 'flex-end', whiteSpace: 'nowrap' }}>
            <Lettres texte={affiche} {...traitPanneau(p, fini ? COULEURS.jaune : COULEURS.blanc)} />
          </div>
        </Panneau>
      </div>
      {fini ? <Eclats x={ex} y={ey} t={tf} n={10} rayon={largeur * 0.62} graine={43} duree={14} /> : null}
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------------------------------------
// 4) COMPTEUR DE JOURS « JOUR 1 » → « JOUR 5 » (S09), PILOTÉ
// ---------------------------------------------------------------------------------------------

export type CompteurJoursProps = {
  f: number;
  /**
   * Jour affiché, PILOTÉ par le chapitre (partie entière, bornée à 1 … total) : un nombre, ou mieux une FONCTION de
   * l'image globale ; avec une fonction le compteur retrouve l'image où le jour a changé et le fait claquer.
   */
  valeur: number | ((image: number) => number);
  /** dernier jour (défaut 5) : quand il est atteint, panneau chaud et « ding » */
  total?: number;
  /** le compteur apparaît (pop) */
  debut: number;
  /** début de la sortie (8 images) ; absent = reste */
  sortie?: number;
  /** centre du panneau (défaut CX_UTILE, 400) */
  x?: number;
  y?: number;
  /** pixel du grand chiffre (défaut 14) */
  px?: number;
  /** mot devant le chiffre (défaut « JOUR ») */
  libelle?: string;
};

/**
 * Compteur de jours : « JOUR » + grand chiffre qui TOMBE et claque à chaque nouveau jour ; dessous, la frise des jours
 * 1 2 3 4 5 (passés en jaune, jour courant en blanc qui saute, à venir en gris) : on lit « 1 → 5 » sans lire.
 * Au dernier jour : panneau chaud, chiffre jaune, ding (halo, losange, éclats). ≈ 520 × 300 à px 14.
 */
export const CompteurJours: React.FC<CompteurJoursProps> = ({ f, valeur, total = TEXTES.S09.jours, debut, sortie, x = COMPTEUR_POS.x, y = COMPTEUR_POS.y, px = 14, libelle = TEXTES.S09.jour }) => {
  if (f < debut) return null;
  if (sortie !== undefined && f >= sortie + 8) return null;
  const jourA = (img: number) => clamp(Math.floor((typeof valeur === 'function' ? valeur(img) : valeur) + 1e-6), 1, total);
  const n = jourA(f);
  // image du dernier changement de jour (si la valeur est une fonction) : on remonte au plus 16 images
  let change = -1000;
  if (typeof valeur === 'function') {
    for (let k = 0; k < 16 && f - k - 1 >= debut; k++) {
      if (jourA(f - k - 1) < n) {
        change = f - k;
        break;
      }
    }
  }
  const tc = f - change;
  const fini = n >= total;
  const pop = kf(f, [[debut, 0], [debut + 6, 1, E.outBack]]);
  const echS = sortie !== undefined ? kf(f, [[sortie, 1], [sortie + 2, 1.08, E.out], [sortie + 8, 0, E.in]]) : 1;
  const coup = tc >= 0 && tc < 16 ? wobbleCos(f, change + 3, 0.2, 3, 6.5) : 0;
  const chute = tc >= 0 && tc < 16 ? kf(tc, [[0, -px * 6], [3, 0, E.inQuad]]) : 0;
  const pL = Math.round(px * 0.62);
  const pPetit = Math.max(4, Math.round(px * 0.42));
  const relief = traitPanneau(px, '').relief ?? 0;
  const largCase = 6 * px + relief + Math.round(px * 1.4);
  const hCase = 9 * px + relief;
  const caseP = 7 * pPetit + Math.round(pPetit * 3.4);
  return (
    <AbsoluteFill style={{ pointerEvents: 'none' }}>
      {fini && tc >= 0 && tc < 40 ? (
        <div style={{ position: 'absolute', inset: 0, opacity: echS }}>
          <Ding x={x} y={y} t={tc - 3} echelle={0.8} graine={59} />
        </div>
      ) : null}
      <div style={{ position: 'absolute', left: x, top: y, transform: `translate(-50%, -50%) translateY(${noise('joursY', f / 18) * 3}px) rotate(${noise('joursR', f / 26) * 0.8}deg) scale(${pop * echS * (1 + coup * 0.5)}, ${pop * echS * (1 - coup)})`, transformOrigin: '50% 60%' }}>
        <Panneau chaud={fini} padding={`${Math.round(px * 1.3)}px ${Math.round(px * 1.8)}px`}>
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: Math.round(px * 1.1) }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: Math.round(px * 1.4) }}>
              <Lettres texte={libelle} {...traitPanneau(pL, COULEURS.blanc)} />
              <div style={{ width: largCase, height: hCase, background: 'rgba(0,0,0,0.35)', boxShadow: 'inset 0 6px 0 rgba(0,0,0,0.4)', display: 'flex', justifyContent: 'center', alignItems: 'center', overflow: 'hidden' }}>
                <div style={{ transform: `translateY(${chute}px)` }}>
                  <Lettres texte={String(n)} {...traitPanneau(px, fini ? COULEURS.jaune : COULEURS.blanc)} />
                </div>
              </div>
            </div>
            {/* la frise des jours */}
            <div style={{ display: 'flex', gap: Math.round(pPetit * 1.6) }}>
              {Array.from({ length: total }, (_, i) => {
                const j = i + 1;
                const passe = j < n || (fini && j === n);
                const courant = j === n;
                const saut = courant && tc >= 0 && tc < 16 ? wobble(f, change, -pPetit * 2.2, 3, 6) : courant ? -Math.abs(Math.sin(f * 0.25)) * pPetit * 0.5 : 0;
                const fond = passe ? COULEURS.jaune : courant ? COULEURS.blanc : 'rgba(233,252,255,0.16)';
                return (
                  <div key={j} style={{ width: caseP, height: caseP, background: fond, boxShadow: `4px 4px 0 ${COULEURS.encre}`, display: 'flex', justifyContent: 'center', alignItems: 'center', transform: `translateY(${saut}px)` }}>
                    <Lettres texte={String(j)} {...(passe || courant ? traitEncre(pPetit) : { px: pPetit, couleur: 'rgba(233,252,255,0.55)' })} />
                  </div>
                );
              })}
            </div>
          </div>
        </Panneau>
      </div>
      {tc >= 3 && tc < 20 ? <Eclats x={x + largCase * 0.55} y={y - px * 2} t={tc - 3} n={8} rayon={150} graine={71 + n} duree={14} /> : null}
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------------------------------------
// 5) ÉTIQUETTES DE LA COUPE (S05) : « ÉGOUT », « ANCIENNE RUE », « NOUVELLE RUE »
// ---------------------------------------------------------------------------------------------

export type EtiquetteCoupeProps = Omit<EtiquetteSurtitreProps, 'lignes'> & { texte: string };
/**
 * Étiquette à pointe de la vidéo 3 (`EtiquetteSurtitre` en `entree="pop" pointe`) : elle jaillit du point (x, y) = le
 * repère projeté (bout de la pointe), sa pointe y reste accrochée ; impact à `debut + ETIQUETTE_IMPACT` (5).
 * `texte={TEXTES.S05.egout}` / `ancienne` / `nouvelle`. Défaut px 6 (capitales de 42 px) ; `couleur` = couleur du texte.
 */
export const EtiquetteCoupe: React.FC<EtiquetteCoupeProps> = ({ texte, px = 6, entree = 'pop', pointe = true, ...r }) => <EtiquetteSurtitre {...r} lignes={texte} px={px} entree={entree} pointe={pointe} />;

// ---------------------------------------------------------------------------------------------
// 6) GRANDE FLÈCHE ↑ QUI POUSSE (S05 « remonter », ou partout où ça monte)
// ---------------------------------------------------------------------------------------------

/** Flèche en pixels (11 × 12). */
const FLECHE = ['.....#.....', '....###....', '...#####...', '..#######..', '.#########.', '###########', '...#####...', '...#####...', '...#####...', '...#####...', '...#####...', '...#####...'];

export type FlecheHautProps = {
  f: number;
  /** milieu du BAS de la flèche, px écran */
  x: number;
  y: number;
  /** elle jaillit (pop) */
  debut: number;
  /** début de la sortie (6 images) ; absent = reste */
  fin?: number;
  /** hauteur de la flèche, px (défaut 300) */
  hauteur?: number;
  couleur?: string;
  /** images des poussées (ex. [motDe('L05','remonter')]) ; absent = une poussée toutes les `periode` images */
  poussees?: number[];
  periode?: number;
};

/** Phase d'une poussée (t = images depuis son début) : anticipation, coup vers le haut, retour amorti. */
function poussee(t: number) {
  if (t < 0 || t > 18) return { ty: 0, sx: 1, sy: 1, vitesse: 0 };
  return {
    ty: kf(t, [[0, 0], [3, 12, E.out], [7, -64, E.out], [18, 0, E.inOut]]),
    sy: kf(t, [[0, 1], [3, 0.84, E.out], [7, 1.2, E.out], [11, 0.95, E.inOut], [18, 1, E.inOut]]),
    sx: kf(t, [[0, 1], [3, 1.1, E.out], [7, 0.88, E.out], [11, 1.03, E.inOut], [18, 1, E.inOut]]),
    vitesse: t >= 3 && t < 13 ? 1 - (t - 3) / 10 : 0,
  };
}

/**
 * Grande flèche ↑ en pixels (jaune, relief orange, liseré d'encre) : elle jaillit du bas à `debut`, puis POUSSE vers le
 * haut (écrasement d'anticipation, étirement de 20 %, traits de vitesse dessous, retour amorti) à chaque `poussees`.
 * Entre deux poussées elle flotte doucement (jamais figée).
 */
export const FlecheHaut: React.FC<FlecheHautProps> = ({ f, x, y, debut, fin, hauteur = 300, couleur = COULEURS.jaune, poussees, periode = 22 }) => {
  if (f < debut) return null;
  if (fin !== undefined && f >= fin + 6) return null;
  const p = hauteur / FLECHE.length;
  const larg = FLECHE[0].length * p;
  const c = Math.max(4, Math.round(p * 0.45)); // contour
  const rel = Math.max(4, Math.round(p * 0.5)); // relief
  const pop = kf(f, [[debut, 0], [debut + 7, 1, E.outBack]]);
  const montee = kf(f, [[debut, 90], [debut + 7, 0, E.out]]);
  const sortie = fin !== undefined ? kf(f, [[fin, 1], [fin + 2, 1.08, E.out], [fin + 6, 0, E.in]]) : 1;
  const t0s = poussees ?? (f >= debut + 8 ? [debut + 8 + Math.floor((f - debut - 8) / periode) * periode] : []);
  const dernier = t0s.filter((t) => t <= f).pop();
  const ph = dernier !== undefined ? poussee(f - dernier) : poussee(-1);
  const flotte = noise('flecheH', f / 14) * 6;
  const rects = (decal: number, fill: string, grossir = 0) =>
    FLECHE.flatMap((r, j) => [...r].map((v, i) => (v === '#' ? <rect key={`${fill}${i}-${j}`} x={i * p - grossir + decal} y={j * p - grossir + decal} width={p + 2 * grossir + 0.4} height={p + 2 * grossir + 0.4} fill={fill} /> : null)));
  return (
    <AbsoluteFill style={{ pointerEvents: 'none' }}>
      {/* traits de vitesse sous la flèche pendant la poussée */}
      {ph.vitesse > 0 ? (
        <svg width={W} height={H} style={{ position: 'absolute', inset: 0, overflow: 'visible' }}>
          {[-0.28, 0, 0.28].map((k, i) => {
            const lg = hauteur * (0.32 + 0.12 * (1 - Math.abs(k) * 2)) * ph.vitesse;
            const xx = x + k * larg;
            const y0 = y + ph.ty + 18;
            return (
              <g key={i} opacity={0.9 * ph.vitesse}>
                <rect x={xx - 7} y={y0} width={14} height={lg} fill={COULEURS.encre} />
                <rect x={xx - 4} y={y0 + 3} width={8} height={lg - 6} fill={COULEURS.blanc} />
              </g>
            );
          })}
        </svg>
      ) : null}
      <div style={{ position: 'absolute', left: x, top: y, transform: `translate(-50%, -100%) translateY(${montee + ph.ty + flotte}px) scale(${pop * sortie * ph.sx}, ${pop * sortie * ph.sy})`, transformOrigin: '50% 100%', filter: 'drop-shadow(0 10px 18px rgba(8,5,3,0.45))' }}>
        <svg width={larg + rel + 2 * c} height={hauteur + rel + 2 * c} viewBox={`${-c} ${-c} ${larg + rel + 2 * c} ${hauteur + rel + 2 * c}`} shapeRendering="crispEdges" style={{ display: 'block', overflow: 'visible' }}>
          {rects(rel, COULEURS.encre, c)}
          {rects(0, COULEURS.encre, c)}
          {rects(rel * 0.5, '#C9741A')}
          {rects(rel, '#C9741A')}
          {rects(0, couleur)}
          {/* reflet : la colonne gauche de chaque rang, plus claire */}
          {FLECHE.map((r, j) => {
            const i = r.indexOf('#');
            return <rect key={`h${j}`} x={i * p} y={j * p} width={p * 0.5} height={p + 0.4} fill="#FFF3A8" />;
          })}
        </svg>
      </div>
    </AbsoluteFill>
  );
};
