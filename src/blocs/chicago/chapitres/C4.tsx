import React from 'react';
import { AbsoluteFill } from 'remotion';
import sons from '../sons.json';
import { FIN_MARQUE, SHOTS, motDe } from '../timing';
import type { Cue } from '../timing';
import { PlanS09, S09_CRANS, S09_MARCHES } from './c4/S09';
import { PlanS10, S10_JOURS, T_MONDO, T_RIRE } from './c4/S10';

// CHAPITRE C4 — S09 (L09, le pâté de Lake Street monte de 1,40 m en 5 jours, boutiques ouvertes) et S10 (L10, l'hôtel :
// l'escalier de l'entrée de plus en plus raide ; Mondo moment 3, reste jusqu'à la fin de marque). f = image GLOBALE ;
// coupes franches aux bornes de SHOTS.

export const C4: React.FC<{ f: number }> = ({ f }) => (
  <AbsoluteFill style={{ background: '#1a120c' }}>{f < SHOTS.S10.from ? <PlanS09 f={f} /> : <PlanS10 f={f} />}</AbsoluteFill>
);

const im = (s: number) => Math.round(s * 30);
const g = (id: keyof typeof sons, d = 0) => ((sons[id] as { gain_db_conseille?: number }).gain_db_conseille ?? 0) + d;

/** Repères sonores du chapitre (images GLOBALES ; `son` = id de sons.json ; l'image marque le DÉBUT du fichier). */
export const CUES_C4: Cue[] = [
  // ——— S09 : l'îlot de Lake Street ———
  { id: 'c4_s09_whoosh', image: SHOTS.S09.from - im(sons.whoosh_coupe_a.repere_s.arrivee), son: 'whoosh_coupe_a', gain_db: g('whoosh_coupe_a', -4), note: 'coupe S08 → S09 (à ne garder qu’une fois si C3 la pose aussi)' },
  { id: 'c4_s09_rue', image: SHOTS.S09.from, son: 'rue_1860', gain_db: g('rue_1860'), note: `en boucle jusqu’à la fin de marque (image ${FIN_MARQUE.from}), fondu court à la coupe` },
  { id: 'c4_s09_monte', image: S09_CRANS[0] - 8, son: 'immeuble_monte', gain_db: g('immeuble_monte', -2), note: 'grondement tenu sous les cinq crans' },
  ...S09_CRANS.flatMap((c, k): Cue[] => [
    { id: `c4_s09_cran${k + 1}`, image: c - im(sons.cliquets_rafale.repere_s.clac), son: 'cliquets_rafale', gain_db: g('cliquets_rafale', -11 + k), note: `cran ${k + 1} : rafale de cliquets (bas, sous les mots)` },
    { id: `c4_s09_jour${k + 1}`, image: c - im(sons[k % 2 ? 'tic_compteur_b' : 'tic_compteur_a'].repere_s.tic), son: k % 2 ? 'tic_compteur_b' : 'tic_compteur_a', gain_db: -9, note: `« JOUR ${k + 1} » claque` },
  ]),
  { id: 'c4_s09_saut1', image: S09_CRANS[0] - im(sons.whoosh_saut.repere_s.cale), son: 'whoosh_saut', gain_db: g('whoosh_saut', -3), note: 'premier cran du pâté' },
  { id: 'c4_s09_saut5', image: S09_CRANS[4] - im(sons.whoosh_saut.repere_s.cale), son: 'whoosh_saut', gain_db: g('whoosh_saut', -1), note: 'dernier cran (1,40 m atteint)' },
  { id: 'c4_s09_ding', image: S09_CRANS[4] + 1, son: 'ding_compteur', gain_db: g('ding_compteur'), note: 'JOUR 5 et « 1,40 M » claquent ensemble' },
  { id: 'c4_s09_marches', image: S09_MARCHES, son: 'pas_escalier_bois', gain_db: g('pas_escalier_bois', -9), note: 'le client grimpe l’escalier de planches de l’épicerie (loin, bas)' },
  // ——— S10 : l'hôtel Tremont ———
  { id: 'c4_s10_whoosh', image: SHOTS.S10.from - im(sons.whoosh_coupe_b.repere_s.arrivee), son: 'whoosh_coupe_b', gain_db: g('whoosh_coupe_b', -4), note: 'coupe S09 → S10' },
  { id: 'c4_s10_pas', image: SHOTS.S10.from + 4 + 14, son: 'pas_escalier_bois', gain_db: g('pas_escalier_bois', -5), note: 'le client sort sur le perron (trois pas sur les planches du vestibule)' },
  ...S10_JOURS.flatMap((j, k): Cue[] => [
    { id: `c4_s10_coupe${k + 1}`, image: j - im(sons[k === 2 ? 'whoosh_coupe_a' : 'whoosh_coupe_b'].repere_s.arrivee), son: k === 2 ? 'whoosh_coupe_a' : 'whoosh_coupe_b', gain_db: g('whoosh_coupe_a', -3 + k), note: `coupe : jour ${[1, 3, 5][k]}` },
    { id: `c4_s10_jour${k + 1}`, image: j + 1, son: k % 2 ? 'tic_compteur_b' : 'tic_compteur_a', gain_db: -9, note: `« JOUR ${[1, 3, 5][k]} »` },
  ]),
  { id: 'c4_s10_surpris', image: S10_JOURS[1] + 2, son: 'question_pop', gain_db: g('question_pop', -6), note: 'jour 3 : il baisse les yeux sur l’escalier, surpris (petit « boing »)' },
  { id: 'c4_s10_ding', image: S10_JOURS[2] + 2, son: 'ding_compteur', gain_db: g('ding_compteur', -2), note: 'JOUR 5' },
  { id: 'c4_s10_gratte', image: S10_JOURS[2] + 11 - im(sons.gratte_tete.repere_s.grattements[0]), son: 'gratte_tete', gain_db: g('gratte_tete'), note: 'il se gratte la tête sous le chapeau (« hmm » à +0,7 s)' },
  { id: 'c4_s10_mondo', image: T_MONDO - im(sons.mondo_apparait.repere_s.pop), son: 'mondo_apparait', gain_db: g('mondo_apparait', -2), note: 'Mondo surgit à gauche' },
  { id: 'c4_s10_rire', image: T_RIRE - im(sons.mondo_rit.repere_s.debut), son: 'mondo_rit', gain_db: g('mondo_rit'), note: 'Mondo rit en se tenant le ventre' },
  { id: 'c4_coupe', image: FIN_MARQUE.from, son: '_coupe_musique' },
];
