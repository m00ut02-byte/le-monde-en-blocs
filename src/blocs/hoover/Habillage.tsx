import React from 'react';
import { AbsoluteFill } from 'remotion';
import { FIN_MARQUE, FPS, H, SHOTS, VOIX, W, ligne, motAt, motDe } from './timing';
import { Filigrane, visibiliteFiligrane } from '../marque';
import {
  CX_UTILE,
  CompteurAnnees,
  CompteurColonnes,
  CompteurGlace,
  ETIQUETTE_IMPACT,
  EtiquetteAvance,
  HookKaraoke,
  PastilleSerie,
  SERIE_CHANTIERS,
  TAMPON_CLAQUE,
  TEXTES,
  TamponAnnee,
  TamponFaux,
  creerRenduSousTitres,
  creerSousTitres,
  derniereImageHook,
  largeursHook,
  sortieHook,
} from './habillage/index';
import type { LigneHook } from './habillage/index';

// Calque 2D GLOBAL de la vidéo « le barrage qui aurait mis 125 ans à refroidir » (série CHANTIERS), posé par
// l'assemblage par-dessus les chapitres :
//  1) le HOOK pendant S01 : « CE BARRAGE » / « AURAIT MIS » / « 125 ANS » (mot-clé jaune) / « À REFROIDIR », complet et
//     lisible dès l'image 0 (y ≈ 300-740). « 125 ANS » s'allume sur « 125 », « À REFROIDIR » sur « refroidir » ;
//     effacé avant la coupe S01 → S02 ;
//  2) la pastille de série « CHANTIERS » (SERIE_CHANTIERS de la vidéo 5) en haut à gauche ;
//  3) les sous-titres mot par mot de L01 à L16 (bande y ≈ 1180-1420), nombres en chiffres (voix.json) ;
//  4) le filigrane de la chaîne à partir de S02 (jamais pendant le hook) ;
//  5) les calques d'information FIXES À L'ÉCRAN (rien à projeter) : tampon 1931 (S02), 200 COLONNES (S09),
//     1 000 T / JOUR (S11), tampon 1935 puis 2 ANS D'AVANCE (S14), tampon FAUX (S15), 90 ANS (S16). Les chapitres
//     NE LES POSENT PAS. Ils posent eux-mêmes ce qui s'accroche à la 3D ou se pilote : 4 TUNNELS (S03), 125 ANS (S07),
//     les lignes 1,50 M (S09, S15) et 900 KM (S12) — voir la notice.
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

const [H1, H2, H3, H4] = TEXTES.hook;
// L01 dit « Ce barrage aurait dû mettre 125 ans… à refroidir » : 125 ANS (clé) s'allume sur « 125 », À REFROIDIR sur « refroidir »
const HOOK: LigneHook[] = [
  { mots: H1.split(' ').map((texte) => ({ texte })), px: 11, rot: -2 },
  { mots: H2.split(' ').map((texte) => ({ texte })), px: 10, rot: 1 },
  { mots: [{ texte: H3, allume: dit('125') }], px: 17, rot: -1.5, cle: true },
  { mots: H4.split(' ').map((texte) => ({ texte, allume: dit('refroidir') })), px: 10.5, rot: 1.5 },
];
/** Haut du bloc du hook. */
export const HOOK_HAUT = 290;
/** Le hook est effacé AVANT cette image (la coupe S01 → S02). */
export const HOOK_COUPE = SHOTS.S02.from;
export const HOOK_SORTIE = sortieHook(HOOK.length, HOOK_COUPE, L01.to);
export const HOOK_DERNIERE_IMAGE = derniereImageHook(HOOK.length, HOOK_SORTIE);
/** Largeur (px) de chaque ligne du hook (contrôle : toutes < 884). */
export const HOOK_LARGEURS = largeursHook(HOOK);
export const HOOK_ALLUMAGES = HOOK.flatMap((l) => l.mots).filter((m) => m.allume !== undefined).map((m) => ({ texte: m.texte, image: m.allume as number }));
/** Choc de S01 qui fait sursauter le hook et la pastille : « 125 » (le mot-clé s'allume) ; C1 peut imposer le sien. */
export const IMPACT_HOOK_DEFAUT = dit('125');

/**
 * Découpage éditorial des sous-titres (un élément = un paquet ; « / » = second rang ; mots de voix.json dans l'ordre,
 * ponctuation comprise). « … », « : » et « , » en fin de rang sont effacés à l'affichage.
 */
export const DECOUPE: Record<string, string[]> = {
  L01: ['Ce barrage / aurait dû', 'mettre / 125 ans…', 'à refroidir.'],
  L02: ['1931 :', 'dans un canyon / brûlant,', 'on veut / arrêter', 'le fleuve / Colorado.'],
  L03: ["D'abord,", 'on le détourne', 'dans 4 tunnels / géants', 'creusés / dans la roche.'],
  L04: ['Des ouvriers', 'suspendus / dans le vide', 'nettoient / les falaises', 'à la dynamite.'],
  L05: ['Puis vient / le béton.', 'Et là…', 'gros problème.'],
  L06: ['En durcissant,', 'le béton / chauffe.', 'Énormément.'],
  L07: ["Coulé d'un / seul bloc,", 'ce mur / aurait mis', '125 ans / à refroidir,', 'en se fissurant / de partout.'],
  L08: ['Alors / les ingénieurs', 'ont une idée :', 'le construire…', 'en blocs.'],
  L09: ['Plus de / 200 colonnes,', 'coulées / par couches', "d'1,50 m."],
  L10: ['Et dans / chaque couche,', 'des tuyaux / où circule', "de l'eau / glacée."],
  L11: ['En plein / désert,', 'une usine / fabrique', '1 000 tonnes / de glace', 'par jour.'],
  L12: ['Plus de / 900 kilomètres', 'de tuyaux,', 'noyés / dans le béton.'],
  L13: ['Une fois / le béton froid,', 'on remplit / les tuyaux…', 'de béton.'],
  L14: ['Résultat :', 'fini en 1935,', "avec 2 ans / d'avance."],
  L15: ['Et la légende / des ouvriers', 'coulés / dans le béton ?', 'Impossible : / une couche', "ne faisait / qu'1,50 m."],
  L16: ["Et aujourd'hui / encore,", '90 ans / plus tard…', 'son béton / continue', 'de durcir.'],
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

/**
 * Minutage des calques FIXES posés ici (images globales, toutes tirées de motDe/SHOTS). Exporté pour que les chapitres
 * calent leurs propres calques APRÈS (S09 : la ligne 1,50 M après la sortie des colonnes ; S15 : après le FAUX) et
 * gardent la zone libre (positions dans `POSITIONS_CALQUES`).
 */
export const CALQUES_GLOBAUX = {
  /** S02 : tampon « 1931 » qui claque sur le mot (debut + TAMPON_CLAQUE) */
  t1931: { debut: Math.max(SHOTS.S02.from, motDe('L02', '1931') - TAMPON_CLAQUE), fin: SHOTS.S02.to - 8 },
  /** S09 : « 200 COLONNES » de « 200 » à « colonnes » (ding), sort avant « d'1,50 » */
  colonnes: { debut: Math.max(SHOTS.S09.from + 2, motDe('L09', '200') - 10), fin: motDe('L09', 'colonnes') + 4, mention: motDe('L09', 'colonnes'), sortie: motDe('L09', "d'1,50") - 10 },
  /** S11 : « 1 000 T / JOUR » de « fabrique » à « tonnes » (ding), jusqu'à la coupe */
  glace: { debut: Math.max(SHOTS.S11.from + 2, motDe('L11', 'fabrique') - 4), fin: motDe('L11', 'tonnes') + 2, sortie: SHOTS.S11.to - 8 },
  /** S14 : tampon « 1935 » sur le mot, il sort quand « 2 ANS D'AVANCE » tombe (sur « avance ») */
  t1935: { debut: motDe('L14', '1935') - TAMPON_CLAQUE, fin: motDe('L14', 'avance') - ETIQUETTE_IMPACT - 6 },
  avance: { debut: motDe('L14', 'avance') - ETIQUETTE_IMPACT, fin: SHOTS.S14.to - 8 },
  /** S15 : tampon « FAUX » qui claque sur « Impossible », il reste jusqu'à la coupe (la ligne 1,50 M du chapitre se pose SOUS lui, y > 760) */
  faux: { debut: motDe('L15', 'impossible') - TAMPON_CLAQUE, fin: SHOTS.S15.to - 8 },
  /** S16 : « 1 → 90 ANS » (calme) pendant « aujourd'hui encore », ding sur « ans », sort à la fin de la voix */
  ans90: { debut: Math.max(SHOTS.S16.from + 4, motDe('L16', '90') - 26), fin: motDe('L16', 'ans') + 2, sortie: ligne('L16').to + 4 },
} as const;
/** Centres (px écran) des calques fixes : tous dans le haut de l'image (y ≈ 300-760), la 3D garde le centre et le bas. */
export const POSITIONS_CALQUES = {
  t1931: { x: CX_UTILE, y: 470 },
  colonnes: { x: CX_UTILE, y: 420 },
  glace: { x: CX_UTILE, y: 430 },
  t1935: { x: CX_UTILE, y: 470 },
  /** milieu du BAS de l'étiquette (elle occupe y ≈ 450-700) */
  avance: { x: CX_UTILE, y: 700 },
  faux: { x: CX_UTILE, y: 470 },
  ans90: { x: CX_UTILE, y: 420 },
} as const;

/** Les calques fixes de l'habillage (voir CALQUES_GLOBAUX). Chaque calque est borné à SON plan. */
const CalquesFixes: React.FC<{ f: number }> = ({ f }) => {
  const C = CALQUES_GLOBAUX;
  const P = POSITIONS_CALQUES;
  const dans = (id: keyof typeof SHOTS) => f >= SHOTS[id].from && f < SHOTS[id].to;
  if (dans('S02')) return <TamponAnnee f={f} debut={C.t1931.debut} fin={C.t1931.fin} x={P.t1931.x} y={P.t1931.y} px={13} />;
  if (dans('S09')) return <CompteurColonnes f={f} debut={C.colonnes.debut} fin={C.colonnes.fin} mentionDebut={C.colonnes.mention} sortie={C.colonnes.sortie} x={P.colonnes.x} y={P.colonnes.y} />;
  if (dans('S11')) return <CompteurGlace f={f} debut={C.glace.debut} fin={C.glace.fin} sortie={C.glace.sortie} x={P.glace.x} y={P.glace.y} />;
  if (dans('S14'))
    return (
      <>
        <TamponAnnee f={f} debut={C.t1935.debut} fin={C.t1935.fin} texte={TEXTES.S14.annee} x={P.t1935.x} y={P.t1935.y} px={13} />
        <EtiquetteAvance f={f} debut={C.avance.debut} fin={C.avance.fin} x={P.avance.x} y={P.avance.y} />
      </>
    );
  if (dans('S15')) return <TamponFaux f={f} debut={C.faux.debut} fin={C.faux.fin} x={P.faux.x} y={P.faux.y} px={18} />;
  if (dans('S16')) return <CompteurAnnees f={f} debut={C.ans90.debut} fin={C.ans90.fin} sortie={C.ans90.sortie} total={TEXTES.S16.total} de={TEXTES.S16.de} chauffe={false} x={P.ans90.x} y={P.ans90.y} />;
  return null;
};

export type HabillageProps = {
  /** image GLOBALE de la vidéo (0 … DURATION − 1) */
  f: number;
  /** image du choc de S01 (défaut IMPACT_HOOK_DEFAUT : « 125 ») : le hook et la pastille sursautent */
  impact?: number;
  /** false = ne pas dessiner le filigrane (défaut true : l'assemblage n'a RIEN à poser) */
  filigrane?: boolean;
  /** intervalles [de, à] (images globales) où un visage traverse la zone du filigrane : il s'éclipse */
  eclipses?: [number, number][];
  /** false = sans les sous-titres (défaut true) */
  sousTitres?: boolean;
  /** false = sans les calques fixes (tampons, compteurs de S02, S09, S11, S14, S15, S16) ; défaut true */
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
      <PastilleSerie f={f} {...SERIE_CHANTIERS} impact={impact} range={PASTILLE_RANGE} />
      {filigrane ? <Filigrane f={f} visible={visibiliteFiligrane(f, FILIGRANE_DEBUT, HABILLAGE_FIN, eclipses)} /> : null}
    </AbsoluteFill>
  );
};

// Les calques des chapitres vivent dans ./habillage ; les noms imposés par le contrat sont aussi réexportés d'ici.
export { CompteurAnnees, CompteurColonnes, CompteurGlace, EtiquetteAvance, EtiquetteTunnels, LigneKm, LigneMetres, TamponAnnee, TamponFaux, TEXTES } from './habillage/index';
export type { CompteurAnneesProps, CompteurColonnesProps, CompteurGlaceProps, EtiquetteTexteProps, LigneKmProps, LigneMetresProps, TamponAnneeProps, TamponFauxProps } from './habillage/index';
