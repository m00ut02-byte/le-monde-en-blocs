import React from 'react';
import { CHAPITRES, Cue, SHOTS, motDe } from '../timing';
import { RESEAU_DEBUT, cale, gain } from './c2/commun';
import { PlanS05, S05_INSTANTS as I5 } from './c2/S05';
import { PlanS06, S06_INSTANTS as I6 } from './c2/S06';
import { PlanS07, S07_INSTANTS as I7 } from './c2/S07';

// CHAPITRE C2 — sous la butte (vidéo 12, « les termites et leurs 4 000 pyramides »).
// S05 Mondo au pied de la butte regarde ses pieds, la caméra plonge à travers le sol ; S06 le réseau de galeries pousse
// et relie les buttes, puis un termite tire une feuille morte dans son trou ; S07 la file des porteurs remonte la
// galerie, dépôt au sommet sur « empilent », puis la butte grandit en accéléré sur « Grain par grain ».
// f = image GLOBALE ; aucun numéro d'image en dur (tout vient de timing.ts).

export const C2: React.FC<{ f: number }> = ({ f }) => {
  if (f < CHAPITRES.C2.from || f >= CHAPITRES.C2.to) return null;
  if (f < RESEAU_DEBUT) return <PlanS05 f={f} />;
  if (f < SHOTS.S07.from) return <PlanS06 f={f} />;
  return <PlanS07 f={f} />;
};

/** Repères sonores du chapitre (images GLOBALES ; `son` = nom du catalogue sons.json ; l'image marque le DÉBUT du fichier), triés. */
export const CUES_C2: Cue[] = ([
  // ——— S05 : Mondo au pied de la butte, plongée dans le sol ———
  { id: 'c2_coupe_s05', image: cale('whoosh_coupe_b', 'arrivee', SHOTS.S05.from), son: 'whoosh_coupe_b', gain_db: gain('whoosh_coupe_b', -3), note: 'coupe S04 → S05' },
  { id: 'c2_vent_s05', image: SHOTS.S05.from, son: 'vent_chaud', gain_db: gain('vent_chaud', -4), note: 'boucle, fondu sur la plongée (jusqu’à « dessous »)' },
  { id: 'c2_mondo', image: cale('mondo_apparait', 'pop', I5.arrive), son: 'mondo_apparait', gain_db: gain('mondo_apparait'), note: 'Mondo atterrit au pied de la butte' },
  { id: 'c2_plongee', image: cale('plongee_sol', 'sous_la_terre', I5.dessous + 1), son: 'plongee_sol', gain_db: gain('plongee_sol'), note: 'passage sous la surface sur « dessous »' },
  { id: 'c2_sous_sol_air', image: I5.dessous, son: 'sous_sol_air', gain_db: gain('sous_sol_air'), note: 'boucle jusqu’à la fin de la galerie S07 (A), coupée pendant la litière' },
  // ——— S06 : réseau, puis la feuille ———
  { id: 'c2_mandibules_fond', image: I6.creusent, son: 'mandibules_boucle', gain_db: gain('mandibules_boucle', -2), note: 'boucle sous le réseau qui pousse, jusqu’à la fin de la galerie S07' },
  { id: 'c2_grains_reseau', image: I6.tunnels, son: 'grains_roulent', gain_db: gain('grains_roulent', -6), note: 'les galeries finissent de pousser' },
  { id: 'c2_coupe_litiere', image: cale('whoosh_coupe_a', 'arrivee', I6.litiere), son: 'whoosh_coupe_a', gain_db: gain('whoosh_coupe_a', -5), note: 'coupe vers la litière (macro)' },
  { id: 'c2_feuille', image: cale('feuille_trainee', 'debut', I6.litiere + 2), son: 'feuille_trainee', gain_db: gain('feuille_trainee'), note: 'le termite tire sa feuille' },
  { id: 'c2_mandibules_feuille', image: I6.litiere + 6, son: 'mandibules_a', gain_db: gain('mandibules_a', -4) },
  // ——— S07 : galerie, sommet, butte qui grandit ———
  { id: 'c2_coupe_s07', image: cale('whoosh_coupe_b', 'arrivee', SHOTS.S07.from), son: 'whoosh_coupe_b', gain_db: gain('whoosh_coupe_b', -5), note: 'coupe S06 → S07 (discret)' },
  { id: 'c2_pas_file', image: SHOTS.S07.from, son: 'petits_pas_file', gain_db: gain('petits_pas_file'), note: 'boucle jusqu’à la coupe « Grain par grain »' },
  { id: 'c2_mandibules_s07', image: motDe('L07', 'creusé'), son: 'mandibules_b', gain_db: gain('mandibules_b', -4) },
  { id: 'c2_depot', image: cale('boulette_pose_a', 'impact', I7.empilent), son: 'boulette_pose_a', gain_db: gain('boulette_pose_a'), note: 'la boulette tombe sur « empilent »' },
  { id: 'c2_tasse_1', image: cale('boulette_pose_b', 'impact', I7.sommet + 30), son: 'boulette_pose_b', gain_db: gain('boulette_pose_b', -3), note: 'il tasse' },
  { id: 'c2_tasse_2', image: cale('boulette_pose_c', 'impact', I7.sommet + 40), son: 'boulette_pose_c', gain_db: gain('boulette_pose_c', -4), note: 'il tasse encore' },
  { id: 'c2_butte_grains', image: I7.grain, son: 'grains_roulent', gain_db: gain('grains_roulent', -2), note: 'la butte grandit en accéléré' },
  { id: 'c2_butte_terre', image: I7.grain + 2, son: 'terre_eboule', gain_db: gain('terre_eboule', -8), note: 'sous la croissance, bas' },
  { id: 'c2_vent_butte', image: I7.grain, son: 'vent_chaud', gain_db: gain('vent_chaud', -2), note: 'retour en surface' },
] as Cue[]).sort((a, b) => a.image - b.image);
