import React from 'react';
import type { Cam } from '../../kit/camera';
import { CHAPITRES, Cue, SHOTS } from '../timing';
import sons from '../sons.json';
import { essaisC2, gain, im } from './c2/commun';
import { PlanS04, S04_INSTANTS as I4 } from './c2/S04';
import { PlanS05, S05_INSTANTS as I5 } from './c2/S05';

// CHAPITRE C2 — « Le démontage » : S04 (l'acheteur tire le pont à la corde, en vain ; grand recul, « 283 M », « ? » ;
// Mondo pose la question, mesure le pont, hausse la lune) et S05 (le pont se démonte, un ouvrier peint un numéro,
// les piles numérotées s'accumulent sur le quai, « 10 000 BLOCS »).
// f = image GLOBALE. Aucun numéro d'image en dur : tout vient de timing.ts ; chaque plan exporte ses instants
// (S0x_INSTANTS), repris ici par les repères sonores.

const Plan: React.FC<{ f: number; camEssai?: Cam }> = ({ f, camEssai }) => {
  if (f < CHAPITRES.C2.from || f >= CHAPITRES.C2.to) return null;
  if (f < SHOTS.S05.from) return <PlanS04 f={f} camEssai={camEssai} />;
  return <PlanS05 f={f} camEssai={camEssai} />;
};

export const C2: React.FC<{ f: number }> = ({ f }) => {
  // mode essai (réglage des cadrages, voir c2/commun.tsx) : jamais actif dans la vidéo finale
  const essais = essaisC2();
  if (essais) {
    const e = essais[Math.min(essais.length - 1, Math.max(0, f - CHAPITRES.C2.from))];
    return <Plan f={e.f} camEssai={e.cam} />;
  }
  return <Plan f={f} />;
};

const tics = (de: number, a: number, pas: number, id: string, ecart: number): Cue[] => {
  const out: Cue[] = [];
  for (let t = de, k = 0; t < a; t += pas, k++) {
    const son = k % 2 ? 'tic_compteur_b' : 'tic_compteur_a';
    out.push({ id: `${id}_${k}`, image: t - im(sons.tic_compteur_a.repere_s.tic), son, gain_db: gain(son, ecart) });
  }
  return out;
};

/** Repères sonores du chapitre (images GLOBALES ; `son` = nom du catalogue sons.json ; l'image marque le DÉBUT du fichier). */
export const CUES_C2: Cue[] = [
  // ——— S04, temps 1 : il tire le pont à la corde ———
  { id: 'c2_mondo', image: I4.surgit - im(sons.mondo_apparait.repere_s.pop), son: 'mondo_apparait', note: 'Mondo surgit en haut à droite, le pop quand il est en place' },
  { id: 'c2_corde', image: I4.coups[0], son: 'corde_grince', note: 'trois coups sur la corde (un toutes les 10 images) : les trois grincements du fichier (0 / 0,5 / 0,95 s) tombent à 5 images près' },
  { id: 'c2_corde_patine', image: I4.glisse + 2, son: 'corde_grince_court', gain_db: gain('corde_grince_court', -2), note: 'ses pieds patinent, la corde grince encore' },
  { id: 'c2_boing', image: I4.lache, son: 'boing_effort', gain_db: gain('boing_effort', 3), note: 'la corde lui claque des mains, sur « pont » : il se plie en deux' },
  // ——— S04, temps 2 : le grand recul ———
  { id: 'c2_recul', image: I4.coupe + 6 - im(sons.whoosh_recul.repere_s.sommet), son: 'whoosh_recul', gain_db: gain('whoosh_recul', -2), note: 'le souffle monte pendant qu’il patine ; sommet 6 images après la coupe (la caméra finit de reculer)' },
  ...tics(I4.ligneDebut + 2, I4.ligneFin - 2, 4, 'c2_ligne_tic', -3),
  { id: 'c2_283', image: I4.ligneFin, son: 'toc_b', gain_db: gain('toc_b', -3), note: '« 283 M » claque au bout de la ligne, sur « 300 »' },
  { id: 'c2_question', image: I4.question, son: 'question_pop', note: 'le grand « ? » sur « mètres », Mondo hausse la lune' },
  // ——— S05, temps 1 : le pont se démonte ———
  { id: 'c2_coupe_s05', image: SHOTS.S05.from - im(sons.whoosh_coupe_a.repere_s.arrivee), son: 'whoosh_coupe_a', note: 'coupe S04 → S05 : le « tup » tombe sur la coupe' },
  { id: 'c2_rafale', image: SHOTS.S05.from + 2, son: 'toc_rafale', note: 'les blocs partent de plus en plus vite (3,2 s) : couvre le démontage, puis reste en fond sous le pinceau' },
  { id: 'c2_retire_a', image: SHOTS.S05.from + 5 - im(sons.bloc_retire_a.repere_s.decolle), son: 'bloc_retire_a', note: 'premiers blocs du parapet qui se décollent' },
  { id: 'c2_retire_b', image: SHOTS.S05.from + 15 - im(sons.bloc_retire_b.repere_s.decolle), son: 'bloc_retire_b' },
  { id: 'c2_retire_c', image: SHOTS.S05.from + 25 - im(sons.bloc_retire_a.repere_s.decolle), son: 'bloc_retire_a', gain_db: gain('bloc_retire_a', -2) },
  // ——— S05, temps 2 : le pinceau, le compteur ———
  { id: 'c2_coupe_pinceau', image: I5.coupe1 - im(sons.whoosh_coupe_b.repere_s.arrivee), son: 'whoosh_coupe_b', gain_db: gain('whoosh_coupe_b', -3), note: 'coupe vers le très gros plan, sur « dix »' },
  { id: 'c2_pinceau', image: I5.traits[0], son: 'pinceau_x3', note: 'les trois coups de pinceau (0 / 0,48 / 0,98 s) : le fichier commence au premier trait' },
  ...tics(I5.compteur + 2, I5.ding - 1, 3, 'c2_compteur_tic', 0),
  { id: 'c2_ding', image: I5.ding, son: 'ding_compteur', note: '« 10 000 » claque sur « mille »' },
  { id: 'c2_blocs', image: I5.mention + 4, son: 'toc_court_b', note: '« BLOCS » se plaque sous le nombre' },
  // ——— S05, temps 3 : les piles sur le quai ———
  { id: 'c2_coupe_quai', image: I5.coupe2 - im(sons.whoosh_coupe_a.repere_s.arrivee), son: 'whoosh_coupe_a', gain_db: gain('whoosh_coupe_a', -3), note: 'coupe vers le quai, sur « chacun »' },
  { id: 'c2_pile_a', image: I5.coupe2 + 5, son: 'toc_court_a', note: 'les blocs se posent sur les piles' },
  { id: 'c2_pile_b', image: I5.coupe2 + 11, son: 'toc_court_c' },
  { id: 'c2_pile_c', image: I5.coupe2 + 17, son: 'toc_court_b' },
  { id: 'c2_pile_d', image: I5.coupe2 + 23, son: 'toc_a', gain_db: gain('toc_a', -2), note: 'le dernier bloc du premier plan, sur « numéroté »' },
];
