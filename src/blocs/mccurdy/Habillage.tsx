import React from 'react';
import { AbsoluteFill } from 'remotion';
import { FIN_MARQUE, FPS, H, SHOTS, VOIX, W, ligne, motAt, motDe } from './timing';
import { Filigrane, visibiliteFiligrane } from '../marque';
import { HookKaraoke, PastilleSerie, SERIE_HISTOIRES_VRAIES, TEXTES, creerRenduSousTitres, creerSousTitres, derniereImageHook, largeursHook, sortieHook } from './habillage/index';
import type { LigneHook } from './habillage/index';

// Calque 2D GLOBAL de la vidéo « le mannequin du train fantôme » (Elmer McCurdy, posé par l'assemblage par-dessus
// les chapitres) :
//  1) le HOOK pendant S01 : « LE MANNEQUIN » / « DU » (petite plaque) / « TRAIN FANTÔME » (mot-clé jaune), complet et
//     lisible dès l'image 0 sans le son (y ≈ 300-600). L01 ne dit pas « mannequin » : seuls « TRAIN » et « FANTÔME »
//     s'allument, sur leurs mots ; le reste est posé sobrement. Effacé à la coupe S01 → S02 ;
//  2) la pastille de la NOUVELLE série « HISTOIRES VRAIES » (orange Halloween #FF7A1A, icône crâne) en haut à gauche ;
//  3) les sous-titres mot par mot de L01 à L13 (bande y ≈ 1215-1390), années et nombres en chiffres (voix.json) ;
//  4) le filigrane de la chaîne, en haut à droite, à partir de S02 (jamais pendant le hook).
// À partir de FIN_MARQUE.from le calque ne dessine RIEN : la fin de marque est seule à l'écran.
// Tout vient des vidéos 3 à 6 (habillages non modifiés) : seuls les réglages sont ici. Fonction pure de f.

const L01 = ligne('L01');

/** Avance (images) du surlignage sur le minutage de voix.json (l'alignement ElevenLabs retarde d'environ 2 images). */
export const AVANCE_MOT = 2;
/** Image où la voix dit le mot EXACT `mot` de L01. */
const dit = (mot: string) => {
  const i = L01.mots.findIndex((m) => m.mot.replace(/\s*[.,;:!?…]+$/, '').toLowerCase() === mot);
  if (i < 0) throw new Error(`Hook : mot « ${mot} » introuvable dans L01 (${L01.affiche})`);
  return Math.max(0, motAt('L01', i) - AVANCE_MOT);
};

const [H1, H2, H3] = TEXTES.hook.map((l) => l.split(' '));
const HOOK: LigneHook[] = [
  { mots: [{ texte: H1[0] }, { texte: H1[1] }], px: 11, rot: -2 },
  { mots: [{ texte: H2[0] }], px: 7, plaque: true },
  { mots: [{ texte: H3[0], allume: dit('train') }, { texte: H3[1], allume: dit('fantôme') }], px: 10.5, rot: -1.5, cle: true },
];
/** Haut du bloc du hook. */
export const HOOK_HAUT = 300;
export const HOOK_SORTIE = sortieHook(HOOK.length, SHOTS.S01.to, L01.to);
export const HOOK_DERNIERE_IMAGE = derniereImageHook(HOOK.length, HOOK_SORTIE);
/** Largeur (px) de chaque ligne du hook (contrôle : toutes < 884). */
export const HOOK_LARGEURS = largeursHook(HOOK);
export const HOOK_ALLUMAGES = HOOK.flatMap((l) => l.mots).filter((m) => m.allume !== undefined).map((m) => ({ texte: m.texte, image: m.allume as number }));
/** Choc de S01 qui fait sursauter le hook et la pastille : « fantôme » (les néons grésillent) ; C1 peut imposer le sien. */
export const IMPACT_HOOK_DEFAUT = motDe('L01', 'fantôme');

/**
 * Découpage éditorial des sous-titres (un élément = un paquet ; « / » = second rang ; mots de voix.json dans l'ordre,
 * ponctuation comprise). « … » et « : » en fin de rang sont effacés à l'affichage.
 */
export const DECOUPE: Record<string, string[]> = {
  L01: ['1976.', 'Une équipe / de télé', 'tourne dans / un train fantôme,', 'en Californie.'],
  L02: ['Un technicien / déplace', 'un mannequin / pendu…', 'et son bras / se détache.'],
  L03: ['Dedans,', 'il y a / un os.', 'Ce mannequin…', 'était / un homme.'],
  L04: ['1911, / Oklahoma.', 'Elmer / McCurdy', 'braque / un train.'],
  L05: ['Butin :', '46 dollars', 'et deux cruches / de whisky.', "La police / l'abat."],
  L06: ['Personne / ne réclame', 'son corps.', "Le croque-mort / l'embaume…", "et l'expose."],
  L07: ['Pour le voir,', 'on glisse / une pièce', 'dans sa bouche.'],
  L08: ['Puis deux / forains', 'se font passer / pour ses frères,', "et l'emportent."],
  L09: ['Fêtes / foraines,', 'musées / du crime,', 'trains / fantômes :', 'pendant / 60 ans,', 'il passe / de main en main.'],
  L10: ["Jusqu'à ce que", 'plus personne / ne sache', "qu'il est vrai."],
  L11: ['Dans sa bouche,', 'le légiste / retrouve', 'une pièce / de 1924.'],
  L12: ['En 1977,', "on l'enterre / enfin,", 'sous du béton,', "pour qu'il / ne bouge", 'plus jamais.'],
  L13: ['Mais vous pouvez / encore', "l'apercevoir…", "dans un film / d'horreur :", 'She Freak,', 'sorti / en 1967.'],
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
  /** image du choc de S01 (défaut IMPACT_HOOK_DEFAUT : « fantôme ») : le hook et la pastille sursautent */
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
      <HookKaraoke f={f} lignes={HOOK} sortie={HOOK_SORTIE} coupe={SHOTS.S01.to} impact={impact} haut={HOOK_HAUT} />
      <PastilleSerie f={f} {...SERIE_HISTOIRES_VRAIES} impact={impact} range={PASTILLE_RANGE} />
      {filigrane ? <Filigrane f={f} visible={visibiliteFiligrane(f, FILIGRANE_DEBUT, HABILLAGE_FIN, eclipses)} /> : null}
    </AbsoluteFill>
  );
};

// Les calques des chapitres vivent dans ./habillage ; les noms imposés par le contrat sont aussi réexportés d'ici.
export { AfficheSheFreak, Compteur46, EtiquetteMannequin, SERIE_HISTOIRES_VRAIES, SuiteTampons, TamponAnnee, TEXTES } from './habillage/index';
export type { AfficheSheFreakProps, Compteur46Props, EtiquetteMannequinProps, SuiteTamponsProps, TamponAnneeProps } from './habillage/index';
