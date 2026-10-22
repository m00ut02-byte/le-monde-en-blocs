import React from 'react';
import type { Cam } from '../../kit/camera';
import { CHAPITRES, Cue, SHOTS } from '../timing';
import sons from '../sons.json';
import { essaisC2, gain, im } from './c2/commun';
import { PlanS03, S03_INSTANTS as I3 } from './c2/S03';
import { PlanS04, S04_INSTANTS as I4 } from './c2/S04';

// CHAPITRE C2 — « Pourquoi des cubes » : S03 (la nuit : il pose les pattes sur la souche, « pop », étiquettes
// « PIERRE » et « SOUCHE ») et S04 (la démonstration en deux moitiés sur la pierre bombée : la boulette roule et
// disparaît, le cube reste malgré la rafale, le second wombat renifle et repart, « NE ROULE PAS »).
// f = image GLOBALE. Aucun numéro d'image en dur : tout vient de timing.ts ; chaque plan exporte ses instants
// (S0x_INSTANTS), repris ici par les repères sonores.

const Plan: React.FC<{ f: number; camEssai?: Cam }> = ({ f, camEssai }) => {
  if (f < CHAPITRES.C2.from || f >= CHAPITRES.C2.to) return null;
  if (f < SHOTS.S04.from) return <PlanS03 f={f} camEssai={camEssai} />;
  return <PlanS04 f={f} camEssai={camEssai} />;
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

/** Repères sonores du chapitre (images GLOBALES ; `son` = nom du catalogue sons.json ; l'image marque le DÉBUT du fichier). */
export const CUES_C2: Cue[] = [
  // ——— S03 : la nuit, la souche ———
  { id: 'c2_amb_nuit', image: SHOTS.S03.from, son: 'ambiance_nuit', note: 'fond de nuit, en boucle jusqu’à la coupe de S05 (fin du chapitre)' },
  { id: 'c2_trot', image: I3.pose - im(sons.trottine_wombat.repere_s.pas[7]), son: 'trottine_wombat', gain_db: gain('trottine_wombat', -3), note: 'il arrive en trottinant : on l’entend avant la coupe, le dernier petit pas tombe quand les pattes se posent sur la souche' },
  { id: 'c2_pop_souche', image: I3.pop - im(sons.pop_b.repere_s.pop), son: 'pop_b', note: 'LEITMOTIV : le troisième cube coiffe la pile de la souche' },
  { id: 'c2_content', image: I3.sol + 3, son: 'grognement_content', gain_db: gain('grognement_content', -3), note: 'redescendu, il se trémousse, satisfait' },
  { id: 'c2_etiq_pierre', image: I3.pierre - im(sons.tic_compteur_a.repere_s.tic), son: 'tic_compteur_a', note: '« PIERRE » claque sur « pierres »' },
  { id: 'c2_etiq_souche', image: I3.souche - im(sons.tic_compteur_b.repere_s.tic), son: 'tic_compteur_b', note: '« SOUCHE » claque sur « souches » (clin d’œil de marimba de la musique)' },
  // ——— S04 : la démonstration ———
  { id: 'c2_coupe_s04', image: SHOTS.S04.from - im(sons.whoosh_coupe_a.repere_s.arrivee), son: 'whoosh_coupe_a', note: 'coupe S03 → S04 : le « tup » du fichier tombe sur la coupe' },
  { id: 'c2_separateur', image: I4.separe - im(sons.tic_compteur_b.repere_s.tic), son: 'tic_compteur_b', gain_db: gain('tic_compteur_b', -2), note: 'la barre qui coupe l’écran en deux claque en bas' },
  { id: 'c2_boulette', image: I4.bord - im(sons.boulette_roule.repere_s.bord), son: 'boulette_roule', note: 'la boulette roule ; le « tic » du bord (1,45 s) tombe quand elle décroche, sur « territoire » ; chute dans l’herbe juste après' },
  { id: 'c2_rafale', image: I4.pic - im(sons.rafale_vent.repere_s.sommet), son: 'rafale_vent', note: 'la rafale couche l’herbe : sommet sur « un cube », le cube ne bouge pas' },
  { id: 'c2_trot_voisin', image: I4.arrive - im(sons.trottine_wombat.repere_s.pas[7]), son: 'trottine_wombat', gain_db: gain('trottine_wombat', -7), note: 'le second wombat arrive par le fond (très bas, sous la rafale)' },
  { id: 'c2_renifle', image: I4.arrive + 1, son: 'reniflement', gain_db: gain('reniflement', -2), note: 'il renifle le cube' },
  { id: 'c2_etiq_roule', image: I4.etiquette - im(sons.clic_coin_a.repere_s.clic), son: 'clic_coin_a', gain_db: gain('clic_coin_a', 3), note: '« NE ROULE PAS » claque sur « roule » ; le wombat sursaute' },
];
