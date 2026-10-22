import React from 'react';
import { AbsoluteFill } from 'remotion';
import { FIN_MARQUE, FPS, H, SHOTS, VOIX, W, ligne, motAt, motDe } from './timing';
import { Filigrane, visibiliteFiligrane } from '../marque';
import { HookKaraoke, PastilleSerie, SERIE_CHANTIERS, TEXTES, creerRenduSousTitres, creerSousTitres, derniereImageHook, largeursHook, sortieHook } from './habillage/index';
import type { LigneHook } from './habillage/index';

// Calque 2D GLOBAL de la vidéo « Chicago a soulevé ses immeubles » (série CHANTIERS), posé par l'assemblage par-dessus
// les chapitres :
//  1) le HOOK pendant S01 : « ILS ONT » / « SOULEVÉ » / « CHICAGO » (mot-clé jaune), complet et lisible dès l'image 0
//     (y ≈ 300-700). « SOULEVÉ » et « CHICAGO » s'allument sur leurs mots de L01 ; effacé à la coupe S01 → S02 ;
//  2) la pastille de série « CHANTIERS » (SERIE_CHANTIERS de la vidéo 5) en haut à gauche ;
//  3) les sous-titres mot par mot de L01 à L10 (bande y ≈ 1215-1390), années et nombres en chiffres (voix.json) ;
//  4) le filigrane de la chaîne à partir de S02 (jamais pendant le hook).
// À partir de FIN_MARQUE.from le calque ne dessine RIEN. Tout vient des vidéos 3 à 7 (non modifiées) : seuls les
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

const [H1, H2, H3] = TEXTES.hook;
const HOOK: LigneHook[] = [
  { mots: H1.split(' ').map((texte) => ({ texte })), px: 12, rot: -2 },
  { mots: [{ texte: H2, allume: dit('soulève') }], px: 14, rot: 1.5 },
  { mots: [{ texte: H3, allume: dit('chicago') }], px: 18, rot: -1.5, cle: true },
];
/** Haut du bloc du hook. */
export const HOOK_HAUT = 300;
/** Le hook s'efface AVANT la coupe sur la fenêtre du client (« clients », C1 coupe 2 images avant le mot) : le visage reste libre. */
export const HOOK_COUPE_FENETRE = motDe('L01', 'clients') - 2;
export const HOOK_SORTIE = sortieHook(HOOK.length, HOOK_COUPE_FENETRE, L01.to);
export const HOOK_DERNIERE_IMAGE = derniereImageHook(HOOK.length, HOOK_SORTIE);
/** Largeur (px) de chaque ligne du hook (contrôle : toutes < 884). */
export const HOOK_LARGEURS = largeursHook(HOOK);
export const HOOK_ALLUMAGES = HOOK.flatMap((l) => l.mots).filter((m) => m.allume !== undefined).map((m) => ({ texte: m.texte, image: m.allume as number }));
/** Choc de S01 qui fait sursauter le hook et la pastille : « Chicago » (le mot-clé s'allume) ; C1 peut imposer le sien. */
export const IMPACT_HOOK_DEFAUT = dit('chicago');

/**
 * Les guillemets de L03 (« pas de fond ») n'existent pas dans le lettrage : on les retire des mots et de l'affiche
 * avant le découpage (« pancartes : « » → « pancartes : », « fond ». » → « fond. »).
 */
const sansGuillemets = (t: string) => t.replace(/[«“]\s*/g, '').replace(/\s*[»”]/g, '').trim();
const VOIX_SOUS = VOIX.map((l) => ({ ...l, affiche: sansGuillemets(l.affiche), mots: l.mots.map((m) => ({ ...m, mot: sansGuillemets(m.mot) })) }));

/**
 * Découpage éditorial des sous-titres (un élément = un paquet ; « / » = second rang ; mots de voix.json dans l'ordre,
 * ponctuation comprise, guillemets retirés). « … », « : » et « , » en fin de rang sont effacés à l'affichage.
 */
export const DECOUPE: Record<string, string[]> = {
  L01: ['1861,', 'Chicago.', 'On soulève / un hôtel', 'de six étages…', 'avec ses clients / dedans.'],
  L02: ['Pourquoi ?', 'La ville / est bâtie', 'sur un marais,', 'au ras / du lac.'],
  L03: ['Les rues / sont des bourbiers.', 'On y plante / des pancartes :', 'pas de fond.'],
  L04: ['Sans égouts,', "l'eau sale / stagne…", 'et le choléra / frappe.'],
  L05: ['La solution :', 'poser les égouts / sur les rues,', 'les recouvrir / de terre…', 'et remonter / toute la ville.'],
  L06: ['Les maisons / en bois,', 'on les fait / rouler', 'sur des / rondins…', 'habitants / compris.'],
  L07: ['Pour la brique,', 'on glisse / des milliers', 'de vérins / sous les murs.'],
  L08: ['Au coup / de sifflet,', '600 ouvriers', 'donnent / un tour de vis…', 'tous en / même temps.'],
  L09: ['Un pâté / de maisons entier', "monte / d'1,40 m", 'en 5 jours,', 'boutiques / ouvertes.'],
  L10: ["Et à l'hôtel,", "les clients / n'ont rien senti…", "sauf que / l'escalier", "de l'entrée / devenait", 'plus raide / chaque jour.'],
};
const SOUS = creerSousTitres({ fps: FPS, voix: VOIX_SOUS, plans: Object.values(SHOTS), fin: FIN_MARQUE.from }, { decoupe: DECOUPE });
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
  /** image du choc de S01 (défaut IMPACT_HOOK_DEFAUT : « Chicago ») : le hook et la pastille sursautent */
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
      <HookKaraoke f={f} lignes={HOOK} sortie={HOOK_SORTIE} coupe={HOOK_COUPE_FENETRE} impact={impact} haut={HOOK_HAUT} />
      <PastilleSerie f={f} {...SERIE_CHANTIERS} impact={impact} range={PASTILLE_RANGE} />
      {filigrane ? <Filigrane f={f} visible={visibiliteFiligrane(f, FILIGRANE_DEBUT, HABILLAGE_FIN, eclipses)} /> : null}
    </AbsoluteFill>
  );
};

// Les calques des chapitres vivent dans ./habillage ; les noms imposés par le contrat sont aussi réexportés d'ici.
export { CompteurJours, CompteurOuvriers, CompteurVerins, EtiquetteCoupe, FlecheHaut, LigneMetres, TamponAnnee, TamponCholera, TEXTES } from './habillage/index';
export type { CompteurIconeProps, CompteurJoursProps, EtiquetteCoupeProps, FlecheHautProps, LigneMetresProps, TamponAnneeProps, TamponCholeraProps } from './habillage/index';
