import voixData from './voix.json';

// Minutage de la vidéo « la Grande Pyramide » (série CHANTIERS, 30 i/s, 1080×1920).
// SOURCE UNIQUE DE VÉRITÉ, calculée à partir de voix.json (prise continue ElevenLabs découpée par
// tools/voix_eleven/decouper.py). Personne ne code de numéro d'image en dur : on lit SHOTS, VOIX, CHAPITRES, motAt.

export const FPS = 30;
export const W = 1080;
export const H = 1920;

export type Mot = { mot: string; debut_s: number; fin_s: number };
export type VoixLigne = {
  id: string;
  texte: string;
  affiche: string;
  fichier: string;
  duree_s: number;
  mots: Mot[];
  /** Début de la phrase (s) dans la prise continue : on garde le rythme naturel de la voix. */
  debut_s?: number;
};
export type VoixData = { voix: string; credit: string; provisoire?: boolean; lignes: VoixLigne[] };
export const VOIX_DATA = voixData as VoixData;

/**
 * Silence MINIMAL (en images) avant une phrase. La prise enchaîne les phrases très vite (pauses de 3 à 10 images) :
 * on laisse 9 images au moins pour que la coupe (6 images avant la phrase) ne morde pas sur la phrase précédente,
 * et davantage là où l'image a besoin de respirer :
 *   L04 (16) : la vague de ravalement du parement après « …selon la tradition » (resserré au tour 1 : c'était le plus long trou de voix) ;
 *   L05 (14) : le grand nombre « 2,3 millions » tient, puis le tampon « il y a plus de 4 500 ans » claque avant la voix ;
 *   L06 (12) : notre bloc décollé et son étiquette « NOTRE BLOC » tiennent 0,3 s avant la coupe ;
 *   L07 (14) : le regard caméra de l'ouvrier après « …en moyenne » (le gag n'est pas raccourci) ;
 *   L08 (14) : la révélation « JUSTE À CÔTÉ » tient 0,8 s, la caméra avance encore, avant le labo ;
 *   L09 (12) : « EFFORT ÷ 2 ENVIRON » complet et le clin d'œil de Mondo (la réserve est entrée dès « labo ») ;
 *   L10 (13) : l'étiquette « QUELQUES MILLIERS À 20 000 HOMMES » (trois rangs) se lit 0,9 s ;
 *   L11 (14) : le regard fier tient, puis l'ouvrier reprend la corde AVANT la coupe.
 * Tour 1 des corrections : les silences accordés à la première version (24, 15, 19, 15, 17, 18) n'allongeaient que des
 * tenues figées ; ils sont resserrés (−27 images, la vidéo revient vers 42,9 s).
 * Tour 2 : L03 passe de 9 à 12 : le troisième « toc » de S02 a 7 images de rebond et de poussière avant la coupe (4 avant).
 * Seul l'ASSEMBLAGE modifie ces valeurs (à la demande motivée d'un chapitre), puis relance la musique et le mixage
 * (python audio/pyramide_sons.py --seulement musique, puis python audio/pyramide_mix.py).
 */
export const GAP_MIN: Record<string, number> = { L02: 10, L03: 12, L04: 16, L05: 14, L06: 12, L07: 14, L08: 14, L09: 12, L10: 13, L11: 14 };
/** Image où commence la prise continue de la voix. */
export const VOIX_DEBUT = 3;

export type Ligne = VoixLigne & { from: number; to: number };
export const VOIX: Ligne[] = (() => {
  let t = VOIX_DEBUT;
  let decalage = 0; // images ajoutées par GAP_MIN, reportées sur toutes les phrases suivantes
  return VOIX_DATA.lignes.map((l, i) => {
    let from = VOIX_DEBUT + Math.round((l.debut_s ?? 0) * FPS) + decalage;
    const min = i === 0 ? VOIX_DEBUT : t + (GAP_MIN[l.id] ?? 0);
    if (from < min) {
      decalage += min - from;
      from = min;
    }
    const to = from + Math.ceil(l.duree_s * FPS);
    t = to;
    return { ...l, from, to };
  });
})();
export const ligne = (id: string): Ligne => {
  const l = VOIX.find((v) => v.id === id);
  if (!l) throw new Error(`Phrase inconnue : ${id}`);
  return l;
};

export type ShotId = 'S01' | 'S02' | 'S03' | 'S04' | 'S05' | 'S06' | 'S07' | 'S08' | 'S09' | 'S10' | 'S11';
export type Shot = { id: ShotId; from: number; to: number; nom: string; voix: string[] };

const L = ligne;
/** Une coupe tombe AVANCE_COUPE images avant le début de la phrase du plan suivant. */
export const AVANCE_COUPE = 6;
/** Queue du dernier plan après la fin de la voix (le « ? » tient, Mondo se penche sur le trou). */
export const QUEUE_FIN = 20;
const coupe = (id: string) => L(id).from - AVANCE_COUPE;

export const SHOTS: Record<ShotId, Shot> = {
  S01: { id: 'S01', from: 0, to: coupe('L02'), nom: 'accroche : un bloc se cale dans la rangée, recul sur la pyramide en chantier', voix: ['L01'] },
  S02: { id: 'S02', from: coupe('L02'), to: coupe('L03'), nom: 'la cadence : trois blocs, trois « toc » (hypothèse de calcul)', voix: ['L02'] },
  S03: { id: 'S03', from: coupe('L03'), to: coupe('L04'), nom: 'accéléré : la pyramide monte en vingt ans, puis le ravalement', voix: ['L03'] },
  S04: { id: 'S04', from: coupe('L04'), to: coupe('L05'), nom: "le compte : dézoom d'un cube à 2,3 millions de blocs", voix: ['L04'] },
  S05: { id: 'S05', from: coupe('L05'), to: coupe('L06'), nom: 'la carrière : cuivre, pierre, bois ; notre bloc se décolle', voix: ['L05'] },
  S06: { id: 'S06', from: coupe('L06'), to: coupe('L07'), nom: 'le poids : un ouvrier seul pousse, le bloc ne bouge pas', voix: ['L06'] },
  S07: { id: 'S07', from: coupe('L07'), to: coupe('L08'), nom: 'la question, puis la révélation : la carrière est juste à côté de la pyramide', voix: ['L07'] },
  S08: { id: 'S08', from: coupe('L08'), to: coupe('L09'), nom: 'le labo : Mondo tire un mini-traîneau, à sec puis sur sable humide', voix: ['L08'] },
  S09: { id: 'S09', from: coupe('L09'), to: coupe('L10'), nom: 'des bras : la file de haleurs, la foule devinée', voix: ['L09'] },
  S10: { id: 'S10', from: coupe('L10'), to: coupe('L11'), nom: "pas des esclaves : l'ouvrier de tête boit, regard fier", voix: ['L10'] },
  S11: { id: 'S11', from: coupe('L11'), to: L('L11').to + QUEUE_FIN, nom: "la chute : on remonte l'arête, le logement vide, « ? »", voix: ['L11'] },
};
/**
 * Fin de marque « Le Monde en Blocs » (identique à chaque vidéo) : Mondo claque le bouton « ABONNE-TOI »,
 * la voix dit « À demain ! ». Posée par l'assemblage après le dernier plan (42 images).
 */
export const FIN_MARQUE = { from: SHOTS.S11.to, to: SHOTS.S11.to + 42 };
export const DURATION = FIN_MARQUE.to;

export type ChapId = 'C1' | 'C2' | 'C3' | 'C4' | 'C5';
export type Chapitre = { id: ChapId; from: number; to: number; plans: ShotId[] };
export const CHAPITRES: Record<ChapId, Chapitre> = {
  C1: { id: 'C1', from: 0, to: SHOTS.S03.from, plans: ['S01', 'S02'] },
  C2: { id: 'C2', from: SHOTS.S03.from, to: SHOTS.S05.from, plans: ['S03', 'S04'] },
  C3: { id: 'C3', from: SHOTS.S05.from, to: SHOTS.S08.from, plans: ['S05', 'S06', 'S07'] },
  C4: { id: 'C4', from: SHOTS.S08.from, to: SHOTS.S10.from, plans: ['S08', 'S09'] },
  C5: { id: 'C5', from: SHOTS.S10.from, to: SHOTS.S11.to, plans: ['S10', 'S11'] },
};

/** Image globale où commence le i-ème mot AFFICHÉ d'une phrase (repère pour caler une action sur un mot). */
export function motAt(id: string, index: number): number {
  const l = ligne(id);
  const m = l.mots[index];
  if (!m) return l.from + Math.round(((l.to - l.from) * index) / Math.max(1, l.mots.length));
  return l.from + Math.round(m.debut_s * FPS);
}
/** Image globale où commence le premier mot affiché qui contient `fragment` (sans tenir compte de la casse). */
export function motDe(id: string, fragment: string, occurrence = 0): number {
  const l = ligne(id);
  const cible = fragment.toLowerCase();
  let vu = 0;
  for (let i = 0; i < l.mots.length; i++) {
    if (l.mots[i].mot.toLowerCase().includes(cible)) {
      if (vu === occurrence) return motAt(id, i);
      vu++;
    }
  }
  throw new Error(`Mot « ${fragment} » (occurrence ${occurrence}) introuvable dans ${id} : ${l.affiche}`);
}
/** Image globale où finit le i-ème mot affiché d'une phrase. */
export function finMot(id: string, index: number): number {
  const l = ligne(id);
  const m = l.mots[index];
  return m ? l.from + Math.round(m.fin_s * FPS) : l.to;
}

/** Repère sonore exporté par chaque chapitre (le mixage les rassemble). */
export type Cue = { id: string; image: number; son: string; gain_db?: number; note?: string };
