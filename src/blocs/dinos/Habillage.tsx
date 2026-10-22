import React from 'react';
import { AbsoluteFill } from 'remotion';
import { FIN_MARQUE, FPS, H, SHOTS, VOIX, W, ligne, motDe } from './timing';
import type { ShotId } from './timing';
import { Filigrane, visibiliteFiligrane } from '../marque';
import {
  Etiquette10M,
  HookMaison,
  POSITIONS_DEFAUT,
  PanneauToxique,
  PastillePriorite,
  PastilleSerie,
  SERIE_ET_SI,
  TEXTES,
  TamponsBarres,
  creerRenduSousTitresTermites,
  creerSousTitres,
  derniereImageHook,
  hauteurHookMaison,
  largeursHookMaison,
  sortieHook,
} from './habillage/index';
import type { LigneHookMaison, PointEcran } from './habillage/index';

// Calque 2D GLOBAL de la vidéo « et si tu étais téléporté chez les dinosaures ? » (série ET SI… ?), posé par
// l'assemblage par-dessus les chapitres (modèle : src/blocs/toilettes/Habillage.tsx) :
//  1) le HOOK pendant S01 : « 68 MILLIONS » (mot-clé jaune géant, il claque sur « 68 ») / « D'ANNÉES », complet et
//     lisible dès l'image 0 (y ≈ 300-560), effacé avant la coupe S01 → S02 ;
//  2) la pastille « ET SI… ? » ; 3) les sous-titres L01-L12 ; 4) le filigrane à partir de S02 ;
//  5) les calques FIXES (les chapitres NE les posent PAS) : PRIORITÉ 1-4 (S02, S04, S07, S09), 10 M (S05, position
//     pilotable), tampons barrés HERBE / BLÉ / FRUITS (S09), TOXIQUE (S10, position pilotable).
// À partir de FIN_MARQUE.from le calque ne dessine RIEN. Fonction pure de f.

const L01 = ligne('L01');

/** Avance (images) du surlignage sur le minutage de voix.json. */
export const AVANCE_MOT = 2;
const dit = (fragment: string, occ = 0) => Math.max(0, motDe('L01', fragment, occ) - AVANCE_MOT);

/** Image où la voix dit « 68 » (L01) : 68 MILLIONS claque. */
export const IMAGE_68 = dit('68');
const [H1, H2] = TEXTES.hook;
/** pixel de lettre le plus grand (≤ max) qui tient dans `larg` px */
const pxLigne = (l: Omit<LigneHookMaison, 'px'>, max: number, larg: number) => Math.min(max, Math.floor((2 * larg) / largeursHookMaison([{ ...l, px: 1 }])[0]) / 2);
const LIGNE1 = { mots: [{ texte: H1[0], allume: IMAGE_68, cle: true }, { texte: H1[1], allume: IMAGE_68, cle: true }], rot: -2 };
const HOOK: LigneHookMaison[] = [
  { ...LIGNE1, px: pxLigne(LIGNE1, 16, 860) },
  { mots: [{ texte: H2[0], allume: dit('années') }], px: 11, rot: 1.5 },
];
export const HOOK_HAUT = 300;
/** Le hook est effacé AVANT cette image (la coupe S01 → S02). */
export const HOOK_COUPE = SHOTS.S02.from;
export const HOOK_SORTIE = sortieHook(HOOK.length, HOOK_COUPE, L01.to);
export const HOOK_DERNIERE_IMAGE = derniereImageHook(HOOK.length, HOOK_SORTIE);
/** Largeur (px) de chaque ligne du hook (contrôle : toutes < 884) et hauteur du bloc. */
export const HOOK_LARGEURS = largeursHookMaison(HOOK);
export const HOOK_HAUTEUR = hauteurHookMaison(HOOK);
export const HOOK_ALLUMAGES = HOOK.flatMap((l) => l.mots).map((m) => ({ texte: m.texte, image: m.allume }));
/** Choc de S01 par défaut : l'éclair de téléportation (« téléporté ») : le hook et la pastille sursautent. */
export const IMPACT_HOOK_DEFAUT = motDe('L01', 'téléporté');

/**
 * Découpage éditorial des sous-titres (un élément = un paquet ; « / » = second rang ; mots de voix.json dans l'ordre,
 * ponctuation comprise).
 */
export const DECOUPE: Record<string, string[]> = {
  L01: ["Tu viens / d'être téléporté", 'il y a / 68 millions', "d'années.", "Et ce n'est pas / le T-rex", 'qui risque / de te tuer', 'en premier.'],
  L02: ['Priorité / numéro 1 :', 'ne cours pas.', 'Accroupis-toi / sous les fougères,', 'et observe.'],
  L03: ["Ici, tout ce / qui s'enfuit", 'ressemble / à une proie.'],
  L04: ['Priorité 2 :', "l'eau.", 'Mais ne te penche / jamais', "au bord / d'une rivière."],
  L05: ['Dedans, il y a / peut-être', 'Deinosuchus :', 'un crocodile / de 10 mètres…', 'qui mangeait / des dinosaures.'],
  L06: ['Alors tu fais / du feu,', 'et tu fais / bouillir ton eau :', "ton corps / n'a jamais croisé", 'ces microbes.'],
  L07: ['Priorité 3 :', 'un abri / en hauteur,', 'loin / des sentiers', 'où passent / les troupeaux.'],
  L08: ['Garde ton feu / allumé la nuit :', 'il éloigne / les petits', 'prédateurs…', 'et les / moustiques,', 'qui existent / déjà.'],
  L09: ['Priorité 4 :', 'manger.', 'Mauvaise / surprise :', "pas d'herbe,", 'pas de blé,', 'presque pas / de fruits.'],
  L10: ['Ces palmiers / trapus', 'sont des cycas,', 'et leurs graines', 'sont toxiques.'],
  L11: ['Tes meilleurs / repas :', 'des larves, / du poisson', 'et des pignons', "d'araucaria,", 'bien cuits.'],
  L12: ['Et le T-rex ?', 'Il ne vivait / que dans', "l'ouest / de l'Amérique", 'du Nord.', 'Avec un peu / de chance…', 'tu es / ailleurs.'],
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
/** Pastille PRIORITÉ n : arrive 4 images avant « Priorité » (jamais avant la coupe), le chiffre claque sur « Priorité ». */
const priorite = (numero: number, id: string, plan: ShotId) => {
  const claque = motDe(id, 'Priorité');
  return { numero, debut: Math.max(SHOTS[plan].from, claque - 4), claque, sortie: sortieSi(claque, SHOTS[plan].to) };
};
const DIX = motDe('L05', '10');
const TOXIQUE = motDe('L10', 'toxiques');
const TAMPONS = [motDe('L09', 'herbe'), motDe('L09', 'blé'), motDe('L09', 'fruits')];

/** Minutage des calques FIXES posés ici (images globales, tout vient de motDe/SHOTS). */
export const CALQUES_GLOBAUX = {
  /** S02, S04, S07, S09 : pastille PRIORITÉ, le chiffre claque sur « Priorité », reste toute la phrase */
  priorite1: priorite(1, 'L02', 'S02'),
  priorite2: priorite(2, 'L04', 'S04'),
  priorite3: priorite(3, 'L07', 'S07'),
  priorite4: priorite(4, 'L09', 'S09'),
  /** S05 : « 10 M » arrive sur « 10 » − 4, claque sur « 10 » */
  dix: { debut: DIX - 4, claque: DIX, sortie: sortieSi(DIX, SHOTS.S05.to) },
  /** S09 : HERBE, BLÉ, FRUITS claquent chacun sur leur mot, barrés 6 images plus tard */
  tampons: { claques: TAMPONS, sortie: sortieSi(TAMPONS[2], SHOTS.S09.to) },
  /** S10 : « TOXIQUE » arrive sur « toxiques » − 4, claque sur « toxiques » */
  toxique: { debut: TOXIQUE - 4, claque: TOXIQUE, sortie: sortieSi(TOXIQUE, SHOTS.S10.to) },
} as const;
export { POSITIONS_DEFAUT };

type Positions = {
  positionPriorite?: (f: number) => PointEcran;
  position10M?: (f: number) => PointEcran;
  positionsTampons?: (f: number) => PointEcran[];
  positionToxique?: (f: number) => PointEcran;
};

const CalquesFixes: React.FC<{ f: number } & Positions> = ({ f, positionPriorite, position10M, positionsTampons, positionToxique }) => {
  const C = CALQUES_GLOBAUX;
  const dans = (id: ShotId) => f >= SHOTS[id].from && f < SHOTS[id].to;
  const pp = positionPriorite ? positionPriorite(f) : {};
  if (dans('S02')) return <PastillePriorite f={f} {...C.priorite1} {...pp} />;
  if (dans('S04')) return <PastillePriorite f={f} {...C.priorite2} {...pp} />;
  if (dans('S05')) return <Etiquette10M f={f} {...C.dix} {...(position10M ? position10M(f) : {})} />;
  if (dans('S07')) return <PastillePriorite f={f} {...C.priorite3} {...pp} />;
  if (dans('S09'))
    return (
      <>
        <TamponsBarres f={f} {...C.tampons} {...(positionsTampons ? { positions: positionsTampons(f) } : {})} />
        <PastillePriorite f={f} {...C.priorite4} {...pp} />
      </>
    );
  if (dans('S10')) return <PanneauToxique f={f} {...C.toxique} {...(positionToxique ? positionToxique(f) : {})} />;
  return null;
};

export type HabillageProps = Positions & {
  /** image GLOBALE de la vidéo (0 … DURATION − 1) */
  f: number;
  /** image du choc de S01 (défaut IMPACT_HOOK_DEFAUT : « téléporté ») */
  impact?: number;
  filigrane?: boolean;
  /** intervalles [de, à] (images globales) où un visage traverse la zone du filigrane : il s'éclipse */
  eclipses?: [number, number][];
  sousTitres?: boolean;
  calques?: boolean;
};

const SANS_ECLIPSE: [number, number][] = [];

export const Habillage: React.FC<HabillageProps> = ({ f, impact = IMPACT_HOOK_DEFAUT, filigrane = true, eclipses = SANS_ECLIPSE, sousTitres = true, calques = true, ...positions }) => {
  if (f >= HABILLAGE_FIN) return null;
  return (
    <AbsoluteFill style={{ pointerEvents: 'none', width: W, height: H }}>
      {calques ? <CalquesFixes f={f} {...positions} /> : null}
      {sousTitres ? <SousTitres f={f} /> : null}
      <HookMaison f={f} lignes={HOOK} sortie={HOOK_SORTIE} coupe={HOOK_COUPE} impact={impact} haut={HOOK_HAUT} />
      <PastilleSerie f={f} {...SERIE_ET_SI} impact={impact} range={PASTILLE_RANGE} />
      {filigrane ? <Filigrane f={f} visible={visibiliteFiligrane(f, FILIGRANE_DEBUT, HABILLAGE_FIN, eclipses)} /> : null}
    </AbsoluteFill>
  );
};

// Les noms imposés par le contrat sont aussi réexportés d'ici.
export { Etiquette10M, PanneauToxique, PastillePriorite, SERIE_ET_SI, TamponsBarres, TEXTES } from './habillage/index';
export type { Etiquette10MProps, PanneauToxiqueProps, PastillePrioriteProps, TamponsBarresProps } from './habillage/index';
