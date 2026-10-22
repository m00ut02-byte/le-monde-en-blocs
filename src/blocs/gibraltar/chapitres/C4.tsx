import React from 'react';
import { AbsoluteFill } from 'remotion';
import sons from '../sons.json';
import { FIN_MARQUE, SHOTS } from '../timing';
import type { Cue } from '../timing';
import { PlanS11 } from './c4/S11';
import { PlanS12, S12_PLEINE } from './c4/S12';
import { PlanS13, S13_COUPE, S13_POSE, S13_SIFFLE, S13_TAPE } from './c4/S13';

// CHAPITRE C4 — la mer revient : S11 (falaise du bassin, l'eau monte à vue d'œil), S12 (la maquette se remplit en
// accéléré depuis Gibraltar, retour à la mer d'aujourd'hui sur « pleine »), S13 (le détroit d'aujourd'hui, Mondo
// moment 4 retire en douce le dernier bloc et sifflote jusqu'à SHOTS.S13.to). f = image GLOBALE ; coupes franches.
// Aucun texte ici (le calque global pose compteur et tampon).

export const C4: React.FC<{ f: number }> = ({ f }) => (
  <AbsoluteFill style={{ background: '#1d4f7a' }}>{f < SHOTS.S12.from ? <PlanS11 f={f} /> : f < SHOTS.S13.from ? <PlanS12 f={f} /> : <PlanS13 f={f} />}</AbsoluteFill>
);

const im = (s: number) => Math.round(s * 30);
const S11 = SHOTS.S11, S12 = SHOTS.S12, S13 = SHOTS.S13;

/** Repères sonores du chapitre (images GLOBALES ; `son` = nom de sons.json ; l'image marque le DÉBUT du fichier). */
export const CUES_C4: Cue[] = [
  // ——— S11 : l'eau monte contre la falaise ———
  { id: 'c4_s11_whoosh', image: S11.from - im(sons.whoosh_coupe_b.repere_s.arrivee), son: 'whoosh_coupe_b', note: 'coupe S10 → S11' },
  { id: 'c4_s11_eau', image: S11.from, son: 'eau_monte', note: `l’eau monte contre la falaise, jusqu’à ${S12.from}` },
  { id: 'c4_s11_ressac', image: S11.from + 4, son: 'vagues_ressac', gain_db: -8, note: `écume qui bat le pied, en boucle jusqu’à ${S12.from}` },
  { id: 'c4_s11_vent', image: S11.from, son: 'vent_chaud', gain_db: -10, note: `en boucle jusqu’à ${S12.from}` },
  // ——— S12 : la maquette se remplit ———
  { id: 'c4_s12_whoosh', image: S12.from - im(sons.whoosh_coupe_a.repere_s.arrivee), son: 'whoosh_coupe_a', note: 'coupe S11 → S12' },
  { id: 'c4_s12_chute', image: S12.from, son: 'cascade_gronde', gain_db: -10, note: `chute d’écume du goulet, à éteindre vers ${S12_PLEINE - 20}` },
  { id: 'c4_s12_eau', image: S12.from + 6, son: 'eau_monte', gain_db: -4, note: `le bleu revient partout, jusqu’à ${S13.from}` },
  { id: 'c4_s12_recul', image: S12.from + 10, son: 'whoosh_recul', gain_db: -6, note: 'la caméra recule vers toute la mer' },
  { id: 'c4_s12_mouettes', image: S12_PLEINE - 6, son: 'mouettes', gain_db: -10, note: `retour d’aujourd’hui sur « pleine », jusqu’à ${S13.from}` },
  // ——— S13 : le détroit d'aujourd'hui, Mondo retire le dernier bloc ———
  { id: 'c4_s13_whoosh', image: S13.from - im(sons.whoosh_coupe_b.repere_s.arrivee), son: 'whoosh_coupe_b', gain_db: -2, note: 'coupe S12 → S13' },
  { id: 'c4_s13_courant', image: S13.from, son: 'courant_detroit', gain_db: -8, note: `en boucle jusqu’à ${FIN_MARQUE.from}` },
  { id: 'c4_s13_vagues', image: S13.from, son: 'vagues_ressac', gain_db: -8, note: `en boucle jusqu’à ${FIN_MARQUE.from}` },
  { id: 'c4_s13_mouettes', image: S13.from + 8, son: 'mouettes', gain_db: -12, note: `en boucle jusqu’à ${FIN_MARQUE.from}` },
  { id: 'c4_s13_pres', image: S13_COUPE - im(sons.whoosh_coupe_a.repere_s.arrivee), son: 'whoosh_coupe_a', gain_db: -8, note: 'coupe vers le dernier bloc et Mondo' },
  { id: 'c4_s13_tape', image: S13_TAPE - im(sons.pop_etiquette_a.repere_s.pop), son: 'pop_etiquette_a', gain_db: -6, note: 'pichenette de la lune sur le dernier bloc' },
  { id: 'c4_s13_leve', image: S13_TAPE + 1 - im(sons.bloc_pierre_pose_c.repere_s.impact), son: 'bloc_pierre_pose_c', gain_db: -10, note: 'le bloc s’arrache du mur' },
  { id: 'c4_s13_pose', image: S13_POSE - im(sons.bloc_pierre_pose_b.repere_s.impact), son: 'bloc_pierre_pose_b', gain_db: -2, note: 'le bloc retombe sur la plage' },
  { id: 'c4_s13_siffle', image: S13_SIFFLE - im(sons.mondo_siffle.repere_s.debut), son: 'mondo_siffle', note: 'Mondo sifflote, l’air de rien' },
  { id: 'c4_coupe', image: FIN_MARQUE.from, son: '_coupe_musique' },
];
