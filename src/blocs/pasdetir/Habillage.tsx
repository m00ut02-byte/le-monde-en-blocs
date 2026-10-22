import React from 'react';
import { AbsoluteFill } from 'remotion';
import { FIN_MARQUE, FPS, H, SHOTS, VOIX, W, ligne, motDe } from './timing';
import type { ShotId } from './timing';
import { Filigrane, visibiliteFiligrane } from '../marque';
import {
  EtiquetteChiffre,
  EtiquetteNom,
  HookMaison,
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
import type { ChiffrePasDeTir, LigneHookMaison, NomPasDeTir, PositionNom } from './habillage/index';

// Calque 2D GLOBAL de la vidéo « comment une dalle de béton devient un pas de tir » (série CHANTIERS), posé par l'assemblage
// par-dessus les chapitres (modèle : src/blocs/gratteciel/Habillage.tsx) :
//  1) le HOOK pendant S01 : « UNE DALLE → » / « UN » / « PAS DE TIR » (mot-clé jaune géant, il claque sur « tir »),
//     complet et lisible dès l'image 0, effacé avant la coupe S01 → S02 ;
//  2) la pastille « CHANTIERS » ; 3) les sous-titres L01-L12 ; 4) le filigrane à partir de S02 ;
//  5) les calques FIXES (les chapitres NE les posent PAS) : DÉFLECTEUR (S03), 1 000 000 L (S05), TOUR OMBILICALE (S06),
//     BRAS DE MAINTIEN (S08), 1,6 KM/H (S10), +460 M/S (S12), positions pilotables par les props `position…`.
// À partir de FIN_MARQUE.from le calque ne dessine RIEN. Fonction pure de f.

const L01 = ligne('L01');

/** Avance (images) du surlignage sur le minutage de voix.json. */
export const AVANCE_MOT = 2;
const dit = (fragment: string, occ = 0) => Math.max(0, motDe('L01', fragment, occ) - AVANCE_MOT);

/** Image où la voix dit « tir » (L01) : PAS DE TIR claque. */
export const IMAGE_PAS_DE_TIR = motDe('L01', 'tir');
const [H1, H2, H3] = TEXTES.hook;
const HOOK: LigneHookMaison[] = [
  { mots: [{ texte: H1[0], allume: dit('une') }, { texte: H1[1], allume: dit('dalle') }, { texte: H1[2], allume: dit('tu', 1) }], px: 13, rot: -2 },
  // « un » : la 2e occurrence (la 1re est « une »)
  { mots: [{ texte: H2[0], allume: dit('un', 1) }], px: 10, rot: 1 },
  { mots: [{ texte: H3[0], allume: IMAGE_PAS_DE_TIR, cle: true }], px: 15, rot: 1.5 },
];
export const HOOK_HAUT = 290;
/** Le hook est effacé AVANT cette image (la coupe S01 → S02). */
export const HOOK_COUPE = SHOTS.S02.from;
export const HOOK_SORTIE = sortieHook(HOOK.length, HOOK_COUPE, L01.to);
export const HOOK_DERNIERE_IMAGE = derniereImageHook(HOOK.length, HOOK_SORTIE);
/** Largeur (px) de chaque ligne du hook (contrôle : toutes < 884) et hauteur du bloc. */
export const HOOK_LARGEURS = largeursHookMaison(HOOK);
export const HOOK_HAUTEUR = hauteurHookMaison(HOOK);
export const HOOK_ALLUMAGES = HOOK.flatMap((l) => l.mots).map((m) => ({ texte: m.texte, image: m.allume }));
/** Choc de S01 par défaut : la fusée se pose (« poses ») : le hook et la pastille sursautent. */
export const IMPACT_HOOK_DEFAUT = motDe('L01', 'poses');

/** Découpage des sous-titres (un élément = un paquet ; « / » = second rang). Débit vif : paquets de 1 à 6 mots. */
export const DECOUPE: Record<string, string[]> = {
  L01: ['Si tu poses / ta fusée', 'sur une dalle / de béton,', 'tu as / un pas de tir.'],
  L02: ['Mais au décollage,', 'la flamme / pulvérise le béton,', 'et les morceaux / mitraillent la fusée.'],
  L03: ['Alors tu creuses / une tranchée', 'sous la fusée,', 'avec un déflecteur', 'qui envoie la flamme / sur le côté.'],
  L04: ['Mais le bruit / est si fort', 'que ses vibrations', 'peuvent casser / la fusée.'],
  L05: ['Alors tu inondes / le pas de tir :', "plus d'un million / de litres d'eau", 'en quelques / secondes.', 'Le gros nuage / blanc,', "c'est de la vapeur,", 'pas de la fumée.'],
  L06: ['Mais il faut remplir / les réservoirs', "jusqu'à la dernière / minute.", 'Alors tu montes / une tour à côté,', 'avec des bras / qui la ravitaillent.'],
  L07: ['Mais une fusée,', "c'est une grande / tige de métal :", 'la foudre / adore.', "Alors tu l'entoures / de paratonnerres."],
  L08: ['Mais si un moteur / démarre mal,', 'la fusée part / de travers.', 'Alors tu la retiens / avec des pinces,', 'qui ne la lâchent', 'que quand tout / pousse à fond.'],
  L09: ["Mais l'hydrogène / qui s'échappe", 'peut exploser / sous la fusée.', 'Alors tu allumes', 'des cierges / magiques géants', 'qui le brûlent / avant le départ.'],
  L10: ['Mais comment amener / une fusée', 'de plusieurs milliers / de tonnes', 'jusque-là ?', 'Avec un engin / à chenilles', "qui roule / moins vite qu'un piéton."],
  L11: ['Mais sous / un tel poids,', "le goudron / s'écraserait.", 'Alors la route / est faite', 'de cailloux / de rivière,', 'qui encaissent / le poids.'],
  L12: ['Et tu construis / tout ça', "au bord / de l'océan,", "près de l'équateur :", 'la Terre / qui tourne', 'donne un élan gratuit / à ta fusée.', 'Félicitations,', 'tu as construit / un pas de tir.'],
};
const SOUS = creerSousTitres({ fps: FPS, voix: VOIX, plans: Object.values(SHOTS), fin: FIN_MARQUE.from }, { decoupe: DECOUPE });
const SousTitres = creerRenduSousTitresTermites(SOUS, { fin: FIN_MARQUE.from });
export const PAQUETS = SOUS.PAQUETS;
export const DECOUPE_SUIVIE = SOUS.DECOUPE_SUIVIE;
export const SOUS_Y = SOUS.Y;

export const FILIGRANE_DEBUT = SHOTS.S02.from;
export const HABILLAGE_FIN = FIN_MARQUE.from;
export const PASTILLE_RANGE = SHOTS.S02.from + 12;

/** Sortie 7 images avant la coupe s'il reste ≥ 20 images après le claque, sinon la plaque reste jusqu'à la coupe. */
const sortieSi = (claque: number, finPlan: number) => (finPlan - 7 - claque >= 20 ? finPlan - 7 : undefined);
const fixe = (claque: number, plan: ShotId, sortie?: number) => ({ debut: claque - 4, claque, sortie: sortie ?? sortieSi(claque, SHOTS[plan].to) });

/** Minutage des calques FIXES posés ici (images globales, tout vient de motDe/SHOTS). */
export const CALQUES_GLOBAUX = {
  /** S03 : « DÉFLECTEUR » claque sur « déflecteur », reste jusqu'à 7 images avant la coupe */
  deflecteur: fixe(motDe('L03', 'déflecteur'), 'S03'),
  /** S05 : « 1 000 000 L » claque sur « million », sort quand la voix passe au nuage (« nuage » − 4) */
  million: fixe(motDe('L05', 'million'), 'S05', motDe('L05', 'nuage') - 4),
  /** S06 : « TOUR OMBILICALE » claque sur « tour » */
  tour: fixe(motDe('L06', 'tour'), 'S06'),
  /** S08 : « BRAS DE MAINTIEN » claque sur « pinces » */
  pinces: fixe(motDe('L08', 'pinces'), 'S08'),
  /** S10 : « 1,6 KM/H » claque sur « piéton » */
  vitesse: fixe(motDe('L10', 'piéton'), 'S10'),
  /** S12 : « +460 M/S » claque sur « élan », sort avant le retour au pas de tir (« Félicitations » − 6) */
  elan: fixe(motDe('L12', 'élan'), 'S12', motDe('L12', 'félicitations') - 6),
} as const;
export { POSITIONS_DEFAUT };

type FnPos = (f: number) => PositionNom;
const NOMS: [ShotId, NomPasDeTir][] = [['S03', 'deflecteur'], ['S06', 'tour'], ['S08', 'pinces']];
const CHIFFRES: [ShotId, ChiffrePasDeTir][] = [['S05', 'million'], ['S10', 'vitesse'], ['S12', 'elan']];

const CalquesFixes: React.FC<{ f: number; pos: Partial<Record<NomPasDeTir | ChiffrePasDeTir, FnPos>> }> = ({ f, pos }) => {
  const C = CALQUES_GLOBAUX;
  const dans = (id: ShotId) => f >= SHOTS[id].from && f < SHOTS[id].to;
  const out: React.ReactNode[] = [];
  for (const [plan, nom] of NOMS) if (dans(plan)) out.push(<EtiquetteNom key={nom} f={f} nom={nom} {...C[nom]} {...(pos[nom] ? pos[nom]!(f) : {})} />);
  for (const [plan, ch] of CHIFFRES) if (dans(plan)) out.push(<EtiquetteChiffre key={ch} f={f} chiffre={ch} {...C[ch]} {...(pos[ch] ? pos[ch]!(f) : {})} />);
  return <>{out}</>;
};

export type HabillageProps = {
  /** image GLOBALE de la vidéo (0 … DURATION − 1) */
  f: number;
  /** image du choc de S01 (défaut IMPACT_HOOK_DEFAUT : « poses ») */
  impact?: number;
  filigrane?: boolean;
  /** intervalles [de, à] (images globales) où un visage traverse la zone du filigrane : il s'éclipse */
  eclipses?: [number, number][];
  sousTitres?: boolean;
  calques?: boolean;
  /** S03 : centre (px écran) de « DÉFLECTEUR » et, en option, point visé `pointe` (défaut (CX_UTILE, 380), courte pointe) */
  positionDeflecteur?: FnPos;
  /** S05 : « 1 000 000 L » (défaut (CX_UTILE, 340)) */
  positionMillion?: FnPos;
  /** S06 : « TOUR OMBILICALE » (défaut (CX_UTILE, 340)) */
  positionTour?: FnPos;
  /** S08 : « BRAS DE MAINTIEN » (défaut (CX_UTILE, 380)) */
  positionPinces?: FnPos;
  /** S10 : « 1,6 KM/H » (défaut (CX_UTILE, 360)) */
  positionVitesse?: FnPos;
  /** S12 : « +460 M/S » (défaut (CX_UTILE, 330)) */
  positionElan?: FnPos;
};

const SANS_ECLIPSE: [number, number][] = [];

export const Habillage: React.FC<HabillageProps> = ({ f, impact = IMPACT_HOOK_DEFAUT, filigrane = true, eclipses = SANS_ECLIPSE, sousTitres = true, calques = true, positionDeflecteur, positionMillion, positionTour, positionPinces, positionVitesse, positionElan }) => {
  if (f >= HABILLAGE_FIN) return null;
  const pos = { deflecteur: positionDeflecteur, million: positionMillion, tour: positionTour, pinces: positionPinces, vitesse: positionVitesse, elan: positionElan };
  return (
    <AbsoluteFill style={{ pointerEvents: 'none', width: W, height: H }}>
      {calques ? <CalquesFixes f={f} pos={pos} /> : null}
      {sousTitres ? <SousTitres f={f} /> : null}
      <HookMaison f={f} lignes={HOOK} sortie={HOOK_SORTIE} coupe={HOOK_COUPE} impact={impact} haut={HOOK_HAUT} />
      <PastilleSerie f={f} {...SERIE_CHANTIERS} impact={impact} range={PASTILLE_RANGE} />
      {filigrane ? <Filigrane f={f} visible={visibiliteFiligrane(f, FILIGRANE_DEBUT, HABILLAGE_FIN, eclipses)} /> : null}
    </AbsoluteFill>
  );
};

// Les noms imposés par le contrat sont aussi réexportés d'ici.
export { EtiquetteChiffre, EtiquetteNom, SERIE_CHANTIERS, TEXTES } from './habillage/index';
export type { ChiffrePasDeTir, EtiquetteChiffreProps, EtiquetteNomProps, NomPasDeTir, PositionNom } from './habillage/index';
