import React from 'react';
import type { Cam } from '../../kit/camera';
import { CHAPITRES, Cue, SHOTS } from '../timing';
import sons from '../sons.json';
import { essaisC2 } from './c2/commun';
import { PlanS03, S03_INSTANTS as I3 } from './c2/S03';
import { PlanS04, S04_INSTANTS as I4 } from './c2/S04';
import { PlanS05, S05_INSTANTS as I5 } from './c2/S05';

// CHAPITRE C2 — « Le problème » : S03 (pourquoi : le chalet inondé, le castor fier sur son barrage), S04 (la maquette :
// la route s'arrête net, le pointillé continue par-dessus les montagnes), S05 (le gag : castor en surchauffe, mule qui
// rue et détale). f = image GLOBALE. Aucun numéro d'image en dur : tout vient de timing.ts ; chaque plan exporte ses
// instants (S0x_INSTANTS), repris ici par les repères sonores.

const Plan: React.FC<{ f: number; camEssai?: Cam }> = ({ f, camEssai }) => {
  if (f < CHAPITRES.C2.from || f >= CHAPITRES.C2.to) return null;
  if (f < SHOTS.S04.from) return <PlanS03 f={f} camEssai={camEssai} />;
  if (f < SHOTS.S05.from) return <PlanS04 f={f} camEssai={camEssai} />;
  return <PlanS05 f={f} camEssai={camEssai} />;
};

export const C2: React.FC<{ f: number }> = ({ f }) => {
  // mode essai (réglage des cadrages, voir c2/commun.ts) : jamais actif dans la vidéo finale
  const essais = essaisC2();
  if (essais) {
    const e = essais[Math.min(essais.length - 1, Math.max(0, f - CHAPITRES.C2.from))];
    return <Plan f={e.f} camEssai={e.cam} />;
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

/** Repères sonores du chapitre (images GLOBALES ; `son` = nom du catalogue sons.json). */
export const CUES_C2: Cue[] = [
  // ——— S03 : le chalet inondé ———
  { id: 'c2_coupe_s03', image: SHOTS.S03.from - im(sons.whoosh_coupe_a.repere_s.arrivee), son: 'whoosh_coupe_a', note: 'coupe S02 → S03 : le « tup » du fichier tombe sur la coupe' },
  { id: 'c2_clapotis', image: SHOTS.S03.from, son: 'clapotis', note: 'fond du lac, en boucle jusqu’à la coupe de S04' },
  ...I3.ploufs.map((t, i): Cue => ({ id: `c2_patauge_${i + 1}`, image: t, son: 'plouf', gain_db: gain('plouf', -9), note: 'l’habitant patauge (petit, sous la voix)' })),
  { id: 'c2_eau_monte', image: I3.monte[0] - 4, son: 'eau_monte', note: 'l’eau monte d’un cran sur « inondaient »' },
  { id: 'c2_travelling_castor', image: I3.travelling[1] - im(sons.whoosh_coupe_b.repere_s.arrivee), son: 'whoosh_coupe_b', gain_db: gain('whoosh_coupe_b', -3), note: 'la caméra file jusqu’au castor : le « tup » tombe quand elle se pose sur lui' },
  { id: 'c2_castor_fier', image: I3.torse, son: 'tic_compteur_b', gain_db: gain('tic_compteur_b', -4), note: 'le castor bombe le torse (petit accent sec)' },
  // ——— S04 : la maquette ———
  { id: 'c2_tiret_1', image: I4.depart + 4, son: 'tic_compteur_a', gain_db: gain('tic_compteur_a', -6), note: 'les tirets du pointillé naissent (trois tics légers)' },
  { id: 'c2_tiret_2', image: I4.depart + 20, son: 'tic_compteur_b', gain_db: gain('tic_compteur_b', -6) },
  { id: 'c2_tiret_3', image: I4.depart + 36, son: 'tic_compteur_a', gain_db: gain('tic_compteur_a', -6) },
  { id: 'c2_bute', image: I4.bute, son: 'caisse_sol_table', gain_db: gain('caisse_sol_table', -4), note: 'la tête du pointillé bute contre la barrière : la route s’arrête net' },
  { id: 'c2_etiquette_route', image: I4.etiquette, son: 'tampon_claque', note: '« AUCUNE ROUTE » claque, sur « aucune »' },
  { id: 'c2_montagnes', image: Math.round((I4.monts[0] + I4.monts[1]) / 2) - im(sons.whoosh_recul.repere_s.sommet), son: 'whoosh_recul', gain_db: gain('whoosh_recul', -2), note: 'les montagnes se dressent, la caméra recule : le sommet du souffle tombe au milieu de la pousse' },
  { id: 'c2_arrivee_vallee', image: I4.arrivee, son: 'tic_compteur_b', note: 'le pointillé touche la vallée, juste avant la coupe' },
  // ——— S05 : le gag de la mule ———
  { id: 'c2_coupe_s05', image: SHOTS.S05.from - im(sons.whoosh_coupe_a.repere_s.arrivee), son: 'whoosh_coupe_a', note: 'coupe S04 → S05' },
  { id: 'c2_amb_sentier', image: SHOTS.S05.from, son: 'ambiance_vallee', note: 'fond très bas, jusqu’à la coupe de S06' },
  { id: 'c2_pas_mule', image: SHOTS.S05.from, son: 'pas_mule', note: 'la mule avance chargée (le fichier s’éteint pendant le gros plan)' },
  { id: 'c2_halete', image: I5.coupeCastor, son: 'halete_castor', note: 'gros plan : le castor halète, sur « Les castors surchauffaient »' },
  { id: 'c2_braiment', image: I5.sursaut, son: 'braiment_mule', note: 'yeux exorbités : braiment bref, juste avant « mules »' },
  { id: 'c2_ruade', image: I5.detente - im(sons.ruade.repere_s.impact), son: 'ruade', note: 'la détente des postérieurs (0,14 s dans le fichier) tombe sur « paniquaient »' },
  { id: 'c2_cri_castor', image: I5.detente + 2, son: 'cri_castor', gain_db: gain('cri_castor', -3), note: 'le castor secoué dans sa caisse' },
  { id: 'c2_galop', image: I5.galop, son: 'galop_eloigne', note: 'la mule détale ; le garde court derrière' },
  { id: 'c2_chapeau', image: I5.chapeau, son: 'toile_pop', gain_db: gain('toile_pop', -8), note: 'le chapeau du garde s’envole (petit coup d’air)' },
];
