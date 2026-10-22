import React from 'react';
import { CHAPITRES, Cue, SHOTS, motDe } from '../timing';
import { cale, gain } from './c2/commun';
import { PlanS04, S04_INSTANTS as I4 } from './c2/S04';
import { PlanS05, S05_INSTANTS as I5 } from './c2/S05';
import { PlanS06, S06_INSTANTS as I6 } from './c2/S06';
import { PlanS07, S07_INSTANTS as I7 } from './c2/S07';

// CHAPITRE C2 — la mer se vide (vidéo 13, « et si on bouchait le détroit de Gibraltar ? »).
// S04 jetée : l'eau descend le long de la règle graduée, la barque se cabre ; S05 maquette en accéléré, les îles
// deviennent des massifs, Marseille perché (Mondo moment 2, il se gratte la tête) ; S06 gouffre coupé en long, croûte
// de sel ; S07 arrêt sur image puis virage vers l'époque ancienne.
// f = image GLOBALE ; aucun numéro d'image en dur (tout vient de timing.ts).

export const C2: React.FC<{ f: number }> = ({ f }) => {
  if (f < CHAPITRES.C2.from || f >= CHAPITRES.C2.to) return null;
  if (f < SHOTS.S05.from) return <PlanS04 f={f} />;
  if (f < SHOTS.S06.from) return <PlanS05 f={f} />;
  if (f < SHOTS.S07.from) return <PlanS06 f={f} />;
  return <PlanS07 f={f} />;
};

/** Repères sonores du chapitre (images GLOBALES ; `son` = nom du catalogue sons.json ; l'image marque le DÉBUT du fichier), triés. */
export const CUES_C2: Cue[] = ([
  // ——— S04 : jetée ———
  { id: 'c2_coupe_s04', image: cale('whoosh_coupe_a', 'arrivee', SHOTS.S04.from), son: 'whoosh_coupe_a', gain_db: gain('whoosh_coupe_a', -3), note: 'coupe S03 → jetée' },
  { id: 'c2_port', image: SHOTS.S04.from, son: 'port', gain_db: gain('port'), note: 'cordages, barque ; jusqu’à la fin de S04 (la corde se tend)' },
  { id: 'c2_ressac_jetee', image: SHOTS.S04.from, son: 'vagues_ressac', gain_db: gain('vagues_ressac', -4), note: 'clapot contre le quai, jusqu’à la fin de S04' },
  { id: 'c2_mouettes_jetee', image: SHOTS.S04.from + 8, son: 'mouettes', gain_db: gain('mouettes', -3), note: 'jusqu’à la fin de S04' },
  { id: 'c2_retire_jetee', image: I4.baisse - 6, son: 'eau_se_retire', gain_db: gain('eau_se_retire', 2), note: 'l’eau descend le long de la règle' },
  { id: 'c2_compteur_an_pop', image: cale('pop_etiquette_a', 'pop', I4.baisse - 4), son: 'pop_etiquette_a', gain_db: gain('pop_etiquette_a'), note: 'le compteur −1 M / AN arrive (habillage)' },
  { id: 'c2_compteur_an', image: cale('tics_roulement_court', 'fin', I4.metre), son: 'tics_roulement_court', gain_db: gain('tics_roulement_court', -4), note: 'claque du compteur sur « mètre »' },
  // ——— S05 : la maquette se vide, Marseille perché ———
  { id: 'c2_coupe_s05', image: cale('whoosh_coupe_b', 'arrivee', SHOTS.S05.from), son: 'whoosh_coupe_b', gain_db: gain('whoosh_coupe_b', -3), note: 'coupe jetée → maquette' },
  { id: 'c2_retire_maquette', image: SHOTS.S05.from, son: 'eau_se_retire', gain_db: gain('eau_se_retire'), note: 'boucle jusqu’à la fin de S05' },
  { id: 'c2_envol_marseille', image: cale('whoosh_recul', 'sommet', I5.marseille + 8), son: 'whoosh_recul', gain_db: gain('whoosh_recul', -2), note: 'la caméra fond sur le Vieux-Port' },
  { id: 'c2_vent_marseille', image: I5.marseille + 10, son: 'vent_chaud', gain_db: gain('vent_chaud', -3), note: 'vent sec sur le port perché, jusqu’à la fin de S05' },
  // ——— S06 : gouffre et sel ———
  { id: 'c2_coupe_s06', image: cale('whoosh_coupe_a', 'arrivee', SHOTS.S06.from), son: 'whoosh_coupe_a', gain_db: gain('whoosh_coupe_a', -3), note: 'coupe vers le gouffre (la maquette se coupe en long)' },
  { id: 'c2_vent_gouffre', image: SHOTS.S06.from, son: 'vent_chaud', gain_db: gain('vent_chaud'), note: 'chaleur écrasante, jusqu’à la fin de S06' },
  { id: 'c2_vapeur_gouffre', image: SHOTS.S06.from + 10, son: 'vapeur_siffle', gain_db: gain('vapeur_siffle', -4), note: 'brume de chaleur, très bas' },
  { id: 'c2_compteur_ans_pop', image: cale('pop_etiquette_b', 'pop', SHOTS.S06.from + 2), son: 'pop_etiquette_b', gain_db: gain('pop_etiquette_b'), note: 'compteur ≈ 1 000 ANS (habillage)' },
  { id: 'c2_compteur_ans', image: cale('tics_roulement_court', 'fin', motDe('L06', 'années') + 2), son: 'tics_roulement_court', gain_db: gain('tics_roulement_court', -4), note: 'claque du compteur' },
  { id: 'c2_sel', image: I6.tapisse - 4, son: 'sel_craque', gain_db: gain('sel_craque', -2), note: 'la croûte de sel monte' },
  // ——— S07 : arrêt sur image (SILENCE de la musique, aucun son au début), virage ancien ———
  { id: 'c2_virage_ancien', image: I7.arrive - 4, son: 'vent_chaud', gain_db: gain('vent_chaud', -6), note: 'vent ancien qui se lève avec le virage de teinte' },
  { id: 'c2_tampon_millions', image: cale('tampon_claque', 'impact', I7.millions + 5), son: 'tampon_claque', gain_db: gain('tampon_claque'), note: 'tampon −6 MILLIONS D’ANNÉES (habillage, claque à « millions » + 5)' },
] as Cue[]).sort((a, b) => a.image - b.image);
