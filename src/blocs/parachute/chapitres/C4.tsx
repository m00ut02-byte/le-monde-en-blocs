import React from 'react';
import sons from '../sons.json';
import { CHAPITRES, Cue, SHOTS } from '../timing';
import { PlanS08, T08 } from './c4/S08';
import { PlanS09, T09 } from './c4/S09';

// CHAPITRE C4 — GERONIMO (plans S08 et S09, phrases L08 et L09) : le cœur comique et tendre de la vidéo.
//   S08 : le terrain d'aviation. Présentation de Geronimo, puis trois largages de plus en plus courts (c4/S08.tsx) ;
//   S09 : gros plan au ras de l'herbe. Il soupire, retourne de lui-même dans la caisse, bras croisés ; le garde reste
//         les mains dans le vide (c4/S09.tsx).
// `f` = image GLOBALE de la vidéo. La coupe S08 → S09 est un changement de plan à SHOTS.S09.from.

export const C4: React.FC<{ f: number }> = ({ f }) => {
  if (f < CHAPITRES.C4.from || f >= CHAPITRES.C4.to) return null;
  return f < SHOTS.S09.from ? <PlanS08 f={f} /> : <PlanS09 f={f} />;
};

const S8 = SHOTS.S08, S9 = SHOTS.S09;
const im = (s: number) => Math.round(s * 30);
const CLACS = ['caisse_clac_a', 'caisse_clac_b', 'caisse_clac_c'];

/** Repères sonores du chapitre (images GLOBALES ; `son` = un nom du catalogue sons.json). */
export const CUES_C4: Cue[] = [
  // ——— S08 : le terrain, les trois essais ———
  { id: 'c4_s08_ambiance', image: S8.from, son: 'ambiance_vallee', gain_db: -24, note: 'fond du terrain (boucle, très bas), jusqu’à la fin de S09' },
  { id: 'c4_s08_etiquette', image: T08.etiquette, son: 'tampon_claque', gain_db: -13, note: 'l’étiquette « GERONIMO » se plante sur sa tête' },
  { id: 'c4_s08_toile_1', image: T08.coupes[0], son: 'toile_claque', gain_db: -10, note: 'essai 1 : la toile claque pendant la descente (coupe franche)' },
  ...T08.contacts.flatMap((c, i): Cue[] => [
    ...(i > 0 ? [{ id: `c4_s08_chute_${i + 1}`, image: c - im(sons.whoosh_coupe_a.repere_s.arrivee), son: 'whoosh_coupe_a', gain_db: -15, note: `essai ${i + 1} : la caisse retombe, le souffle s’arrête sur le contact` }] : []),
    { id: `c4_s08_sol_${i + 1}`, image: c, son: 'caisse_sol_herbe', gain_db: -8 - i, note: `essai ${i + 1} : la caisse touche l’herbe (le compteur « ESSAI N° ${i + 1} » claque)` },
    { id: `c4_s08_tic_${i + 1}`, image: c + 2, son: 'tic_compteur_b', note: `le compteur passe à ${i + 1}` },
    { id: `c4_s08_clac_${i + 1}`, image: T08.clacs[i], son: CLACS[i], note: 'LEITMOTIV : la caisse s’ouvre' },
  ]),
  { id: 'c4_s08_toile_sol', image: T08.contacts[0] + 6, son: 'toile_affaisse', gain_db: -16, note: 'la toile se couche derrière la caisse (essai 1 seulement, sous la voix)' },
  // ——— S09 : le moment tendre (peu de sons : la musique et la voix portent le plan) ———
  { id: 'c4_s09_raccord', image: S9.from - im(sons.whoosh_coupe_b.repere_s.arrivee), son: 'whoosh_coupe_b', gain_db: -16, note: 'souffle de coupe S08 → S09, il s’arrête sur la coupe' },
  { id: 'c4_s09_soupir', image: T09.soupir, son: 'soupir_castor', note: 'Geronimo regarde le garde et soupire (tout retombe)' },
  { id: 'c4_s09_pof', image: T09.mainsVides, son: 'tampon_claque', gain_db: -16, note: 'les mains du garde se referment sur le vide (petit « pof »)' },
  { id: 'c4_s09_plancher', image: T09.dedans, son: 'caisse_sol_table', gain_db: -13, note: 'Geronimo retombe sur le plancher de la caisse (bois)' },
  { id: 'c4_s09_croise', image: T09.croise, son: 'tic_compteur_a', note: 'il croise les bras d’un coup sec' },
].sort((a, b) => a.image - b.image);
