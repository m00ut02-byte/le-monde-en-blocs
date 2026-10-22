import voixData from './voix.json';

// Minutage de la vidéo complète « le plus grand barrage de castors » (30 i/s, 1080×1920).
// SOURCE UNIQUE DE VÉRITÉ, calculée à partir de voix.json : quand la voix change, tout suit.
// Personne ne code de numéro d'image en dur : on lit SHOTS, VOIX, CHAPITRES.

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
  /** Début de la phrase (s) dans la prise continue d'origine : si présent, on garde le rythme naturel de la voix. */
  debut_s?: number;
};
export type VoixData = { voix: string; credit: string; provisoire?: boolean; lignes: VoixLigne[] };
export const VOIX_DATA = voixData as VoixData;

/** Silence (en images) avant chaque phrase quand voix.json ne donne pas `debut_s` (anciennes voix générées phrase par phrase). */
const GAP: Record<string, number> = { L02: 10, L03: 14, L04: 10, L05: 12, L06: 10, L07: 12, L08: 12, L09: 8, L10: 12 };
/**
 * Silence MINIMAL (en images) avant une phrase, quand l'image a besoin de respirer plus que la voix ne le fait
 * (ex. le grand recul avant L02). Par défaut 0 : on garde les pauses naturelles de la prise continue.
 */
//
// Réglage de l'assemblage (voix ElevenLabs, prise continue) : les coupes de plan tombent 6 à 8 images AVANT la phrase
// suivante ; là où la pause naturelle de la prise est plus courte (3 à 6 images), la coupe tombait sur la fin de la
// phrase précédente (voix et sous-titre à cheval sur la coupe). On allonge donc 4 silences de 0,2 s :
//   L05 (pause 3 → 9)  : « …sur Google Earth » finit avant la coupe S05 → S06, le 2e coup de doigt respire ;
//   L07 (pause 4 → 10) : « …durcies au fer » + l'étincelle finissent avant la coupe S07 → S08 ;
//   L08 (pause 6 → 12) : « …même sous la glace » ne finit plus pile sur la coupe S08 → S09 ;
//   L10 (pause 5 → 12) : « …de castors » ne déborde plus sur S10 (coupe S09 → S10 = L10 − 8).
//   L09 (pause 4 → 14) : revue v4 : « …il était là. » était suivi de « Bâti » 6 images plus tard, la caméra plongeait
//                        aussitôt ; le barrage terminé (sommet de la vidéo, « 1990 » doré) tient 25 images au lieu de 15.
// Total : +35 images (1,17 s). Les pauses L02, L03, L04, L06 restent celles de la prise.
export const GAP_MIN: Record<string, number> = { L05: 9, L07: 10, L08: 12, L09: 14, L10: 12 };
/** Image où commence la prise continue de la voix. */
export const VOIX_DEBUT = 3;

export type Ligne = VoixLigne & { from: number; to: number };
export const VOIX: Ligne[] = (() => {
  let t = VOIX_DEBUT;
  let decalage = 0; // images ajoutées par GAP_MIN, reportées sur toutes les phrases suivantes
  return VOIX_DATA.lignes.map((l, i) => {
    let from: number;
    if (l.debut_s != null) {
      // prise continue : rythme naturel de la voix, éventuellement allongé par GAP_MIN
      from = VOIX_DEBUT + Math.round(l.debut_s * FPS) + decalage;
      const min = i === 0 ? VOIX_DEBUT : t + (GAP_MIN[l.id] ?? 0);
      if (from < min) {
        decalage += min - from;
        from = min;
      }
    } else {
      from = i === 0 ? VOIX_DEBUT : t + Math.max(GAP[l.id] ?? 10, GAP_MIN[l.id] ?? 0);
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
const fin10 = L('L10').to + 6;
export const SHOTS: Record<ShotId, Shot> = {
  S01: { id: 'S01', from: 0, to: 42, nom: 'hook : gros plan, le castor claque sa bûche', voix: ['L01'] },
  S02: { id: 'S02', from: 42, to: L('L02').from - 4, nom: 'grand recul continu vers le ciel', voix: ['L01'] },
  S03: { id: 'S03', from: L('L02').from - 4, to: L('L03').from - 8, nom: 'vue satellite : ligne de mesure 800 m', voix: ['L02'] },
  S04: { id: 'S04', from: L('L03').from - 8, to: L('L04').from - 8, nom: 'la Terre en blocs : personne ne le connaissait', voix: ['L03'] },
  S05: { id: 'S05', from: L('L04').from - 8, to: L('L05').from - 6, nom: '2007 : un chercheur le repère sur Google Earth', voix: ['L04'] },
  S06: { id: 'S06', from: L('L05').from - 6, to: L('L06').from - 6, nom: 'carte du Canada en blocs : perdu au fond de Wood Buffalo', voix: ['L05'] },
  S07: { id: 'S07', from: L('L06').from - 6, to: L('L07').from - 6, nom: 'construction : branches, boue, dents orange durcies au fer', voix: ['L06'] },
  S08: { id: 'S08', from: L('L07').from - 6, to: L('L08').from - 6, nom: "vue en coupe : la hutte, l'entrée sous l'eau, la glace", voix: ['L07'] },
  S09: { id: 'S09', from: L('L08').from - 6, to: L('L10').from - 8, nom: 'accéléré 1980 → 1990 : le barrage pousse, les générations passent', voix: ['L08', 'L09'] },
  S10: { id: 'S10', from: L('L10').from - 8, to: fin10, nom: '2014 : le premier humain marche dessus', voix: ['L10'] },
  S11: { id: 'S11', from: fin10, to: fin10 + 42, nom: "clin d'œil final du castor", voix: [] },
};
/**
 * Fin de marque « Le Monde en Blocs » (identique à chaque vidéo) : la mascotte Mondo claque le bouton
 * « ABONNE-TOI », la voix dit « À demain ! ». Posée par l'assemblage après le dernier plan.
 */
export const FIN_MARQUE = { from: SHOTS.S11.to, to: SHOTS.S11.to + 42 };
export const DURATION = FIN_MARQUE.to;

export type ChapId = 'C1' | 'C2' | 'C3' | 'C4' | 'C5';
export type Chapitre = { id: ChapId; from: number; to: number; plans: ShotId[] };
export const CHAPITRES: Record<ChapId, Chapitre> = {
  C1: { id: 'C1', from: 0, to: SHOTS.S04.from, plans: ['S01', 'S02', 'S03'] },
  C2: { id: 'C2', from: SHOTS.S04.from, to: SHOTS.S06.from, plans: ['S04', 'S05'] },
  C3: { id: 'C3', from: SHOTS.S06.from, to: SHOTS.S08.from, plans: ['S06', 'S07'] },
  C4: { id: 'C4', from: SHOTS.S08.from, to: SHOTS.S10.from, plans: ['S08', 'S09'] },
  C5: { id: 'C5', from: SHOTS.S10.from, to: SHOTS.S11.to, plans: ['S10', 'S11'] },
};

/** Temps global (en images) d'un mot d'une phrase (repère pour caler une action sur un mot précis). */
export function motAt(id: string, index: number): number {
  const l = ligne(id);
  const m = l.mots[index];
  if (!m) return l.from + Math.round(((l.to - l.from) * index) / Math.max(1, l.texte.split(/\s+/).length));
  return l.from + Math.round(m.debut_s * FPS);
}

/** Repère sonore exporté par chaque chapitre (le mixage les rassemble). */
export type Cue = { id: string; image: number; son: string; gain_db?: number; note?: string };
