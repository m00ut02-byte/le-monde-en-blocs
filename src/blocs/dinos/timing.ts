import voixData from './voix.json';

// Minutage de la vidéo « et si tu étais téléporté chez les dinosaures ? » (série ET SI… ?, 30 i/s, 1080×1920).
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
 * Silence MINIMAL (en images) avant une phrase. Prise de 55,2 s au débit posé.
 * Seul l'ASSEMBLAGE modifie ces valeurs (à la demande motivée d'un chapitre), puis relance la musique SANS --cache et le mixage.
 */
export const GAP_MIN: Record<string, number> = {
  L02: 14, L03: 10, L04: 14, L05: 10, L06: 12, L07: 14, L08: 12, L09: 14, L10: 10, L11: 12, L12: 20,
};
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

export type ShotId =
  | 'S01' | 'S02' | 'S03' | 'S04' | 'S05' | 'S06' | 'S07' | 'S08' | 'S09' | 'S10' | 'S11' | 'S12';
export type Shot = { id: ShotId; from: number; to: number; nom: string; voix: string[] };

const L = ligne;
/** Une coupe tombe AVANCE_COUPE images avant le début de la phrase du plan suivant. */
export const AVANCE_COUPE = 5;
/** Queue du dernier plan après la fin de la voix (le T-rex se dresse derrière le voyageur, Mondo se cache les yeux). */
export const QUEUE_FIN = 75;
const coupe = (id: string) => L(id).from - AVANCE_COUPE;

export const SHOTS: Record<ShotId, Shot> = {
  S01: { id: 'S01', from: 0, to: coupe('L02'), nom: 'éclair de téléportation dans les fougères géantes (hook, Mondo 1 surgit)', voix: ['L01'] },
  S02: { id: 'S02', from: coupe('L02'), to: coupe('L03'), nom: 'le voyageur s’accroupit sous une fronde et observe (priorité 1)', voix: ['L02'] },
  S03: { id: 'S03', from: coupe('L03'), to: coupe('L04'), nom: 'un petit lézard détale, un raptor à plumes le rattrape d’un bond', voix: ['L03'] },
  S04: { id: 'S04', from: coupe('L04'), to: coupe('L05'), nom: 'bord de la rivière brune, il tend la main vers l’eau (priorité 2)', voix: ['L04'] },
  S05: { id: 'S05', from: coupe('L05'), to: coupe('L06'), nom: 'les yeux émergent, la gueule du Deinosuchus jaillit, il recule (Mondo 2 pointe)', voix: ['L05'] },
  S06: { id: 'S06', from: coupe('L06'), to: coupe('L07'), nom: 'il frotte un bâton, flamme, la gamelle bout', voix: ['L06'] },
  S07: { id: 'S07', from: coupe('L07'), to: coupe('L08'), nom: 'plateforme dans un araucaria, troupeau de tricératops en dessous (priorité 3)', voix: ['L07'] },
  S08: { id: 'S08', from: coupe('L08'), to: coupe('L09'), nom: 'nuit : yeux dans les fougères qui reculent devant le feu', voix: ['L08'] },
  S09: { id: 'S09', from: coupe('L09'), to: coupe('L10'), nom: 'sol de fougères et mousses, aucune herbe ; tampons barrés (priorité 4)', voix: ['L09'] },
  S10: { id: 'S10', from: coupe('L10'), to: coupe('L11'), nom: 'il tend la main vers les graines orange d’un cycas, Mondo 3 l’arrête (TOXIQUE)', voix: ['L10'] },
  S11: { id: 'S11', from: coupe('L11'), to: coupe('L12'), nom: 'brochettes au feu, il croque une larve, grimace puis approuve', voix: ['L11'] },
  S12: { id: 'S12', from: coupe('L12'), to: L('L12').to + QUEUE_FIN, nom: 'globe : zone rouge à l’ouest de l’Amérique du Nord ; recul : le T-rex derrière lui (Mondo 4 se cache les yeux)', voix: ['L12'] },
};
/**
 * Fin de marque « Le Monde en Blocs » (identique à chaque vidéo) : Mondo claque le bouton « ABONNE-TOI »,
 * la voix dit « À demain ! ». Posée par l'assemblage après le dernier plan (42 images).
 */
export const FIN_MARQUE = { from: SHOTS.S12.to, to: SHOTS.S12.to + 42 };
export const DURATION = FIN_MARQUE.to;

export type ChapId = 'C1' | 'C2' | 'C3' | 'C4';
export type Chapitre = { id: ChapId; from: number; to: number; plans: ShotId[] };
export const CHAPITRES: Record<ChapId, Chapitre> = {
  C1: { id: 'C1', from: 0, to: SHOTS.S04.from, plans: ['S01', 'S02', 'S03'] },
  C2: { id: 'C2', from: SHOTS.S04.from, to: SHOTS.S07.from, plans: ['S04', 'S05', 'S06'] },
  C3: { id: 'C3', from: SHOTS.S07.from, to: SHOTS.S10.from, plans: ['S07', 'S08', 'S09'] },
  C4: { id: 'C4', from: SHOTS.S10.from, to: SHOTS.S12.to, plans: ['S10', 'S11', 'S12'] },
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
