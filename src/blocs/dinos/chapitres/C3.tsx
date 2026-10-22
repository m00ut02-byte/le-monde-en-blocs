import React from 'react';
import { CHAPITRES, Cue, SHOTS } from '../timing';
import { cale, gain } from './c3/commun';
import { COUPE_S07, PlanAbri, S07_INSTANTS as I7 } from './c3/Abri';
import { PlanNuit, S08_INSTANTS as I8 } from './c3/Nuit';
import { PlanSol, S09_INSTANTS as I9 } from './c3/Sol';
import { CALQUES_GLOBAUX } from '../Habillage';

// CHAPITRE C3 — vidéo 16 « et si tu étais téléporté chez les dinosaures ? » (S07-S09).
// S07 plateforme dans l'araucaria, troupeau de tricératops sur le sentier (priorité 3) ;
// S08 nuit au feu, yeux de raptors qui reculent, moustiques chassés par la fumée ;
// S09 matin au ras d'un sol sans herbe (priorité 4, tampons de l'habillage).
// f = image GLOBALE ; aucun numéro d'image en dur (tout vient de timing.ts).

export const C3: React.FC<{ f: number }> = ({ f }) => {
  if (f < CHAPITRES.C3.from || f >= CHAPITRES.C3.to) return null;
  if (f < SHOTS.S08.from) return <PlanAbri f={f} />;
  if (f < SHOTS.S09.from) return <PlanNuit f={f} />;
  return <PlanSol f={f} />;
};

const C = CALQUES_GLOBAUX;
const POPS = ['pop_etiquette_a', 'pop_etiquette_b', 'pop_etiquette_c'];

/** Repères sonores du chapitre (images GLOBALES ; `son` = nom de sons.json ; l'image marque le DÉBUT du fichier), triés. */
export const CUES_C3: Cue[] = ([
  // ——— S07 : la plateforme, le troupeau ———
  { id: 'c3_coupe_s07', image: cale('whoosh_coupe_b', 'arrivee', SHOTS.S07.from), son: 'whoosh_coupe_b', gain_db: gain('whoosh_coupe_b', -3), note: 'coupe camp → araucaria en contre-plongée' },
  { id: 'c3_foret_s07', image: SHOTS.S07.from, son: 'ambiance_foret', gain_db: gain('ambiance_foret', -2), note: `boucle jusqu’à l’image ${SHOTS.S08.from} (fondu de 6 images)` },
  { id: 'c3_pastille_3', image: cale('pop_etiquette_c', 'pop', C.priorite3.claque), son: 'pop_etiquette_c', gain_db: gain('pop_etiquette_c', 1), note: 'pastille « 3 » (« Priorité ») : à retirer si l’habillage a déjà le sien' },
  { id: 'c3_coupe_s07b', image: cale('whoosh_coupe_a', 'arrivee', COUPE_S07), son: 'whoosh_coupe_a', gain_db: gain('whoosh_coupe_a', -6), note: 'coupe interne : plongée sur le sentier (« loin »)' },
  { id: 'c3_troupeau', image: cale('pas_troupeau', 'debut', COUPE_S07), son: 'pas_troupeau', gain_db: gain('pas_troupeau', 1), note: 'les tricératops passent (sommet ≈ « troupeaux »), couper au début de S08 (fondu de 8 images)' },
  // ——— S08 : la nuit ———
  { id: 'c3_coupe_s08', image: cale('whoosh_coupe_a', 'arrivee', SHOTS.S08.from), son: 'whoosh_coupe_a', gain_db: gain('whoosh_coupe_a', -3), note: 'coupe vers la nuit au camp' },
  { id: 'c3_grillons', image: SHOTS.S08.from, son: 'grillons_nuit', gain_db: gain('grillons_nuit'), note: `boucle jusqu’à l’image ${SHOTS.S09.from} (fondu de 6 images)` },
  { id: 'c3_feu', image: SHOTS.S08.from, son: 'feu_crepite', gain_db: gain('feu_crepite', 3), note: `boucle jusqu’à l’image ${SHOTS.S09.from} (fondu de 6 images)` },
  { id: 'c3_moustiques', image: SHOTS.S08.from + 6, son: 'moustiques', gain_db: gain('moustiques'), note: `boucle ; baisser peu à peu de « moustiques » (${I8.moustiques}) à l’image ${I8.moustiques + 34} (chassés par la fumée), puis couper` },
  // les yeux reculent sur « prédateurs » : la musique et le feu suffisent (pas de son de raptor, ils sont invisibles)
  // ——— S09 : le sol sans herbe ———
  { id: 'c3_coupe_s09', image: cale('whoosh_coupe_b', 'arrivee', SHOTS.S09.from), son: 'whoosh_coupe_b', gain_db: gain('whoosh_coupe_b', -3), note: 'coupe vers le matin au ras du sol' },
  { id: 'c3_foret_s09', image: SHOTS.S09.from, son: 'ambiance_foret', gain_db: gain('ambiance_foret', -4), note: `boucle jusqu’à l’image ${SHOTS.S09.to}` },
  { id: 'c3_vent_s09', image: SHOTS.S09.from, son: 'vent_leger', gain_db: gain('vent_leger', -2), note: `boucle jusqu’à l’image ${SHOTS.S09.to}` },
  { id: 'c3_pastille_4', image: cale('pop_etiquette_a', 'pop', C.priorite4.claque), son: 'pop_etiquette_a', gain_db: gain('pop_etiquette_a', 1), note: 'pastille « 4 » (« Priorité ») : à retirer si l’habillage a déjà le sien' },
  ...C.tampons.claques.map((im, k) => ({
    id: `c3_tampon_${k + 1}`,
    image: cale(POPS[(k + 1) % 3], 'pop', im),
    son: POPS[(k + 1) % 3],
    gain_db: gain(POPS[(k + 1) % 3], 2),
    note: `tampon ${['HERBE', 'BLÉ', 'FRUITS'][k]} (calque global) : à retirer si l’habillage a déjà le sien`,
  })),
] as Cue[]).sort((a, b) => a.image - b.image);

// repères gardés pour l'assemblage : « troupeaux » et « manger »
export const REPERES_C3 = { troupeaux: I7.troupeaux, manger: I9.manger };
