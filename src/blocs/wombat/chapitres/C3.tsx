import React from 'react';
import { CHAPITRES, Cue, SHOTS } from '../timing';
import sons from '../sons.json';
import { essaisC3, im } from './c3/commun';
import type { EssaiC3 } from './c3/commun';
import { PlanS05, T05 } from './c3/S05';
import { PlanS06, T06 } from './c3/S06';

// CHAPITRE C3 — « L'énigme » (plans S05 et S06, phrases L05 et L06), look studio.
//   S05 : le tuyau rond sur la table, un cube posé pour comparer ; Mondo surgit, sa lune trace un rond puis un carré ;
//         la pâte sort… ronde, le wombat recule, perplexe ; le grand « ? » claque sur « rond ? » (c3/S05.tsx) ;
//   S06 : le tableau du schéma : la craie trace le carré pointillé, « SORTIE CARRÉE ? », le tampon « RATÉ » s'abat,
//         le wombat rougit et se tasse, le carré devient rond (c3/S06.tsx).
// `f` = image GLOBALE. Aucun numéro d'image en dur : chaque plan cale ses instants sur les mots (motDe) et les
// exporte (T05, T06) pour les repères sonores.

const Plan: React.FC<{ f: number; essai?: EssaiC3 }> = ({ f, essai }) => {
  if (f < CHAPITRES.C3.from || f >= CHAPITRES.C3.to) return null;
  return f < SHOTS.S06.from ? <PlanS05 f={f} essai={essai} /> : <PlanS06 f={f} essai={essai} />;
};

export const C3: React.FC<{ f: number }> = ({ f }) => {
  // mode essai (réglage des cadrages, voir c3/commun.tsx) : jamais actif dans la vidéo finale
  const essais = essaisC3();
  if (essais) {
    const e = essais[Math.min(essais.length - 1, Math.max(0, f - CHAPITRES.C3.from))];
    return <Plan f={e.f} essai={e} />;
  }
  return <Plan f={f} />;
};

/** Gain ABSOLU d'un repère : le gain conseillé du catalogue plus un écart en dB (négatif = plus discret). */
const gain = (son: string, ecart: number): number => {
  const conseille = (sons as unknown as Record<string, { gain_db_conseille?: number }>)[son]?.gain_db_conseille ?? 0;
  return Math.round((conseille + ecart) * 10) / 10;
};

/** Repères sonores du chapitre (images GLOBALES ; `son` = un nom du catalogue sons.json ; l'image marque le DÉBUT du fichier). */
export const CUES_C3: Cue[] = [
  // ——— S05 : la question ———
  { id: 'c3_coupe_s05', image: SHOTS.S05.from - im(sons.whoosh_coupe_a.repere_s.arrivee), son: 'whoosh_coupe_a', note: 'coupe S04 → S05 (rupture : le studio) : le « tup » du fichier tombe sur la coupe, Mondo surgit en même temps' },
  { id: 'c3_craie_mondo', image: T05.rond - im(sons.craie_tableau.repere_s.rond), son: 'craie_tableau', gain_db: gain('craie_tableau', -3), note: 'la lune de Mondo trace le rond (0,02 à 0,57 s du fichier) puis le carré : le premier trait droit du fichier tombe sur « coins »' },
  { id: 'c3_pate', image: T05.pate, son: 'pate_tuyau', note: 'la pâte ronde glisse hors du tuyau à partir de « avec » ; le « plop » du fichier (1,38 s) tombe sur son dernier petit coup, juste avant la coupe' },
  { id: 'c3_recul', image: T05.recul, son: 'tic_compteur_b', gain_db: gain('tic_compteur_b', -4), note: 'le wombat recule d’un bond (petit « toc » de pattes sur la table)' },
  { id: 'c3_question', image: T05.question - im(sons.question_claque.repere_s.impact), son: 'question_claque', note: 'le grand « ? » claque sur « rond ? »' },
  // ——— S06 : le schéma raté ———
  { id: 'c3_coupe_s06', image: SHOTS.S06.from - im(sons.whoosh_coupe_a.repere_s.arrivee), son: 'whoosh_coupe_a', gain_db: gain('whoosh_coupe_a', -3), note: 'coupe S05 → S06 (plus discret : même décor)' },
  ...T06.traits.map((t, k) => ({ id: `c3_craie_${k + 1}`, image: t - im(sons.craie_court.repere_s.trait), son: 'craie_court', gain_db: gain('craie_court', k % 2 ? -4 : -2), note: `la craie trace le carré pointillé, trait ${k + 1} sur 4` })),
  { id: 'c3_etiquette', image: T06.etiquette, son: 'tic_compteur_a', gain_db: gain('tic_compteur_a', -2), note: 'l’étiquette « SORTIE CARRÉE ? » se pose, sur « sortie »' },
  { id: 'c3_tampon', image: T06.rate - im(sons.tampon_rate.repere_s.impact), son: 'tampon_rate', gain_db: gain('tampon_rate', 2), note: 'le tampon « RATÉ » s’abat sur « Raté », dans le silence que la musique lui laisse (repère lu par la musique)' },
  { id: 'c3_craie_rond', image: T06.rond - im(sons.craie_court.repere_s.trait), son: 'craie_court', gain_db: gain('craie_court', -3), note: 'le carré se transforme en rond, sur « ronde » (le « wah-wah » est déjà dans la musique : wah_wah_deception non posé)' },
].sort((a, b) => a.image - b.image);
