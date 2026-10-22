import React from 'react';
import { AbsoluteFill } from 'remotion';
import { FIN_MARQUE, FPS, H, SHOTS, VOIX, W, ligne, motAt, motDe } from './timing';
import { Filigrane, visibiliteFiligrane } from '../marque';
import { HookKaraoke, PastilleSerie, SERIE_ET_SI, TEXTES, creerRenduSousTitres, creerSousTitres, derniereImageHook, largeursHook, sortieHook } from './habillage/index';
import type { LigneHook } from './habillage/index';

// Calque 2D GLOBAL de la vidéo « et si on creusait un trou à travers la Terre ? » (posé par l'assemblage par-dessus
// les chapitres) :
//  1) le HOOK pendant S01 : « ET SI ON / TRAVERSAIT / LA TERRE ? » en très gros (y ≈ 300-670), complet et lisible dès
//     l'image 0 sans le son ; « LA TERRE ? » est le mot-clé jaune (presque toute la largeur). Les mots s'allument sur
//     ceux de L01 (« et », « si », « on », puis « TRAVERSAIT » sur « à travers », « LA », « TERRE ? ») ; effacé à la
//     coupe S01 → S02 ;
//  2) la pastille de la NOUVELLE série « ET SI… ? » (violet franc, icône « ? ») en haut à gauche ;
//  3) les sous-titres mot par mot de L01 à L11 (bande y ≈ 1215-1390). L01 est sous-titrée EN ENTIER : la voix dit
//     « Et si on creusait un trou tout droit à travers la Terre ? », le hook ne la reprend pas mot pour mot ;
//  4) le filigrane de la chaîne, en haut à droite, à partir de S02 (jamais pendant le hook).
// À partir de FIN_MARQUE.from le calque ne dessine RIEN : la fin de marque est seule à l'écran.
// Tout vient des vidéos 3, 4 et 5 (habillages non modifiés) : seuls les réglages sont ici. Les calques qui suivent la
// 3D sont dans ./habillage (index.ts) et posés par les chapitres. Fonction pure de f ; aucun numéro d'image en dur.

const L01 = ligne('L01');

// ---------------------------------------------------------------------------------------------
// 1) HOOK
// ---------------------------------------------------------------------------------------------

/** Avance (images) du surlignage sur le minutage de voix.json (l'alignement ElevenLabs retarde d'environ 2 images). */
export const AVANCE_MOT = 2;
/** Image où la voix dit le mot EXACT `mot` de L01. */
const dit = (mot: string) => {
  const i = L01.mots.findIndex((m) => m.mot.replace(/\s*[.,;:!?…]+$/, '').toLowerCase() === mot);
  if (i < 0) throw new Error(`Hook : mot « ${mot} » introuvable dans L01 (${L01.affiche})`);
  return Math.max(0, motAt('L01', i) - AVANCE_MOT);
};

const [H1, H2, H3] = TEXTES.hook.map((l) => l.split(' '));
/** Les trois lignes du hook : « LA TERRE ? », en jaune, fait presque toute la largeur. */
const HOOK: LigneHook[] = [
  { mots: [{ texte: H1[0], allume: dit('et') }, { texte: H1[1], allume: dit('si') }, { texte: H1[2], allume: dit('on') }], px: 11, rot: -2 },
  // la voix dit « à travers » : « TRAVERSAIT » s'allume dessus
  { mots: [{ texte: H2[0], allume: dit('travers') }], px: 11, rot: 1 },
  // « TERRE » et « ? » s'allument ensemble
  { mots: [{ texte: H3[0], allume: dit('la') }, { texte: H3[1], allume: dit('terre') }, { texte: H3[2], allume: dit('terre') }], px: 15, rot: -1.5, cle: true },
];
/** Haut du bloc du hook (il occupe y ≈ 300-670). */
export const HOOK_HAUT = 300;
/** Début de la sortie en cascade, et dernière image où le hook est visible (contrôle : < SHOTS.S01.to). */
export const HOOK_SORTIE = sortieHook(HOOK.length, SHOTS.S01.to, L01.to);
export const HOOK_DERNIERE_IMAGE = derniereImageHook(HOOK.length, HOOK_SORTIE);
/** Largeur (px) de chaque ligne du hook (contrôle : toutes < 884). */
export const HOOK_LARGEURS = largeursHook(HOOK);
/** Images où chaque mot du hook s'allume. */
export const HOOK_ALLUMAGES = HOOK.flatMap((l) => l.mots).map((m) => ({ texte: m.texte, image: m.allume as number }));
/**
 * Image du choc de S01 qui fait sursauter le hook et la pastille. Défaut : le mot « trou » (le caillou tombe dans le
 * trou) ; le chapitre C1 peut imposer la sienne (prop `impact`).
 */
export const IMPACT_HOOK_DEFAUT = motDe('L01', 'trou');

// ---------------------------------------------------------------------------------------------
// 3) SOUS-TITRES
// ---------------------------------------------------------------------------------------------

/**
 * Découpage éditorial (un élément = un paquet ; « / » = second rang). Mots de `mots` (voix.json), dans l'ordre : une
 * ponctuation isolée fait partie de son mot (« Terre ? », « record : », « sautes ! »). On coupe au sens (jamais après
 * un article), le chiffre ou le mot fort a son rang.
 */
export const DECOUPE: Record<string, string[]> = {
  L01: ['Et si / on creusait', 'un trou / tout droit', 'à travers / la Terre ?'],
  L02: ['Il faudrait / creuser', 'près de / treize mille', 'kilomètres.'],
  L03: ['Notre record :', '12 / kilomètres.', 'À peine une / égratignure.'],
  L04: ['Et au centre,', 'il fait / aussi chaud', "qu'à la surface / du Soleil."],
  L05: ['Mais / imaginons', 'que le tunnel / tienne.', 'Tu sautes !'],
  L06: ["Tu accélères / jusqu'à", 'vingt-huit / mille', "kilomètres / à l'heure !"],
  L07: ['Au centre,', 'tu ne pèses / plus rien.', 'Mais / tu fonces.'],
  L08: ['Puis la Terre / te freine,', 'de plus / en plus.'],
  L09: ["Tu arrives / de l'autre côté,", "pile / à l'arrêt :", "il suffit / d'attraper", 'le bord.'],
  L10: ['Durée / du voyage :', '42 / minutes.'],
  L11: ["Et pour n'importe", 'quel tunnel,', 'même / Paris-Tokyo :', '42 minutes / aussi.'],
};
const SOUS = creerSousTitres({ fps: FPS, voix: VOIX, plans: Object.values(SHOTS), fin: FIN_MARQUE.from }, { decoupe: DECOUPE });
/** Dessin de la vidéo 4 (lettrage avec « Ç »). */
const SousTitres = creerRenduSousTitres(SOUS, { fin: FIN_MARQUE.from });
export const PAQUETS = SOUS.PAQUETS;
export const DECOUPE_SUIVIE = SOUS.DECOUPE_SUIVIE;
export const SOUS_Y = SOUS.Y;
export const AVANCE_PAQUET = SOUS.AVANCE_PAQUET;

// ---------------------------------------------------------------------------------------------
// Composant principal
// ---------------------------------------------------------------------------------------------

/** Le filigrane de la chaîne arrive au début de S02 (jamais pendant le hook : la première seconde est au sujet). */
export const FILIGRANE_DEBUT = SHOTS.S02.from;
/** Première image SANS habillage : la fin de marque est seule à l'écran. */
export const HABILLAGE_FIN = FIN_MARQUE.from;
/** La pastille se range (échelle 0,78) peu après la coupe S01 → S02. */
export const PASTILLE_RANGE = SHOTS.S02.from + 12;

export type HabillageProps = {
  /** image GLOBALE de la vidéo (0 … DURATION − 1) */
  f: number;
  /** image du choc de S01 (défaut IMPACT_HOOK_DEFAUT : le mot « trou ») : le hook et la pastille sursautent */
  impact?: number;
  /** false = ne pas dessiner le filigrane de la chaîne (défaut true : l'assemblage n'a RIEN à poser) */
  filigrane?: boolean;
  /** intervalles [de, à] (images globales) où un visage traverse la zone du filigrane : il s'éclipse (défaut : aucun) */
  eclipses?: [number, number][];
  /** false = sans les sous-titres (défaut true) */
  sousTitres?: boolean;
};

const SANS_ECLIPSE: [number, number][] = [];

export const Habillage: React.FC<HabillageProps> = ({ f, impact = IMPACT_HOOK_DEFAUT, filigrane = true, eclipses = SANS_ECLIPSE, sousTitres = true }) => {
  // fin de marque : plus rien (ni pastille, ni filigrane, ni sous-titre) — coupe franche avec le plan S11
  if (f >= HABILLAGE_FIN) return null;
  return (
    <AbsoluteFill style={{ pointerEvents: 'none', width: W, height: H }}>
      {sousTitres ? <SousTitres f={f} /> : null}
      <HookKaraoke f={f} lignes={HOOK} sortie={HOOK_SORTIE} coupe={SHOTS.S01.to} impact={impact} haut={HOOK_HAUT} />
      <PastilleSerie f={f} {...SERIE_ET_SI} impact={impact} range={PASTILLE_RANGE} />
      {filigrane ? <Filigrane f={f} visible={visibiliteFiligrane(f, FILIGRANE_DEBUT, HABILLAGE_FIN, eclipses)} /> : null}
    </AbsoluteFill>
  );
};

// Les calques des chapitres vivent dans ./habillage ; les noms imposés par le contrat sont aussi réexportés d'ici.
export { CompteurVitesse, EtiquetteLieu, EtiquettePoids, EtiquetteRecord, EtiquetteTemperature, GrandInterrogation, LigneKm, Pastille42, TEXTES } from './habillage/index';
export type { CompteurVitesseProps, EtiquetteLieuProps, EtiquettePoidsProps, EtiquetteTexteProps, LigneKmProps } from './habillage/index';
