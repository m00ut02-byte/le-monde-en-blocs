import React from 'react';
import { CHAPITRES, Cue, SHOTS, motDe } from '../timing';
import { cale, gain } from './c2/commun';
import { PlanS04, S04_INSTANTS as I4 } from './c2/S04';
import { PlanS05, S05_INSTANTS as I5 } from './c2/S05';
import { PlanS06, S06_INSTANTS as I6, PLOUF, SORTI } from './c2/S06';
import { PlanS07, S07_INSTANTS as I7 } from './c2/S07';

// CHAPITRE C2 — le cœur dramatique, de nuit dans la chaloupe (vidéo 11, « la chaloupe du William Brown »).
// S04 la tempête : vague, fuite, on écope ; S05 le second se lève, sa lanterne passe sur les visages ;
// S06 Holmes : main sur l'épaule, bascule hors du cadre, plouf, visages détournés ; S07 Frank supplie, ses sœurs se
// lèvent main dans la main, l'eau noire et la lanterne qui tremble. Rien de macabre : personne dans l'eau, aucun coup.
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
  // ——— S04 : tempête ———
  { id: 'c2_coupe_s04', image: cale('whoosh_coupe_a', 'arrivee', SHOTS.S04.from), son: 'whoosh_coupe_a', note: 'coupe S03 → S04' },
  { id: 'c2_houle_tempete', image: SHOTS.S04.from, son: 'houle_tempete', gain_db: gain('houle_tempete'), note: 'boucle sur tout S04, fondu à la coupe vers S05' },
  { id: 'c2_pluie', image: SHOTS.S04.from, son: 'pluie_tempete', gain_db: gain('pluie_tempete'), note: 'boucle S04, puis très bas sur S05' },
  { id: 'c2_vague', image: cale('vague_passe', 'retombee', I4.vague + 16), son: 'vague_passe', gain_db: gain('vague_passe'), note: 'la vague passe par-dessus le plat-bord (plan extérieur)' },
  { id: 'c2_craque_s04', image: I4.vague + 22, son: 'coque_craque_b', gain_db: gain('coque_craque_b', -3) },
  { id: 'c2_fuite', image: I4.fuite, son: 'fuite_eau', gain_db: gain('fuite_eau'), note: 'le filet d’eau ; boucle, très bas ensuite jusqu’à la fin du chapitre' },
  { id: 'c2_ecope_rafale', image: I4.ecope, son: 'ecope_rafale', gain_db: gain('ecope_rafale'), note: 'fond des gestes d’écope' },
  { id: 'c2_ecope_1', image: cale('ecope_a', 'retombee', I4.ecope + 8), son: 'ecope_a', gain_db: gain('ecope_a') },
  { id: 'c2_ecope_2', image: cale('ecope_b', 'retombee', I4.chapeaux + 2), son: 'ecope_b', gain_db: gain('ecope_b'), note: 'sur « chapeaux »' },
  { id: 'c2_craque_s04b', image: I4.chapeaux + 10, son: 'coque_craque_c', gain_db: gain('coque_craque_c', -4) },
  // ——— S05 : l'ordre du second ———
  { id: 'c2_coupe_s05', image: cale('whoosh_coupe_b', 'arrivee', SHOTS.S05.from), son: 'whoosh_coupe_b', note: 'coupe S04 → S05' },
  { id: 'c2_houle_nuit', image: SHOTS.S05.from, son: 'houle_nuit', gain_db: gain('houle_nuit'), note: 'boucle S05 → fin du chapitre' },
  { id: 'c2_vent', image: SHOTS.S05.from, son: 'vent_nuit', gain_db: gain('vent_nuit'), note: 'boucle S05 → fin du chapitre' },
  { id: 'c2_craque_leve', image: I5.leve + 6, son: 'coque_craque_a', gain_db: gain('coque_craque_a', -2), note: 'le second se lève, la chaloupe grince' },
  { id: 'c2_lanterne_leve', image: I5.leve + 4, son: 'lanterne_leve', gain_db: gain('lanterne_leve') },
  { id: 'c2_flamme', image: I5.lanterne, son: 'lanterne_flamme', gain_db: gain('lanterne_flamme', -3), note: 'boucle, bas, jusqu’à la fin du chapitre' },
  // ——— S06 : Holmes ———
  { id: 'c2_coupe_s06', image: cale('whoosh_coupe_a', 'arrivee', SHOTS.S06.from), son: 'whoosh_coupe_a', gain_db: gain('whoosh_coupe_a', -3), note: 'coupe S05 → S06' },
  { id: 'c2_craque_holmes', image: I6.leve + 8, son: 'coque_craque_b', gain_db: gain('coque_craque_b', -2), note: 'Holmes se lève' },
  { id: 'c2_plouf_1', image: cale('plouf_a', 'impact', PLOUF), son: 'plouf_a', gain_db: gain('plouf_a'), note: 'la silhouette a quitté le cadre ; gerbe derrière les visages' },
  { id: 'c2_remous_1', image: PLOUF + 4, son: 'remous', gain_db: gain('remous') },
  { id: 'c2_plouf_2', image: cale('plouf_b', 'impact', SORTI + 26), son: 'plouf_b', gain_db: gain('plouf_b', -8), note: 'un autre, plus loin (« un par un »), hors champ' },
  // ——— S07 : Frank et ses sœurs ———
  { id: 'c2_coupe_s07', image: cale('whoosh_coupe_b', 'arrivee', SHOTS.S07.from), son: 'whoosh_coupe_b', gain_db: gain('whoosh_coupe_b', -4), note: 'coupe S06 → S07 (discret, gros plan)' },
  { id: 'c2_craque_soeurs', image: I7.soeurs + 4, son: 'coque_craque_c', gain_db: gain('coque_craque_c', -3), note: 'les sœurs se lèvent' },
  { id: 'c2_plouf_3', image: cale('plouf_a', 'impact', motDe('L07', 'mer') - 2), son: 'plouf_a', gain_db: gain('plouf_a', -6), note: 'hors champ, étouffé, sur la coupe vers l’eau noire' },
  { id: 'c2_remous_3', image: I7.eau, son: 'remous', gain_db: gain('remous', -2), note: 'l’eau noire et la lanterne qui tremble' },
] as Cue[]).sort((a, b) => a.image - b.image);
