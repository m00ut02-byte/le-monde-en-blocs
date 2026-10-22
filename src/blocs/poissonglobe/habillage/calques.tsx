import React from 'react';
import { AbsoluteFill } from 'remotion';
import { E, kf } from '../../../anim/motion';
import { CompteurJours as CompteurJoursV8 } from '../../chicago/habillage/index';
import type { CompteurJoursProps as CompteurJoursPropsV8 } from '../../chicago/habillage/index';
import { SuiteTampons as SuiteTamponsV7, TamponAnnee as TamponAnneeV7 } from '../../mccurdy/habillage/index';
import type { SuiteTamponsProps as SuiteTamponsPropsV7, TamponAnneeProps as TamponAnneePropsV7 } from '../../mccurdy/habillage/index';
import { LigneMetres as LigneMetresV4, RegleCm as RegleCmV4 } from '../../wombat/habillage/index';
import type { LigneMetresProps as LigneMetresPropsV4, RegleCmProps as RegleCmPropsV4 } from '../../wombat/habillage/index';
import { COULEURS, CX_UTILE, ETIQUETTE_IMPACT, EtiquetteSurtitre } from '../../tunnel/habillage/index';
import type { PointEcran } from '../../tunnel/habillage/index';
import { TEXTES } from './textes';

// Calques des chapitres de la vidéo 9. Les dessins des vidéos 4, 7 et 8 sont repris SANS modification : seuls les
// défauts (textes, totaux) changent ici. Dessins neufs : EtiquetteGeante (« 30 M »), EtiquettesHypotheses (S04),
// CadrePhoto (S05). Tout est une fonction pure de f.

// ——— réglages ———
export type SuiteTamponsProps = SuiteTamponsPropsV7;
/** S03 : tampons 1995 → 2010 qui s'empilent (dessin de la vidéo 7). Une image de début par année (`debuts`). */
export const SuiteTampons: React.FC<SuiteTamponsProps> = ({ annees = TEXTES.S03.annees, ...r }) => <SuiteTamponsV7 {...r} annees={annees} />;

export type TamponAnneeProps = TamponAnneePropsV7;
/** S05 : tampon « 2011 » (dessin des vidéos 3 et 7) ; claque à debut + TAMPON_CLAQUE. */
export const TamponAnnee: React.FC<TamponAnneeProps> = ({ texte = TEXTES.S05.annee, ...r }) => <TamponAnneeV7 {...r} texte={texte} />;

export type LigneMetresProps = LigneMetresPropsV4;
/** S02 : ligne « 2 M » qui se déroule le long du diamètre (dessin de la vidéo 4 : « 0 M » → « 2 M », claque à `fin`). */
export const LigneMetres: React.FC<LigneMetresProps> = ({ texte = TEXTES.S02.ligne, graduations = 4, ...r }) => <LigneMetresV4 {...r} texte={texte} graduations={graduations} />;

export type RegleCmProps = RegleCmPropsV4;
/** S06 : règle graduée « 12 CM » sous le poisson (dessin de la vidéo 4). */
export const RegleCm: React.FC<RegleCmProps> = ({ texte = TEXTES.S06.regle, cm = TEXTES.S06.cm, ...r }) => <RegleCmV4 {...r} texte={texte} cm={cm} />;

export type CompteurJoursProps = CompteurJoursPropsV8;
/** S09 : « JOUR 1 → 8 » (dessin de la vidéo 8 ; `valeur` = fonction de l'image, le chiffre claque à chaque jour). */
export const CompteurJours: React.FC<CompteurJoursProps> = ({ total = TEXTES.S09.jours, libelle = TEXTES.S09.jour, ...r }) => <CompteurJoursV8 {...r} total={total} libelle={libelle} />;

// ——— EtiquetteGeante (S07) ———
export type EtiquetteGeanteProps = {
  f: number;
  /** milieu du BAS du panneau, px écran (défaut CX_UTILE, 640) */
  x?: number;
  y?: number;
  /** début de la chute ; impact (son) à debut + ETIQUETTE_IMPACT */
  debut: number;
  /** début de la sortie (8 images) ; absent = reste jusqu'à la coupe */
  fin?: number;
  /** défaut « 30 M » */
  texte?: string;
  /** petite ligne au-dessus (défaut aucune) */
  surtitre?: string;
  /** pixel de lettre (défaut 22 : capitales de 154 px) */
  px?: number;
};
/**
 * S07 : l'étiquette « 30 M » en très grand. Elle tombe et se pose (poussière), puis ENFLE d'un coup sur l'impact
 * (écrasement 18 %, rebond amorti) et respire ensuite légèrement : le chiffre démesuré.
 */
export const EtiquetteGeante: React.FC<EtiquetteGeanteProps> = ({ f, x = CX_UTILE, y = 640, debut, fin, texte = TEXTES.S07.etiquette, surtitre, px = 22 }) => {
  if (f < debut) return null;
  const t = debut + ETIQUETTE_IMPACT;
  const sx = kf(f, [[t, 1], [t + 3, 1.18, E.out], [t + 8, 0.95, E.inOut], [t + 13, 1, E.inOut]]);
  const sy = kf(f, [[t, 1], [t + 2, 0.82, E.out], [t + 7, 1.08, E.inOut], [t + 12, 1, E.inOut]]);
  const souffle = f > t + 13 ? 1 + 0.015 * Math.sin((f - t) / 7) : 1;
  return (
    <AbsoluteFill style={{ transform: `scale(${sx * souffle}, ${sy * souffle})`, transformOrigin: `${x}px ${y}px` }}>
      <EtiquetteSurtitre f={f} x={x} y={y} debut={debut} fin={fin} lignes={texte} surtitre={surtitre} px={px} largeurMax={860} entree="chute" poussiere />
    </AbsoluteFill>
  );
};

// ——— EtiquettesHypotheses (S04) ———
export type EtiquettesHypothesesProps = {
  f: number;
  /** point d'appui de chaque étiquette (bout de la pointe, panneau au-dessus), px écran, dans l'ordre des textes */
  points: readonly PointEcran[];
  /** image d'entrée de chaque étiquette (pop ; impact à + ETIQUETTE_IMPACT) */
  debuts: readonly number[];
  /** sortie de la DERNIÈRE (8 images) ; les autres sortent quand la suivante entre ; absent = reste jusqu'à la coupe */
  fin?: number;
  /** true = chacune reste quand la suivante arrive (défaut false : une par une) */
  cumul?: boolean;
  /** défaut « COURANTS ? », « FARCEURS ? », « EXTRATERRESTRES ? » */
  textes?: readonly string[];
  /** pixel de lettre (défaut 8 : capitales de 56 px) */
  px?: number;
};
/** S04 : les trois hypothèses, une par une, chacune accrochée à son gag (pointe sur le point donné). */
export const EtiquettesHypotheses: React.FC<EtiquettesHypothesesProps> = ({ f, points, debuts, fin, cumul = false, textes = TEXTES.S04.hypotheses, px = 8 }) => (
  <>
    {textes.map((t, i) => {
      const p = points[i];
      const d = debuts[i];
      if (!p || d === undefined) return null;
      const suivante = debuts[i + 1];
      const sortie = i === textes.length - 1 || cumul || suivante === undefined ? fin : suivante;
      // la dernière (« EXTRATERRESTRES ? ») est la chute : en jaune ; les deux premières en blanc
      return <EtiquetteSurtitre key={t} f={f} x={p.x} y={p.y} debut={d} fin={sortie} lignes={t} px={px} largeurMax={820} entree="pop" pointe couleur={i === textes.length - 1 ? COULEURS.jaune : COULEURS.blanc} />;
    })}
  </>
);

// ——— CadrePhoto (S05) ———
export type CadrePhotoProps = {
  f: number;
  /** le déclic : flash blanc puis le cadre se pose (son du flash à `debut`) */
  debut: number;
  /** début de la sortie (8 images) ; absent = reste jusqu'à la coupe */
  fin?: number;
  /** centre de la FENÊTRE de la photo, px écran (défaut CX_UTILE, 690) */
  x?: number;
  y?: number;
  /** taille de la fenêtre (défaut 790 × 700) */
  largeur?: number;
  hauteur?: number;
  /** bord blanc (défaut 30 px) et bandeau du bas (défaut 110 px) */
  bord?: number;
  bas?: number;
  /** inclinaison finale, degrés (défaut −3) */
  rot?: number;
  /** assombrissement autour de la photo, 0…1 (défaut 0,5) */
  voile?: number;
  /** false = sans le flash blanc */
  flash?: boolean;
};
/** Durée (images) du flash blanc. */
export const CADRE_FLASH = 9;
/**
 * S05 : photo instantanée. Au déclic, flash blanc plein écran (9 images) ; le cadre blanc se pose de 112 % à 100 % en
 * pivotant jusqu'à `rot` (rebond amorti) ; l'image dans la fenêtre « se développe » (voile laiteux qui se dissipe en
 * 14 images) ; autour, l'écran s'assombrit. Le chapitre FIGE sa 3D lui-même à `debut`. Encombrement par défaut :
 * x ≈ 73-923, y ≈ 310-1150 (au-dessus de la bande des sous-titres).
 */
export const CadrePhoto: React.FC<CadrePhotoProps> = ({ f, debut, fin, x = CX_UTILE, y = 690, largeur = 790, hauteur = 700, bord = 30, bas = 110, rot = -3, voile = 0.5, flash = true }) => {
  if (f < debut) return null;
  const sortie = fin === undefined ? 0 : kf(f, [[fin, 0], [fin + 8, 1, E.in]]);
  if (sortie >= 1) return null;
  const entree = kf(f, [[debut + 1, 0], [debut + 9, 1, E.outBack]]);
  const echelle = 1.12 - 0.12 * entree + 0.04 * sortie;
  const angle = rot * kf(f, [[debut + 1, -0.6], [debut + 7, 1.25, E.out], [debut + 13, 1, E.inOut]]);
  const flashA = flash ? kf(f, [[debut, 0.95], [debut + 2, 0.8], [debut + CADRE_FLASH, 0, E.out]]) : 0;
  const lait = kf(f, [[debut + 2, 0.55], [debut + 16, 0, E.out]]);
  const sombre = voile * kf(f, [[debut + 2, 0], [debut + 10, 1, E.out]]) * (1 - sortie);
  const opacite = kf(f, [[debut, 0], [debut + 2, 1]]) * (1 - sortie);
  const papier = '#FBF8EF';
  return (
    <AbsoluteFill style={{ pointerEvents: 'none' }}>
      <div
        style={{
          position: 'absolute',
          left: x - largeur / 2 - bord,
          top: y - hauteur / 2 - bord,
          width: largeur,
          height: hauteur,
          borderStyle: 'solid',
          borderColor: papier,
          borderWidth: `${bord}px ${bord}px ${bas}px ${bord}px`,
          // voile sombre tout autour + ombre portée du tirage ; la fenêtre transparente laisse voir l'image figée
          boxShadow: `0 0 0 3000px rgba(6, 26, 34, ${sombre}), 18px 26px 0 rgba(0,0,0,${0.35 * opacite}), inset 0 0 0 4px rgba(40,50,50,0.55)`,
          transform: `rotate(${angle}deg) scale(${echelle})`,
          transformOrigin: `${largeur / 2 + bord}px ${hauteur / 2 + bord}px`,
          opacity: opacite,
        }}
      >
        {/* l'image se développe : voile laiteux qui se dissipe, léger reflet en diagonale sur le tirage */}
        <div style={{ position: 'absolute', inset: 0, background: `rgba(240,246,240,${lait})` }} />
        <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(125deg, rgba(255,255,255,0.16) 0%, rgba(255,255,255,0) 35%, rgba(255,255,255,0) 70%, rgba(255,255,255,0.08) 100%)' }} />
        {/* bandeau du bas : deux traits de crayon, comme une légende griffonnée */}
        <div style={{ position: 'absolute', left: largeur * 0.06, top: hauteur + bas * 0.34, width: largeur * 0.34, height: 7, background: 'rgba(60,70,90,0.38)', transform: 'rotate(-1deg)' }} />
        <div style={{ position: 'absolute', left: largeur * 0.06, top: hauteur + bas * 0.58, width: largeur * 0.2, height: 7, background: 'rgba(60,70,90,0.3)', transform: 'rotate(0.6deg)' }} />
      </div>
      {flashA > 0 ? <AbsoluteFill style={{ background: `radial-gradient(circle at ${x}px ${y}px, rgba(255,255,255,${flashA}) 0%, rgba(235,250,255,${flashA * 0.85}) 55%, rgba(200,235,255,${flashA * 0.6}) 100%)` }} /> : null}
    </AbsoluteFill>
  );
};
