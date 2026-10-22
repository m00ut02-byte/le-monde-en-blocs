import voixData from './voix.json';

// Minutage de la vidéo « comment quatre murs deviennent une maison » (série CHANTIERS, 30 i/s, 1080×1920).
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
 * Silence MINIMAL (en images) avant une phrase. Prise de 59,6 s au débit vif (format « problème → solution » enchaîné,
 * comme la vidéo de référence) : à peine d'air entre les phrases, un peu plus aux changements de saison
 * (L06 la pluie, L10 l'hiver, L12 l'humidité) et avant la chute (L15).
 * Seul l'ASSEMBLAGE modifie ces valeurs (à la demande motivée d'un chapitre), puis relance la musique et le mixage.
 */
export const GAP_MIN: Record<string, number> = {
  L02: 8, L03: 16, L04: 8, L05: 8, L06: 12, L07: 8, L08: 8, L09: 8, L10: 12, L11: 8, L12: 12, L13: 8, L14: 8, L15: 12,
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
  S01: { id: 'S01', from: 0, to: coupe('L02'), nom: 'terrain nu en coupe, quatre murs de briques montent (hook)', voix: ['L01'] },
  S02: { id: 'S02', from: coupe('L02'), to: coupe('L03'), nom: 'hiver : l’eau du sol gèle et gonfle, un coin se soulève, le mur se fend', voix: ['L02'] },
  S03: { id: 'S03', from: coupe('L03'), to: coupe('L04'), nom: 'tranchée sous les murs, LIMITE DU GEL, le béton coule : les fondations', voix: ['L03'] },
  S04: { id: 'S04', from: coupe('L04'), to: coupe('L05'), nom: 'coupe du bas du mur : l’humidité grimpe, moisissure ; médaillon du sucre', voix: ['L04'] },
  S05: { id: 'S05', from: coupe('L05'), to: coupe('L06'), nom: 'la bande étanche glisse entre béton et briques, le mur sèche', voix: ['L05'] },
  S06: { id: 'S06', from: coupe('L06'), to: coupe('L07'), nom: 'toit plat sous la pluie, flaque, il pleut dans le salon (Mondo moment 1 : seau)', voix: ['L06'] },
  S07: { id: 'S07', from: coupe('L07'), to: coupe('L08'), nom: 'le toit bascule en pente, les tuiles se posent en se chevauchant', voix: ['L07'] },
  S08: { id: 'S08', from: coupe('L08'), to: coupe('L09'), nom: 'rideau d’eau au pied des murs, flaque boueuse, terre qui fonce', voix: ['L08'] },
  S09: { id: 'S09', from: coupe('L09'), to: coupe('L10'), nom: 'gouttière et descente, l’eau ressort loin dans le jardin', voix: ['L09'] },
  S10: { id: 'S10', from: coupe('L10'), to: coupe('L11'), nom: 'nuit d’hiver, poêle, la chaleur monte et file par le toit (Mondo moment 2 : se chauffe)', voix: ['L10'] },
  S11: { id: 'S11', from: coupe('L11'), to: coupe('L12'), nom: 'le grenier se remplit de laine, la neige tient sur le toit', voix: ['L11'] },
  S12: { id: 'S12', from: coupe('L12'), to: coupe('L13'), nom: 'douche, casserole, souffle : la vapeur s’accumule, 10 L / JOUR', voix: ['L12'] },
  S13: { id: 'S13', from: coupe('L13'), to: coupe('L14'), nom: 'fenêtre embuée, gouttes, tache noire dans l’angle', voix: ['L13'] },
  S14: { id: 'S14', from: coupe('L14'), to: coupe('L15'), nom: 'VMC : bouches, conduit, ventilateur ; la vapeur part, la vitre se désembue', voix: ['L14'] },
  S15: { id: 'S15', from: coupe('L15'), to: L('L15').to + QUEUE_FIN, nom: 'porte, volets, paillasson ; recul sur la maison finie (Mondo moment 3, reste pour la fin)', voix: ['L15'] },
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
  C1: { id: 'C1', from: 0, to: SHOTS.S06.from, plans: ['S01', 'S02', 'S03', 'S04', 'S05'] },
  C2: { id: 'C2', from: SHOTS.S06.from, to: SHOTS.S10.from, plans: ['S06', 'S07', 'S08', 'S09'] },
  C3: { id: 'C3', from: SHOTS.S10.from, to: SHOTS.S13.from, plans: ['S10', 'S11', 'S12'] },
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
