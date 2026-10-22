import React from 'react';
import { CX_UTILE, EtiquetteNom as EtiquetteNomV17, unites } from '../../gratteciel/habillage/index';
import type { PointEcran, PositionNom } from '../../gratteciel/habillage/index';
import { TEXTES } from './textes';

// Calques fixes de la vidéo « comment une dalle de béton devient un pas de tir » (série CHANTIERS).
// Rien de neuf à dessiner : l'étiquette à pointe de la vidéo 17 (`EtiquetteNom`, importée telle quelle, non modifiée)
// porte les noms ET les chiffres ; les chiffres ont leur couleur d'éclat et de borne (eau, marche, élan) et des lettres
// un peu plus grosses. Fonctions pures de f (image GLOBALE) ; px écran (1080 × 1920) ; aucun import de timing.

export type NomPasDeTir = keyof typeof TEXTES.noms;
export type ChiffrePasDeTir = keyof typeof TEXTES.chiffres;

/** Positions par défaut (px écran) : TIERS HAUT, loin de la bande des sous-titres (1180-1420) et du hook. */
export const POSITIONS_DEFAUT: Record<NomPasDeTir | ChiffrePasDeTir, PositionNom> = {
  deflecteur: { x: CX_UTILE, y: 380 },
  million: { x: CX_UTILE, y: 340 },
  tour: { x: CX_UTILE, y: 340 },
  pinces: { x: CX_UTILE, y: 380 },
  vitesse: { x: CX_UTILE, y: 360 },
  elan: { x: CX_UTILE, y: 330 },
};

/** Couleur d'éclat / de borne de chaque chiffre. */
export const COULEURS_CHIFFRES: Record<ChiffrePasDeTir, string> = { million: '#6FD3F2', vitesse: '#8EE07A', elan: '#FFB347' };

/** Plus grand pixel de lettre (≤ `px`) pour que la plaque tienne en 860 px de large (marges TikTok comprises). */
export const pxPlaque = (texte: string, px: number) => Math.min(px, Math.floor((860 - 10) / (unites(texte) + 4.75)));

type PropsCalque = {
  f: number;
  debut: number;
  claque?: number;
  sortie?: number;
  x?: number;
  y?: number;
  pointe?: PointEcran;
  px?: number;
};

export type EtiquetteNomProps = PropsCalque & { nom: NomPasDeTir; texte?: string; couleur?: string };
/** « DÉFLECTEUR », « TOUR OMBILICALE », « BRAS DE MAINTIEN » : plaque à pointe (vidéo 17), lettres blanches → jaunes au claque. */
export const EtiquetteNom: React.FC<EtiquetteNomProps> = ({ nom, texte, x, y, px = 13, ...r }) => {
  const mot = texte ?? TEXTES.noms[nom];
  return <EtiquetteNomV17 {...r} texte={mot} x={x ?? POSITIONS_DEFAUT[nom].x} y={y ?? POSITIONS_DEFAUT[nom].y} px={pxPlaque(mot, px)} />;
};

export type EtiquetteChiffreProps = PropsCalque & { chiffre: ChiffrePasDeTir; texte?: string; couleur?: string };
/** « 1 000 000 L », « 1,6 KM/H », « +460 M/S » : même plaque, lettres plus grosses, éclat à la couleur du chiffre. */
export const EtiquetteChiffre: React.FC<EtiquetteChiffreProps> = ({ chiffre, texte, x, y, px = 15, couleur, ...r }) => {
  const mot = texte ?? TEXTES.chiffres[chiffre];
  return <EtiquetteNomV17 {...r} texte={mot} couleur={couleur ?? COULEURS_CHIFFRES[chiffre]} x={x ?? POSITIONS_DEFAUT[chiffre].x} y={y ?? POSITIONS_DEFAUT[chiffre].y} px={pxPlaque(mot, px)} />;
};
