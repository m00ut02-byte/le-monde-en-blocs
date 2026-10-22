import voixData from './voix.json';

// Minutage de la vidéo « les castors parachutés » (série ANIMAUX, 30 i/s, 1080×1920).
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
 * Silence MINIMAL (en images) avant une phrase. La prise enchaîne les phrases très vite (pauses de 4 à 10 images).
 * Valeurs réglées à l'assemblage, à la demande des chapitres :
 *   L03 (18) : la toile du premier parachute finit de se coucher, le castor sonné tient ;
 *   L04 (13) : le castor fier sur son barrage ;   L05 (13) : le pointillé arrive dans la vallée ;
 *   L06 (24) : la mule sort, le garde court derrière, son chapeau s'envole ;
 *   L07 (16) : l'ampoule allumée et le chapeau de travers tiennent ;
 *   L08 (20) : la caisse ouverte à plat, le castor regarde à gauche puis à droite ;
 *   L09 (12) : l'essai n° 3, Geronimo résigné ;
 *   L10 (24) : Geronimo assis dans sa caisse, bras croisés, regard caméra (le moment tendre respire).
 * Seul l'ASSEMBLAGE modifie ces valeurs, puis relance la musique et le mixage.
 */
export const GAP_MIN: Record<string, number> = { L02: 10, L03: 18, L04: 13, L05: 13, L06: 24, L07: 16, L08: 20, L09: 12, L10: 24, L11: 12 };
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
/** Queue du dernier plan après la fin de la voix (le barrage neuf, le clin d'œil de Geronimo, Mondo posé). */
export const QUEUE_FIN = 30;
const coupe = (id: string) => L(id).from - AVANCE_COUPE;

export const SHOTS: Record<ShotId, Shot> = {
  S01: { id: 'S01', from: 0, to: coupe('L02'), nom: "accroche : un castor en caisse sous son parachute, l'avion passe", voix: ['L01'] },
  S02: { id: 'S02', from: coupe('L02'), to: coupe('L03'), nom: 'la ribambelle de parachutes sur la vallée, compteur 76', voix: ['L02'] },
  S03: { id: 'S03', from: coupe('L03'), to: coupe('L04'), nom: 'pourquoi : le chalet inondé, le castor fier de son barrage', voix: ['L03'] },
  S04: { id: 'S04', from: coupe('L04'), to: coupe('L05'), nom: "la maquette : la route s'arrête, le pointillé continue jusqu'à la vallée", voix: ['L04'] },
  S05: { id: 'S05', from: coupe('L05'), to: coupe('L06'), nom: 'le gag de la mule : castor en surchauffe, mule qui rue et détale', voix: ['L05'] },
  S06: { id: 'S06', from: coupe('L06'), to: coupe('L07'), nom: "le hangar : le tas de parachutes dégringole sur le garde, l'idée", voix: ['L06'] },
  S07: { id: 'S07', from: coupe('L07'), to: coupe('L08'), nom: "plan technique : la caisse s'ouvre toute seule au contact du sol", voix: ['L07'] },
  S08: { id: 'S08', from: coupe('L08'), to: coupe('L09'), nom: 'Geronimo : trois largages, de plus en plus blasé', voix: ['L08'] },
  S09: { id: 'S09', from: coupe('L09'), to: coupe('L10'), nom: 'Geronimo retourne tout seul dans sa caisse, bras croisés', voix: ['L09'] },
  S10: { id: 'S10', from: coupe('L10'), to: coupe('L11'), nom: 'bilan : la vallée au matin, les castors sortent des caisses', voix: ['L10'] },
  S11: { id: 'S11', from: coupe('L11'), to: L('L11').to + QUEUE_FIN, nom: 'la chute : Geronimo saute pour de bon avec trois femelles, le barrage neuf', voix: ['L11'] },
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
  C2: { id: 'C2', from: SHOTS.S03.from, to: SHOTS.S06.from, plans: ['S03', 'S04', 'S05'] },
  C3: { id: 'C3', from: SHOTS.S06.from, to: SHOTS.S08.from, plans: ['S06', 'S07'] },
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
