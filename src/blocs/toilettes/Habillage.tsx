import React from 'react';
import { AbsoluteFill } from 'remotion';
import { FIN_MARQUE, FPS, H, SHOTS, VOIX, W, ligne, motDe } from './timing';
import { Filigrane, visibiliteFiligrane } from '../marque';
import {
  EtiquetteFosse,
  EtiquettePente,
  EtiquetteSiphon,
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
import type { LigneHookMaison, PointEcran } from './habillage/index';

// Calque 2D GLOBAL de la vidéo « comment un trou devient des toilettes » (série CHANTIERS), posé par l'assemblage par-dessus
// les chapitres (modèle : src/blocs/maison/Habillage.tsx) :
//  1) le HOOK pendant S01 : « UN TROU → » / « DES » / « TOILETTES » (mot-clé jaune géant, il claque sur « toilettes »),
//     complet et lisible dès l'image 0, effacé avant la coupe S01 → S02 ;
//  2) la pastille « CHANTIERS » ; 3) les sous-titres L01-L15 ; 4) le filigrane à partir de S02 ;
//  5) les calques FIXES (les chapitres NE les posent PAS) : SIPHON (S06), 1 À 3 CM / M (S10, position pilotable),
//     FOSSE SEPTIQUE (S11, position pilotable).
// À partir de FIN_MARQUE.from le calque ne dessine RIEN. Fonction pure de f.

const L01 = ligne('L01');

/** Avance (images) du surlignage sur le minutage de voix.json. */
export const AVANCE_MOT = 2;
const dit = (fragment: string, occ = 0) => Math.max(0, motDe('L01', fragment, occ) - AVANCE_MOT);

/** Image où la voix dit « toilettes » (L01) : TOILETTES claque. */
export const IMAGE_TOILETTES = dit('toilettes');
const [H1, H2, H3] = TEXTES.hook;
const HOOK: LigneHookMaison[] = [
  { mots: [{ texte: H1[0], allume: dit('un') }, { texte: H1[1], allume: dit('trou') }, { texte: H1[2], allume: dit('tu', 1) }], px: 14, rot: -2 },
  { mots: [{ texte: H2[0], allume: dit('des') }], px: 10, rot: 1 },
  { mots: [{ texte: H3[0], allume: IMAGE_TOILETTES, cle: true }], px: 15, rot: 1.5 },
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
/** Choc de S01 par défaut : le trou se creuse (« trou ») : le hook et la pastille sursautent. */
export const IMPACT_HOOK_DEFAUT = motDe('L01', 'trou');

/**
 * Découpage éditorial des sous-titres (un élément = un paquet ; « / » = second rang ; mots de voix.json dans l'ordre,
 * ponctuation comprise). Voix rapide : paquets de 2 à 6 mots.
 */
export const DECOUPE: Record<string, string[]> = {
  L01: ['Si tu creuses / un trou', 'au fond / de ton jardin,', 'tu as / des toilettes.'],
  L02: ['Mais ça / sent fort,', "et l'hiver,", "personne n'a / envie de sortir."],
  L03: ['Alors tu poses / une cuvette', 'dans / la maison,', 'avec un tuyau / qui file', 'sous / le jardin.'],
  L04: ['Mais pour / tout pousser', 'dans / le tuyau,', "il faut / de l'eau.", 'Alors tu ajoutes / un réservoir,', 'qui se / remplit seul', 'grâce à / un flotteur.'],
  L05: ['Mais les odeurs / du trou', 'remontent / par le tuyau,', 'jusque dans / ta salle de bain.'],
  L06: ['Alors tu tords / le tuyau en S :', "l'eau qui reste / au fond", 'bouche / le passage.', "C'est / un siphon."],
  L07: ['Mais quand tu / tires la chasse,', "l'eau / qui dévale", 'aspire celle', 'des autres / siphons.', 'Le glouglou / de ton lavabo,', "c'est ça."],
  L08: ['Alors tu fais / monter un tuyau', 'au-dessus / du toit,', "juste pour laisser / entrer l'air."],
  L09: ['Mais si le tuyau / du jardin', 'est / trop plat,', 'tout stagne.', "Et s'il est / trop penché,", "l'eau / file seule", 'et abandonne / le reste.'],
  L10: ['Alors tu le / penches', 'juste / un peu :', '1 à 3 / centimètres', 'par mètre.'],
  L11: ['Mais ton trou / finit par déborder.', 'Alors tu enterres / une grande cuve :', 'la fosse / septique.'],
  L12: ['Dedans, / le lourd', 'coule / au fond,', 'le gras / flotte en croûte,', 'et des bactéries / dévorent le tout.'],
  L13: ["Mais l'eau / qui en sort", 'est encore / sale.', "Alors tu / l'envoies", 'dans des / drains percés,', 'couchés / dans du gravier.'],
  L14: ['La terre / et ses microbes', 'finissent / le travail,', "et l'eau retourne / propre à la nappe."],
  L15: ['Ajoute un rouleau / de papier', 'et un verrou.', 'Félicitations,', 'tu as construit / des toilettes.'],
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
const SIPHON = motDe('L06', 'siphon');
const CENTIMETRES = motDe('L10', 'centim');
const FOSSE = motDe('L11', 'fosse');

/** Minutage des calques FIXES posés ici (images globales, tout vient de motDe/SHOTS). */
export const CALQUES_GLOBAUX = {
  /** S06 : « SIPHON » arrive sur « siphon » − 4 et claque sur « siphon » */
  siphon: { debut: SIPHON - 4, claque: SIPHON, sortie: sortieSi(SIPHON, SHOTS.S06.to) },
  /** S10 : « 1 À 3 CM / M » arrive sur « 1 » − 3 (le chiffre est dit) et claque sur « centimètres » */
  pente: { debut: motDe('L10', '1') - 3, claque: CENTIMETRES, sortie: sortieSi(CENTIMETRES, SHOTS.S10.to) },
  /** S11 : « FOSSE / SEPTIQUE » arrive sur « fosse » − 4 et claque sur « fosse » */
  fosse: { debut: FOSSE - 4, claque: FOSSE, sortie: sortieSi(FOSSE, SHOTS.S11.to) },
} as const;
export { POSITIONS_DEFAUT };

const CalquesFixes: React.FC<{ f: number; positionPente?: (f: number) => PointEcran; positionFosse?: (f: number) => PointEcran }> = ({ f, positionPente, positionFosse }) => {
  const C = CALQUES_GLOBAUX;
  const dans = (id: keyof typeof SHOTS) => f >= SHOTS[id].from && f < SHOTS[id].to;
  if (dans('S06')) return <EtiquetteSiphon f={f} {...C.siphon} />;
  if (dans('S10')) return <EtiquettePente f={f} {...C.pente} {...(positionPente ? positionPente(f) : {})} />;
  if (dans('S11')) return <EtiquetteFosse f={f} {...C.fosse} {...(positionFosse ? positionFosse(f) : {})} />;
  return null;
};

export type HabillageProps = {
  /** image GLOBALE de la vidéo (0 … DURATION − 1) */
  f: number;
  /** image du choc de S01 (défaut IMPACT_HOOK_DEFAUT : « trou ») */
  impact?: number;
  filigrane?: boolean;
  /** intervalles [de, à] (images globales) où un visage traverse la zone du filigrane : il s'éclipse */
  eclipses?: [number, number][];
  sousTitres?: boolean;
  calques?: boolean;
  /** S10 : centre (px écran) de la plaque « 1 À 3 CM / M » à l'image f (défaut POSITIONS_DEFAUT.pente = (498, 340)) */
  positionPente?: (f: number) => PointEcran;
  /** S11 : centre (px écran) de la plaque « FOSSE SEPTIQUE » à l'image f (défaut (498, 340)) */
  positionFosse?: (f: number) => PointEcran;
};

const SANS_ECLIPSE: [number, number][] = [];

export const Habillage: React.FC<HabillageProps> = ({ f, impact = IMPACT_HOOK_DEFAUT, filigrane = true, eclipses = SANS_ECLIPSE, sousTitres = true, calques = true, positionPente, positionFosse }) => {
  if (f >= HABILLAGE_FIN) return null;
  return (
    <AbsoluteFill style={{ pointerEvents: 'none', width: W, height: H }}>
      {calques ? <CalquesFixes f={f} positionPente={positionPente} positionFosse={positionFosse} /> : null}
      {sousTitres ? <SousTitres f={f} /> : null}
      <HookMaison f={f} lignes={HOOK} sortie={HOOK_SORTIE} coupe={HOOK_COUPE} impact={impact} haut={HOOK_HAUT} />
      <PastilleSerie f={f} {...SERIE_CHANTIERS} impact={impact} range={PASTILLE_RANGE} />
      {filigrane ? <Filigrane f={f} visible={visibiliteFiligrane(f, FILIGRANE_DEBUT, HABILLAGE_FIN, eclipses)} /> : null}
    </AbsoluteFill>
  );
};

// Les noms imposés par le contrat sont aussi réexportés d'ici.
export { EtiquetteFosse, EtiquettePente, EtiquetteSiphon, SERIE_CHANTIERS, TEXTES } from './habillage/index';
export type { EtiquetteFosseProps, EtiquettePenteProps, EtiquetteSiphonProps } from './habillage/index';
