import React from 'react';
import { AbsoluteFill } from 'remotion';
import { FIN_MARQUE, FPS, H, SHOTS, VOIX, W, ligne, motAt, motDe } from './timing';
import { Filigrane, visibiliteFiligrane } from '../marque';
import {
  Compteur200M,
  Compteur4000,
  ETIQUETTE_IMPACT,
  EtiquetteGB,
  EtiquettesBarrees,
  HookKaraoke,
  LignesButte,
  POSITIONS_DEFAUT,
  PastilleSerie,
  SERIE_ANIMAUX,
  TAMPON_CLAQUE,
  TEXTES,
  TamponAnnee,
  TamponAns,
  creerRenduSousTitresTermites,
  creerSousTitres,
  derniereImageHook,
  largeursHook,
  sortieHook,
} from './habillage/index';
import type { LigneHook } from './habillage/index';

// Calque 2D GLOBAL de la vidéo « les termites et leurs 4 000 pyramides » (série ANIMAUX), posé par l'assemblage
// par-dessus les chapitres (méthode de src/blocs/chaloupe/Habillage.tsx) :
//  1) le HOOK pendant S01 : « 4 000 » / « PYRAMIDES… » / « FAITES PAR DES » (plaque) / « TERMITES » (mot-clé jaune,
//     il saute sur « termites »), complet et lisible dès l'image 0 (y ≈ 290-710) ;
//  2) la pastille « ANIMAUX » (SERIE_ANIMAUX de la vidéo 3) en haut à gauche ;
//  3) les sous-titres mot par mot de L01 à L13 (lettrage termites : « KM³ ») ;
//  4) le filigrane à partir de S02 ;
//  5) les calques FIXES de chaque plan (les chapitres NE les posent PAS ; ils peuvent seulement REPOSITIONNER les
//     lignes de mesure de S03 et l'étiquette de S09 par les props `lignesButte` et `pointGB`) : 200 000 000 (S02),
//     2,5 M / 9 M (S03), NID / REINE barrés (S04), 10 KM³ puis 4 000 PYRAMIDES (S08), GRANDE-BRETAGNE (S09),
//     ≈ 4 000 ANS (S10), 2018 (S11).
// À partir de FIN_MARQUE.from le calque ne dessine RIEN. Fonction pure de f.

const L01 = ligne('L01');

/** Avance (images) du surlignage sur le minutage de voix.json (l'alignement ElevenLabs retarde d'environ 2 images). */
export const AVANCE_MOT = 2;

const [H1, H2, H3, H4] = TEXTES.hook;
/** Image où la voix dit « termites » (L01) : TERMITES saute, le hook et la pastille sursautent (la coupe en macro). */
export const IMAGE_TERMITES = Math.max(0, motDe('L01', 'termites') - AVANCE_MOT);
// L01 ne dit ni « 4 000 » ni « pyramides » : ces lignes sont posées d'emblée ; seul TERMITES (ligne clé, jaune) s'allume.
const HOOK: LigneHook[] = [
  { mots: [{ texte: H1 }], px: 15, rot: -2 },
  { mots: [{ texte: H2 }], px: 10.5, rot: 1 },
  { mots: [{ texte: H3 }], px: 6.5, plaque: true },
  { mots: [{ texte: H4, allume: IMAGE_TERMITES }], px: 12.5, rot: -1.5, cle: true },
];
/** Haut du bloc du hook. */
export const HOOK_HAUT = 290;
/** Le hook est effacé AVANT cette image (la coupe S01 → S02). */
export const HOOK_COUPE = SHOTS.S02.from;
export const HOOK_SORTIE = sortieHook(HOOK.length, HOOK_COUPE, L01.to);
export const HOOK_DERNIERE_IMAGE = derniereImageHook(HOOK.length, HOOK_SORTIE);
/** Largeur (px) de chaque ligne du hook (contrôle : toutes < 884). */
export const HOOK_LARGEURS = largeursHook(HOOK);
export const IMPACT_HOOK_DEFAUT = IMAGE_TERMITES;

/**
 * Découpage éditorial des sous-titres (un élément = un paquet ; « / » = second rang ; mots de voix.json dans l'ordre,
 * ponctuation comprise). « … », « : » et « , » en fin de rang sont effacés à l'affichage.
 */
export const DECOUPE: Record<string, string[]> = {
  L01: ['Ces milliers / de buttes', 'ne sont pas / des collines.', 'Ce sont / des tas', 'de déblais…', 'laissés / par des termites.'],
  L02: ['Nord-est / du Brésil.', 'Cachées / sous une forêt', 'sèche / et épineuse,', 'il y en a / environ', '200 / millions.'],
  L03: ['Chacune :', '2,5 mètres / de haut,', '9 mètres / de large.'],
  L04: ['Et pourtant,', "aucune / n'est un nid.", 'Pas de / chambre,', 'pas de / reine.', 'Juste / de la terre.'],
  L05: ["Alors / d'où vient", 'toute / cette terre ?', "D'en / dessous."],
  L06: ['Sous / la forêt,', 'les termites / creusent', 'un immense / réseau', 'de tunnels,', 'pour aller / chercher', 'les feuilles / mortes', "à l'abri."],
  L07: ['Chaque grain / de terre', 'creusé / doit bien', 'aller / quelque part.', 'Alors / ils le remontent…', "et / l'empilent.", 'Grain / par grain.'],
  L08: ['Additionnez / tous ces tas :', '10 km³ / de terre.', "L'équivalent / de 4 000", 'pyramides / de Gizeh.'],
  L09: ['Le tout,', 'sur une / surface', 'grande comme / la Grande-Bretagne.', 'Visible / depuis', "l'espace."],
  L10: ['Et ce / chantier', 'ne date pas / d\'hier :', 'les plus / vieilles buttes', 'ont près / de 4 000 ans.'],
  L11: ['Pourtant, / la science', "ne l'a / découvert", "qu'en 2018…", 'quand la forêt / a été défrichée', 'pour faire / des pâturages.'],
  L12: ['Et le chantier / n\'est pas fini :', 'sous / nos pieds,', 'les termites / creusent', 'toujours.'],
  L13: ['Le plus / grand ouvrage', 'jamais bâti / par un insecte…', 'est un tas / de gravats.'],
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
  /** S02 : le compteur apparaît une seconde avant « il y en a », défile, CLAQUE sur « millions » ; reste jusqu'à la coupe */
  c200m: { debut: motAt('L02', 10) - 30, fin: motDe('L02', 'millions') },
  /** S03 : verticale de « 2,5 » à « haut », horizontale de « 9 » à « large » ; elles restent jusqu'à la coupe */
  lignes: { debutV: motDe('L03', '2,5') - 2, finV: motDe('L03', 'haut') + 2, debutH: motDe('L03', '9') - 2, finH: motDe('L03', 'large') + 2 },
  /** S04 : NID tombe sur « nid » (impact = le mot), REINE sur « reine » ; barrées 4 images après leur impact */
  barrees: { nid: motDe('L04', 'nid') - ETIQUETTE_IMPACT, reine: motDe('L04', 'reine') - ETIQUETTE_IMPACT, fin: SHOTS.S04.to - 8 },
  /** S08 : « 10 KM³ » sur « 10 », le compteur sur « 4 » (000), CLAQUE sur « pyramides » */
  c4000: { debutKm: motDe('L08', '10') - 3, debut: motAt('L08', 10) - 4, fin: motDe('L08', 'pyramides') + 3, sortie: SHOTS.S08.to - 9 },
  /** S09 : l'étiquette jaillit sur « Grande-Bretagne » */
  gb: { debut: motDe('L09', 'Grande-Bretagne') - ETIQUETTE_IMPACT, fin: SHOTS.S09.to - 8 },
  /** S10 : le tampon claque sur « 4 » (000 ans) */
  ans: { debut: motAt('L10', 14) - TAMPON_CLAQUE, fin: SHOTS.S10.to - 8 },
  /** S11 : le tampon claque sur « 2018 » */
  annee: { debut: Math.max(SHOTS.S11.from, motDe('L11', '2018') - TAMPON_CLAQUE), fin: SHOTS.S11.to - 8 },
} as const;
export { POSITIONS_DEFAUT };

/** Repositionnement des lignes de S03 (px écran ; chaque champ peut changer à chaque image). */
export type PositionsLignesButte = {
  vertical?: { bas: { x: number; y: number }; haut: { x: number; y: number } };
  horizontal?: { gauche: { x: number; y: number }; droite: { x: number; y: number }; etiquette?: { x: number; y: number } };
  cote?: 'gauche' | 'droite';
};

const CalquesFixes: React.FC<{ f: number; lignesButte?: (f: number) => PositionsLignesButte; pointGB?: (f: number) => { x: number; y: number } }> = ({ f, lignesButte, pointGB }) => {
  const C = CALQUES_GLOBAUX;
  const dans = (id: keyof typeof SHOTS) => f >= SHOTS[id].from && f < SHOTS[id].to;
  if (dans('S02')) return <Compteur200M f={f} {...C.c200m} />;
  if (dans('S03')) return <LignesButte f={f} {...C.lignes} {...(lignesButte ? lignesButte(f) : {})} />;
  if (dans('S04')) return <EtiquettesBarrees f={f} debutNid={C.barrees.nid} debutReine={C.barrees.reine} fin={C.barrees.fin} />;
  if (dans('S08')) return <Compteur4000 f={f} {...C.c4000} />;
  if (dans('S09')) return <EtiquetteGB f={f} {...C.gb} point={pointGB ? pointGB(f) : POSITIONS_DEFAUT.gb} />;
  if (dans('S10')) return <TamponAns f={f} {...C.ans} />;
  if (dans('S11')) return <TamponAnnee f={f} {...C.annee} />;
  return null;
};

export type HabillageProps = {
  /** image GLOBALE de la vidéo (0 … DURATION − 1) */
  f: number;
  /** image du choc de S01 (défaut IMPACT_HOOK_DEFAUT : « termites ») : le hook et la pastille sursautent */
  impact?: number;
  /** false = ne pas dessiner le filigrane (défaut true : l'assemblage n'a RIEN à poser) */
  filigrane?: boolean;
  /** intervalles [de, à] (images globales) où un visage traverse la zone du filigrane : il s'éclipse */
  eclipses?: [number, number][];
  /** false = sans les sous-titres (défaut true) */
  sousTitres?: boolean;
  /** false = sans les calques fixes ; défaut true */
  calques?: boolean;
  /** S03 : positions des lignes de mesure à l'image f (défaut POSITIONS_DEFAUT.vertical / horizontal) */
  lignesButte?: (f: number) => PositionsLignesButte;
  /** S09 : bout de la pointe de « GRANDE-BRETAGNE » à l'image f (défaut POSITIONS_DEFAUT.gb) */
  pointGB?: (f: number) => { x: number; y: number };
};

const SANS_ECLIPSE: [number, number][] = [];

export const Habillage: React.FC<HabillageProps> = ({ f, impact = IMPACT_HOOK_DEFAUT, filigrane = true, eclipses = SANS_ECLIPSE, sousTitres = true, calques = true, lignesButte, pointGB }) => {
  if (f >= HABILLAGE_FIN) return null;
  return (
    <AbsoluteFill style={{ pointerEvents: 'none', width: W, height: H }}>
      {calques ? <CalquesFixes f={f} lignesButte={lignesButte} pointGB={pointGB} /> : null}
      {sousTitres ? <SousTitres f={f} /> : null}
      <HookKaraoke f={f} lignes={HOOK} sortie={HOOK_SORTIE} coupe={HOOK_COUPE} impact={impact} haut={HOOK_HAUT} />
      <PastilleSerie f={f} {...SERIE_ANIMAUX} impact={impact} range={PASTILLE_RANGE} />
      {filigrane ? <Filigrane f={f} visible={visibiliteFiligrane(f, FILIGRANE_DEBUT, HABILLAGE_FIN, eclipses)} /> : null}
    </AbsoluteFill>
  );
};

// Les noms imposés par le contrat sont aussi réexportés d'ici.
export { Compteur200M, Compteur4000, EtiquetteGB, EtiquettesBarrees, LignesButte, SERIE_ANIMAUX, TamponAnnee, TamponAns, TEXTES } from './habillage/index';
export type { Compteur4000Props, CompteurIconeProps, EtiquetteGBProps, EtiquettesBarreesProps, LignesButteProps, TamponAnneeProps, TamponProps } from './habillage/index';
