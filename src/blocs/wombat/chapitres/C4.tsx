import React from 'react';
import sons from '../sons.json';
import { CHAPITRES, Cue, SHOTS } from '../timing';
import { im } from './c4/commun';
import { PlanS07, T07 } from './c4/S07';
import { PlanCoupe, T08, T09 } from './c4/S0809';

// CHAPITRE C4 — L'INTESTIN (plans S07, S08, S09 ; phrases L07, L08, L09) : le cœur de l'explication, qui doit se
// comprendre sans le son.
//   S07 : la planche d'école. Le wombat en coupe, le tube qui s'allume, sort, se déroule et dépasse l'autobus (c4/S07.tsx) ;
//   S08 : la coupe ronde face à nous. Zones DURES et SOUPLES sous le curseur ;
//   S09 : Mondo presse le tube ; rond → coussin → carré net ; le cube sort, « pop » (S08 et S09 : c4/S0809.tsx,
//         un seul décor et une caméra qui ne coupe pas).
// `f` = image GLOBALE de la vidéo.

export const C4: React.FC<{ f: number }> = ({ f }) => {
  if (f < CHAPITRES.C4.from || f >= CHAPITRES.C4.to) return null;
  return f < SHOTS.S08.from ? <PlanS07 f={f} /> : <PlanCoupe f={f} />;
};

const S7 = SHOTS.S07, S8 = SHOTS.S08;
const SQUISH = ['squish_a', 'squish_b', 'squish_c', 'squish_a'] as const;

/** Repères sonores du chapitre (images GLOBALES = DÉBUT du fichier ; `son` = un nom du catalogue sons.json). */
export const CUES_C4: Cue[] = [
  // ——— S07 : la planche d'école ———
  { id: 'c4_s07_tube_allume', image: T07.arrivee - im(sons.tube_allume.repere_s.derniere_note), son: 'tube_allume', note: `la dernière note tombe quand la lumière arrive au bout du tube (image ${T07.arrivee}, « intestin ») ; le fichier commence ${S7.from - (T07.arrivee - im(sons.tube_allume.repere_s.derniere_note))} images AVANT la coupe de S07 : le faire entrer en fondu à la coupe` },
  { id: 'c4_s07_sort', image: T07.deplie - im(sons.whoosh_coupe_a.repere_s.arrivee), son: 'whoosh_coupe_a', gain_db: -14, note: 'le tube saute hors du ventre et commence à se dérouler' },
  { id: 'c4_s07_bus', image: T07.busPose - im(sons.pop_b.repere_s.pop), son: 'pop_b', gain_db: -9, note: 'l’autobus surgit (discret : le vrai « pop » est gardé pour les cubes)' },
  { id: 'c4_s07_ligne', image: T07.ligneFin - im(sons.ligne_mesure.repere_s.arret), son: 'ligne_mesure', note: 'le « tink » d’arrêt tombe quand « 10 MÈTRES » claque' },
  // ——— S08 : dur / souple ———
  { id: 'c4_s08_raccord', image: S8.from - im(sons.whoosh_coupe_b.repere_s.arrivee), son: 'whoosh_coupe_b', gain_db: -15, note: 'souffle de coupe S07 → S08, il s’arrête sur la coupe' },
  { id: 'c4_s08_couleurs', image: T08.couleurs + 2 - im(sons.tic_compteur_a.repere_s.tic), son: 'tic_compteur_a', note: 'les quatre zones se colorent' },
  ...T08.tocs.map((t, i): Cue => ({ id: `c4_s08_toc_${i + 1}`, image: t - im(sons.clic_coin_b.repere_s.clic), son: 'clic_coin_b', gain_db: -3, note: 'le curseur cogne la zone DURE : rien ne bouge' })),
  { id: 'c4_s08_mou', image: T08.mou + 2 - im(sons.squish_b.repere_s.pression), son: 'squish_b', gain_db: -13, note: 'le curseur enfonce la zone SOUPLE' },
  // ——— S09 : les contractions (la musique lit les squish_*) ———
  ...T09.pressions.map((p, i): Cue => ({ id: `c4_s09_squish_${i + 1}`, image: p + 2 - im(sons[SQUISH[i]].repere_s.pression), son: SQUISH[i], note: `contraction ${i + 1} sur ${T09.pressions.length} (pression maximale à l’image ${p + 2})` })),
  { id: 'c4_s09_coin_1', image: T09.coins[0] - im(sons.clic_coin_a.repere_s.clic), son: 'clic_coin_a', note: 'les coins se dessinent (équerres jaunes)' },
  { id: 'c4_s09_coin_2', image: T09.coins[1] - im(sons.clic_coin_b.repere_s.clic), son: 'clic_coin_b', note: 'carré net : les quatre coins claquent, « → COIN »' },
  { id: 'c4_s09_pop', image: T09.pop - im(sons.pop_d.repere_s.pop), son: 'pop_d', note: 'LEITMOTIV : le cube fini se pose sur l’établi, sur le silence après « coins »' },
].sort((a, b) => a.image - b.image);
