import React from 'react';
import { CHAPITRES, Cue, SHOTS } from '../timing';
import { cale, gain } from './c2/commun';
import { CHUTE, CLAQUE, CUT6, FLAMME, PLANS_C2, POSITION_10M_C2, SORTIE, SURG, T } from './c2/plans';

// CHAPITRE C2 — vidéo 16 (et si tu étais téléporté chez les dinosaures ?), plans S04-S06.
// S04 il s'approche de la rivière et tend la main (priorité 2) ; S05 les yeux du Deinosuchus émergent, la gueule jaillit
// et claque sur « 10 », il tombe sur les fesses, Mondo 2 pointe le croco ; S06 feu à l'archet, puis gamelle qui bout,
// les microbes disparaissent dans les bulles. f = image GLOBALE ; aucun numéro d'image en dur.

export const C2: React.FC<{ f: number }> = ({ f }) => {
  if (f < CHAPITRES.C2.from || f >= CHAPITRES.C2.to) return null;
  if (f < SHOTS.S05.from) return <PLANS_C2.S04 f={f} />;
  if (f < SHOTS.S06.from) return <PLANS_C2.S05 f={f} />;
  return <PLANS_C2.S06 f={f} />;
};

/** L'étiquette « 10 M » suit le dos du crocodile (à brancher sur `position10M` de l'Habillage). */
export { POSITION_10M_C2 };

const S4 = SHOTS.S04, S5 = SHOTS.S05, S6 = SHOTS.S06;

/** Repères sonores du chapitre (images GLOBALES ; l'image marque le DÉBUT du fichier), triés. */
export const CUES_C2: Cue[] = ([
  // ——— S04 : la berge ———
  { id: 'c2_coupe_s04', image: cale('whoosh_coupe_a', 'arrivee', S4.from), son: 'whoosh_coupe_a', gain_db: gain('whoosh_coupe_a', -3), note: 'coupe S03 → S04' },
  { id: 'c2_riviere', image: S4.from, son: 'riviere_lente', gain_db: gain('riviere_lente'), note: `boucle sous S04-S05, jusqu'à l'image ${S5.to}` },
  { id: 'c2_vent', image: S4.from, son: 'vent_leger', gain_db: gain('vent_leger', -3), note: `boucle très basse, jusqu'à l'image ${S5.to}` },
  { id: 'c2_pop_2', image: cale('pop_etiquette_b', 'pop', T.prio), son: 'pop_etiquette_b', gain_db: gain('pop_etiquette_b'), note: 'pastille « 2 » (« Priorité »)' },
  // ——— S05 : le Deinosuchus ———
  { id: 'c2_coupe_s05', image: cale('whoosh_coupe_b', 'arrivee', S5.from), son: 'whoosh_coupe_b', gain_db: gain('whoosh_coupe_b', -3), note: 'coupe sur la main au-dessus de l’eau' },
  { id: 'c2_bulles', image: cale('croco_bulles', 'grosse', T.deino), son: 'croco_bulles', gain_db: gain('croco_bulles'), note: 'les yeux émergent (« Deinosuchus »)' },
  { id: 'c2_gerbe', image: cale('croco_gerbe', 'jaillit', SORTIE), son: 'croco_gerbe', gain_db: gain('croco_gerbe', 2), note: 'la gueule jaillit' },
  { id: 'c2_claque', image: cale('croco_claque', 'claque', CLAQUE), son: 'croco_claque', gain_db: gain('croco_claque', 2), note: 'mâchoire qui claque dans le vide (« 10 »)' },
  { id: 'c2_pop_10m', image: cale('pop_etiquette_a', 'pop', T.dix + 2), son: 'pop_etiquette_a', gain_db: gain('pop_etiquette_a', -2), note: 'étiquette « 10 M »' },
  { id: 'c2_chute', image: cale('chute_fesses', 'impact', CHUTE), son: 'chute_fesses', gain_db: gain('chute_fesses'), note: 'il tombe sur les fesses' },
  { id: 'c2_mondo', image: cale('mondo_apparait', 'pop', SURG), son: 'mondo_apparait', gain_db: gain('mondo_apparait'), note: 'Mondo 2 surgit et pointe le croco' },
  // ——— S06 : le feu, la gamelle ———
  { id: 'c2_coupe_s06', image: cale('whoosh_coupe_a', 'arrivee', S6.from), son: 'whoosh_coupe_a', gain_db: gain('whoosh_coupe_a', -3), note: 'coupe vers le camp' },
  { id: 'c2_foret', image: S6.from, son: 'ambiance_foret', gain_db: gain('ambiance_foret', -4), note: `boucle basse sous S06, jusqu'à l'image ${S6.to}` },
  { id: 'c2_archet', image: S6.from, son: 'archet_frotte', gain_db: gain('archet_frotte'), note: `il frotte l'archet ; couper à l'image ${FLAMME + 3} (fondu 5 images)` },
  { id: 'c2_feu_prend', image: cale('feu_prend', 'fouf', FLAMME), son: 'feu_prend', gain_db: gain('feu_prend'), note: 'la flamme prend (« feu »)' },
  { id: 'c2_feu_crepite', image: FLAMME + 20, son: 'feu_crepite', gain_db: gain('feu_crepite', -2), note: `boucle, jusqu'à l'image ${S6.to}` },
  { id: 'c2_gamelle', image: CUT6, son: 'gamelle_bout', gain_db: gain('gamelle_bout', 2), note: `boucle (« bouillir »), jusqu'à l'image ${S6.to}` },
  { id: 'c2_microbes', image: cale('bulles_microbes', 'debut', T.microbes - 6), son: 'bulles_microbes', gain_db: gain('bulles_microbes'), note: 'les microbes éclatent dans les bulles (« microbes »)' },
  { id: 'c2_scintille', image: S6.to - 10, son: 'scintillement_court', gain_db: gain('scintillement_court', -3), note: 'plus aucun microbe' },
] as Cue[]).sort((a, b) => a.image - b.image);
