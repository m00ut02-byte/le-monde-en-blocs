import React from 'react';
import { AbsoluteFill } from 'remotion';
import { FIN_MARQUE, FPS, H, SHOTS, VOIX, W, ligne, motAt } from './timing';
import { Filigrane, visibiliteFiligrane } from '../marque';
import { HookKaraoke, PastilleSerie, SERIE_ANIMAUX, TEXTES, creerRenduSousTitres, creerSousTitres, derniereImageHook, largeursHook, sortieHook } from './habillage/index';
import type { LigneHook } from './habillage/index';

// Calque 2D GLOBAL de la vidéo « le poisson-globe qui dessine des cercles » (série ANIMAUX), posé par l'assemblage
// par-dessus les chapitres :
//  1) le HOOK pendant S01 : « LE MYSTÈRE » / « DES » / « CERCLES » (mot-clé jaune) / « SOUS LA MER », complet et lisible
//     dès l'image 0 (y ≈ 300-700). « CERCLES » s'allume sur « cercle » de L01 ; effacé avant la coupe S01 → S02 ;
//  2) la pastille de série « ANIMAUX » (SERIE_ANIMAUX de la vidéo 3) en haut à gauche ;
//  3) les sous-titres mot par mot de L01 à L16 (bande y ≈ 1180-1420), nombres en chiffres (voix.json) ;
//  4) le filigrane de la chaîne à partir de S02 (jamais pendant le hook).
// À partir de FIN_MARQUE.from le calque ne dessine RIEN. Tout vient des vidéos 3 à 8 (non modifiées) : seuls les
// réglages sont ici. Fonction pure de f.

const L01 = ligne('L01');

/** Avance (images) du surlignage sur le minutage de voix.json (l'alignement ElevenLabs retarde d'environ 2 images). */
export const AVANCE_MOT = 2;
/** Image où la voix dit le mot EXACT `mot` de L01. */
const dit = (mot: string) => {
  const i = L01.mots.findIndex((m) => m.mot.replace(/\s*[.,;:!?…]+$/, '').toLowerCase() === mot);
  if (i < 0) throw new Error(`Hook : mot « ${mot} » introuvable dans L01 (${L01.affiche})`);
  return Math.max(0, motAt('L01', i) - AVANCE_MOT);
};

const [H1, H2, H3, H4] = TEXTES.hook;
// L01 ne dit ni « mystère » ni « mer » : seul CERCLES s'allume (sur « cercle »)
const HOOK: LigneHook[] = [
  { mots: H1.split(' ').map((texte) => ({ texte })), px: 11, rot: -2 },
  { mots: [{ texte: H2 }], px: 7, plaque: true },
  { mots: [{ texte: H3, allume: dit('cercle') }], px: 16, rot: 1.5, cle: true },
  { mots: H4.split(' ').map((texte) => ({ texte })), px: 10.5, rot: -1.5 },
];
/** Haut du bloc du hook. */
export const HOOK_HAUT = 300;
/** Le hook est effacé AVANT cette image (défaut : la coupe S01 → S02). */
export const HOOK_COUPE = SHOTS.S02.from;
export const HOOK_SORTIE = sortieHook(HOOK.length, HOOK_COUPE, L01.to);
export const HOOK_DERNIERE_IMAGE = derniereImageHook(HOOK.length, HOOK_SORTIE);
/** Largeur (px) de chaque ligne du hook (contrôle : toutes < 884). */
export const HOOK_LARGEURS = largeursHook(HOOK);
export const HOOK_ALLUMAGES = HOOK.flatMap((l) => l.mots).filter((m) => m.allume !== undefined).map((m) => ({ texte: m.texte, image: m.allume as number }));
/** Choc de S01 qui fait sursauter le hook et la pastille : « cercle » (le mot-clé s'allume) ; C1 peut imposer le sien. */
export const IMPACT_HOOK_DEFAUT = dit('cercle');

/**
 * Découpage éditorial des sous-titres (un élément = un paquet ; « / » = second rang ; mots de voix.json dans l'ordre,
 * ponctuation comprise). « … », « : » et « , » en fin de rang sont effacés à l'affichage.
 */
export const DECOUPE: Record<string, string[]> = {
  L01: ['Au large / du Japon,', 'des plongeurs / découvrent', 'un cercle / parfait…', 'dessiné / dans le sable.'],
  L02: ['2 mètres / de large,', 'des rayons / réguliers,', 'et un / labyrinthe', 'au centre.'],
  L03: ['Puis / un autre.', 'Et encore / un autre.', 'Pendant / 15 ans,', 'personne / ne sait', 'qui les fait.'],
  L04: ['Les courants ?', 'Des plongeurs / farceurs ?', 'Des / extraterrestres ?'],
  L05: ['En 2011,', 'un photographe / sous-marin', 'surprend / enfin', "l'artiste."],
  L06: ['Un poisson-globe…', 'de 12 / centimètres.'],
  L07: ['À notre / échelle,', "c'est comme / creuser", 'un cercle / de 30 mètres…', 'à la nage.'],
  L08: ['Il se colle / au fond', 'et laboure / le sable', 'avec / ses nageoires,', 'sillon / après sillon.'],
  L09: ['Jour / et nuit,', 'sans pause,', "pendant plus / d'une semaine."],
  L10: ['Puis il / décore :', 'des éclats / de coquillages,', 'posés / sur les crêtes.'],
  L11: ['Tout ça…', 'pour une / femelle.'],
  L12: ["Elle inspecte / l'œuvre.", 'Si elle / lui plaît,', 'elle pond / au centre.'],
  L13: ['Et le / plus fou :', 'le labyrinthe', "n'est pas / qu'un décor,", 'il calme / le courant', 'autour / des œufs.'],
  L14: ['Le mâle / les garde', "jusqu'à / l'éclosion."],
  L15: ["Puis il / s'en va,", 'et laisse / la mer', "effacer / son chef-d'œuvre."],
  L16: ['La prochaine / fois,', 'il recommencera / tout.', 'À zéro.'],
};
const SOUS = creerSousTitres({ fps: FPS, voix: VOIX, plans: Object.values(SHOTS), fin: FIN_MARQUE.from }, { decoupe: DECOUPE });
const SousTitres = creerRenduSousTitres(SOUS, { fin: FIN_MARQUE.from });
export const PAQUETS = SOUS.PAQUETS;
export const DECOUPE_SUIVIE = SOUS.DECOUPE_SUIVIE;
export const SOUS_Y = SOUS.Y;
export const AVANCE_PAQUET = SOUS.AVANCE_PAQUET;

/** Le filigrane de la chaîne arrive au début de S02 (jamais pendant le hook). */
export const FILIGRANE_DEBUT = SHOTS.S02.from;
/** Première image SANS habillage : la fin de marque est seule à l'écran. */
export const HABILLAGE_FIN = FIN_MARQUE.from;
/** La pastille se range (échelle 0,78) peu après la coupe S01 → S02. */
export const PASTILLE_RANGE = SHOTS.S02.from + 12;

export type HabillageProps = {
  /** image GLOBALE de la vidéo (0 … DURATION − 1) */
  f: number;
  /** image du choc de S01 (défaut IMPACT_HOOK_DEFAUT : « cercle ») : le hook et la pastille sursautent */
  impact?: number;
  /** false = ne pas dessiner le filigrane (défaut true : l'assemblage n'a RIEN à poser) */
  filigrane?: boolean;
  /** intervalles [de, à] (images globales) où un visage traverse la zone du filigrane : il s'éclipse */
  eclipses?: [number, number][];
  /** false = sans les sous-titres (défaut true) */
  sousTitres?: boolean;
};

const SANS_ECLIPSE: [number, number][] = [];

export const Habillage: React.FC<HabillageProps> = ({ f, impact = IMPACT_HOOK_DEFAUT, filigrane = true, eclipses = SANS_ECLIPSE, sousTitres = true }) => {
  if (f >= HABILLAGE_FIN) return null;
  return (
    <AbsoluteFill style={{ pointerEvents: 'none', width: W, height: H }}>
      {sousTitres ? <SousTitres f={f} /> : null}
      <HookKaraoke f={f} lignes={HOOK} sortie={HOOK_SORTIE} coupe={HOOK_COUPE} impact={impact} haut={HOOK_HAUT} />
      <PastilleSerie f={f} {...SERIE_ANIMAUX} impact={impact} range={PASTILLE_RANGE} />
      {filigrane ? <Filigrane f={f} visible={visibiliteFiligrane(f, FILIGRANE_DEBUT, HABILLAGE_FIN, eclipses)} /> : null}
    </AbsoluteFill>
  );
};

// Les calques des chapitres vivent dans ./habillage ; les noms imposés par le contrat sont aussi réexportés d'ici.
export { CadrePhoto, CompteurJours, EtiquetteGeante, EtiquettesHypotheses, LigneMetres, RegleCm, SuiteTampons, TamponAnnee, TEXTES } from './habillage/index';
export type { CadrePhotoProps, CompteurJoursProps, EtiquetteGeanteProps, EtiquettesHypothesesProps, LigneMetresProps, RegleCmProps, SuiteTamponsProps, TamponAnneeProps } from './habillage/index';
