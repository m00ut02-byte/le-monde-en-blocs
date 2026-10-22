import voixData from './voix.json';

// Minutage de la vidéo « comment un trou devient des toilettes » (série CHANTIERS, 30 i/s, 1080×1920).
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
 * Silence MINIMAL (en images) avant une phrase. Prise de 61,6 s au débit vif (format problème → solution).
 * Seul l'ASSEMBLAGE modifie ces valeurs (à la demande motivée d'un chapitre), puis relance la musique SANS --cache et le mixage.
 */
export const GAP_MIN: Record<string, number> = {
  L02: 8, L03: 10, L04: 8, L05: 10, L06: 8, L07: 10, L08: 8, L09: 10, L10: 8, L11: 12, L12: 8, L13: 10, L14: 8, L15: 12,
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
  | 'S01' | 'S02' | 'S03' | 'S04' | 'S05' | 'S06' | 'S07' | 'S08' | 'S09' | 'S10' | 'S11' | 'S12' | 'S13' | 'S14' | 'S15';
export type Shot = { id: ShotId; from: number; to: number; nom: string; voix: string[] };

const L = ligne;
/** Une coupe tombe AVANCE_COUPE images avant le début de la phrase du plan suivant. */
export const AVANCE_COUPE = 5;
/** Queue du dernier plan après la fin de la voix (recul sur la maison finie, Mondo sur le paillasson). */
export const QUEUE_FIN = 60;
const coupe = (id: string) => L(id).from - AVANCE_COUPE;

export const SHOTS: Record<ShotId, Shot> = {
  S01: { id: 'S01', from: 0, to: coupe('L02'), nom: 'jardin en coupe, le trou se creuse, la cabane se pose (hook)', voix: ['L01'] },
  S02: { id: 'S02', from: coupe('L02'), to: coupe('L03'), nom: 'odeurs, mouches, hiver (Mondo 1 : se pince le nez)', voix: ['L02'] },
  S03: { id: 'S03', from: coupe('L03'), to: coupe('L04'), nom: 'cuvette dans la maison, tuyau sous le jardin jusqu’au trou', voix: ['L03'] },
  S04: { id: 'S04', from: coupe('L04'), to: coupe('L05'), nom: 'réservoir en coupe : chasse, flotteur qui descend puis remonte', voix: ['L04'] },
  S05: { id: 'S05', from: coupe('L05'), to: coupe('L06'), nom: 'les odeurs remontent par le tuyau et sortent de la cuvette', voix: ['L05'] },
  S06: { id: 'S06', from: coupe('L06'), to: coupe('L07'), nom: 'le tuyau se plie en S, bouchon d’eau : le siphon', voix: ['L06'] },
  S07: { id: 'S07', from: coupe('L07'), to: coupe('L08'), nom: 'la chasse aspire le siphon du lavabo, glouglou (Mondo 2)', voix: ['L07'] },
  S08: { id: 'S08', from: coupe('L08'), to: coupe('L09'), nom: 'ventilation qui sort du toit, l’air entre, siphons pleins', voix: ['L08'] },
  S09: { id: 'S09', from: coupe('L09'), to: coupe('L10'), nom: 'tuyau trop plat (stagne) puis trop penché (l’eau file seule)', voix: ['L09'] },
  S10: { id: 'S10', from: coupe('L10'), to: coupe('L11'), nom: 'pente douce 1 À 3 CM / M, tout glisse ensemble', voix: ['L10'] },
  S11: { id: 'S11', from: coupe('L11'), to: coupe('L12'), nom: 'le trou déborde, la fosse septique se pose', voix: ['L11'] },
  S12: { id: 'S12', from: coupe('L12'), to: coupe('L13'), nom: 'fosse en coupe : trois couches, bactéries', voix: ['L12'] },
  S13: { id: 'S13', from: coupe('L13'), to: coupe('L14'), nom: 'drains percés en peigne dans le gravier', voix: ['L13'] },
  S14: { id: 'S14', from: coupe('L14'), to: coupe('L15'), nom: 'l’eau descend dans le sol et s’éclaircit jusqu’à la nappe', voix: ['L14'] },
  S15: { id: 'S15', from: coupe('L15'), to: L('L15').to + QUEUE_FIN, nom: 'rouleau, verrou, recul sur tout le circuit (Mondo 3, reste)', voix: ['L15'] },
};
/**
 * Fin de marque « Le Monde en Blocs » (identique à chaque vidéo) : Mondo claque le bouton « ABONNE-TOI »,
 * la voix dit « À demain ! ». Posée par l'assemblage après le dernier plan (42 images).
 */
export const FIN_MARQUE = { from: SHOTS.S15.to, to: SHOTS.S15.to + 42 };
export const DURATION = FIN_MARQUE.to;

export type ChapId = 'C1' | 'C2' | 'C3' | 'C4';
export type Chapitre = { id: ChapId; from: number; to: number; plans: ShotId[] };
export const CHAPITRES: Record<ChapId, Chapitre> = {
  C1: { id: 'C1', from: 0, to: SHOTS.S05.from, plans: ['S01', 'S02', 'S03', 'S04'] },
  C2: { id: 'C2', from: SHOTS.S05.from, to: SHOTS.S09.from, plans: ['S05', 'S06', 'S07', 'S08'] },
  C3: { id: 'C3', from: SHOTS.S09.from, to: SHOTS.S13.from, plans: ['S09', 'S10', 'S11', 'S12'] },
  C4: { id: 'C4', from: SHOTS.S13.from, to: SHOTS.S15.to, plans: ['S13', 'S14', 'S15'] },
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
