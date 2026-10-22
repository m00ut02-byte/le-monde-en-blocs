import React from 'react';
import { AbsoluteFill } from 'remotion';
import { E, kf, noise, wobbleCos } from '../../../anim/motion';
import { LigneMetres as LigneMetresV8 } from '../../chicago/habillage/index';
import { EtiquetteCoupe } from '../../chicago/habillage/index';
import { TamponAnnee as TamponAnneeV7 } from '../../mccurdy/habillage/index';
import type { TamponAnneeProps as TamponAnneePropsV7 } from '../../mccurdy/habillage/index';
import { valeurCompteur } from '../../pont/habillage/index';
import { LigneMetres as LigneMetresV4 } from '../../wombat/habillage/index';
import { COULEURS, CX_UTILE, ETIQUETTE_IMPACT, EtiquetteSurtitre, TamponEncre, boiteEtiquette, clamp01, coinsPixel, milliers, traitEncre, traitPanneau } from '../../tunnel/habillage/index';
import type { PointEcran } from '../../tunnel/habillage/index';
import { Lettres, largeurLettres, pxQuiTient, unites } from './texte';
import { TEXTES } from './textes';

// Calques 2D de la vidéo « les termites et leurs 4 000 pyramides » (série ANIMAUX). Ton émerveillé, rythme de
// chantier. Réglages des calques des vidéos 4 à 8 (importés, NON modifiés) + un panneau compteur neuf à icône pixel
// libre (butte de terre rousse, pyramide de Gizeh), dont le nombre défile à chiffres fixes (« 200 000 000 »).
// Tout est une fonction pure de f (image GLOBALE) ; positions en px écran (1080 × 1920) ; aucun import de timing.

/** Butte de terre rousse en pixels (12 × 7). h = arête éclairée, R = terre, D = ombre, g = herbe sèche. */
export const ICONE_BUTTE = ['....hhhh....', '..hhRRRRRR..', '.hRRRRRRRRD.', '.RRRRRRRRRD.', 'RRRRRRRRRDDD', 'gRRRRRRRDDDg', 'gggggggggggg'];
const TEINTES_BUTTE: Record<string, string> = { h: '#F4AE72', R: '#C9713B', D: '#8A4423', g: '#C9BE5A' };
/** Pyramide de Gizeh en pixels (13 × 7). h = face au soleil, S = pierre, D = face à l'ombre. */
export const ICONE_PYRAMIDE = ['......h......', '.....hhS.....', '....hhSSS....', '...hhSSSSD...', '..hhSSSSSDD..', '.hhSSSSSSSDD.', 'hhSSSSSSSSDDD'];
const TEINTES_PYRAMIDE: Record<string, string> = { h: '#FFE6A8', S: '#E0B266', D: '#A27236' };
/** Crème des bandeaux (mention sous le nombre). */
const CREME = '#F6E7C1';
/** Rouge du trait qui barre (le rouge de la chaîne). */
export const ROUGE_BARRE = COULEURS.rouge;

const Pixels: React.FC<{ motif: readonly string[]; p: number; teintes: Record<string, string> }> = ({ motif, p, teintes }) => (
  <svg width={motif[0].length * p} height={motif.length * p} shapeRendering="crispEdges" style={{ display: 'block', flexShrink: 0 }}>
    {motif.flatMap((l, y) => [...l].map((v, x) => (teintes[v] ? <rect key={`${x},${y}`} x={x * p} y={y * p} width={p + 0.3} height={p + 0.3} fill={teintes[v]} /> : null)))}
  </svg>
);

// ---------------------------------------------------------------------------------------------
// 1) PANNEAU COMPTEUR à icône libre (S02 « 200 000 000 », S08 « 4 000 PYRAMIDES »)
// ---------------------------------------------------------------------------------------------

type PanneauProps = {
  f: number;
  debut: number;
  fin: number;
  total: number;
  valeur?: number;
  sortie?: number;
  x: number;
  y: number;
  px: number;
  icone: readonly string[];
  teintes: Record<string, string>;
  mention: string;
  mentionDebut?: number;
  nom: string;
};

/** Le nombre défile dans des cases FIXES (gabarit = le total écrit avec ses espaces de milliers) : rien ne glisse. */
const PanneauCompteur: React.FC<PanneauProps> = ({ f, debut, fin, total, valeur, sortie, x, y, px, icone, teintes, mention, mentionDebut, nom }) => {
  if (f < debut) return null;
  if (sortie !== undefined && f >= sortie + 8) return null;
  const fini = f >= fin;
  const v = fini ? total : Math.max(0, Math.min(total, valeur ?? valeurCompteur(f, debut, fin, total)));
  const gabarit = milliers(total);
  const affiche = milliers(Math.floor(v + 1e-6)).padStart(gabarit.length, ' ');
  const caseChiffre = (unites('0') + 1) * px;
  const caseEspace = Math.round(2.5 * px);
  const pIcone = Math.max(4, Math.round(px * 0.95));
  const entree = kf(f, [[debut, 0.6], [debut + 6, 1, E.outBack]]);
  const opaE = kf(f, [[debut, 0], [debut + 3, 1, E.linear]]);
  const sortieK = sortie !== undefined ? kf(f, [[sortie, 1], [sortie + 2, 1.06, E.out], [sortie + 8, 0, E.in]]) : 1;
  const ding = fini ? wobbleCos(f, fin, 0.22, 3.2, 7) : 0;
  const tf = f - fin;
  const souffle = noise(`cpt${nom}`, f / 18) * 3;
  const tm = mentionDebut ?? fin;
  const mentionLa = mention !== '' && f >= tm;
  const plaque = kf(f, [[tm, 1.35], [tm + 4, 1, E.outBack]]);
  const ecrM = mentionLa ? wobbleCos(f, tm + 2, 0.18, 3, 7) : 0;
  const couleurNb = fini ? COULEURS.jaune : COULEURS.blanc;
  const largeurNombre = [...gabarit].reduce((s, c) => s + (c === ' ' ? caseEspace : caseChiffre), 0);
  const pMention = pxQuiTient(mention, Math.max(4, Math.round(px * 0.62)), largeurNombre + pIcone * icone[0].length);
  return (
    <AbsoluteFill style={{ pointerEvents: 'none' }}>
      {fini && tf < 12 ? (
        <svg width={1080} height={1920} style={{ position: 'absolute', inset: 0, overflow: 'visible' }}>
          <rect x={x - (150 + tf * 26)} y={y - (150 + tf * 26)} width={2 * (150 + tf * 26)} height={2 * (150 + tf * 26)} fill="none" stroke={COULEURS.jaune} strokeWidth={Math.max(1, 12 - tf)} opacity={0.85 * (1 - tf / 12)} transform={`rotate(45 ${x} ${y})`} />
        </svg>
      ) : null}
      <div style={{ position: 'absolute', left: x, top: y, opacity: opaE * Math.min(1, sortieK), transform: `translate(-50%, -50%) translateY(${souffle}px) scale(${entree * sortieK * (1 + ding * 0.4)}, ${entree * sortieK * (1 - ding * 0.6)})`, transformOrigin: '50% 70%' }}>
        <div style={{ position: 'relative' }}>
          <div style={{ position: 'absolute', inset: 0, transform: 'translate(7px, 8px)', background: 'rgba(20,10,4,0.5)', clipPath: coinsPixel(6) }} />
          <div style={{ position: 'relative', background: fini ? '#FFE9A6' : '#E9D6B4', padding: 5, clipPath: coinsPixel(6) }}>
            <div style={{ background: 'rgba(34,20,12,0.95)', boxShadow: 'inset 0 4px 0 rgba(255,255,255,0.08), inset 0 -5px 0 rgba(0,0,0,0.4)', padding: `${Math.round(px * 1.5)}px ${Math.round(px * 2.4)}px ${Math.round(px * (mention ? 1.1 : 1.5))}px`, clipPath: coinsPixel(4), display: 'flex', flexDirection: 'column', alignItems: 'center', gap: Math.round(px * 1.1) }}>
              <div style={{ display: 'flex', alignItems: 'flex-end', gap: Math.round(px * 2) }}>
                <Pixels motif={icone} p={pIcone} teintes={teintes} />
                <div style={{ display: 'flex', alignItems: 'flex-end' }}>
                  {[...affiche].map((ch, i) => (
                    <div key={i} style={{ width: gabarit[i] === ' ' ? caseEspace : caseChiffre, display: 'flex', justifyContent: 'center' }}>
                      {ch === ' ' ? null : <Lettres texte={ch} {...traitPanneau(px, couleurNb)} />}
                    </div>
                  ))}
                </div>
              </div>
              {mention ? (
                <div style={{ height: 7 * pMention + Math.round(px * 1.4), alignSelf: 'stretch', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  {mentionLa ? (
                    <div style={{ background: CREME, boxShadow: 'inset 0 4px 0 #FFFFFF, inset 0 -5px 0 #D9C08A', padding: `${Math.round(px * 0.7)}px ${Math.round(px * 1.8)}px`, clipPath: coinsPixel(4), transform: `scale(${plaque * (1 + ecrM * 0.5)}, ${plaque * (1 - ecrM)})` }}>
                      <Lettres texte={mention} {...traitEncre(pMention)} />
                    </div>
                  ) : (
                    // pendant le défilé : une jauge de 16 cases qui se remplit
                    <div style={{ display: 'flex', gap: Math.round(px * 0.6) }}>
                      {Array.from({ length: 16 }, (_, i) => {
                        const u = clamp01((v - 1e-6) / total);
                        const plein = u >= (i + 1) / 16 - 1e-6;
                        return <div key={i} style={{ width: Math.round(px * 1.6), height: Math.round(px * 1.4), background: plein ? '#F4AE72' : 'rgba(246,231,193,0.22)', boxShadow: `2px 2px 0 ${COULEURS.encre}` }} />;
                      })}
                    </div>
                  )}
                </div>
              ) : null}
            </div>
          </div>
        </div>
      </div>
      {fini && tf < 7 ? <AbsoluteFill style={{ background: '#FFF4C8', opacity: 0.18 * Math.exp(-tf / 2) }} /> : null}
    </AbsoluteFill>
  );
};

export type CompteurIconeProps = {
  f: number;
  /** le panneau apparaît (pop) et le nombre commence à défiler */
  debut: number;
  /** il atteint `total` et CLAQUE (jaune, losange, petit flash) : image du « ding » */
  fin: number;
  /** valeur continue imposée par le chapitre ; absent = défilé régulier (départ franc, arrivée freinée) */
  valeur?: number;
  /** début de la sortie (8 images) ; absent = reste */
  sortie?: number;
  /** centre du panneau, px écran */
  x?: number;
  y?: number;
  /** pixel de lettre des chiffres */
  px?: number;
  total?: number;
  /** mention sur bandeau crème sous le nombre ; '' = sans */
  mention?: string;
  /** image où la mention se plaque (défaut `fin`) */
  mentionDebut?: number;
};
/** Positions par défaut des calques fixes (centres, px écran) : tout dans le HAUT (y ≤ 520), le tiers central est au sujet 3D. */
export const POSITIONS_DEFAUT = {
  /** S02 : centre du compteur 200 000 000 */
  c200m: { x: CX_UTILE, y: 400 },
  /** S03 : ligne VERTICALE (bas = pied de la butte, haut = son sommet) et HORIZONTALE (gauche → droite au pied), étiquette du 9 M (milieu du BAS) */
  vertical: { bas: { x: 540, y: 1060 }, haut: { x: 540, y: 760 } },
  horizontal: { gauche: { x: 210, y: 1075 }, droite: { x: 870, y: 1075 }, etiquette: { x: 540, y: 1170 } },
  /** S04 : milieu du BAS des étiquettes NID et REINE */
  nid: { x: 300, y: 470 },
  reine: { x: 660, y: 470 },
  /** S08 : plaque « 10 KM³ » (seule, puis rangée au-dessus du compteur) et compteur 4 000 PYRAMIDES */
  km3: { x: CX_UTILE, y: 300 },
  km3Range: { x: CX_UTILE, y: 262 },
  c4000: { x: CX_UTILE, y: 432 },
  /** S09 : bout de la pointe de l'étiquette GRANDE-BRETAGNE (posé sur la silhouette) */
  gb: { x: CX_UTILE, y: 540 },
  /** S10, S11 : centre des tampons */
  ans: { x: CX_UTILE, y: 400 },
  annee: { x: CX_UTILE, y: 400 },
} as const;

/** S02 « 200 000 000 » : butte pixel, le nombre défile à chiffres fixes, « BUTTES » se plaque au ding. ≈ 780 × 200 px. */
export const Compteur200M: React.FC<CompteurIconeProps> = ({ x = POSITIONS_DEFAUT.c200m.x, y = POSITIONS_DEFAUT.c200m.y, px = 9, total = TEXTES.S02.total, mention = TEXTES.S02.mention, ...r }) => (
  <PanneauCompteur {...r} x={x} y={y} px={px} total={total} mention={mention} icone={ICONE_BUTTE} teintes={TEINTES_BUTTE} nom="200m" />
);

// ---------------------------------------------------------------------------------------------
// 2) LIGNES DE MESURE DE LA BUTTE (S03) : « 2,5 M » verticale (vidéo 8) puis « 9 M » horizontale (vidéo 4)
// ---------------------------------------------------------------------------------------------

export type LignesButteProps = {
  f: number;
  /** la verticale monte de debutV à finV (« 0,0 M » → « 2,5 M », CLAQUE à finV) */
  debutV: number;
  finV: number;
  /** l'horizontale se déroule de debutH à finH (« 0 M » → « 9 M », CLAQUE à finH) */
  debutH: number;
  finH: number;
  /** sortie des deux lignes (6 images) ; absent = restent */
  sortie?: number;
  /** verticale : bas = pied de la butte, haut = son sommet (px écran ; peuvent bouger à chaque image) */
  vertical?: { bas: PointEcran; haut: PointEcran };
  /** horizontale : bouts gauche et droite au pied de la butte ; `etiquette` = milieu du BAS de son étiquette */
  horizontal?: { gauche: PointEcran; droite: PointEcran; etiquette?: PointEcran };
  /** côté de l'étiquette de la verticale (défaut 'droite') */
  cote?: 'gauche' | 'droite';
  /** pixel de lettre des étiquettes (défaut 9) */
  px?: number;
};
/** Les deux mesures de la butte, l'une après l'autre ; la verticale reste quand l'horizontale se déroule. */
export const LignesButte: React.FC<LignesButteProps> = ({ f, debutV, finV, debutH, finH, sortie, vertical = POSITIONS_DEFAUT.vertical, horizontal = POSITIONS_DEFAUT.horizontal, cote = 'droite', px = 9 }) => (
  <>
    <LigneMetresV8 f={f} bas={vertical.bas} haut={vertical.haut} debut={debutV} fin={finV} sortie={sortie} total={TEXTES.S03.haut} unite={TEXTES.S03.unite} decimales={1} pas={0.25} cote={cote} px={px} />
    {f >= debutH ? <LigneMetresV4 f={f} points={[horizontal.gauche, horizontal.droite]} debut={debutH} fin={finH} sortie={sortie} texte={TEXTES.S03.texteLarge} etiquette={horizontal.etiquette} graduations={9} px={px} /> : null}
  </>
);

// ---------------------------------------------------------------------------------------------
// 3) ÉTIQUETTES BARRÉES « NID », « REINE » (S04)
// ---------------------------------------------------------------------------------------------

/** Images entre l'impact d'une étiquette et le début de son trait rouge ; le trait se tire en BARRE_DUREE images. */
export const BARRE_APRES = 4;
export const BARRE_DUREE = 5;

const Barree: React.FC<{ f: number; x: number; y: number; debut: number; barre: number; fin?: number; texte: string; px: number; pointe: boolean; rot: number }> = ({ f, x, y, debut, barre, fin, texte, px, pointe, rot }) => {
  if (f < debut) return null;
  if (fin !== undefined && f >= fin + 8) return null;
  const b = boiteEtiquette({ lignes: texte, px, pointe });
  const hCorps = b.hauteur - (pointe ? 26 : 0);
  const cy = y - (pointe ? 26 : 0) - hCorps / 2;
  const u = kf(f, [[barre, 0], [barre + BARRE_DUREE, 1, E.out]]);
  const choc = f >= barre + BARRE_DUREE ? wobbleCos(f, barre + BARRE_DUREE, 6, 3.5, 8) : 0;
  const sortieO = fin !== undefined ? kf(f, [[fin, 1], [fin + 8, 0, E.in]]) : 1;
  const L = b.largeur * 0.5 + 18;
  const x0 = x - L;
  const x1 = x - L + 2 * L * u;
  const ep = Math.max(7, Math.round(px * 0.8));
  return (
    <>
      {/* l'étiquette reste lisible sous un trait fin */}
      <EtiquetteSurtitre f={f} x={x} y={y} debut={debut} fin={fin} lignes={texte} px={px} couleur={COULEURS.blanc} entree="chute" pointe={pointe} borne={false} />
      {u > 0 ? (
        <svg width={1080} height={1920} style={{ position: 'absolute', inset: 0, overflow: 'visible', opacity: sortieO }}>
          <g transform={`rotate(${rot} ${x} ${cy}) translate(0 ${choc})`}>
            <line x1={x0 + 4} y1={cy + 5} x2={x1 + 4} y2={cy + 5} stroke="rgba(10,5,2,0.55)" strokeWidth={ep} strokeLinecap="square" />
            <line x1={x0} y1={cy} x2={x1} y2={cy} stroke={ROUGE_BARRE} strokeWidth={ep} strokeLinecap="square" />
          </g>
        </svg>
      ) : null}
    </>
  );
};

export type EtiquettesBarreesProps = {
  f: number;
  /** début de « NID » (impact à + ETIQUETTE_IMPACT = 5) et image où son trait rouge part */
  debutNid: number;
  barreNid?: number;
  /** début de « REINE » et de son trait */
  debutReine: number;
  barreReine?: number;
  /** sortie (8 images) ; absent = elles restent */
  fin?: number;
  /** milieu du BAS de chaque étiquette (bout de la pointe si `pointe`) */
  nid?: PointEcran;
  reine?: PointEcran;
  /** pixel de lettre (défaut 10) ; true = petite pointe vers la coupe */
  px?: number;
  pointe?: boolean;
};
/** « NID » puis « REINE » tombent et se posent ; un trait rouge fin les barre chacune (en biais), le texte reste lisible. */
export const EtiquettesBarrees: React.FC<EtiquettesBarreesProps> = ({ f, debutNid, barreNid, debutReine, barreReine, fin, nid = POSITIONS_DEFAUT.nid, reine = POSITIONS_DEFAUT.reine, px = 10, pointe = false }) => (
  <>
    <Barree f={f} x={nid.x} y={nid.y} debut={debutNid} barre={barreNid ?? debutNid + ETIQUETTE_IMPACT + BARRE_APRES} fin={fin} texte={TEXTES.S04.nid} px={px} pointe={pointe} rot={-8} />
    <Barree f={f} x={reine.x} y={reine.y} debut={debutReine} barre={barreReine ?? debutReine + ETIQUETTE_IMPACT + BARRE_APRES} fin={fin} texte={TEXTES.S04.reine} px={px} pointe={pointe} rot={6} />
  </>
);

// ---------------------------------------------------------------------------------------------
// 4) « 10 KM³ » puis « 4 000 PYRAMIDES » (S08)
// ---------------------------------------------------------------------------------------------

export type Compteur4000Props = {
  f: number;
  /** la plaque « 10 KM³ / DE TERRE » se pose (pop) */
  debutKm: number;
  /** le compteur apparaît (la plaque monte et se range au-dessus) */
  debut: number;
  /** il atteint 4 000 et CLAQUE ; « PYRAMIDES » se plaque */
  fin: number;
  valeur?: number;
  sortie?: number;
  /** centre de la plaque seule, de la plaque rangée, du compteur (défauts POSITIONS_DEFAUT.km3 / km3Range / c4000) */
  km3?: PointEcran;
  km3Range?: PointEcran;
  x?: number;
  y?: number;
  px?: number;
};
/** Plaque « 10 KM³ » (lettrage termites, avec l'exposant), puis le panneau à pyramide « 4 000 » + « PYRAMIDES ». */
export const Compteur4000: React.FC<Compteur4000Props> = ({ f, debutKm, debut, fin, valeur, sortie, km3 = POSITIONS_DEFAUT.km3, km3Range = POSITIONS_DEFAUT.km3Range, x = POSITIONS_DEFAUT.c4000.x, y = POSITIONS_DEFAUT.c4000.y, px = 11 }) => {
  if (f < debutKm) return null;
  if (sortie !== undefined && f >= sortie + 8) return null;
  const pop = kf(f, [[debutKm, 0.5], [debutKm + 6, 1, E.outBack]]);
  const ecr = wobbleCos(f, debutKm + 3, 0.2, 3, 7);
  const range = kf(f, [[debut, 0], [debut + 8, 1, E.inOut]]);
  const cx = km3.x + (km3Range.x - km3.x) * range;
  const cy = km3.y + (km3Range.y - km3.y) * range;
  const ech = 1 - 0.3 * range;
  const sortieK = sortie !== undefined ? kf(f, [[sortie, 1], [sortie + 8, 0, E.in]]) : 1;
  const pKm = pxQuiTient(TEXTES.S08.km3, 13, 640);
  const pSur = 5;
  return (
    <>
      <div style={{ position: 'absolute', left: cx, top: cy, opacity: kf(f, [[debutKm, 0], [debutKm + 2, 1, E.linear]]) * sortieK, transform: `translate(-50%, -50%) scale(${pop * ech * (1 + ecr * 0.5)}, ${pop * ech * (1 - ecr)})`, transformOrigin: '50% 60%' }}>
        <div style={{ position: 'relative' }}>
          <div style={{ position: 'absolute', inset: 0, transform: 'translate(7px, 8px)', background: 'rgba(20,10,4,0.5)', clipPath: coinsPixel(6) }} />
          <div style={{ position: 'relative', background: COULEURS.encre, padding: `${Math.round(pKm * 1.3)}px ${Math.round(pKm * 2.4)}px ${Math.round(pKm * 1.0)}px`, clipPath: coinsPixel(6), display: 'flex', flexDirection: 'column', alignItems: 'center', gap: Math.round(pKm * 0.9), boxShadow: 'inset 0 5px 0 rgba(255,255,255,0.1)' }}>
            <Lettres texte={TEXTES.S08.km3} px={pKm} couleur={COULEURS.blanc} relief={Math.round(pKm * 0.55)} couleurRelief="#000000" reflet />
            <Lettres texte={TEXTES.S08.surtitre} px={pSur} couleur="#F4AE72" />
          </div>
        </div>
      </div>
      <PanneauCompteur f={f} debut={debut} fin={fin} total={TEXTES.S08.total} valeur={valeur} sortie={sortie} x={x} y={y} px={px} icone={ICONE_PYRAMIDE} teintes={TEINTES_PYRAMIDE} mention={TEXTES.S08.mention} nom="4000" />
    </>
  );
};
/** Largeur (px) de « 10 KM³ » au pixel de lettre p (contrôle). */
export const largeurKm3 = (p: number) => largeurLettres(TEXTES.S08.km3, p);

// ---------------------------------------------------------------------------------------------
// 5) « GRANDE-BRETAGNE » (S09), tampons « ≈ 4 000 ANS » (S10) et « 2018 » (S11)
// ---------------------------------------------------------------------------------------------

export type EtiquetteGBProps = {
  f: number;
  /** début (pop) ; impact à + ETIQUETTE_IMPACT */
  debut: number;
  fin?: number;
  /** bout de la pointe, px écran : posé sur la silhouette (peut bouger à chaque image, ex. pendant le dézoom) */
  point?: PointEcran;
  px?: number;
  couleur?: string;
};
/** Étiquette à pointe de la vidéo 8 (EtiquetteCoupe) « GRANDE-BRETAGNE », lettres blanches. */
export const EtiquetteGB: React.FC<EtiquetteGBProps> = ({ f, debut, fin, point = POSITIONS_DEFAUT.gb, px = 8, couleur = COULEURS.blanc }) => (
  <EtiquetteCoupe f={f} x={point.x} y={point.y} debut={debut} fin={fin} texte={TEXTES.S09.pays} px={px} couleur={couleur} largeurMax={820} />
);

export type TamponProps = { f: number; /** il claque à debut + TAMPON_CLAQUE (5) */ debut: number; fin?: number; x?: number; y?: number; px?: number; rot?: number; texte?: string };
/** Tampon d'encre de la vidéo 3 (plaque crème, encre rouge) « ≈ 4 000 ANS », de travers. */
export const TamponAns: React.FC<TamponProps> = ({ x = POSITIONS_DEFAUT.ans.x, y = POSITIONS_DEFAUT.ans.y, px = 13, rot = -6, texte = TEXTES.S10.ans, ...r }) => <TamponEncre {...r} x={x} y={y} px={px} rot={rot} texte={texte} largeurMax={760} />;

export type TamponAnneeProps = TamponAnneePropsV7;
/** Tampon dateur de la vidéo 7, réglé sur « 2018 ». */
export const TamponAnnee: React.FC<TamponAnneeProps> = ({ texte = TEXTES.S11.annee, x = POSITIONS_DEFAUT.annee.x, y = POSITIONS_DEFAUT.annee.y, px = 14, ...r }) => <TamponAnneeV7 {...r} texte={texte} x={x} y={y} px={px} />;
