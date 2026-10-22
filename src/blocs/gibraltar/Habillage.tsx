import React from 'react';
import { AbsoluteFill } from 'remotion';
import { FIN_MARQUE, FPS, H, SHOTS, VOIX, W, ligne, motAt, motDe } from './timing';
import { Filigrane, visibiliteFiligrane } from '../marque';
import {
  CompteurAns,
  CompteurMetreAn,
  CompteurMetreJour,
  EtiquetteAmazone,
  FlechesEvaporation,
  HookKaraoke,
  IconeRobinet,
  Ligne14Km,
  LigneSel,
  POSITIONS_DEFAUT,
  PastilleSerie,
  SERIE_ET_SI,
  TAMPON_CLAQUE_G,
  TEXTES,
  TamponDeuxAns,
  TamponMillions,
  creerRenduSousTitresTermites,
  creerSousTitres,
  derniereImageHook,
  largeursHook,
  sortieHook,
} from './habillage/index';
import type { LigneHook, PointEcran } from './habillage/index';

// Calque 2D GLOBAL de la vidéo « et si on bouchait le détroit de Gibraltar ? » (série ET SI… ?), posé par l'assemblage
// par-dessus les chapitres (méthode de src/blocs/termites/Habillage.tsx) :
//  1) le HOOK pendant S01 : « ET SI ON » / « VIDAIT » (mot-clé jaune, il saute sur « vider ») / « LA MÉDITERRANÉE ? »,
//     complet et lisible dès l'image 0 (y ≈ 300-640) ;
//  2) la pastille « ET SI… ? » (SERIE_ET_SI de la vidéo 6) en haut à gauche ;
//  3) les sous-titres mot par mot de L01 à L13 ;
//  4) le filigrane à partir de S02 ;
//  5) les calques FIXES de chaque plan (les chapitres NE les posent PAS ; l'assemblage peut REPOSITIONNER la ligne 14 KM
//     et la ligne de sel par les props `ligne14Km` et `ligneSel`) : 14 KM puis robinet (S02), VAPEUR / FLEUVES (S03),
//     −1 M / AN (S04), ≈ 1 000 ANS (S06), −6 MILLIONS D'ANNÉES (S07), + DE 1 KM (S08), × 1 000 AMAZONE (S10),
//     +10 M / JOUR (S11), < 2 ANS (S12).
// À partir de FIN_MARQUE.from le calque ne dessine RIEN. Fonction pure de f.

const L01 = ligne('L01');

/** Avance (images) du surlignage sur le minutage de voix.json (l'alignement ElevenLabs retarde d'environ 2 images). */
export const AVANCE_MOT = 2;
const dit = (i: number) => Math.max(0, motAt('L01', i) - AVANCE_MOT);

/** Image où la voix dit « vider » (L01) : VIDAIT saute. */
export const IMAGE_VIDER = Math.max(0, motDe('L01', 'vider') - AVANCE_MOT);
const [H1, H2, H3] = TEXTES.hook;
// pixel de lettre de « LA MÉDITERRANÉE ? » : le plus grand qui tient dans 860 px
const pxLigne = (mots: readonly string[], max: number, larg: number) => Math.min(max, Math.floor((2 * larg) / largeursHook([{ mots: mots.map((texte) => ({ texte })), px: 1 }])[0]) / 2);
const HOOK: LigneHook[] = [
  { mots: [{ texte: H1[0], allume: dit(0) }, { texte: H1[1], allume: dit(1) }, { texte: H1[2], allume: dit(2) }], px: 11, rot: -2 },
  { mots: [{ texte: H2[0], allume: IMAGE_VIDER }], px: pxLigne(H2, 20, 820), rot: 1.5, cle: true },
  { mots: [{ texte: H3[0], allume: dit(16) }, { texte: H3[1], allume: dit(17) }, { texte: H3[2], allume: dit(17) }], px: pxLigne(H3, 11, 860), rot: -1 },
];
/** Haut du bloc du hook. */
export const HOOK_HAUT = 300;
/** Le hook est effacé AVANT cette image (la coupe S01 → S02). */
export const HOOK_COUPE = SHOTS.S02.from;
export const HOOK_SORTIE = sortieHook(HOOK.length, HOOK_COUPE, L01.to);
export const HOOK_DERNIERE_IMAGE = derniereImageHook(HOOK.length, HOOK_SORTIE);
/** Largeur (px) de chaque ligne du hook (contrôle : toutes < 884). */
export const HOOK_LARGEURS = largeursHook(HOOK);
/** Images où chaque mot du hook s'allume. */
export const HOOK_ALLUMAGES = HOOK.flatMap((l) => l.mots).map((m) => ({ texte: m.texte, image: m.allume as number }));
/** Choc de S01 par défaut : le mur se pose sur « mur » (le hook et la pastille sursautent). */
export const IMPACT_HOOK_DEFAUT = motDe('L01', 'mur');

/**
 * Découpage éditorial des sous-titres (un élément = un paquet ; « / » = second rang ; mots de voix.json dans l'ordre,
 * ponctuation comprise). « … », « : » et « , » en fin de rang sont effacés à l'affichage.
 */
export const DECOUPE: Record<string, string[]> = {
  L01: ['Et si on / bouchait', 'le détroit / de Gibraltar ?', 'Avec / un seul mur,', 'on pourrait / vider', 'toute / la Méditerranée.'],
  L02: ['Ce passage / de 14 kilomètres', 'est le seul / robinet', "qui la relie / à l'océan."],
  L03: ['Car sous / le soleil,', "la Méditerranée / s'évapore", 'plus vite / que ses fleuves', 'ne la / remplissent.'],
  L04: ["Sans / l'Atlantique,", 'elle baisse / de près', "d'un mètre / par an."],
  L05: ['Les plages / reculent,', 'les îles / deviennent', 'des / montagnes,', 'et Marseille / se retrouve', "au milieu / d'un désert."],
  L06: ["En un millier / d'années,", 'il ne reste / presque rien :', 'un gouffre / de plusieurs', 'kilomètres, / tapissé de sel.'],
  L07: ['Et le plus / fou…', "c'est déjà / arrivé.", 'Il y a près / de 6 millions', "d'années."],
  L08: ['Les géologues / ont retrouvé', 'ce sel :', 'une couche / de plus', "d'un kilomètre,", 'enfouie sous / le fond', 'de la mer.'],
  L09: ['Puis / un jour,', 'la barrière / de Gibraltar', 'a cédé.'],
  L10: ["L'Atlantique / s'est jeté", 'dans / le trou :', '1 000 / fois', "le débit / de l'Amazone."],
  L11: ['La mer / remontait', 'de 10 mètres / par jour.'],
  L12: ['En moins / de 2 ans,', 'la Méditerranée / était', 'de nouveau / pleine.'],
  L13: ['Ce petit / détroit', 'de 14 / kilomètres,', "c'est tout / ce qui empêche", 'la Méditerranée / de disparaître.'],
};
const SOUS = creerSousTitres({ fps: FPS, voix: VOIX, plans: Object.values(SHOTS), fin: FIN_MARQUE.from }, { decoupe: DECOUPE });
const SousTitres = creerRenduSousTitresTermites(SOUS, { fin: FIN_MARQUE.from });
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

/** Minutage des calques FIXES posés ici (images globales, tout vient de motDe/motAt/SHOTS). */
export const CALQUES_GLOBAUX = {
  /** S02 : la ligne se déroule de « 14 » − 4 à « kilomètres » + 8 (claque), sort 8 images avant « robinet » */
  ligne14Km: { debut: motDe('L02', '14') - 4, fin: motDe('L02', 'kilomètres') + 8, sortie: motDe('L02', 'robinet') - 9 },
  /** S02 : le robinet arrive sur « robinet » (− 3) et se ferme sur « relie » ; reste jusqu'à la coupe */
  robinet: { debut: motDe('L02', 'robinet') - 3, ferme: Math.max(motDe('L02', 'robinet') + 12, motDe('L02', 'relie') + 2), sortie: SHOTS.S02.to - 9 },
  /** S03 : VAPEUR jaillit sur « s'évapore », FLEUVES sur « fleuves » ; restent jusqu'à la coupe */
  fleches: { debutVapeur: motDe('L03', 'évapore') - 3, debutFleuves: motDe('L03', 'fleuves') - 3, fin: SHOTS.S03.to - 6 },
  /** S04 : le panneau arrive sur « baisse », CLAQUE sur « mètre » */
  metreAn: { debut: motDe('L04', 'baisse') - 4, fin: motDe('L04', 'mètre'), sortie: SHOTS.S04.to - 9 },
  /** S06 : le compteur défile dès le début du plan, CLAQUE sur « d'années » */
  ans: { debut: SHOTS.S06.from + 2, fin: motDe('L06', 'années') + 2, sortie: SHOTS.S06.to - 9 },
  /** S07 : le tampon claque sur « millions » */
  millions: { debut: motDe('L07', 'millions') - TAMPON_CLAQUE_G, fin: SHOTS.S07.to - 8 },
  /** S08 : la ligne se déroule de « couche » − 2 à « kilomètre » + 4 (claque) */
  ligneSel: { debut: motDe('L08', 'couche') - 2, fin: motDe('L08', 'kilomètre') + 4, sortie: SHOTS.S08.to - 7 },
  /** S10 : « × 1 000 » CLAQUE sur « 1 » (000), le bandeau AMAZONE se plaque sur « l'Amazone » */
  amazone: { debut: motDe('L10', '1') - 6, mentionDebut: motDe('L10', 'Amazone') - 2, sortie: SHOTS.S10.to - 9 },
  /** S11 : le compteur part sur « remontait », CLAQUE sur « mètres » */
  metreJour: { debut: motDe('L11', 'remontait') - 4, fin: motDe('L11', 'mètres') + 2, sortie: SHOTS.S11.to - 9 },
  /** S12 : le tampon claque sur « 2 » (ans) */
  deuxAns: { debut: Math.max(SHOTS.S12.from, motDe('L12', '2') - TAMPON_CLAQUE_G), fin: SHOTS.S12.to - 8 },
} as const;
export { POSITIONS_DEFAUT };

/** Repositionnement d'une ligne de mesure (px écran ; peut changer à chaque image). */
export type PositionsLigne = { points: PointEcran[]; etiquette?: PointEcran };

const CalquesFixes: React.FC<{ f: number; ligne14Km?: (f: number) => PositionsLigne; ligneSel?: (f: number) => PositionsLigne }> = ({ f, ligne14Km, ligneSel }) => {
  const C = CALQUES_GLOBAUX;
  const dans = (id: keyof typeof SHOTS) => f >= SHOTS[id].from && f < SHOTS[id].to;
  if (dans('S02'))
    return (
      <>
        <Ligne14Km f={f} {...C.ligne14Km} {...(ligne14Km ? ligne14Km(f) : {})} />
        <IconeRobinet f={f} {...C.robinet} />
      </>
    );
  if (dans('S03')) return <FlechesEvaporation f={f} {...C.fleches} />;
  if (dans('S04')) return <CompteurMetreAn f={f} {...C.metreAn} />;
  if (dans('S06')) return <CompteurAns f={f} {...C.ans} />;
  if (dans('S07')) return <TamponMillions f={f} {...C.millions} />;
  if (dans('S08')) return <LigneSel f={f} {...C.ligneSel} {...(ligneSel ? ligneSel(f) : {})} />;
  if (dans('S10')) return <EtiquetteAmazone f={f} {...C.amazone} />;
  if (dans('S11')) return <CompteurMetreJour f={f} {...C.metreJour} />;
  if (dans('S12')) return <TamponDeuxAns f={f} {...C.deuxAns} />;
  return null;
};

export type HabillageProps = {
  /** image GLOBALE de la vidéo (0 … DURATION − 1) */
  f: number;
  /** image du choc de S01 (défaut IMPACT_HOOK_DEFAUT : « mur ») : le hook et la pastille sursautent */
  impact?: number;
  /** false = ne pas dessiner le filigrane (défaut true : l'assemblage n'a RIEN à poser) */
  filigrane?: boolean;
  /** intervalles [de, à] (images globales) où un visage traverse la zone du filigrane : il s'éclipse */
  eclipses?: [number, number][];
  /** false = sans les sous-titres (défaut true) */
  sousTitres?: boolean;
  /** false = sans les calques fixes ; défaut true */
  calques?: boolean;
  /** S02 : tracé de la ligne 14 KM à l'image f (défaut POSITIONS_DEFAUT.ligne14Km) */
  ligne14Km?: (f: number) => PositionsLigne;
  /** S08 : tracé de la ligne « + DE 1 KM » à l'image f, haut puis bas de la couche (défaut POSITIONS_DEFAUT.ligneSel) */
  ligneSel?: (f: number) => PositionsLigne;
};

const SANS_ECLIPSE: [number, number][] = [];

export const Habillage: React.FC<HabillageProps> = ({ f, impact = IMPACT_HOOK_DEFAUT, filigrane = true, eclipses = SANS_ECLIPSE, sousTitres = true, calques = true, ligne14Km, ligneSel }) => {
  if (f >= HABILLAGE_FIN) return null;
  return (
    <AbsoluteFill style={{ pointerEvents: 'none', width: W, height: H }}>
      {calques ? <CalquesFixes f={f} ligne14Km={ligne14Km} ligneSel={ligneSel} /> : null}
      {sousTitres ? <SousTitres f={f} /> : null}
      <HookKaraoke f={f} lignes={HOOK} sortie={HOOK_SORTIE} coupe={HOOK_COUPE} impact={impact} haut={HOOK_HAUT} />
      <PastilleSerie f={f} {...SERIE_ET_SI} impact={impact} range={PASTILLE_RANGE} />
      {filigrane ? <Filigrane f={f} visible={visibiliteFiligrane(f, FILIGRANE_DEBUT, HABILLAGE_FIN, eclipses)} /> : null}
    </AbsoluteFill>
  );
};

// Les noms imposés par le contrat sont aussi réexportés d'ici.
export { CompteurAns, CompteurMetreAn, CompteurMetreJour, EtiquetteAmazone, FlechesEvaporation, IconeRobinet, Ligne14Km, LigneSel, SERIE_ET_SI, TamponDeuxAns, TamponMillions, TEXTES } from './habillage/index';
export type { CompteurMesureProps, EtiquetteAmazoneProps, FlechesEvaporationProps, IconeRobinetProps, Ligne14KmProps, LigneSelProps, TamponGibraltarProps } from './habillage/index';
