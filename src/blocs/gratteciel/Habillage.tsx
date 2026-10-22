import React from 'react';
import { AbsoluteFill } from 'remotion';
import { FIN_MARQUE, FPS, H, SHOTS, VOIX, W, ligne, motDe } from './timing';
import type { ShotId } from './timing';
import { Filigrane, visibiliteFiligrane } from '../marque';
import {
  Etiquette660T,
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
import type { LigneHookMaison, NomEtiquette, PointEcran, PositionNom } from './habillage/index';

// Calque 2D GLOBAL de la vidéo « comment 100 étages deviennent un gratte-ciel » (série CHANTIERS), posé par l'assemblage
// par-dessus les chapitres (modèles : src/blocs/maison/Habillage.tsx, src/blocs/toilettes/Habillage.tsx) :
//  1) le HOOK pendant S01 : « 100 ÉTAGES → » / « UN » / « GRATTE-CIEL » (mot-clé jaune géant, il claque sur « gratte »),
//     complet et lisible dès l'image 0, effacé avant la coupe S01 → S02 ;
//  2) la pastille « CHANTIERS » ; 3) les sous-titres L01-L12 ; 4) le filigrane à partir de S02 ;
//  5) les calques FIXES (les chapitres NE les posent PAS) : PIEUX (S03), OSSATURE (S04), NOYAU (S05), 660 T puis
//     AMORTISSEUR (S09), SKY LOBBY (S11), positions pilotables par les props `position…`.
// À partir de FIN_MARQUE.from le calque ne dessine RIEN. Fonction pure de f.

const L01 = ligne('L01');

/** Avance (images) du surlignage sur le minutage de voix.json. */
export const AVANCE_MOT = 2;
const dit = (fragment: string, occ = 0) => Math.max(0, motDe('L01', fragment, occ) - AVANCE_MOT);

/** Image où la voix dit « gratte-ciel » (L01) : GRATTE-CIEL claque. */
export const IMAGE_GRATTE_CIEL = dit('gratte');
const [H1, H2, H3] = TEXTES.hook;
const HOOK: LigneHookMaison[] = [
  { mots: [{ texte: H1[0], allume: dit('100') }, { texte: H1[1], allume: dit('étages') }, { texte: H1[2], allume: dit('tu', 1) }], px: 12, rot: -2 },
  { mots: [{ texte: H2[0], allume: dit('un') }], px: 10, rot: 1 },
  { mots: [{ texte: H3[0], allume: IMAGE_GRATTE_CIEL, cle: true }], px: 13, rot: 1.5 },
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
/** Choc de S01 par défaut : les étages tombent (« empiles ») : le hook et la pastille sursautent. */
export const IMPACT_HOOK_DEFAUT = motDe('L01', 'empiles');

/** Découpage des sous-titres (un élément = un paquet ; « / » = second rang). Débit vif : paquets de 1 à 6 mots. */
export const DECOUPE: Record<string, string[]> = {
  L01: ['Si tu empiles / 100 étages', 'de béton / sur ton terrain,', 'tu as / un gratte-ciel.'],
  L02: ['Mais le sol / est mou :', "la tour / s'enfonce,", 'et elle / penche.'],
  L03: ['Alors tu enfonces / des pieux de béton', "jusqu'au rocher,", 'sous une / dalle épaisse.'],
  L04: ['Mais tout ce béton / est si lourd', 'que les étages / du bas', "s'écrasent.", "Alors tu montes / une ossature d'acier,", 'plus légère / et plus solide.'],
  L05: ['Mais le vent / pousse la tour,', 'qui plie / comme un roseau.', 'Alors tu coules / un noyau de béton', 'au centre,', 'comme une colonne / vertébrale.'],
  L06: ['Mais le vent / tourbillonne', 'autour / des angles,', 'et secoue / la tour', 'de gauche / à droite.'],
  L07: ['Alors tu arrondis / les angles,', 'et tu affines / le sommet.'],
  L08: ['Mais tout là-haut, / ça balance encore,', 'et les gens / ont le mal de mer.'],
  L09: ["Alors tu suspends / une boule d'acier", 'de 660 tonnes / au sommet.', "Quand la tour / penche d'un côté,", "la boule part / de l'autre.", "C'est / un amortisseur."],
  L10: ["Mais l'eau / du robinet", "n'arrive pas / jusqu'en haut.", 'Alors tu ajoutes / des pompes', 'et des réservoirs', 'tous les / 20 étages.'],
  L11: ["Mais un câble / d'ascenseur", 'assez long / pour le dernier étage', 'serait / si lourd', "qu'il ne tiendrait / plus.", "Alors tu changes / d'ascenseur", 'à mi-hauteur.'],
  L12: ['Ajoute des vitres / et un paratonnerre.', 'Félicitations,', 'tu as construit / un gratte-ciel.'],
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
const PIEUX = motDe('L03', 'pieux');
const OSSATURE = motDe('L04', 'ossature');
const NOYAU = motDe('L05', 'noyau');
const MASSE = motDe('L09', '660');
const AMORTISSEUR = motDe('L09', 'amortisseur');
const SKY = motDe('L11', 'mi-hauteur');
const fixe = (claque: number, plan: ShotId) => ({ debut: claque - 4, claque, sortie: sortieSi(claque, SHOTS[plan].to) });

/** Minutage des calques FIXES posés ici (images globales, tout vient de motDe/SHOTS). */
export const CALQUES_GLOBAUX = {
  /** S03 : « PIEUX » arrive sur « pieux » − 4, claque sur « pieux » */
  pieux: fixe(PIEUX, 'S03'),
  /** S04 : « OSSATURE » claque sur « ossature » */
  ossature: fixe(OSSATURE, 'S04'),
  /** S05 : « NOYAU » claque sur « noyau » */
  noyau: fixe(NOYAU, 'S05'),
  /** S09 : « 660 T » claque sur « 660 », sort 10 images avant que « AMORTISSEUR » n'arrive (« autre » au plus tard) */
  masse: { debut: MASSE - 4, claque: MASSE, sortie: Math.min(motDe('L09', 'autre'), AMORTISSEUR - 14) },
  /** S09 : « AMORTISSEUR » claque sur « amortisseur », reste jusqu'à la coupe */
  amortisseur: fixe(AMORTISSEUR, 'S09'),
  /** S11 : « SKY LOBBY » claque sur « mi-hauteur » */
  skyLobby: fixe(SKY, 'S11'),
} as const;
export { POSITIONS_DEFAUT };

type FnPos = (f: number) => PositionNom;
type Positions = Partial<Record<NomEtiquette, FnPos>> & { masse?: (f: number) => PointEcran };
const PLAN_NOM: [ShotId, NomEtiquette][] = [['S03', 'pieux'], ['S04', 'ossature'], ['S05', 'noyau'], ['S09', 'amortisseur'], ['S11', 'skyLobby']];

const CalquesFixes: React.FC<{ f: number; pos: Positions }> = ({ f, pos }) => {
  const C = CALQUES_GLOBAUX;
  const dans = (id: ShotId) => f >= SHOTS[id].from && f < SHOTS[id].to;
  const out: React.ReactNode[] = [];
  if (dans('S09')) out.push(<Etiquette660T key="masse" f={f} {...C.masse} {...(pos.masse ? pos.masse(f) : {})} />);
  for (const [plan, nom] of PLAN_NOM) if (dans(plan)) out.push(<EtiquetteNom key={nom} f={f} nom={nom} {...C[nom]} {...(pos[nom] ? pos[nom]!(f) : {})} />);
  return <>{out}</>;
};

export type HabillageProps = {
  /** image GLOBALE de la vidéo (0 … DURATION − 1) */
  f: number;
  /** image du choc de S01 (défaut IMPACT_HOOK_DEFAUT : « empiles ») */
  impact?: number;
  filigrane?: boolean;
  /** intervalles [de, à] (images globales) où un visage traverse la zone du filigrane : il s'éclipse */
  eclipses?: [number, number][];
  sousTitres?: boolean;
  calques?: boolean;
  /** S03 : centre (px écran) de « PIEUX » et, en option, point visé `pointe` (défaut (498, 360), courte pointe) */
  positionPieux?: FnPos;
  /** S04 : « OSSATURE » */
  positionOssature?: FnPos;
  /** S05 : « NOYAU » */
  positionNoyau?: FnPos;
  /** S09 : centre de la plaque « 660 T » (défaut (498, 360)) */
  position660T?: (f: number) => PointEcran;
  /** S09 : « AMORTISSEUR » */
  positionAmortisseur?: FnPos;
  /** S11 : « SKY LOBBY » */
  positionSkyLobby?: FnPos;
};

const SANS_ECLIPSE: [number, number][] = [];

export const Habillage: React.FC<HabillageProps> = ({ f, impact = IMPACT_HOOK_DEFAUT, filigrane = true, eclipses = SANS_ECLIPSE, sousTitres = true, calques = true, positionPieux, positionOssature, positionNoyau, position660T, positionAmortisseur, positionSkyLobby }) => {
  if (f >= HABILLAGE_FIN) return null;
  const pos: Positions = { pieux: positionPieux, ossature: positionOssature, noyau: positionNoyau, masse: position660T, amortisseur: positionAmortisseur, skyLobby: positionSkyLobby };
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
export { Etiquette660T, EtiquetteNom, SERIE_CHANTIERS, TEXTES } from './habillage/index';
export type { Etiquette660TProps, EtiquetteNomProps, NomEtiquette, PositionNom } from './habillage/index';
