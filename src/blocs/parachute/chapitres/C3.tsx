import React from 'react';
import { CHAPITRES, Cue, SHOTS } from '../timing';
import sons from '../sons.json';
import { essaisC3 } from './c3/commun';
import type { EssaiC3 } from './c3/commun';
import { PlanS06, T06 } from './c3/S06';
import { PlanS07, T07 } from './c3/S07';

// CHAPITRE C3 — « L'idée » (plans S06 et S07, phrases L06 et L07).
//   S06 : le hangar à contre-jour : le garde entre, le tas de parachutes « SURPLUS · 1945 » lui dégringole dessus,
//         sa tête ressort, l'ampoule s'allume (c3/S06.tsx) ;
//   S07 : le plan technique sur la table d'atelier : la caisse descend, touche le plateau et s'ouvre comme une valise
//         (première apparition du « clac », le leitmotiv sonore) (c3/S07.tsx).
// `f` = image GLOBALE. Aucun numéro d'image en dur : chaque plan cale ses instants sur les mots (motDe) et les
// exporte (T06, T07) pour les repères sonores.

const Plan: React.FC<{ f: number; essai?: EssaiC3 }> = ({ f, essai }) => {
  if (f < CHAPITRES.C3.from || f >= CHAPITRES.C3.to) return null;
  return f < SHOTS.S07.from ? <PlanS06 f={f} essai={essai} /> : <PlanS07 f={f} essai={essai} />;
};

export const C3: React.FC<{ f: number }> = ({ f }) => {
  // mode essai (réglage des cadrages, voir c3/commun.ts) : jamais actif dans la vidéo finale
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
/** un nombre de secondes du catalogue, en images */
const im = (s: number) => Math.round(s * 30);

/** Repères sonores du chapitre (images GLOBALES ; `son` = un nom du catalogue sons.json). */
export const CUES_C3: Cue[] = [
  // ——— S06 : le hangar ———
  { id: 'c3_coupe_s06', image: SHOTS.S06.from - im(sons.whoosh_coupe_b.repere_s.arrivee), son: 'whoosh_coupe_b', note: 'coupe S05 → S06 : le « tup » du fichier tombe sur la coupe' },
  { id: 'c3_porte', image: T06.porteButee - im(sons.porte_hangar.repere_s.butee), son: 'porte_hangar', gain_db: gain('porte_hangar', -8), note: 'la butée du fichier (2,0 s) tombe quand la porte finit de s’ouvrir ; le roulement commence donc SOUS la fin de S05 (raccord son anticipé, très bas) : si cela gêne le gag de la mule, ne garder que la butée' },
  { id: 'c3_tampon', image: T06.tampon, son: 'tampon_claque', gain_db: gain('tampon_claque', -3), note: 'le pochoir « SURPLUS · 1945 » claque sur le ballot' },
  { id: 'c3_tas', image: T06.choc - 3, son: 'tas_tissu', note: 'le tas lui dégringole dessus : le « whoump » sur « il en restait », les paquets roulent ensuite' },
  { id: 'c3_tete', image: T06.sort, son: 'toile_pop', gain_db: gain('toile_pop', -5), note: 'sa tête ressort de l’éboulis (petit coup d’air feutré)' },
  { id: 'c3_ding_idee', image: T06.ding, son: 'ding_idee', note: 'l’ampoule surgit et s’allume, sur « plein »' },
  { id: 'c3_chapeau', image: T06.chapeau, son: 'tic_compteur_b', gain_db: gain('tic_compteur_b', -3), note: 'le chapeau lui retombe de travers sur la tête (petit « toc » sec)' },
  // ——— S07 : le plan technique ———
  { id: 'c3_toile', image: SHOTS.S07.from + 3, son: 'toile_claque', gain_db: gain('toile_claque', -6), note: 'la toile ballotte pendant la descente (bas, sous la voix)' },
  { id: 'c3_etiquette', image: T07.etiquette, son: 'tampon_claque', gain_db: gain('tampon_claque', -2), note: 'l’étiquette « S’OUVRE À L’ATTERRISSAGE » se pose, sur « s’ouvre »' },
  { id: 'c3_fleche_1', image: T07.fleches[0], son: 'tic_compteur_a', note: 'première flèche sur une charnière' },
  { id: 'c3_fleche_2', image: T07.fleches[1], son: 'tic_compteur_b', note: 'seconde flèche' },
  { id: 'c3_contact', image: T07.contact, son: 'caisse_sol_table', note: 'la caisse touche le plateau, sur « au »' },
  { id: 'c3_clac', image: T07.clac, son: 'caisse_clac_a', note: 'LEITMOTIV, première apparition : le CLAC sur « sol », dans le silence de la musique (impact à 0,011 s dans le fichier : moins d’une image)' },
  { id: 'c3_a_plat', image: T07.aPlat, son: 'caisse_sol_table', gain_db: gain('caisse_sol_table', -5), note: 'les deux flancs claquent à plat sur le plateau' },
  { id: 'c3_castor', image: T07.sursaut + 4, son: 'cri_castor', gain_db: gain('cri_castor', -5), note: 'le castor sursaute (petit « iip », APRÈS le clac pour ne pas le brouiller)' },
].sort((a, b) => a.image - b.image);
