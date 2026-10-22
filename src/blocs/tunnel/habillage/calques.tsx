import React from 'react';
import { AbsoluteFill } from 'remotion';
import { E, kf, noise, wobble, wobbleCos } from '../../../anim/motion';
import { COULEURS, CX_UTILE, EtiquetteSurtitre, LigneMetres as LigneMetresV5, clamp, clamp01, coinsPixel, traitPanneau } from '../../pont/habillage/index';
import type { EtiquetteSurtitreProps, LigneMetresProps as LigneMetresV5Props } from '../../pont/habillage/index';
import { Lettres, largeurLettres } from './texte';
import { TEXTES } from './textes';

// Calques 2D de la vidéo « tunnel », posés par les chapitres après leur <Stage>. Presque tout est un RÉGLAGE des calques
// des vidéos 3 à 5 (importés, non modifiés) ; le seul dessin neuf est CompteurVitesse (valeur PILOTÉE par le chapitre,
// qui monte en S06 et redescend en S08, unité « KM/H »).
// Tout est une fonction pure de f (image GLOBALE) ; positions en px écran (1080 × 1920) ; aucun import de timing.

const W = 1080;
const H = 1920;

const h01 = (a: number, b: number, s = 0) => {
  const v = Math.sin(a * 127.1 + b * 311.7 + s * 74.7) * 43758.5453;
  return v - Math.floor(v);
};
/** Nombre entier avec l'espace des milliers (« 28 000 »). */
export const milliers = (n: number) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');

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

// ---------------------------------------------------------------------------------------------
// 1) COMPTEUR DE VITESSE (S06 : monte jusqu'à « 28 000 KM/H » ; S08 : redescend)
// ---------------------------------------------------------------------------------------------

/** Double chevron en pixels (9 × 7) : l'icône « vitesse ». */
const ICONE_VITESSE = ['##..##...', '.##..##..', '..##..##.', '...##..##', '..##..##.', '.##..##..', '##..##...'];
const VIOLET_CLAIR = '#D9C2FF';
const CHAUD = '#FF6B3D';

export type CompteurVitesseProps = {
  f: number;
  /** vitesse affichée, PILOTÉE par le chapitre (0 … `max`) : elle peut monter puis redescendre */
  valeur: number;
  /** vitesse maximale (défaut 28 000) : à `valeur ≥ max` le panneau passe au jaune (état « record ») */
  max?: number;
  /** image d'apparition (pop de 6 images) ; absent = déjà là (suite d'un plan précédent) */
  debut?: number;
  /** image où `valeur` atteint `max` : le compteur CLAQUE (sursaut, losange, éclats, flash) = image du son ; absent = pas de claque */
  claque?: number;
  /** début de la sortie (8 images) ; absent = reste */
  sortie?: number;
  /** centre du panneau (défaut COMPTEUR_VITESSE_POS : en haut, centré dans la zone utile) */
  x?: number;
  y?: number;
  /** pixel de lettre des chiffres (défaut 12 : chiffres de 84 px) */
  px?: number;
};
export const COMPTEUR_VITESSE_POS = { x: CX_UTILE, y: 400 };

const ECART_CHIFFRES = 5;
function geometrieVitesse(px: number, max: number) {
  const relief = traitPanneau(px, '').relief ?? 0;
  const nb = String(Math.round(max)).length;
  const largCase = 6 * px + relief + Math.round(px * 0.5);
  const hCase = 9 * px + relief;
  const ecartGroupe = Math.round(px * 2.2);
  const nbGroupes = Math.ceil(nb / 3);
  const pxIcone = Math.max(4, Math.round(px * 0.6));
  const pxUnite = Math.max(4, Math.round(px * 0.6 * 2) / 2);
  const reliefU = traitPanneau(pxUnite, '').relief ?? 0;
  const ecart = Math.round(px * 1.4);
  const padX = Math.round(px * 1.8);
  const padY = Math.round(px * 1.4);
  const largNombre = nb * largCase + (nb - nbGroupes) * ECART_CHIFFRES + (nbGroupes - 1) * ecartGroupe;
  const largUnite = largeurLettres(TEXTES.S06.unite, pxUnite) + reliefU;
  const interieur = ICONE_VITESSE[0].length * pxIcone + ecart + largNombre + ecart + largUnite;
  return { relief, nb, largCase, hCase, ecartGroupe, pxIcone, pxUnite, ecart, padX, padY, interieur, largeur: interieur + 2 * padX + 10, hauteur: padY * 2 + hCase + Math.round(px * 1.1) + 24 + 10 };
}
/** Encombrement (px écran) du compteur de vitesse, centré sur (x, y). Défaut : 28 000 à px 12. */
export function boiteCompteurVitesse(p: { px?: number; max?: number } = {}): { largeur: number; hauteur: number } {
  const g = geometrieVitesse(p.px ?? 12, p.max ?? TEXTES.S06.max);
  return { largeur: g.largeur, hauteur: g.hauteur };
}

/**
 * Compteur de vitesse : chevrons + chiffres à cases (milliers séparés) + « KM/H », jauge de 20 cases dessous (verte,
 * jaune puis rouge). La `valeur` vient du chapitre à chaque image (montée en S06, descente en S08) ; rien n'est figé :
 * les chiffres et l'icône vibrent d'autant plus que la vitesse est grande. À `valeur ≥ max` le panneau devient jaune ;
 * `claque` (image fournie par le chapitre, celle où le maximum est atteint) déclenche le coup : sursaut, éclats, flash.
 */
export const CompteurVitesse: React.FC<CompteurVitesseProps> = ({ f, valeur, max = TEXTES.S06.max, debut, claque, sortie, x = COMPTEUR_VITESSE_POS.x, y = COMPTEUR_VITESSE_POS.y, px = 12 }) => {
  if (debut !== undefined && f < debut) return null;
  if (sortie !== undefined && f >= sortie + 8) return null;
  const g = geometrieVitesse(px, max);
  const v = clamp(valeur, 0, max);
  const plein = v >= max - 0.5;
  const n = plein ? Math.round(max) : Math.floor(v + 1e-6);
  const u = clamp01(v / Math.max(1e-6, max));
  const pop = debut === undefined ? 1 : kf(f, [[debut, 0], [debut + 6, 1, E.outBack]]);
  const tf = claque === undefined ? -1 : f - claque;
  const coup = tf >= 0;
  const flash = coup ? wobbleCos(f, claque as number, 0.24, 3, 6) : 0;
  const echS = sortie !== undefined ? kf(f, [[sortie, 1], [sortie + 2, 1.08, E.out], [sortie + 8, 0, E.in]]) : 1;
  const trait = traitPanneau(px, plein ? COULEURS.jaune : COULEURS.blanc);
  const chiffres = String(n).padStart(g.nb, ' ').split('');
  // l'icône file vers la droite d'autant plus vite que ça va vite (jamais figée), sursaute au claquement
  const file = Math.round(px * (0.25 + 0.75 * u) * Math.sin(f * (0.5 + 1.3 * u)));
  const ecrIcone = coup ? wobbleCos(f, claque as number, 0.2, 3.4, 7) : 0.08 * Math.cos(f * 1.8);
  const nbCases = 20;
  const teinteCase = (i: number) => (i < 9 ? '#8FE06F' : i < 16 ? COULEURS.jaune : CHAUD);
  const tremble = (1 + 5 * u) * (plein ? 0.5 : 1);
  return (
    <AbsoluteFill style={{ pointerEvents: 'none' }}>
      {plein ? (
        <div
          style={{
            position: 'absolute',
            left: x - 480,
            top: y - 480,
            width: 960,
            height: 960,
            borderRadius: '50%',
            background: 'radial-gradient(circle, rgba(255,236,160,0.9) 0%, rgba(255,205,80,0.5) 28%, rgba(255,190,60,0.16) 52%, rgba(255,190,60,0) 70%)',
            opacity: (0.3 + (coup ? 0.7 * Math.exp(-tf / 5) : 0) + 0.05 * Math.sin(f / 7)) * echS * pop,
            transform: `scale(${coup ? kf(f, [[claque as number, 0.35], [(claque as number) + 6, 1.1, E.out], [(claque as number) + 16, 0.9, E.inOut]]) : 0.9})`,
          }}
        />
      ) : null}
      <div
        style={{
          position: 'absolute',
          left: x,
          top: y,
          transform: `translate(-50%, -50%) translate(${noise('vitesseX', f / 3) * tremble}px, ${noise('vitesseY', f / 3.3) * tremble + noise('vitesseL', f / 18) * 3}px) rotate(${noise('vitesseR', f / 26) * 0.8}deg) scale(${pop * echS * (1 + flash * 0.6)}, ${pop * echS * (1 - flash)})`,
          transformOrigin: '50% 60%',
        }}
      >
        <div style={{ position: 'relative' }}>
          <div style={{ position: 'absolute', inset: 0, transform: 'translate(7px, 7px)', background: 'rgba(20,12,6,0.5)', clipPath: coinsPixel(6) }} />
          <div style={{ position: 'relative', background: COULEURS.encre, padding: 5, clipPath: coinsPixel(6) }}>
            <div style={{ background: plein ? COULEURS.panneauChaud : COULEURS.panneau, boxShadow: 'inset 0 5px 0 rgba(255,255,255,0.14), inset 0 -6px 0 rgba(0,0,0,0.35)', padding: `${g.padY}px ${g.padX}px`, clipPath: coinsPixel(4), display: 'flex', flexDirection: 'column', alignItems: 'center', gap: Math.round(px * 1.1) }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: g.ecart }}>
                <div style={{ position: 'relative', width: ICONE_VITESSE[0].length * g.pxIcone, height: ICONE_VITESSE.length * g.pxIcone, flexShrink: 0, transform: `translateX(${file}px) scale(${1 + ecrIcone * 0.6}, ${1 - ecrIcone})` }}>
                  {ICONE_VITESSE.flatMap((rang, yy) => [...rang].map((c, xx) => (c === '.' ? null : <div key={`${xx}-${yy}`} style={{ position: 'absolute', left: xx * g.pxIcone, top: yy * g.pxIcone, width: g.pxIcone + 0.3, height: g.pxIcone + 0.3, background: plein ? COULEURS.jaune : VIOLET_CLAIR }} />)))}
                </div>
                <div style={{ display: 'flex' }}>
                  {chiffres.map((ch, i) => {
                    const rang = g.nb - 1 - i; // 0 = unités
                    // les chiffres tressautent (plus on va vers les unités et plus ça va vite, plus ça s'agite)
                    const s = plein || ch === ' ' ? 0 : -Math.round(px * 0.45 * h01(f, rang, 3) * Math.min(1, (g.nb - rang) / g.nb + 0.2) * (0.3 + 0.7 * u));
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
                <div style={{ alignSelf: 'flex-end', marginBottom: Math.round(px * 0.9), transform: `scale(${1 + (coup ? wobbleCos(f, (claque as number) + 2, 0.3, 3.2, 7) : 0) * 0.5}, ${1 - (coup ? wobbleCos(f, (claque as number) + 2, 0.3, 3.2, 7) : 0)})`, transformOrigin: '50% 100%' }}>
                  <Lettres texte={TEXTES.S06.unite} {...traitPanneau(g.pxUnite, plein ? COULEURS.jaune : VIOLET_CLAIR)} />
                </div>
              </div>
              {/* la jauge (20 cases) : elle suit la vitesse, à la montée comme à la descente */}
              <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', width: g.interieur - 12, height: 24 }}>
                {Array.from({ length: nbCases }, (_, i) => {
                  const seuil = (i + 1) / nbCases;
                  const atteint = u >= seuil - 1e-6;
                  const tete = atteint && u < seuil + 1 / nbCases;
                  const saut = coup ? 1 + 0.7 * Math.max(0, wobbleCos(f, (claque as number) + i * 0.6, 1, 3, 7)) : tete ? 1.5 : 1;
                  return <div key={i} style={{ width: Math.round((g.interieur - 12) / nbCases) - 8, height: Math.min(24, 14 * saut), background: atteint ? teinteCase(i) : 'rgba(233,252,255,0.25)', boxShadow: `3px 3px 0 ${COULEURS.encre}` }} />;
                })}
              </div>
            </div>
          </div>
        </div>
      </div>
      {coup && tf < 14 ? (
        <svg width={W} height={H} style={{ position: 'absolute', inset: 0, overflow: 'visible' }}>
          <rect x={x - (230 + tf * 22)} y={y - (230 + tf * 22)} width={2 * (230 + tf * 22)} height={2 * (230 + tf * 22)} fill="none" stroke={COULEURS.jaune} strokeWidth={Math.max(1, 12 - tf * 0.8)} opacity={0.9 * (1 - tf / 14)} transform={`rotate(45 ${x} ${y})`} />
        </svg>
      ) : null}
      {coup ? <Eclats x={x} y={y} t={tf} n={14} rayon={420} duree={18} graine={81} couleurs={[COULEURS.jaune, CHAUD, COULEURS.blanc]} /> : null}
      {coup && tf < 8 ? <AbsoluteFill style={{ background: '#FFF4C8', opacity: 0.22 * Math.exp(-tf / 2.2) }} /> : null}
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------------------------------------
// 2) RÉGLAGES des calques des vidéos 3 à 5
// ---------------------------------------------------------------------------------------------

export type LigneKmProps = Omit<LigneMetresV5Props, 'texte'> & { /** distance finale en km (défaut 12 742) */ km?: number; /** unité (défaut « KM ») */ unite?: string };
/**
 * Ligne de mesure de S02 : elle se déroule le long du tunnel (`points` projetés par le chapitre, de haut en bas),
 * l'étiquette compte de « 0 KM » à « 12 742 KM » (milliers séparés) et CLAQUE à `fin`. 13 graduations (une par millier).
 * L'étiquette est par défaut centrée au-dessus du tracé ; `etiquette` = milieu du BAS du panneau.
 */
export const LigneKm: React.FC<LigneKmProps> = ({ km = TEXTES.S02.km, unite = 'KM', graduations = 13, px = 10, f, debut, fin, sortie, points, etiquette, ...r }) => {
  if (f < debut || points.length < 2) return null;
  if (sortie !== undefined && f >= sortie + 6) return null;
  const fini = f >= fin;
  const u = fini ? 1 : kf(f, [[debut, 0], [fin, 1, E.inOut]]);
  // La ligne de la vidéo 4 ne sait compter qu'un nombre sans espace (« 12 742 » y deviendrait « 0…12 » + « 742 ») :
  // on garde son tracé (son étiquette est envoyée hors de l'écran) et on écrit ici le panneau, de largeur FIXE.
  const final = `${milliers(km)} ${unite}`;
  const texte = fini ? final : `${milliers(Math.floor(u * km + 1e-6))} ${unite}`;
  const relief = traitPanneau(px, '').relief ?? 0;
  const largTexte = largeurLettres(final, px) + relief;
  const padX = Math.round(px * 2.8);
  const largeur = largTexte + 2 * padX + 10;
  const xs = points.map((q) => q.x);
  const ys = points.map((q) => q.y);
  const voulu = etiquette ?? { x: (Math.min(...xs) + Math.max(...xs)) / 2, y: Math.min(...ys) - 54 };
  const ex = clamp(voulu.x, 56 + largeur / 2, W - 140 - largeur / 2);
  const pop = kf(f, [[debut, 0], [debut + 6, 1, E.outBack]]);
  const ecr = fini ? wobbleCos(f, fin, 0.24, 3, 6.5) : 0;
  const echS = sortie !== undefined ? kf(f, [[sortie, 1], [sortie + 2, 1.08, E.out], [sortie + 6, 0, E.in]]) : 1;
  const tic = fini ? 0 : 0.03 * Math.abs(Math.sin(f * 1.3));
  return (
    <>
      <LigneMetresV5 {...r} f={f} points={points} debut={debut} fin={fin} sortie={sortie} texte={unite} etiquette={{ x: W / 2, y: -900 }} graduations={graduations} px={px} />
      <AbsoluteFill style={{ pointerEvents: 'none' }}>
        <div style={{ position: 'absolute', left: ex, top: voulu.y + noise('km', f / 17) * 3, width: largeur, marginLeft: -largeur / 2, transform: `translateY(-100%) rotate(${fini ? wobble(f, fin, 4, 2.4, 6) : 0}deg) scale(${pop * echS * (1 + tic + ecr * 0.6)}, ${pop * echS * (1 + tic - ecr)})`, transformOrigin: '50% 100%' }}>
          <div style={{ position: 'relative' }}>
            <div style={{ position: 'absolute', inset: 0, transform: 'translate(7px, 7px)', background: 'rgba(20,12,6,0.5)', clipPath: coinsPixel(6) }} />
            <div style={{ position: 'relative', background: COULEURS.encre, padding: 5, clipPath: coinsPixel(6) }}>
              <div style={{ background: fini ? COULEURS.panneauChaud : COULEURS.panneau, boxShadow: 'inset 0 5px 0 rgba(255,255,255,0.14), inset 0 -6px 0 rgba(0,0,0,0.35)', padding: `${Math.round(px * 2.6)}px ${padX}px`, clipPath: coinsPixel(4) }}>
                {/* calé à DROITE dans une boîte de la largeur du texte final : l'unité ne bouge pas quand le nombre grandit */}
                <div style={{ width: largTexte, display: 'flex', justifyContent: 'flex-end', whiteSpace: 'nowrap' }}>
                  <Lettres texte={texte} {...traitPanneau(px, fini ? COULEURS.jaune : COULEURS.blanc)} />
                </div>
              </div>
            </div>
          </div>
        </div>
        {fini ? <Eclats x={ex} y={voulu.y - 60} t={f - fin} n={10} rayon={largeur * 0.62} graine={41} duree={14} /> : null}
      </AbsoluteFill>
    </>
  );
};
/** Encombrement du panneau « 12 742 KM » : il occupe y − hauteur → y, centré sur x. */
export function boiteLigneKm(p: { km?: number; unite?: string; px?: number } = {}): { largeur: number; hauteur: number } {
  const px = p.px ?? 10;
  const relief = traitPanneau(px, '').relief ?? 0;
  return { largeur: largeurLettres(`${milliers(p.km ?? TEXTES.S02.km)} ${p.unite ?? 'KM'}`, px) + relief + 2 * Math.round(px * 2.8) + 10, hauteur: 7 * px + relief + 2 * Math.round(px * 2.6) + 10 };
}

export type EtiquetteTexteProps = Omit<EtiquetteSurtitreProps, 'lignes'> & { texte?: string };
/**
 * « RECORD : 12 KM » (S03) : étiquette à pointe qui jaillit du point (x, y) = le forage projeté. Défaut px 7
 * (capitales de 49 px).
 */
export const EtiquetteRecord: React.FC<EtiquetteTexteProps> = ({ texte = TEXTES.S03.texte, px = 7, entree = 'pop', pointe = true, ...r }) => <EtiquetteSurtitre {...r} lignes={texte} px={px} entree={entree} pointe={pointe} />;
/**
 * « ≈ 5 500 °C » (S04) : étiquette à pointe accrochée à la graine (ou au petit Soleil). Défaut px 10 (capitales de
 * 70 px) : c'est LE chiffre du plan.
 */
export const EtiquetteTemperature: React.FC<EtiquetteTexteProps> = ({ texte = TEXTES.S04.texte, px = 10, entree = 'pop', pointe = true, ...r }) => <EtiquetteSurtitre {...r} lignes={texte} px={px} entree={entree} pointe={pointe} />;
export type EtiquettePoidsProps = Omit<EtiquetteSurtitreProps, 'lignes' | 'surtitre'> & { texte?: string; /** bandeau crème au-dessus (défaut « POIDS ») ; null = sans */ surtitre?: string | null };
/**
 * « 0 KG » (S07) : étiquette qui jaillit près du voyageur en apesanteur. Le surtitre « POIDS » lève le doute entre
 * « 0 » et « O » (même dessin dans le lettrage). Défaut px 12 (capitales de 84 px), blanche.
 */
export const EtiquettePoids: React.FC<EtiquettePoidsProps> = ({ texte = TEXTES.S07.texte, surtitre = TEXTES.S07.surtitre, px = 12, entree = 'pop', couleur = COULEURS.blanc, ...r }) => <EtiquetteSurtitre {...r} lignes={texte} surtitre={surtitre ?? undefined} px={px} entree={entree} couleur={couleur} />;
/**
 * Petite pastille « 42 MIN » de S11, à poser plusieurs fois (une par tunnel, `debut` décalés) : étiquette à pointe
 * accrochée au milieu du tunnel projeté. Défaut px 6 (capitales de 42 px) ; `texte={TEXTES.S11.court}` pour « 42 ».
 */
export const Pastille42: React.FC<EtiquetteTexteProps> = ({ texte = TEXTES.S11.duree, px = 6, entree = 'pop', pointe = true, ...r }) => <EtiquetteSurtitre {...r} lignes={texte} px={px} entree={entree} pointe={pointe} />;

// ---------------------------------------------------------------------------------------------
// 3) SÉRIE « ET SI… ? » (nouvelle série : violet franc, icône « ? » sur un bloc sombre)
// ---------------------------------------------------------------------------------------------

/** « ? » blanc sur un bloc violet nuit (8 × 8). '#' = blanc, 'o' = le bloc (demi-teinte). */
export const ICONE_QUESTION = ['.oooooo.', 'oo####oo', 'o##oo##o', 'oooo##oo', 'ooo##ooo', 'oooooooo', 'ooo##ooo', '.oooooo.'];
/** Série ET SI… ? : violet franc. À passer tel quel à `PastilleSerie` (même gabarit que ANIMAUX et CHANTIERS). */
export const SERIE_ET_SI = { texte: TEXTES.serie, icone: ICONE_QUESTION, fond: '#8B3FE0', clair: '#B784FF', sombre: '#5A1FA0', demiTeinte: '#3A1272' };
