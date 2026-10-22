import React from 'react';
import { AbsoluteFill } from 'remotion';
import { E, kf, noise, wobble, wobbleCos } from '../../../anim/motion';
import { COULEURS, CX_UTILE, EtiquetteFleche, EtiquetteSurtitre, ICONE_CUBE, LigneMetres as LigneMetresV4, boiteEtiquetteFleche, clamp, clamp01, coinsPixel, traitEncre, traitPanneau } from '../../wombat/habillage/index';
import type { EtiquetteFlecheProps, EtiquetteSurtitreProps, LigneMetresProps as LigneMetresV4Props, TamponEncreProps } from '../../wombat/habillage/index';
import { TamponAnnee as TamponAnneeV3 } from '../../parachute/habillage/index';
import { Lettres, largeurLettres, pxQuiTient } from './texte';
import { TEXTES } from './textes';

// Calques 2D de la vidéo « pont », posés par les chapitres après leur <Stage>. Presque tout est un RÉGLAGE des calques
// des vidéos 3 et 4 (importés, non modifiés) ; le seul dessin neuf est le compteur à grands nombres (milliers séparés,
// signe « $ »), décliné en CompteurDollars (« 2 460 000 $ ») et CompteurBlocs (« 10 000 » + « BLOCS »).
// Tout est une fonction pure de f (image GLOBALE) ; positions en px écran (1080 × 1920) ; aucun import de timing.

const W = 1080;
const H = 1920;
const CREME = '#FFF1C9';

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

/** Dessin en pixels : rangs de caractères, une couleur par caractère ('.' = vide). */
const Pixels: React.FC<{ rangs: readonly string[]; px: number; couleurs: Record<string, string> }> = ({ rangs, px, couleurs }) => (
  <div style={{ position: 'relative', width: rangs[0].length * px, height: rangs.length * px, flexShrink: 0 }}>
    {rangs.flatMap((rang, y) => [...rang].map((v, x) => (v === '.' ? null : <div key={`${x}-${y}`} style={{ position: 'absolute', left: x * px, top: y * px, width: px + 0.3, height: px + 0.3, background: couleurs[v] }} />)))}
  </div>
);

// ---------------------------------------------------------------------------------------------
// 1) COMPTEUR À GRANDS NOMBRES (S03 : « 2 460 000 $ » ; S05 : « 10 000 » + « BLOCS »)
// ---------------------------------------------------------------------------------------------

/** Billet vert en pixels (14 × 8). G = vert, g = motif sombre, c = médaillon clair, k = bord. */
export const ICONE_BILLET = ['kkkkkkkkkkkkkk', 'kGGGGGGGGGGGGk', 'kGgGGGccGGGgGk', 'kGGGGccccGGGGk', 'kGGGGccccGGGGk', 'kGgGGGccGGGgGk', 'kGGGGGGGGGGGGk', 'kkkkkkkkkkkkkk'];
const TEINTES_BILLET: Record<string, string> = { G: '#5FBF4A', g: '#2E7D2A', c: '#E6F7C8', k: '#123A14' };
/** Bloc de granit : le cube de la vidéo 4 (12 × 12), en gris clair ; son reflet fait le « numéro peint ». */
const TEINTES_GRANIT: Record<string, string> = { T: '#E3E7EB', h: '#FFFFFF', G: '#AEB6BF', D: '#77808B', k: '#1E2329' };

export type CompteurNombreProps = {
  f: number;
  /** le compteur apparaît (pop) */
  debut: number;
  /** il atteint `total` et CLAQUE (jaune, halo, losange, éclats, flash) : image du « ding » */
  fin: number;
  /** nombre de départ (défaut 0) */
  de?: number;
  /** valeur continue imposée par le chapitre (ex. le nombre de blocs déjà démontés × un facteur) ; absent = montée régulière */
  valeur?: number;
  /** début de la sortie (8 images) ; absent = reste */
  sortie?: number;
  /** centre du panneau (défaut COMPTEUR_POS : en haut, centré dans la zone utile) */
  x?: number;
  y?: number;
  /** pixel de lettre des chiffres */
  px?: number;
};
type Habit = { total: number; icone: readonly string[]; teintes: Record<string, string>; suffixe: string; mention: string; mentionDebut?: number; jauge: string };
export const COMPTEUR_POS = { x: CX_UTILE, y: 400 };

/** Valeur (continue) affichée à l'image f : départ franc, arrivée freinée (les chiffres de tête se lisent avant le ding). */
export function valeurCompteur(f: number, debut: number, fin: number, total: number, de = 0): number {
  if (f >= fin) return total;
  const u = clamp01((f - debut - 3) / Math.max(1, fin - debut - 3));
  return de + (total - de) * (1 - Math.pow(1 - u, 1.6));
}

const ECART_CHIFFRES = 5;
function geometrieCompteur(px: number, h: Habit) {
  const relief = traitPanneau(px, '').relief ?? 0;
  const nb = String(Math.round(h.total)).length;
  const largCase = 6 * px + relief + Math.round(px * 0.5);
  const hCase = 9 * px + relief;
  const ecartGroupe = Math.round(px * 2.6);
  const nbGroupes = Math.ceil(nb / 3);
  const pxIcone = Math.max(4, Math.round((px * 8.4) / h.icone.length / 1.2));
  const ecart = Math.round(px * 1.6);
  const padX = Math.round(px * 2);
  const padY = Math.round(px * 1.4);
  const pxMention = Math.max(5, Math.round(px * 0.55));
  const hBas = h.mention ? 7 * pxMention + 2 * Math.round(pxMention * 2.2) : 24;
  const largNombre = nb * largCase + (nb - nbGroupes) * ECART_CHIFFRES + (nbGroupes - 1) * ecartGroupe;
  const largSuffixe = h.suffixe ? ecart + Math.round(px * 0.6) + 6 * px + relief : 0;
  const interieur = h.icone[0].length * pxIcone + ecart + largNombre + largSuffixe;
  return { relief, nb, largCase, hCase, ecartGroupe, pxIcone, ecart, padX, padY, pxMention, hBas, interieur, largeur: interieur + 2 * padX + 10, hauteur: padY * 2 + hCase + Math.round(px * 1.1) + hBas + 10 };
}

const CompteurNombre: React.FC<CompteurNombreProps & { habit: Habit; nom: string }> = ({ f, debut, fin, de = 0, valeur, sortie, x = COMPTEUR_POS.x, y = COMPTEUR_POS.y, px = 10, habit, nom }) => {
  if (f < debut) return null;
  if (sortie !== undefined && f >= sortie + 8) return null;
  const { total } = habit;
  const g = geometrieCompteur(px, habit);
  const fini = f >= fin;
  const borne = (v: number) => clamp(v, Math.min(de, total), Math.max(de, total));
  const v = fini ? total : borne(valeur ?? valeurCompteur(f, debut, fin, total, de));
  const n = Math.floor(v + 1e-6);
  const u = clamp01((v - de) / Math.max(1e-6, total - de));
  const pop = kf(f, [[debut, 0], [debut + 6, 1, E.outBack]]);
  const flash = fini ? wobbleCos(f, fin, 0.24, 3, 6) : 0;
  const echS = sortie !== undefined ? kf(f, [[sortie, 1], [sortie + 2, 1.08, E.out], [sortie + 8, 0, E.in]]) : 1;
  const trait = traitPanneau(px, fini ? COULEURS.jaune : COULEURS.blanc);
  const chiffres = String(n).padStart(g.nb, ' ').split('');
  const tf = f - fin;
  // l'icône sautille tant que ça compte (jamais figée), sursaute au ding
  const saute = fini ? wobble(f, fin, -26, 3, 6) : -Math.round(px * 0.8 * Math.abs(Math.sin(f * 0.9)));
  const ecrIcone = fini ? wobbleCos(f, fin, 0.2, 3.4, 7) : 0.1 * Math.cos(f * 1.8);
  const nbCases = 20;
  const tm = habit.mentionDebut ?? fin;
  const mentionLa = habit.mention !== '' && f >= tm;
  const plaque = kf(f, [[tm, 1.7], [tm + 4, 1, E.inQuad]]);
  const ecrM = f >= tm + 4 ? wobbleCos(f, tm + 4, 0.22, 3, 7) : 0;
  return (
    <AbsoluteFill style={{ pointerEvents: 'none' }}>
      {fini ? (
        <div
          style={{
            position: 'absolute',
            left: x - 480,
            top: y - 480,
            width: 960,
            height: 960,
            borderRadius: '50%',
            background: 'radial-gradient(circle, rgba(255,236,160,0.9) 0%, rgba(255,205,80,0.5) 28%, rgba(255,190,60,0.16) 52%, rgba(255,190,60,0) 70%)',
            opacity: (0.25 + 0.75 * Math.exp(-tf / 5) + 0.05 * Math.sin(f / 7)) * echS,
            transform: `scale(${kf(f, [[fin, 0.35], [fin + 6, 1.1, E.out], [fin + 16, 0.9, E.inOut]])})`,
          }}
        />
      ) : null}
      <div
        style={{
          position: 'absolute',
          left: x,
          top: y,
          transform: `translate(-50%, -50%) translateY(${noise(`${nom}Y`, f / 18) * 3}px) rotate(${noise(`${nom}R`, f / 26) * 0.8}deg) scale(${pop * echS * (1 + flash * 0.6)}, ${pop * echS * (1 - flash)})`,
          transformOrigin: '50% 60%',
        }}
      >
        <div style={{ position: 'relative' }}>
          <div style={{ position: 'absolute', inset: 0, transform: 'translate(7px, 7px)', background: 'rgba(20,12,6,0.5)', clipPath: coinsPixel(6) }} />
          <div style={{ position: 'relative', background: COULEURS.encre, padding: 5, clipPath: coinsPixel(6) }}>
            <div style={{ background: fini ? COULEURS.panneauChaud : COULEURS.panneau, boxShadow: 'inset 0 5px 0 rgba(255,255,255,0.14), inset 0 -6px 0 rgba(0,0,0,0.35)', padding: `${g.padY}px ${g.padX}px`, clipPath: coinsPixel(4), display: 'flex', flexDirection: 'column', alignItems: 'center', gap: Math.round(px * 1.1) }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: g.ecart }}>
                <div style={{ transform: `translateY(${saute}px) scale(${1 + ecrIcone * 0.6}, ${1 - ecrIcone})`, transformOrigin: '50% 100%' }}>
                  <Pixels rangs={habit.icone} px={g.pxIcone} couleurs={habit.teintes} />
                </div>
                <div style={{ display: 'flex' }}>
                  {chiffres.map((ch, i) => {
                    const rang = g.nb - 1 - i; // 0 = unités
                    // les chiffres qui tournent tressautent (plus on va vers les unités, plus ça s'agite)
                    const s = fini || ch === ' ' ? 0 : -Math.round(px * 0.45 * h01(f, rang, 3) * Math.min(1, (rang + 3) / g.nb + 0.2));
                    const marge = i === 0 ? 0 : rang % 3 === 2 ? g.ecartGroupe : ECART_CHIFFRES;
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
                {habit.suffixe ? (
                  <div style={{ marginLeft: Math.round(px * 0.6), transform: `scale(${1 + (fini ? wobbleCos(f, fin + 2, 0.3, 3.2, 7) : 0) * 0.5}, ${1 - (fini ? wobbleCos(f, fin + 2, 0.3, 3.2, 7) : 0)})`, transformOrigin: '50% 100%' }}>
                    <Lettres texte={habit.suffixe} {...traitPanneau(px, fini ? COULEURS.jaune : '#9BE37F')} />
                  </div>
                ) : null}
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
                    <Lettres texte={habit.mention} {...traitEncre(pxQuiTient(habit.mention, g.pxMention, g.interieur - 24))} />
                  </div>
                ) : null}
              </div>
            </div>
          </div>
        </div>
      </div>
      {fini && tf < 14 ? (
        <svg width={W} height={H} style={{ position: 'absolute', inset: 0, overflow: 'visible' }}>
          <rect x={x - (230 + tf * 22)} y={y - (230 + tf * 22)} width={2 * (230 + tf * 22)} height={2 * (230 + tf * 22)} fill="none" stroke={COULEURS.jaune} strokeWidth={Math.max(1, 12 - tf * 0.8)} opacity={0.9 * (1 - tf / 14)} transform={`rotate(45 ${x} ${y})`} />
        </svg>
      ) : null}
      {fini ? <Eclats x={x} y={y} t={tf} n={14} rayon={420} duree={18} graine={81} couleurs={[COULEURS.jaune, habit.jauge, COULEURS.blanc]} /> : null}
      {fini && tf < 8 ? <AbsoluteFill style={{ background: '#FFF4C8', opacity: 0.22 * Math.exp(-tf / 2.2) }} /> : null}
    </AbsoluteFill>
  );
};

export type CompteurDollarsProps = CompteurNombreProps & { /** somme finale (défaut 2 460 000) */ total?: number };
const habitDollars = (total: number): Habit => ({ total, icone: ICONE_BILLET, teintes: TEINTES_BILLET, suffixe: TEXTES.S03.devise, mention: '', jauge: '#7ED36A' });
/** Compteur de dollars de S03 : billet vert, monte jusqu'à « 2 460 000 $ » et CLAQUE à `fin` (le « ding » de caisse). */
export const CompteurDollars: React.FC<CompteurDollarsProps> = ({ total = TEXTES.S03.total, px = 10, ...r }) => <CompteurNombre {...r} px={px} habit={habitDollars(total)} nom="dollars" />;
/** Encombrement (px écran) du compteur de dollars, centré sur (x, y). */
export function boiteCompteurDollars(p: { px?: number; total?: number } = {}): { largeur: number; hauteur: number } {
  const g = geometrieCompteur(p.px ?? 10, habitDollars(p.total ?? TEXTES.S03.total));
  return { largeur: g.largeur, hauteur: g.hauteur };
}

export type CompteurBlocsProps = CompteurNombreProps & {
  /** nombre final (défaut 10 000) */
  total?: number;
  /** mention sous le nombre (défaut « BLOCS ») ; '' = sans */
  mention?: string;
  /** image où la mention se plaque par-dessus la jauge (défaut : `fin`) */
  mentionDebut?: number;
};
const habitBlocs = (total: number, mention: string, mentionDebut?: number): Habit => ({ total, icone: ICONE_CUBE, teintes: TEINTES_GRANIT, suffixe: '', mention, mentionDebut, jauge: '#C8D0D8' });
/** Compteur de blocs de S05 : bloc de granit, monte jusqu'à « 10 000 », CLAQUE à `fin`, « BLOCS » se plaque à `mentionDebut`. */
export const CompteurBlocs: React.FC<CompteurBlocsProps> = ({ total = TEXTES.S05.total, mention = TEXTES.S05.mention, mentionDebut, px = 13, ...r }) => <CompteurNombre {...r} px={px} habit={habitBlocs(total, mention, mentionDebut)} nom="blocs" />;
/** Encombrement (px écran) du compteur de blocs, centré sur (x, y). */
export function boiteCompteurBlocs(p: { px?: number; total?: number; mention?: string } = {}): { largeur: number; hauteur: number } {
  const g = geometrieCompteur(p.px ?? 13, habitBlocs(p.total ?? TEXTES.S05.total, p.mention ?? TEXTES.S05.mention));
  return { largeur: g.largeur, hauteur: g.hauteur };
}

// ---------------------------------------------------------------------------------------------
// 2) RÉGLAGES des calques des vidéos 3 et 4
// ---------------------------------------------------------------------------------------------

export type TamponAnneeProps = Omit<TamponEncreProps, 'texte' | 'x' | 'y' | 'variante'> & { x?: number; y?: number; texte?: string };
/**
 * Tampon dateur (plaque crème, encre rouge) : « 1968 » par défaut (S01), `texte={TEXTES.S10.annee}` pour « 1971 » (S10).
 * (x, y) = centre (défaut 748, 800 : à droite, sous le hook) ; il claque à `debut + TAMPON_CLAQUE` (5).
 */
export const TamponAnnee: React.FC<TamponAnneeProps> = ({ texte = TEXTES.S01.annee, ...r }) => <TamponAnneeV3 {...r} texte={texte} />;

export type LigneMetresProps = LigneMetresV4Props;
/**
 * Ligne de mesure de S04, réglée « 283 M » : elle se déroule d'une rive à l'autre (`points` projetés par le chapitre),
 * l'étiquette compte de « 0 M » à « 283 M » et CLAQUE à `fin`. 10 graduations (et non 283).
 */
export const LigneMetres: React.FC<LigneMetresProps> = ({ texte = TEXTES.S04.ligne, graduations = 10, px = 11, ...r }) => <LigneMetresV4 {...r} texte={texte} graduations={graduations} px={px} />;

export type EtiquetteTrajetProps = EtiquetteFlecheProps;
/**
 * Étiquette à flèche de S10 : « LONDRES » (blanc) tombe à `debut`, « → ARIZONA » (jaune) se déplie à `suite`.
 * (x, y) = milieu du BAS. Défaut px 7 (capitales de 49 px).
 */
export const EtiquetteTrajet: React.FC<EtiquetteTrajetProps> = ({ gauche = TEXTES.S10.gauche, droite = TEXTES.S10.droite, px = 7, largeurMax = 820, ...r }) => <EtiquetteFleche {...r} gauche={gauche} droite={droite} px={px} largeurMax={largeurMax} />;
/** Encombrement de l'étiquette « LONDRES → ARIZONA » dépliée : elle occupe y − hauteur → y, centrée sur x. */
export const boiteEtiquetteTrajet = (p: Pick<EtiquetteFlecheProps, 'gauche' | 'droite' | 'px' | 'largeurMax'> = {}) => boiteEtiquetteFleche({ gauche: p.gauche ?? TEXTES.S10.gauche, droite: p.droite ?? TEXTES.S10.droite, px: p.px ?? 7, largeurMax: p.largeurMax ?? 820 });

/** Goutte d'eau en pixels (9 × 11). b = bord, B = eau, h = reflet. */
const ICONE_GOUTTE = ['....b....', '....b....', '...bBb...', '...bBb...', '..bBBBb..', '..bBhBb..', '.bBBhBBb.', '.bBBBBBb.', '.bBBBBBb.', '..bBBBb..', '...bbb...'];
const TEINTES_GOUTTE: Record<string, string> = { b: '#1F6FB8', B: '#4DB4FF', h: '#D9F0FF' };
const ROUGE_BARRE = '#E5392B';

export type EtiquetteGoutteProps = {
  f: number;
  /** point d'appui, px écran : le milieu du BAS du panneau s'y pose */
  x: number;
  y: number;
  /** début de la chute ; l'impact (son) a lieu à debut + ETIQUETTE_IMPACT (5) */
  debut: number;
  /** début de la sortie (8 images) ; absent = reste jusqu'à la coupe */
  fin?: number;
  /** texte (défaut « 0 GOUTTE ») : le premier mot (le chiffre) est écrit en blanc, la suite en jaune */
  texte?: string;
  /** pixel de lettre (défaut 10 : capitales de 70 px) */
  px?: number;
  /** true (défaut) = panneau ramené dans la zone utile (x 56-940) */
  borne?: boolean;
};
function geometrieGoutte(texte: string, px: number) {
  const [chiffre, ...reste] = texte.split(' ');
  const suite = reste.join(' ');
  const relief = traitPanneau(px, '').relief ?? 0;
  const pxIcone = Math.max(4, Math.round(px * 0.9));
  const ecart = Math.round(px * 2.6);
  const padX = Math.round(px * 3.2);
  const padY = Math.round(px * 2.6);
  const interieur = 9 * pxIcone + ecart + largeurLettres(chiffre, px) + relief + (suite ? Math.round(px * 3.6) + largeurLettres(suite, px) + relief : 0);
  return { chiffre, suite, relief, pxIcone, ecart, padX, padY, largeur: interieur + 2 * padX + 10, hauteur: Math.max(11 * pxIcone, 7 * px + relief) + 2 * padY + 10 };
}
/** Encombrement de l'étiquette « 0 GOUTTE » : elle occupe y − hauteur → y, centrée sur x. */
export function boiteEtiquetteGoutte(p: { texte?: string; px?: number } = {}): { largeur: number; hauteur: number } {
  const g = geometrieGoutte(p.texte ?? TEXTES.S08.texte, p.px ?? 10);
  return { largeur: g.largeur, hauteur: g.hauteur };
}
/**
 * Étiquette « 0 GOUTTE » de S08 : une goutte d'eau BARRÉE de rouge (le sens passe sans lire), « 0 » en blanc,
 * « GOUTTE » en jaune. Elle tombe et se pose (impact à `debut + ETIQUETTE_IMPACT`), la barre claque 3 images après.
 * Dessinée ici (et non avec EtiquetteSurtitre) : dans le lettrage, « 0 » et « O » ont le même dessin, et « 0 GOUTTE »
 * seul se lisait « O GOUTTE » ; l'icône et les deux couleurs lèvent le doute.
 */
export const EtiquetteGoutte: React.FC<EtiquetteGoutteProps> = ({ f, x: xDemande, y, debut, fin, texte = TEXTES.S08.texte, px = 10, borne = true }) => {
  if (f < debut) return null;
  if (fin !== undefined && f >= fin + 8) return null;
  const g = geometrieGoutte(texte, px);
  const x = borne && g.largeur <= W - 196 ? clamp(xDemande, 56 + g.largeur / 2, W - 140 - g.largeur / 2) : xDemande;
  const imp = debut + 5;
  const chute = kf(f, [[debut, -140], [imp, 0, E.inQuad]]);
  const ecr = f >= imp ? wobbleCos(f, imp, 0.26, 2.8, 6.5) : -0.14;
  const rot = f >= imp ? wobble(f, imp, 5, 2.2, 5.5) : -6 + 6 * clamp01((f - debut) / 5);
  const opa = kf(f, [[debut, 0], [debut + 2, 1, E.linear]]);
  const sortie = fin !== undefined ? kf(f, [[fin, 1], [fin + 2, 1.08, E.out], [fin + 8, 0, E.in]]) : 1;
  // la barre rouge claque sur la goutte juste après l'impact, puis la goutte tremblote (jamais figée)
  const tB = imp + 3;
  const barre = kf(f, [[tB, 0], [tB + 3, 1, E.outBack]]);
  const hI = 11 * g.pxIcone;
  const lI = 9 * g.pxIcone;
  const tremble = f >= tB ? wobble(f, tB, 5, 4, 8) + noise('goutte', f / 9) * 1.5 : 0;
  return (
    <AbsoluteFill style={{ pointerEvents: 'none' }}>
      <div style={{ position: 'absolute', left: x, top: y + noise('etqGoutte', f / 18) * 2.5, width: g.largeur, marginLeft: -g.largeur / 2, opacity: opa, transform: `translateY(-100%) translateY(${chute}px) rotate(${rot}deg) scale(${sortie * (1 + ecr * 0.6)}, ${sortie * (1 - ecr)})`, transformOrigin: '50% 100%' }}>
        <div style={{ position: 'relative' }}>
          <div style={{ position: 'absolute', inset: 0, transform: 'translate(7px, 7px)', background: 'rgba(20,12,6,0.5)', clipPath: coinsPixel(6) }} />
          <div style={{ position: 'relative', background: COULEURS.encre, padding: 5, clipPath: coinsPixel(6) }}>
            <div style={{ background: COULEURS.panneau, boxShadow: 'inset 0 5px 0 rgba(255,255,255,0.14), inset 0 -6px 0 rgba(0,0,0,0.35)', padding: `${g.padY}px ${g.padX}px`, clipPath: coinsPixel(4), display: 'flex', alignItems: 'center' }}>
              <div style={{ position: 'relative', width: lI, height: hI, marginRight: g.ecart, transform: `translateX(${tremble}px)`, flexShrink: 0 }}>
                <Pixels rangs={ICONE_GOUTTE} px={g.pxIcone} couleurs={TEINTES_GOUTTE} />
                <div style={{ position: 'absolute', left: '50%', top: '50%', width: hI * 1.25, height: Math.round(px * 1.7), marginLeft: (-hI * 1.25) / 2, marginTop: -Math.round(px * 0.85), background: COULEURS.encre, transform: `rotate(-38deg) scaleX(${barre})` }}>
                  <div style={{ position: 'absolute', inset: Math.max(3, Math.round(px * 0.35)), background: ROUGE_BARRE }} />
                </div>
              </div>
              <Lettres texte={g.chiffre} {...traitPanneau(px, COULEURS.blanc)} />
              {g.suite ? <Lettres texte={g.suite} {...traitPanneau(px, COULEURS.jaune)} style={{ marginLeft: Math.round(px * 3.6) }} /> : null}
            </div>
          </div>
        </div>
      </div>
      {f >= imp ? <Eclats x={x - g.largeur / 2} y={y} t={f - imp} n={6} rayon={110} couleurs={['#EBDCB4', '#FFF6DC']} graine={61} /> : null}
      {f >= imp ? <Eclats x={x + g.largeur / 2} y={y} t={f - imp} n={6} rayon={110} couleurs={['#EBDCB4', '#FFF6DC']} graine={62} /> : null}
    </AbsoluteFill>
  );
};

export type EtiquetteLieuProps = Omit<EtiquetteSurtitreProps, 'lignes'> & { texte: string };
/**
 * Étiquette simple à pointe pour le globe de S06 (« LONDRES », « PANAMA », « CALIFORNIE ») : elle jaillit du point
 * (x, y) = le lieu projeté, sa pointe y reste accrochée. Défaut px 6 (capitales de 42 px).
 */
export const EtiquetteLieu: React.FC<EtiquetteLieuProps> = ({ texte, px = 6, entree = 'pop', pointe = true, ...r }) => <EtiquetteSurtitre {...r} lignes={texte} px={px} entree={entree} pointe={pointe} />;

// ---------------------------------------------------------------------------------------------
// 3) SÉRIE « CHANTIERS » (la pastille de la vidéo 2, pour la brique paramétrée PastilleSerie)
// ---------------------------------------------------------------------------------------------

/** Trois gradins en pixels (11 × 6), l'icône de la série CHANTIERS (celle de la vidéo 2). '#' = au soleil, 'o' = à l'ombre. */
export const ICONE_GRADINS = ['....##o....', '....##o....', '..#####oo..', '..#####oo..', '########ooo', '########ooo'];
/** Série CHANTIERS : orange d'aube de la marque (couleurs de `TEINTES` de src/blocs/pyramide/habillage/ui.tsx). */
export const SERIE_CHANTIERS = { texte: TEXTES.serie, icone: ICONE_GRADINS, fond: '#F0762B', clair: '#FFA45C', sombre: '#A84512', demiTeinte: '#FFD9B0' };
