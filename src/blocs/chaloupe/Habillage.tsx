import React from 'react';
import { AbsoluteFill } from 'remotion';
import { FIN_MARQUE, FPS, H, SHOTS, VOIX, W, ligne, motAt, motDe } from './timing';
import { Filigrane, visibiliteFiligrane } from '../marque';
import {
  CX_UTILE,
  Compteur14,
  CompteurPersonnes,
  ETIQUETTE_IMPACT,
  Etiquette6Mois,
  EtiquettesVerdict,
  HookKaraoke,
  PastilleSerie,
  SERIE_HISTOIRES_VRAIES,
  TAMPON_CLAQUE,
  TEXTES,
  TamponAnnee,
  creerRenduSousTitres,
  creerSousTitres,
  derniereImageHook,
  largeursHook,
  sortieHook,
} from './habillage/index';
import type { LigneHook } from './habillage/index';

// Calque 2D GLOBAL de la vidéo « la chaloupe du William Brown » (série HISTOIRES VRAIES), posé par l'assemblage
// par-dessus les chapitres. Ton sobre et grave (aucun effet festif) :
//  1) le HOOK pendant S01 : « TROP DE MONDE » (mot-clé jaune, s'allume mot à mot sur la voix) / « DANS LA » (petite
//     plaque) / « CHALOUPE » (s'allume sur « chaloupe »), complet et lisible dès l'image 0 (y ≈ 300-700) ;
//  2) la pastille « HISTOIRES VRAIES » (SERIE_HISTOIRES_VRAIES de la vidéo 7) en haut à gauche ;
//  3) les sous-titres mot par mot de L01 à L13 ;
//  4) le filigrane à partir de S02 ;
//  5) les calques FIXES de chaque plan (les chapitres NE les posent PAS) : tampon 1841 (S02), 41 PERSONNES (S03),
//     14 PASSAGERS (S08), tampon 1842 (S11), 6 MOIS (S12), HÉROS ? / MEURTRIER ? (S13).
// À partir de FIN_MARQUE.from le calque ne dessine RIEN. Fonction pure de f.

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
// L01 dit « Il y a trop de monde dans cette chaloupe » : TROP / DE / MONDE s'allument sur leurs mots, CHALOUPE sur
// « chaloupe » ; « DANS LA » (la voix dit « dans cette ») reste posé sobrement sur sa plaque.
const HOOK: LigneHook[] = [
  { mots: H1.split(' ').map((texte) => ({ texte, allume: dit(texte.toLowerCase()) })), px: 10.5, rot: -2, cle: true },
  { mots: [{ texte: H2 }], px: 7, plaque: true },
  { mots: [{ texte: H3, allume: dit('chaloupe') }], px: 10, rot: 1.5 },
];
/** Haut du bloc du hook. */
export const HOOK_HAUT = 300;
/** Le hook est effacé AVANT cette image (la coupe S01 → S02). */
export const HOOK_COUPE = SHOTS.S02.from;
export const HOOK_SORTIE = sortieHook(HOOK.length, HOOK_COUPE, L01.to);
export const HOOK_DERNIERE_IMAGE = derniereImageHook(HOOK.length, HOOK_SORTIE);
/** Largeur (px) de chaque ligne du hook (contrôle : toutes < 884). */
export const HOOK_LARGEURS = largeursHook(HOOK);
export const HOOK_ALLUMAGES = HOOK.flatMap((l) => l.mots).filter((m) => m.allume !== undefined).map((m) => ({ texte: m.texte, image: m.allume as number }));
/** Choc de S01 qui fait sursauter le hook et la pastille : « monde » ; C1 peut imposer le sien (la vague qui passe). */
export const IMPACT_HOOK_DEFAUT = dit('monde');

/**
 * Découpage éditorial des sous-titres (un élément = un paquet ; « / » = second rang ; mots de voix.json dans l'ordre,
 * ponctuation comprise). « … », « : » et « , » en fin de rang sont effacés à l'affichage.
 */
export const DECOUPE: Record<string, string[]> = {
  L01: ['Il y a / trop de monde', 'dans cette / chaloupe.', "Et quelqu'un / va devoir", 'passer / par-dessus bord.'],
  L02: ['Avril 1841.', 'Le William / Brown', 'emmène / des émigrants', "vers l'Amérique…", 'et percute / un iceberg.'],
  L03: ['Le capitaine / file', 'dans un / petit canot.', 'Quarante et une / personnes', "s'entassent / dans la chaloupe."],
  L04: ['La mer / grossit.', "La chaloupe / prend l'eau.", 'On écope / avec les mains,', 'avec / les chapeaux.'],
  L05: ['Alors / le second', 'donne / un ordre :', 'alléger / la chaloupe.', "Les hommes / d'abord."],
  L06: ['Un marin,', 'Alexander / Holmes,', 'obéit.', 'Un par un,', 'il pousse / des passagers', "dans l'eau / glacée."],
  L07: ["L'un d'eux,", 'Frank, / supplie :', "juste jusqu'au / matin.", 'Ses deux sœurs / le suivent', 'dans la mer.'],
  L08: ['Au moins / 14 passagers', 'passent ainsi', 'par-dessus / bord.'],
  L09: ['Et au / petit matin…', 'un navire / apparaît', "à l'horizon.", 'Tous ceux / qui restent', 'sont sauvés.'],
  L10: ['Quelques heures / de plus…', 'et personne', "n'aurait eu / à sauter."],
  L11: ['À Philadelphie,', 'les rescapés / réclament justice.', 'Holmes / est le seul', "marin / qu'on retrouve.", 'Le seul jugé.'],
  L12: ['Verdict :', '6 mois / de prison.', 'Le juge / ajoute', "qu'il aurait / fallu…", 'tirer au sort.'],
  L13: ['Alors,', 'Alexander / Holmes :', 'il a sauvé / la chaloupe…', "ou c'est / un meurtrier ?"],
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

/** Minutage des calques FIXES posés ici (images globales, tout vient de motDe/SHOTS). */
export const CALQUES_GLOBAUX = {
  /** S02 : tampon « 1841 » qui claque sur le mot, sort avant la coupe */
  t1841: { debut: Math.max(SHOTS.S02.from, motDe('L02', '1841') - TAMPON_CLAQUE), fin: SHOTS.S02.to - 8 },
  /** S03 : « 41 PERSONNES » apparaît sur « Quarante », atteint 41 sur « personnes », sort avant la coupe */
  p41: { debut: Math.max(SHOTS.S03.from + 2, motDe('L03', 'Quarante') - 4), fin: motDe('L03', 'personnes') + 2, sortie: SHOTS.S03.to - 8 },
  /** S08 : « 14 PASSAGERS » posé sur « 14 » (fondu lent), jusqu'à la coupe */
  p14: { debut: motDe('L08', '14') - 4, sortie: SHOTS.S08.to - 8 },
  /** S11 : tampon « 1842 » qui claque sur « Philadelphie », sort avant la coupe */
  t1842: { debut: Math.max(SHOTS.S11.from, motDe('L11', 'Philadelphie') - TAMPON_CLAQUE), fin: SHOTS.S11.to - 8 },
  /** S12 : tampon « 6 MOIS » qui claque sur « mois » (avec le marteau), sort avant « fallu » (place à l'insert du tirage) */
  mois6: { debut: motDe('L12', 'mois') - TAMPON_CLAQUE, fin: motDe('L12', 'fallu') - 8 },
  /** S13 : « HÉROS ? » sur « sauvé », « MEURTRIER ? » sur « meurtrier » ; elles restent jusqu'à la fin du plan */
  verdict: { heros: motDe('L13', 'sauvé') - ETIQUETTE_IMPACT, meurtrier: motDe('L13', 'meurtrier') - ETIQUETTE_IMPACT },
} as const;
/** Centres (px écran) des calques fixes : tous dans le haut de l'image (y ≈ 280-800), la 3D garde le centre et le bas. */
export const POSITIONS_CALQUES = {
  t1841: { x: CX_UTILE, y: 470 },
  p41: { x: CX_UTILE, y: 480 },
  p14: { x: CX_UTILE, y: 460 },
  t1842: { x: CX_UTILE, y: 470 },
  mois6: { x: CX_UTILE, y: 450 },
  /** milieu du BAS de chaque étiquette */
  heros: { x: 330, y: 560 },
  meurtrier: { x: 610, y: 780 },
} as const;

/** Les calques fixes (voir CALQUES_GLOBAUX), chacun borné à SON plan. */
const CalquesFixes: React.FC<{ f: number }> = ({ f }) => {
  const C = CALQUES_GLOBAUX;
  const P = POSITIONS_CALQUES;
  const dans = (id: keyof typeof SHOTS) => f >= SHOTS[id].from && f < SHOTS[id].to;
  if (dans('S02')) return <TamponAnnee f={f} debut={C.t1841.debut} fin={C.t1841.fin} x={P.t1841.x} y={P.t1841.y} px={13} />;
  if (dans('S03')) return <CompteurPersonnes f={f} debut={C.p41.debut} fin={C.p41.fin} sortie={C.p41.sortie} x={P.p41.x} y={P.p41.y} />;
  if (dans('S08')) return <Compteur14 f={f} debut={C.p14.debut} sortie={C.p14.sortie} x={P.p14.x} y={P.p14.y} />;
  if (dans('S11')) return <TamponAnnee f={f} debut={C.t1842.debut} fin={C.t1842.fin} texte={TEXTES.annees.S11} x={P.t1842.x} y={P.t1842.y} px={13} />;
  if (dans('S12')) return <Etiquette6Mois f={f} debut={C.mois6.debut} fin={C.mois6.fin} x={P.mois6.x} y={P.mois6.y} />;
  if (dans('S13')) return <EtiquettesVerdict f={f} debutHeros={C.verdict.heros} debutMeurtrier={C.verdict.meurtrier} heros={P.heros} meurtrier={P.meurtrier} />;
  return null;
};

export type HabillageProps = {
  /** image GLOBALE de la vidéo (0 … DURATION − 1) */
  f: number;
  /** image du choc de S01 (défaut IMPACT_HOOK_DEFAUT : « monde ») : le hook et la pastille sursautent */
  impact?: number;
  /** false = ne pas dessiner le filigrane (défaut true : l'assemblage n'a RIEN à poser) */
  filigrane?: boolean;
  /** intervalles [de, à] (images globales) où un visage traverse la zone du filigrane : il s'éclipse */
  eclipses?: [number, number][];
  /** false = sans les sous-titres (défaut true) */
  sousTitres?: boolean;
  /** false = sans les calques fixes (1841, 41, 14, 1842, 6 MOIS, HÉROS ? / MEURTRIER ?) ; défaut true */
  calques?: boolean;
};

const SANS_ECLIPSE: [number, number][] = [];

export const Habillage: React.FC<HabillageProps> = ({ f, impact = IMPACT_HOOK_DEFAUT, filigrane = true, eclipses = SANS_ECLIPSE, sousTitres = true, calques = true }) => {
  if (f >= HABILLAGE_FIN) return null;
  return (
    <AbsoluteFill style={{ pointerEvents: 'none', width: W, height: H }}>
      {calques ? <CalquesFixes f={f} /> : null}
      {sousTitres ? <SousTitres f={f} /> : null}
      <HookKaraoke f={f} lignes={HOOK} sortie={HOOK_SORTIE} coupe={HOOK_COUPE} impact={impact} haut={HOOK_HAUT} />
      <PastilleSerie f={f} {...SERIE_HISTOIRES_VRAIES} impact={impact} range={PASTILLE_RANGE} />
      {filigrane ? <Filigrane f={f} visible={visibiliteFiligrane(f, FILIGRANE_DEBUT, HABILLAGE_FIN, eclipses)} /> : null}
    </AbsoluteFill>
  );
};

// Les noms imposés par le contrat sont aussi réexportés d'ici.
export { Compteur14, CompteurPersonnes, Etiquette6Mois, EtiquettesVerdict, SERIE_HISTOIRES_VRAIES, TamponAnnee, TEXTES } from './habillage/index';
export type { Compteur14Props, CompteurPersonnesProps, Etiquette6MoisProps, EtiquettesVerdictProps, TamponAnneeProps } from './habillage/index';
