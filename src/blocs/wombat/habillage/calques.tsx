import React from 'react';
import { AbsoluteFill } from 'remotion';
import { E, kf, noise, wobble, wobbleCos } from '../../../anim/motion';
import { COULEURS, CX_UTILE, Interrogation, SAFE, TamponEncre, clamp, clamp01, coinsPixel, traitEncre, traitPanneau, valeurCastors } from '../../parachute/habillage/index';
import type { InterrogationProps, PointEcran, TamponEncreProps } from '../../parachute/habillage/index';
import { Lettres, largeurLettres, pxQuiTient, unites } from './texte';

// Calques 2D NEUFS de la vidéo « wombat », posés par les chapitres après leur <Stage> :
//   CompteurCubes (« ≈ 100 » + « PAR JOUR »), RegleCm (« 2 CM »), LigneMetres (« 10 MÈTRES »), EtiquetteFleche
//   (« CONTRACTION → COIN »), SeparateurMoities (écran en deux, S04), TamponRate (« RATÉ »), GrandInterrogation (« ? »).
// Les étiquettes simples (« PIERRE », « SOUCHE », « NE ROULE PAS », « DUR », « SOUPLE », « SORTIE CARRÉE ? ») sont
// l'EtiquetteSurtitre de la vidéo 3, réexportée par ./index. Même langage visuel que la vidéo 3 (panneau sombre à
// coins en pixels, encre brune, jaune qui claque). Tout est une fonction pure de f (image GLOBALE) ; positions en px
// écran (1080 × 1920) ; aucun import de timing : le chapitre donne les images (motDe, SHOTS) et les points (project).

const W = 1080;
const H = 1920;
const CREME = '#FFF1C9';

/** Hachage déterministe 0..1. */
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

/** Panneau sombre à coins en pixels, liseré d'encre et ombre portée (le panneau de la vidéo 3). */
const Plaque: React.FC<{ children: React.ReactNode; chaud?: boolean; padding: string; style?: React.CSSProperties }> = ({ children, chaud, padding, style }) => (
  <div style={{ position: 'relative' }}>
    <div style={{ position: 'absolute', inset: 0, transform: 'translate(7px, 7px)', background: 'rgba(20,12,6,0.5)', clipPath: coinsPixel(6) }} />
    <div style={{ position: 'relative', background: COULEURS.encre, padding: 5, clipPath: coinsPixel(6) }}>
      <div style={{ background: chaud ? COULEURS.panneauChaud : COULEURS.panneau, boxShadow: 'inset 0 5px 0 rgba(255,255,255,0.14), inset 0 -6px 0 rgba(0,0,0,0.35)', padding, clipPath: coinsPixel(4), ...style }}>{children}</div>
    </div>
  </div>
);

/** Dessin en pixels : rangs de caractères, une couleur par caractère ('.' = vide). */
const Pixels: React.FC<{ rangs: string[]; px: number; couleurs: Record<string, string> }> = ({ rangs, px, couleurs }) => (
  <div style={{ position: 'relative', width: rangs[0].length * px, height: rangs.length * px, flexShrink: 0 }}>
    {rangs.flatMap((rang, y) => [...rang].map((v, x) => (v === '.' ? null : <div key={`${x}-${y}`} style={{ position: 'absolute', left: x * px, top: y * px, width: px + 0.3, height: px + 0.3, background: couleurs[v] }} />)))}
  </div>
);

// ---------------------------------------------------------------------------------------------
// 1) COMPTEUR DE CUBES (S02 : 0 → « ≈ 100 », petit cube, « PAR JOUR », ding)
// ---------------------------------------------------------------------------------------------

/** Petit cube brun en perspective cavalière (12 × 12). T = dessus, G = face avant, h = reflet, D = côté à l'ombre, k = arête. */
export const ICONE_CUBE = ['...kkkkkkkkk', '..kTTTTTTTkk', '.kTTTTTTTkDk', 'kkkkkkkkkDDk', 'kGGGGGGGkDDk', 'kGhhGGGGkDDk', 'kGhGGGGGkDDk', 'kGGGGGGGkDDk', 'kGGGGGGGkDDk', 'kGGGGGGGkDk.', 'kGGGGGGGkk..', 'kkkkkkkkk...'];
const TEINTES_CUBE: Record<string, string> = { T: '#E8B479', h: '#FFE3B0', G: '#B4723E', D: '#7C4722', k: '#2A160A' };

export type CompteurCubesProps = {
  f: number;
  /** le compteur apparaît (pop) */
  debut: number;
  /** il atteint `total` et CLAQUE (jaune, halo, éclats, flash) : image du « ding » */
  fin: number;
  /** nombre final (défaut 100) et de départ (défaut 0) */
  total?: number;
  de?: number;
  /** valeur continue imposée par le chapitre (ex. le nombre de cubes déjà visibles) ; absent = montée régulière */
  valeur?: number;
  /** true (défaut) = signe « ≈ » devant le nombre */
  approx?: boolean;
  /** mention sous le nombre (défaut « PAR JOUR ») ; '' = sans */
  mention?: string;
  /** image où la mention se plaque par-dessus la jauge (défaut : `fin`) */
  mentionDebut?: number;
  /** début de la sortie (8 images) ; absent = reste */
  sortie?: number;
  /** centre du panneau (défaut COMPTEUR_CUBES_POS : en haut, centré dans la zone utile) */
  x?: number;
  y?: number;
  /** pixel de lettre des chiffres (défaut 14 : chiffres de 98 px) */
  px?: number;
};
export const COMPTEUR_CUBES_POS = { x: CX_UTILE, y: 400 };

function geometrieCubes(px: number, total: number, de: number, approx: boolean, mention: string) {
  const relief = traitPanneau(px, '').relief ?? 0;
  const nb = String(Math.round(Math.max(Math.abs(de), Math.abs(total)))).length;
  const largCase = 6 * px + relief + Math.round(px * 0.8);
  const hCase = 9 * px + relief;
  const pxIcone = Math.max(4, Math.round(px * 0.62));
  const ecart = Math.round(px * 1.5);
  const padX = Math.round(px * 2);
  const padY = Math.round(px * 1.4);
  const pxMention = Math.max(5, Math.round(px * 0.5));
  const hBas = mention ? 7 * pxMention + 2 * Math.round(pxMention * 2.2) : 24;
  const interieur = 12 * pxIcone + ecart + (approx ? 9 * px + relief + ecart : 0) + nb * largCase + (nb - 1) * 6;
  const largeur = interieur + 2 * padX + 10;
  const hauteur = padY * 2 + hCase + Math.round(px * 1.1) + hBas + 10;
  return { relief, nb, largCase, hCase, pxIcone, ecart, padX, padY, pxMention, hBas, interieur, largeur, hauteur };
}
/** Encombrement (px écran) du compteur de cubes, centré sur (x, y). */
export function boiteCompteurCubes(p: Pick<CompteurCubesProps, 'px' | 'total' | 'de' | 'approx' | 'mention'> = {}): { largeur: number; hauteur: number } {
  const g = geometrieCubes(p.px ?? 14, p.total ?? 100, p.de ?? 0, p.approx ?? true, p.mention ?? 'PAR JOUR');
  return { largeur: g.largeur, hauteur: g.hauteur };
}

export const CompteurCubes: React.FC<CompteurCubesProps> = ({ f, debut, fin, total = 100, de = 0, valeur, approx = true, mention = 'PAR JOUR', mentionDebut, sortie, x = COMPTEUR_CUBES_POS.x, y = COMPTEUR_CUBES_POS.y, px = 14 }) => {
  if (f < debut) return null;
  if (sortie !== undefined && f >= sortie + 8) return null;
  const g = geometrieCubes(px, total, de, approx, mention);
  const fini = f >= fin;
  const v = fini ? total : clamp(valeur ?? valeurCastors(f, debut, fin, total, de), Math.min(de, total), Math.max(de, total));
  const n = Math.floor(v + 1e-6);
  const fr = v - n;
  const pop = kf(f, [[debut, 0], [debut + 6, 1, E.outBack]]);
  const tic = fini ? 0 : Math.sin(Math.PI * fr);
  const flash = fini ? wobbleCos(f, fin, 0.24, 3, 6) : 0;
  const echS = sortie !== undefined ? kf(f, [[sortie, 1], [sortie + 2, 1.08, E.out], [sortie + 8, 0, E.in]]) : 1;
  const couleur = fini ? COULEURS.jaune : COULEURS.blanc;
  const trait = traitPanneau(px, couleur);
  const chiffres = String(n).padStart(g.nb, ' ').split('');
  const tf = f - fin;
  // le petit cube rebondit à chaque cube compté (le « pop » du fil rouge) et sursaute au ding
  const saute = fini ? wobble(f, fin, -26, 3, 6) : -Math.round(px * 0.7 * Math.abs(Math.sin(Math.PI * v * 0.5)));
  const ecrIcone = fini ? wobbleCos(f, fin, 0.2, 3.4, 7) : 0.1 * Math.cos(Math.PI * v);
  const nbCases = 20;
  const tm = mentionDebut ?? fin;
  const mentionLa = mention !== '' && f >= tm;
  const plaque = kf(f, [[tm, 1.7], [tm + 4, 1, E.inQuad]]);
  const ecrM = f >= tm + 4 ? wobbleCos(f, tm + 4, 0.22, 3, 7) : 0;
  return (
    <AbsoluteFill style={{ pointerEvents: 'none' }}>
      {fini ? (
        <div
          style={{
            position: 'absolute',
            left: x - 460,
            top: y - 460,
            width: 920,
            height: 920,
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
          transform: `translate(-50%, -50%) translateY(${noise('cubesY', f / 18) * 3}px) rotate(${noise('cubesR', f / 26) * 0.8}deg) scale(${pop * echS * (1 + 0.03 * tic + flash * 0.6)}, ${pop * echS * (1 + 0.03 * tic - flash)})`,
          transformOrigin: '50% 60%',
        }}
      >
        <Plaque chaud={fini} padding={`${g.padY}px ${g.padX}px`} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: Math.round(px * 1.1) }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: g.ecart }}>
            <div style={{ transform: `translateY(${saute}px) scale(${1 + ecrIcone * 0.6}, ${1 - ecrIcone})`, transformOrigin: '50% 100%' }}>
              <Pixels rangs={ICONE_CUBE} px={g.pxIcone} couleurs={TEINTES_CUBE} />
            </div>
            {approx ? <Lettres texte="≈" {...trait} /> : null}
            <div style={{ display: 'flex', gap: 6 }}>
              {chiffres.map((ch, i) => {
                // le chiffre des unités saute à chaque cube compté (jamais figé pendant la montée)
                const s = !fini && i === g.nb - 1 ? -Math.round(px * 0.5 * (1 - fr)) : 0;
                return (
                  <div key={i} style={{ width: g.largCase, height: g.hCase, background: 'rgba(0,0,0,0.35)', boxShadow: 'inset 0 6px 0 rgba(0,0,0,0.4)', display: 'flex', justifyContent: 'center', alignItems: 'center' }}>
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
            <div style={{ display: 'flex', alignItems: 'flex-end', gap: 6, height: 24, opacity: mentionLa ? 0 : 1 }}>
              {Array.from({ length: nbCases }, (_, i) => {
                const seuil = de + ((total - de) * (i + 1)) / nbCases;
                const atteint = v >= seuil - 1e-6;
                const neuf = atteint && v < seuil + (total - de) / nbCases;
                const saut = fini ? 1 + 0.7 * Math.max(0, wobbleCos(f, fin + i * 0.6, 1, 3, 7)) : neuf ? 1.5 : 1;
                return <div key={i} style={{ width: Math.round(px * 0.9), height: Math.min(24, 14 * saut), background: atteint ? (fini ? COULEURS.jaune : '#E0A56A') : 'rgba(233,252,255,0.25)', boxShadow: `3px 3px 0 ${COULEURS.encre}` }} />;
              })}
            </div>
            {mentionLa ? (
              <div style={{ position: 'absolute', inset: 0, background: CREME, boxShadow: 'inset 0 4px 0 #FFFFFF, inset 0 -5px 0 #D9C48E', display: 'flex', alignItems: 'center', justifyContent: 'center', transform: `scale(${plaque * (1 + ecrM * 0.5)}, ${plaque * (1 - ecrM)})`, opacity: kf(f, [[tm, 0.4], [tm + 2, 1, E.linear]]) }}>
                <Lettres texte={mention} {...traitEncre(pxQuiTient(mention, g.pxMention, g.interieur - 24))} />
              </div>
            ) : null}
          </div>
        </Plaque>
      </div>
      {fini && tf < 14 ? (
        <svg width={W} height={H} style={{ position: 'absolute', inset: 0, overflow: 'visible' }}>
          <rect x={x - (230 + tf * 22)} y={y - (230 + tf * 22)} width={2 * (230 + tf * 22)} height={2 * (230 + tf * 22)} fill="none" stroke={COULEURS.jaune} strokeWidth={Math.max(1, 12 - tf * 0.8)} opacity={0.9 * (1 - tf / 14)} transform={`rotate(45 ${x} ${y})`} />
        </svg>
      ) : null}
      {fini ? <Eclats x={x} y={y} t={tf} n={14} rayon={400} duree={18} graine={81} couleurs={[COULEURS.jaune, '#E0A56A', COULEURS.blanc]} /> : null}
      {fini && tf < 8 ? <AbsoluteFill style={{ background: '#FFF4C8', opacity: 0.22 * Math.exp(-tf / 2.2) }} /> : null}
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------------------------------------
// 2) RÈGLE GRADUÉE (S02 : « 2 CM » à côté du cube)
// ---------------------------------------------------------------------------------------------

export type RegleCmProps = {
  f: number;
  /** MILIEU de l'arête mesurée, px écran (projeté par le chapitre ; peut bouger à chaque image) */
  x: number;
  y: number;
  /** la règle se déroule (7 images) ; elle est posée à debut + REGLE_POSEE (image du son) */
  debut: number;
  /** début de la sortie (6 images) ; absent = reste jusqu'à la coupe */
  fin?: number;
  /** longueur de l'arête à l'écran, px (défaut 420) : la règle fait exactement cette longueur */
  longueur?: number;
  /** 'horizontale' (défaut) : règle SOUS l'arête, étiquette dessous ; 'verticale' : règle À DROITE de l'arête, étiquette à droite */
  orientation?: 'horizontale' | 'verticale';
  /** écart entre l'arête et la règle, px (défaut 24) */
  ecart?: number;
  /** texte de l'étiquette (défaut « 2 CM ») et nombre de centimètres gradués (défaut 2) */
  texte?: string;
  cm?: number;
  /** pixel de lettre de l'étiquette (défaut 8 : capitales de 56 px) */
  px?: number;
  /** largeur de la règle, px (défaut 50) */
  epaisseur?: number;
};
/** Images entre `debut` et la règle entièrement déroulée. */
export const REGLE_POSEE = 7;
const JAUNE_REGLE = '#FFDF7A';

export const RegleCm: React.FC<RegleCmProps> = ({ f, x, y, debut, fin, longueur = 420, orientation = 'horizontale', ecart = 24, texte = '2 CM', cm = 2, px = 8, epaisseur = 50 }) => {
  if (f < debut) return null;
  if (fin !== undefined && f >= fin + 6) return null;
  const pose = debut + REGLE_POSEE;
  const der = kf(f, [[debut, 0.04], [pose, 1, E.out]]);
  const L = longueur * der;
  const sortie = fin !== undefined ? kf(f, [[fin, 1], [fin + 2, 1.06, E.out], [fin + 6, 0, E.in]]) : 1;
  // posée : elle encaisse (écrasement amorti), puis respire à peine
  const ecr = f >= pose ? wobbleCos(f, pose, 0.16, 3, 7) : 0;
  const flotte = noise('regle', f / 16) * 2.5;
  const vert = orientation === 'verticale';
  // graduations : au millimètre si elles ont la place (≥ 12 px), sinon au demi-centimètre
  const fin_mm = longueur / (cm * 10) >= 12;
  const nTraits = fin_mm ? cm * 10 : cm * 2;
  const largTrait = Math.max(4, Math.round(epaisseur * 0.1));
  const hauteurTrait = (i: number) => {
    const mm = fin_mm ? i : i * 5;
    return epaisseur * (mm % 10 === 0 ? 0.62 : mm % 5 === 0 ? 0.46 : 0.28);
  };
  // étiquette : jaillit quand la règle est presque déroulée
  const tE = debut + 5;
  const popE = kf(f, [[tE, 0], [tE + 5, 1, E.outBack]]);
  const ecrE = f >= tE + 5 ? wobbleCos(f, tE + 5, 0.16, 3, 7) : 0;
  const dist = ecart + epaisseur + 10 + 16;
  // règle verticale : étiquette à droite si elle tient dans la zone utile, sinon au-dessus du bout haut de la règle
  const largEtq = largeurLettres(texte, px) + (traitPanneau(px, '').relief ?? 0) + 2 * Math.round(px * 2.6) + 10;
  const ancre = !vert
    ? { x, y: y + dist + flotte, t: '-50%, 0', o: '50% 0%' }
    : x + dist + largEtq <= W - SAFE.droite
      ? { x: x + dist, y, t: '0, -50%', o: '0% 50%' }
      : { x: Math.min(x + ecart + 5 + epaisseur / 2, W - SAFE.droite - largEtq / 2), y: y - longueur / 2 - 16, t: '-50%, -100%', o: '50% 100%' };
  return (
    <AbsoluteFill style={{ pointerEvents: 'none' }}>
      {/* la règle, dessinée « sous l'arête » puis tournée d'un quart de tour pour une arête verticale */}
      <div style={{ position: 'absolute', left: x, top: y, width: 0, height: 0, transform: `rotate(${vert ? -90 : 0}deg) translateY(${flotte}px) scale(${sortie})` }}>
        {/* taquets : ils relient les deux bouts de la règle à l'arête mesurée */}
        {[0, L].map((d, i) => (
          <div key={i} style={{ position: 'absolute', left: -longueur / 2 + d - 6, top: 4, width: 12, height: ecart + 4, background: COULEURS.encre }}>
            <div style={{ position: 'absolute', left: 3, top: 0, width: 6, bottom: 0, background: COULEURS.jaune }} />
          </div>
        ))}
        <div style={{ position: 'absolute', left: -longueur / 2 - 5, top: ecart, width: L + 10, height: epaisseur + 10, background: COULEURS.encre, clipPath: coinsPixel(4), transform: `scale(${1 + ecr * 0.3}, ${1 - ecr})`, transformOrigin: '50% 0%' }}>
          <div style={{ position: 'absolute', left: 5, top: 5, right: 5, bottom: 5, background: JAUNE_REGLE, boxShadow: 'inset 0 -7px 0 #D9A93A, inset 0 4px 0 #FFF3C4', overflow: 'hidden' }}>
            {Array.from({ length: nTraits + 1 }, (_, i) => {
              const xi = (i / nTraits) * longueur;
              // les deux traits des bouts restent DANS la règle
              const gauche = clamp(xi - largTrait / 2, 0, longueur - largTrait);
              return xi <= L + 1 ? <div key={i} style={{ position: 'absolute', left: gauche, top: 0, width: largTrait, height: hauteurTrait(i), background: COULEURS.encre }} /> : null;
            })}
          </div>
        </div>
      </div>
      {/* l'étiquette, toujours droite */}
      <div style={{ position: 'absolute', left: ancre.x, top: ancre.y, transform: `translate(${ancre.t}) scale(${popE * sortie * (1 + ecrE * 0.6)}, ${popE * sortie * (1 - ecrE)})`, transformOrigin: ancre.o }}>
        <Plaque padding={`${Math.round(px * 1.8)}px ${Math.round(px * 2.6)}px ${Math.round(px * 1.8)}px`} style={{ display: 'flex', whiteSpace: 'nowrap' }}>
          <Lettres texte={texte} {...traitPanneau(px, COULEURS.jaune)} />
        </Plaque>
      </div>
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------------------------------------
// 3) LIGNE DE MESURE (S07 : elle se déroule le long du tube jusqu'à « 10 MÈTRES »)
// ---------------------------------------------------------------------------------------------

export type LigneMetresProps = {
  f: number;
  /** tracé en px écran, d'un bout à l'autre : 2 points (une ligne droite) ou davantage (le long du serpentin projeté) */
  points: PointEcran[];
  /** la ligne commence à se dérouler */
  debut: number;
  /** elle atteint le bout et l'étiquette CLAQUE (jaune, éclats) : image du son */
  fin: number;
  /** début de la sortie (6 images) ; absent = reste jusqu'à la coupe */
  sortie?: number;
  /** texte final (défaut « 10 MÈTRES ») : s'il commence par un nombre, celui-ci monte de 0 à sa valeur pendant le déroulé */
  texte?: string;
  /** milieu du BAS de l'étiquette, px écran (défaut : centrée au-dessus du tracé) */
  etiquette?: PointEcran;
  /** pixel de lettre de l'étiquette (défaut 9 : capitales de 63 px), réduit si le texte dépasse 760 px */
  px?: number;
  couleur?: string;
  /** épaisseur du trait, px (défaut 12) */
  epaisseur?: number;
  /** nombre de graduations le long du tracé (défaut : le nombre du texte, sinon 10) */
  graduations?: number;
};

function trace(points: PointEcran[]) {
  const cumul = [0];
  for (let i = 1; i < points.length; i++) cumul.push(cumul[i - 1] + Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y));
  const total = cumul[cumul.length - 1];
  /** point et direction à la distance d du départ */
  const a = (d: number) => {
    const dd = clamp(d, 0, total);
    let i = 1;
    while (i < points.length - 1 && cumul[i] < dd) i++;
    const seg = Math.max(1e-6, cumul[i] - cumul[i - 1]);
    const u = (dd - cumul[i - 1]) / seg;
    const p0 = points[i - 1];
    const p1 = points[i];
    return { x: p0.x + (p1.x - p0.x) * u, y: p0.y + (p1.y - p0.y) * u, ux: (p1.x - p0.x) / seg, uy: (p1.y - p0.y) / seg, i };
  };
  return { cumul, total, a };
}

export const LigneMetres: React.FC<LigneMetresProps> = ({ f, points, debut, fin, sortie, texte = '10 MÈTRES', etiquette, px = 9, couleur = COULEURS.jaune, epaisseur = 12, graduations }) => {
  if (f < debut || points.length < 2) return null;
  if (sortie !== undefined && f >= sortie + 6) return null;
  const { cumul, total, a } = trace(points);
  if (total < 1) return null;
  const u = f >= fin ? 1 : kf(f, [[debut, 0], [fin, 1, E.inOut]]);
  const d = u * total;
  const tete = a(d);
  // tracé parcouru : les sommets déjà dépassés + la tête
  const fait = [points[0], ...points.slice(1, -1).filter((_, k) => cumul[k + 1] < d), tete].map((p) => `${p.x},${p.y}`).join(' ');
  const m = texte.match(/^(\d+)(.*)$/);
  const nombre = m ? parseInt(m[1], 10) : null;
  const nGrad = graduations ?? nombre ?? 10;
  const fini = f >= fin;
  const tf = f - fin;
  const opa = sortie !== undefined ? kf(f, [[sortie, 1], [sortie + 6, 0, E.in]]) : 1;
  // étiquette : jaillit au départ, compte pendant le déroulé, claque à l'arrivée
  const p = pxQuiTient(texte, px, 760);
  const affiche = nombre !== null && m ? `${fini ? nombre : Math.min(nombre, Math.floor(u * nombre + 1e-6))}${m[2]}` : texte;
  const relief = traitPanneau(p, '').relief ?? 0;
  const largTexte = largeurLettres(texte, p) + relief;
  const padX = Math.round(p * 2.8);
  const largeur = largTexte + 2 * padX + 10;
  const xs = points.map((q) => q.x);
  const ys = points.map((q) => q.y);
  const voulu = etiquette ?? { x: (Math.min(...xs) + Math.max(...xs)) / 2, y: Math.min(...ys) - 54 };
  const ex = clamp(voulu.x, SAFE.gauche + largeur / 2, W - SAFE.droite - largeur / 2);
  const ey = voulu.y;
  const pop = kf(f, [[debut, 0], [debut + 6, 1, E.outBack]]);
  const ecr = fini ? wobbleCos(f, fin, 0.24, 3, 6.5) : 0;
  const tic = fini || nombre === null ? 0 : Math.sin(Math.PI * ((u * nombre) % 1));
  const echS = sortie !== undefined ? kf(f, [[sortie, 1], [sortie + 2, 1.08, E.out], [sortie + 6, 0, E.in]]) : 1;
  const taquet = (dd: number, long: number, cle: string) => {
    const q = a(dd);
    const nx = -q.uy;
    const ny = q.ux;
    return (
      <g key={cle}>
        <line x1={q.x - nx * long} y1={q.y - ny * long} x2={q.x + nx * long} y2={q.y + ny * long} stroke={COULEURS.encre} strokeWidth={epaisseur + 10} strokeLinecap="square" />
        <line x1={q.x - nx * long} y1={q.y - ny * long} x2={q.x + nx * long} y2={q.y + ny * long} stroke={couleur} strokeWidth={epaisseur - 2} strokeLinecap="square" />
      </g>
    );
  };
  return (
    <AbsoluteFill style={{ pointerEvents: 'none' }}>
      <svg width={W} height={H} style={{ position: 'absolute', inset: 0, overflow: 'visible', opacity: opa }}>
        <polyline points={fait} fill="none" stroke={COULEURS.encre} strokeWidth={epaisseur + 12} strokeLinecap="square" strokeLinejoin="bevel" />
        <polyline points={fait} fill="none" stroke={couleur} strokeWidth={epaisseur} strokeLinecap="square" strokeLinejoin="bevel" />
        {/* une graduation par mètre : elle sort quand la tête la dépasse */}
        {Array.from({ length: Math.max(0, nGrad - 1) }, (_, k) => {
          const dk = ((k + 1) / nGrad) * total;
          return dk <= d ? taquet(dk, 15 * clamp01((d - dk) / 24), `g${k}`) : null;
        })}
        {/* butées des deux bouts */}
        {taquet(0, 30 * clamp01((f - debut + 1) / 4), 'b0')}
        {fini ? taquet(total, 30 * (1 + wobbleCos(f, fin, 0.5, 3, 7)), 'b1') : null}
        {/* la tête qui déroule : un carré sur la pointe, jamais immobile */}
        {!fini ? (
          <g transform={`rotate(${45 + f * 14} ${tete.x} ${tete.y})`}>
            <rect x={tete.x - 19} y={tete.y - 19} width={38} height={38} fill={COULEURS.encre} />
            <rect x={tete.x - 12} y={tete.y - 12} width={24} height={24} fill={COULEURS.blanc} />
          </g>
        ) : null}
        {fini && tf < 10 ? <rect x={tete.x - (16 + tf * 9)} y={tete.y - (16 + tf * 9)} width={2 * (16 + tf * 9)} height={2 * (16 + tf * 9)} fill="none" stroke={couleur} strokeWidth={Math.max(1, 9 - tf * 0.8)} opacity={0.9 * (1 - tf / 10)} transform={`rotate(45 ${tete.x} ${tete.y})`} /> : null}
      </svg>
      <div style={{ position: 'absolute', left: ex, top: ey + noise('metres', f / 17) * 3, width: largeur, marginLeft: -largeur / 2, transform: `translateY(-100%) rotate(${fini ? wobble(f, fin, 4, 2.4, 6) : 0}deg) scale(${pop * echS * (1 + 0.03 * tic + ecr * 0.6)}, ${pop * echS * (1 + 0.03 * tic - ecr)})`, transformOrigin: '50% 100%' }}>
        <Plaque chaud={fini} padding={`${Math.round(p * (/[ÀÉÈÊÔÂÙÛ]/.test(texte) ? 4.6 : 2.6))}px ${padX}px ${Math.round(p * 2.6)}px`}>
          {/* le texte est calé à DROITE dans une boîte de la largeur du texte final : l'unité ne bouge pas quand le nombre grandit */}
          <div style={{ width: largTexte, display: 'flex', justifyContent: 'flex-end', whiteSpace: 'nowrap' }}>
            <Lettres texte={affiche} {...traitPanneau(p, fini ? COULEURS.jaune : COULEURS.blanc)} />
          </div>
        </Plaque>
      </div>
      {fini ? <Eclats x={ex} y={ey - 60} t={tf} n={10} rayon={largeur * 0.62} graine={41} duree={14} /> : null}
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------------------------------------
// 4) ÉTIQUETTE À FLÈCHE (S09 : « CONTRACTION → COIN »)
// ---------------------------------------------------------------------------------------------

export type EtiquetteFlecheProps = {
  f: number;
  /** point d'appui, px écran : le milieu du BAS du panneau s'y pose */
  x: number;
  y: number;
  /** début de l'entrée (chute) ; l'impact a lieu à debut + ETIQUETTE_FLECHE_IMPACT. Seul le mot de gauche est écrit */
  debut: number;
  /** image où « → DROITE » se déplie et claque (défaut : avec l'impact). Ex. « CONTRACTION » sur le mot, « → COIN » sur « coins » */
  suite?: number;
  /** début de la sortie (8 images) ; absent = reste jusqu'à la coupe */
  fin?: number;
  /** les deux mots, de part et d'autre de la flèche (défauts « CONTRACTION » et « COIN ») */
  gauche?: string;
  droite?: string;
  /** pixel de lettre (défaut 6 : capitales de 42 px), réduit si le tout dépasse `largeurMax` (défaut 800) */
  px?: number;
  largeurMax?: number;
  /** true (défaut) = panneau ramené dans la zone utile (x 56-940) */
  borne?: boolean;
};
/** Images entre `debut` et l'impact de l'étiquette à flèche. */
export const ETIQUETTE_FLECHE_IMPACT = 5;

function geometrieFleche(gauche: string, droite: string, px: number, largeurMax: number) {
  const ESP = 4; // écart de part et d'autre de la flèche, en pixels de lettre
  const u = unites(gauche) + ESP + unites('→') + ESP + unites(droite);
  const p = u * px <= largeurMax ? px : Math.max(3, Math.floor((largeurMax / u) * 2) / 2);
  const relief = traitPanneau(p, '').relief ?? 0;
  const wG = largeurLettres(gauche, p) + relief;
  const wF = largeurLettres('→', p) + relief;
  const wD = largeurLettres(droite, p) + relief;
  const esp = ESP * p - relief;
  const padX = Math.round(p * 3.4);
  const hauteur = Math.round(p * 3) * 2 + 7 * p + relief + 10;
  return { p, relief, wG, wF, wD, esp, padX, hauteur, plein: wG + esp + wF + esp + wD, largeur: (w: number) => w + 2 * padX + 10 };
}
/** Encombrement (px écran) de l'étiquette à flèche dépliée : elle occupe y − hauteur → y, centrée sur x. */
export function boiteEtiquetteFleche(p: Pick<EtiquetteFlecheProps, 'gauche' | 'droite' | 'px' | 'largeurMax'> = {}): { largeur: number; hauteur: number } {
  const g = geometrieFleche(p.gauche ?? 'CONTRACTION', p.droite ?? 'COIN', p.px ?? 6, p.largeurMax ?? 800);
  return { largeur: g.largeur(g.plein), hauteur: g.hauteur };
}

export const EtiquetteFleche: React.FC<EtiquetteFlecheProps> = ({ f, x: xDemande, y, debut, suite, fin, gauche = 'CONTRACTION', droite = 'COIN', px = 6, largeurMax = 800, borne = true }) => {
  if (f < debut) return null;
  if (fin !== undefined && f >= fin + 8) return null;
  const g = geometrieFleche(gauche, droite, px, largeurMax);
  const imp = debut + ETIQUETTE_FLECHE_IMPACT;
  const tS = Math.max(suite ?? imp, debut);
  // le panneau s'élargit quand la suite se déplie (4 images), puis encaisse
  const k = kf(f, [[tS, 0], [tS + 4, 1, E.out]]);
  const interieur = g.wG + (g.plein - g.wG) * k;
  const largeur = g.largeur(interieur);
  const pleine = g.largeur(g.plein);
  const x = borne && pleine <= W - SAFE.droite - SAFE.gauche ? clamp(xDemande, SAFE.gauche + pleine / 2, W - SAFE.droite - pleine / 2) : xDemande;
  const chute = kf(f, [[debut, -140], [imp, 0, E.inQuad]]);
  const ecr = (f >= imp ? wobbleCos(f, imp, 0.26, 2.8, 6.5) : -0.14) + (f >= tS + 4 && tS > imp ? wobbleCos(f, tS + 4, 0.2, 3, 7) : 0);
  const rot = f >= imp ? wobble(f, imp, 5, 2.2, 5.5) : -6 + 6 * clamp01((f - debut) / ETIQUETTE_FLECHE_IMPACT);
  const opa = kf(f, [[debut, 0], [debut + 2, 1, E.linear]]);
  const sortie = fin !== undefined ? kf(f, [[fin, 1], [fin + 2, 1.08, E.out], [fin + 8, 0, E.in]]) : 1;
  // la flèche pousse vers le mot de droite, sans jamais se figer
  const pousse = f >= tS ? Math.abs(Math.sin((f - tS) / 5.5)) * g.p * 0.9 + wobble(f, tS, g.p * 2.5, 3, 7) : 0;
  const coup = f >= tS + 2 ? wobbleCos(f, tS + 2, 0.3, 3.2, 7) : 0;
  return (
    <AbsoluteFill style={{ pointerEvents: 'none' }}>
      <div style={{ position: 'absolute', left: x, top: y + noise('etqFleche', f / 18) * 2.5, width: largeur, marginLeft: -largeur / 2, opacity: opa, transform: `translateY(-100%) translateY(${chute}px) rotate(${rot}deg) scale(${sortie * (1 + ecr * 0.6)}, ${sortie * (1 - ecr)})`, transformOrigin: '50% 100%' }}>
        <Plaque padding={`${Math.round(g.p * 3)}px ${g.padX}px`}>
          <div style={{ width: interieur, height: 7 * g.p + g.relief, overflow: 'hidden' }}>
            <div style={{ width: g.plein, display: 'flex', alignItems: 'flex-end', whiteSpace: 'nowrap' }}>
              <Lettres texte={gauche} {...traitPanneau(g.p, COULEURS.blanc)} />
              <div style={{ marginLeft: g.esp, transform: `translateX(${pousse}px)`, display: 'flex' }}>
                <Lettres texte="→" {...traitPanneau(g.p, COULEURS.jaune)} />
              </div>
              <div style={{ marginLeft: g.esp, transform: `scale(${1 + coup * 0.5}, ${1 - coup})`, transformOrigin: '50% 100%', display: 'flex' }}>
                <Lettres texte={droite} {...traitPanneau(g.p, COULEURS.jaune)} />
              </div>
            </div>
          </div>
        </Plaque>
      </div>
      {f >= tS + 4 ? <Eclats x={x + pleine / 2 - g.padX - g.wD / 2} y={y - g.hauteur / 2} t={f - tS - 4} n={8} rayon={150} duree={12} graine={53} /> : null}
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------------------------------------
// 5) SÉPARATEUR D'ÉCRAN (S04 : deux moitiés, la boulette à gauche, le cube à droite)
// ---------------------------------------------------------------------------------------------

export type SeparateurMoitiesProps = {
  f: number;
  /** la barre tombe du haut de l'écran (6 images) ; elle claque en bas à debut + SEPARATEUR_CLAQUE */
  debut: number;
  /** début de la sortie (6 images : elle remonte) ; absent = reste jusqu'à la coupe */
  fin?: number;
  /** abscisse de la barre (défaut 540 : le milieu de l'ÉCRAN, là où se rejoignent les deux demi-images) */
  x?: number;
  /** haut et bas de la barre, px écran (défauts 0 et 1920 : tout l'écran) */
  haut?: number;
  bas?: number;
  /** largeur de l'âme claire, px (défaut 14 ; liseré d'encre de 7 px de chaque côté) */
  largeur?: number;
  couleur?: string;
};
/** Images entre `debut` et le claquement de la barre en bas de sa course. */
export const SEPARATEUR_CLAQUE = 6;

export const SeparateurMoities: React.FC<SeparateurMoitiesProps> = ({ f, debut, fin, x = W / 2, haut = 0, bas = H, largeur = 14, couleur = CREME }) => {
  if (f < debut) return null;
  if (fin !== undefined && f >= fin + 6) return null;
  const imp = debut + SEPARATEUR_CLAQUE;
  const course = bas - haut;
  const descente = kf(f, [[debut, 0], [imp, 1, E.inQuad]]);
  const remonte = fin !== undefined ? kf(f, [[fin, 1], [fin + 6, 0, E.in]]) : 1;
  const h = course * descente * remonte;
  // au claquement elle vibre de gauche à droite, puis reste vivante : un reflet descend le long de la barre
  const vibre = f >= imp ? wobble(f, imp, 9, 4, 7) : 0;
  const reflet = ((f * 9) % (course + 300)) - 150;
  const bord = 7;
  const CRAN = 96;
  return (
    <AbsoluteFill style={{ pointerEvents: 'none' }}>
      <div style={{ position: 'absolute', left: x - largeur / 2 - bord + vibre, top: haut, width: largeur + 2 * bord, height: h, background: COULEURS.encre, overflow: 'hidden', boxShadow: '6px 0 0 rgba(20,12,6,0.35)' }}>
        <div style={{ position: 'absolute', left: bord, top: 0, width: largeur, height: course, background: couleur, boxShadow: `inset -${Math.round(largeur * 0.35)}px 0 0 #D9C48E` }} />
        {/* crans en pixels : la barre est faite de blocs empilés */}
        {Array.from({ length: Math.ceil(course / CRAN) }, (_, i) => (
          <div key={i} style={{ position: 'absolute', left: bord, top: (i + 1) * CRAN - 3, width: largeur, height: 6, background: COULEURS.encre, opacity: 0.55 }} />
        ))}
        <div style={{ position: 'absolute', left: bord, top: reflet, width: largeur, height: 110, background: 'linear-gradient(180deg, rgba(255,255,255,0) 0%, rgba(255,255,255,0.85) 50%, rgba(255,255,255,0) 100%)' }} />
      </div>
      {f >= imp && bas < H - 20 ? <Eclats x={x} y={bas} t={f - imp} n={8} rayon={110} couleurs={[CREME, COULEURS.blanc]} graine={33} duree={12} /> : null}
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------------------------------------
// 6) TAMPON « RATÉ » (S06) et GRAND « ? » (S05) : réglages des calques des vidéos précédentes
// ---------------------------------------------------------------------------------------------

export type TamponRateProps = Omit<TamponEncreProps, 'texte' | 'variante'> & { texte?: string };
/**
 * Gros tampon rouge « RATÉ » (le tampon dateur de la vidéo 3 : plaque crème, encre rouge, double filet).
 * (x, y) = centre ; il claque à `debut + TAMPON_CLAQUE` : `debut = motDe('L06', 'Raté') − TAMPON_CLAQUE`.
 * Défauts : px 17 (capitales de 119 px), incliné de −9°. Encombrement à plat : environ 590 × 245.
 */
export const TamponRate: React.FC<TamponRateProps> = ({ texte = 'RATÉ', px = 17, rot = -9, ...r }) => <TamponEncre {...r} texte={texte} px={px} rot={rot} variante="date" />;

/**
 * Grand « ? » jaune qui claque (celui des vidéos 1 à 3, en grand). (x, y) = centre ; défaut px 34 : 204 × 306 px.
 * Il jaillit à `debut` (6 images), se dandine, puis flotte ; `fin` = début de la sortie.
 */
export const GrandInterrogation: React.FC<InterrogationProps> = ({ px = 34, ...r }) => <Interrogation {...r} px={px} />;
