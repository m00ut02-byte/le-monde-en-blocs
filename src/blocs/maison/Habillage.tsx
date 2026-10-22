import React from 'react';
import { AbsoluteFill } from 'remotion';
import { FIN_MARQUE, FPS, H, SHOTS, VOIX, W, ligne, motDe } from './timing';
import { Filigrane, visibiliteFiligrane } from '../marque';
import {
  CompteurLitres,
  EtiquetteGel,
  EtiquetteTiers,
  EtiquetteVMC,
  HookMaison,
  MedaillonSucre,
  POSITIONS_DEFAUT,
  PastilleSerie,
  SERIE_CHANTIERS,
  TEXTES,
  creerRenduSousTitresTermites,
  creerSousTitres,
  derniereImageHook,
  hauteurHookMaison,
  largeursHookMaison,
  sortieHook,
} from './habillage/index';
import type { LigneHookMaison, PointEcran } from './habillage/index';

// Calque 2D GLOBAL de la vidéo « comment quatre murs deviennent une maison » (série CHANTIERS), posé par l'assemblage
// par-dessus les chapitres (méthode de src/blocs/gibraltar/Habillage.tsx) :
//  1) le HOOK pendant S01 : « 4 MURS → » / « UNE » / « MAISON » (mot-clé jaune géant, il claque sur « maison »),
//     complet et lisible dès l'image 0 (y ≈ 290-700), effacé avant la coupe S01 → S02 ;
//  2) la pastille « CHANTIERS » (SERIE_CHANTIERS de la vidéo 5) en haut à gauche ;
//  3) les sous-titres mot par mot de L01 à L15 ;
//  4) le filigrane à partir de S02 ;
//  5) les calques FIXES de chaque plan (les chapitres NE les posent PAS ; l'assemblage peut REPOSITIONNER la ligne du
//     gel par la prop `ligneGel`) : LIMITE DU GEL (S03), médaillon du sucre (S04), ≈ 1/3 (S10), 10 L / JOUR (S12), VMC (S14).
// À partir de FIN_MARQUE.from le calque ne dessine RIEN. Fonction pure de f.

const L01 = ligne('L01');

/** Avance (images) du surlignage sur le minutage de voix.json (l'alignement ElevenLabs retarde d'environ 2 images). */
export const AVANCE_MOT = 2;
const dit = (fragment: string) => Math.max(0, motDe('L01', fragment) - AVANCE_MOT);

/** Image où la voix dit « maison » (L01) : MAISON claque. */
export const IMAGE_MAISON = dit('maison');
const [H1, H2, H3] = TEXTES.hook;
const HOOK: LigneHookMaison[] = [
  { mots: [{ texte: H1[0], allume: dit('4') }, { texte: H1[1], allume: dit('murs') }, { texte: H1[2], allume: Math.max(0, motDe('L01', 'tu', 1) - AVANCE_MOT) }], px: 14, rot: -2 },
  { mots: [{ texte: H2[0], allume: Math.max(0, motDe('L01', 'une') - AVANCE_MOT) }], px: 10, rot: 1 },
  { mots: [{ texte: H3[0], allume: IMAGE_MAISON, cle: true }], px: 20, rot: 1.5 },
];
/** Haut du bloc du hook. */
export const HOOK_HAUT = 290;
/** Le hook est effacé AVANT cette image (la coupe S01 → S02). */
export const HOOK_COUPE = SHOTS.S02.from;
export const HOOK_SORTIE = sortieHook(HOOK.length, HOOK_COUPE, L01.to);
export const HOOK_DERNIERE_IMAGE = derniereImageHook(HOOK.length, HOOK_SORTIE);
/** Largeur (px) de chaque ligne du hook (contrôle : toutes < 884) et hauteur du bloc. */
export const HOOK_LARGEURS = largeursHookMaison(HOOK);
export const HOOK_HAUTEUR = hauteurHookMaison(HOOK);
/** Images où chaque mot du hook s'allume. */
export const HOOK_ALLUMAGES = HOOK.flatMap((l) => l.mots).map((m) => ({ texte: m.texte, image: m.allume }));
/** Choc de S01 par défaut : les murs se posent « sur ton terrain » (le hook et la pastille sursautent). */
export const IMPACT_HOOK_DEFAUT = motDe('L01', 'terrain');

/**
 * Découpage éditorial des sous-titres (un élément = un paquet ; « / » = second rang ; mots de voix.json dans l'ordre,
 * ponctuation comprise). La voix est rapide (≈ 21 caractères/s) : paquets de 2 à 6 mots, aucun sous 0,5 s.
 */
export const DECOUPE: Record<string, string[]> = {
  L01: ['Si tu poses / 4 murs', 'de briques / sur ton terrain,', 'tu as / une maison.'],
  L02: ["Mais / l'hiver,", "l'eau du sol / gèle,", 'gonfle,', 'et soulève / un coin :', 'le mur / se fend.'],
  L03: ['Alors tu / creuses', 'sous / les murs,', 'plus bas / que le gel,', 'et tu coules / du béton :', 'les / fondations.'],
  L04: ["Mais l'eau / du sol", 'grimpe dans / les briques', 'comme dans / un sucre,', 'et le bas / des murs moisit.'],
  L05: ['Alors tu / glisses', 'une bande / étanche', 'entre le béton / et les briques.'],
  L06: ['Tu poses / un toit plat.', "Mais l'eau / y stagne,", "s'infiltre,", 'et il pleut / dans ton salon.'],
  L07: ['Alors tu / penches le toit', 'et tu le / couvres de tuiles', 'qui se / chevauchent.'],
  L08: ["Mais toute / l'eau tombe", 'au pied / des murs', 'et détrempe / tes fondations.'],
  L09: ['Alors tu ajoutes / une gouttière,', "et un tuyau / qui l'emmène", 'loin / de la maison.'],
  L10: ["L'hiver,", 'tu allumes / un poêle,', "mais l'air / chaud monte", "et près / d'un tiers", 'de la chaleur / file par le toit.'],
  L11: ['Alors tu / tapisses', 'le grenier / de laine.', 'Sur un toit / bien isolé,', 'la neige ne fond / presque plus.'],
  L12: ["Mais / l'humidité", 'reste coincée / dedans :', "rien qu'en / respirant", 'et en se / douchant,', 'une famille / en rejette', '10 litres / par jour.'],
  L13: ['Elle se colle / aux vitres froides,', 'et des taches / noires', 'envahissent / les coins.'],
  L14: ['Alors tu / installes', 'une / ventilation', "qui aspire / l'air humide", 'jour / et nuit.', "C'est une / VMC."],
  L15: ['Ajoute / une porte,', 'des volets / et un paillasson.', 'Félicitations,', 'tu as construit / une maison.'],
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

/** Minutage des calques FIXES posés ici (images globales, tout vient de motDe/SHOTS). */
export const CALQUES_GLOBAUX = {
  /** S03 : le pointillé se déroule de « plus » − 2 à « gel » − 2, où « LIMITE DU GEL » se pose ; sort S03.to − 7 */
  gel: { debut: motDe('L03', 'plus') - 2, etiquette: motDe('L03', 'gel') - 2, sortie: SHOTS.S03.to - 7 },
  /** S04 : le médaillon arrive sur « comme » − 3, le sucre plonge sur « sucre » − 2, brun jusqu'en haut sur « moisit » ; sort S04.to − 7 */
  sucre: { debut: motDe('L04', 'comme') - 3, trempe: motDe('L04', 'sucre') - 2, fin: motDe('L04', 'moisit'), sortie: SHOTS.S04.to - 7 },
  /** S10 : « ≈ 1/3 » arrive sur « tiers » − 5 et claque sur « tiers » ; sort S10.to − 7 */
  tiers: { debut: motDe('L10', 'tiers') - 5, sortie: SHOTS.S10.to - 7 },
  /** S12 : la goutte arrive sur « respirant » − 4, le nombre défile jusqu'à 10 sur « 10 », CLAQUE sur « litres » ; sort S12.to − 7 */
  litres: { debut: motDe('L12', 'respirant') - 4, dix: motDe('L12', '10'), fin: motDe('L12', 'litres'), sortie: SHOTS.S12.to - 7 },
  /** S14 : la plaque arrive sur « VMC » − 4 et claque sur « VMC » ; reste jusqu'à la coupe (le plan finit 0,7 s après le mot) */
  vmc: { debut: motDe('L14', 'VMC') - 4, claque: motDe('L14', 'VMC') },
} as const;
export { POSITIONS_DEFAUT };

/** Repositionnement de la ligne du gel (px écran ; peut changer à chaque image). */
export type PositionsGel = {
  /** tracé du pointillé, du début au BOUT (≥ 2 points) : l'étiquette se pose au bout */
  points: PointEcran[];
  /** milieu du BAS de l'étiquette (défaut : au-dessus du bout) */
  position?: PointEcran;
  /** false = pas de pointillé 2D (celui de la 3D suffit) */
  trait?: boolean;
};

const CalquesFixes: React.FC<{ f: number; ligneGel?: (f: number) => PositionsGel }> = ({ f, ligneGel }) => {
  const C = CALQUES_GLOBAUX;
  const dans = (id: keyof typeof SHOTS) => f >= SHOTS[id].from && f < SHOTS[id].to;
  if (dans('S03')) return <EtiquetteGel f={f} {...C.gel} {...(ligneGel ? ligneGel(f) : {})} />;
  if (dans('S04')) return <MedaillonSucre f={f} {...C.sucre} />;
  if (dans('S10')) return <EtiquetteTiers f={f} {...C.tiers} />;
  if (dans('S12')) return <CompteurLitres f={f} {...C.litres} />;
  if (dans('S14')) return <EtiquetteVMC f={f} {...C.vmc} />;
  return null;
};

export type HabillageProps = {
  /** image GLOBALE de la vidéo (0 … DURATION − 1) */
  f: number;
  /** image du choc de S01 (défaut IMPACT_HOOK_DEFAUT : « terrain ») : le hook et la pastille sursautent */
  impact?: number;
  /** false = ne pas dessiner le filigrane (défaut true : l'assemblage n'a RIEN à poser) */
  filigrane?: boolean;
  /** intervalles [de, à] (images globales) où un visage traverse la zone du filigrane : il s'éclipse */
  eclipses?: [number, number][];
  /** false = sans les sous-titres (défaut true) */
  sousTitres?: boolean;
  /** false = sans les calques fixes ; défaut true */
  calques?: boolean;
  /** S03 : tracé du pointillé du gel à l'image f (défaut POSITIONS_DEFAUT.gel, pointillé 2D compris) */
  ligneGel?: (f: number) => PositionsGel;
};

const SANS_ECLIPSE: [number, number][] = [];

export const Habillage: React.FC<HabillageProps> = ({ f, impact = IMPACT_HOOK_DEFAUT, filigrane = true, eclipses = SANS_ECLIPSE, sousTitres = true, calques = true, ligneGel }) => {
  if (f >= HABILLAGE_FIN) return null;
  return (
    <AbsoluteFill style={{ pointerEvents: 'none', width: W, height: H }}>
      {calques ? <CalquesFixes f={f} ligneGel={ligneGel} /> : null}
      {sousTitres ? <SousTitres f={f} /> : null}
      <HookMaison f={f} lignes={HOOK} sortie={HOOK_SORTIE} coupe={HOOK_COUPE} impact={impact} haut={HOOK_HAUT} />
      <PastilleSerie f={f} {...SERIE_CHANTIERS} impact={impact} range={PASTILLE_RANGE} />
      {filigrane ? <Filigrane f={f} visible={visibiliteFiligrane(f, FILIGRANE_DEBUT, HABILLAGE_FIN, eclipses)} /> : null}
    </AbsoluteFill>
  );
};

// Les noms imposés par le contrat sont aussi réexportés d'ici.
export { CompteurLitres, EtiquetteGel, EtiquetteTiers, EtiquetteVMC, MedaillonSucre, SERIE_CHANTIERS, TEXTES } from './habillage/index';
export type { CompteurLitresProps, EtiquetteGelProps, EtiquetteTiersProps, EtiquetteVMCProps, MedaillonSucreProps } from './habillage/index';
