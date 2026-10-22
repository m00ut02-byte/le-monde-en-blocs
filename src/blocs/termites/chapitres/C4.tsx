import React from 'react';
import { AbsoluteFill } from 'remotion';
import sons from '../sons.json';
import { FIN_MARQUE, SHOTS, motDe } from '../timing';
import type { Cue } from '../timing';
import { PlanS11, S11_2018, S11_COUPE, S11_DEFRICHEE } from './c4/S11';
import { PlanS12, S12_CREUSENT } from './c4/S12';
import { PlanS13, S13_COUPE, S13_GRAVATS } from './c4/S13';

// CHAPITRE C4 — la découverte et la chute : S11 (défrichage par bandes, le chercheur ébahi, 2018), S12 (coupe du sol
// au crépuscule, une boulette arrive encore au sommet), S13 (océan de buttes au coucher, puis macro : le termite fier,
// Mondo moment 4 assis à côté jusqu'à SHOTS.S13.to). f = image GLOBALE ; coupes franches. Aucun texte ici.

export const C4: React.FC<{ f: number }> = ({ f }) => (
  <AbsoluteFill style={{ background: '#1d1a2e' }}>{f < SHOTS.S12.from ? <PlanS11 f={f} /> : f < SHOTS.S13.from ? <PlanS12 f={f} /> : <PlanS13 f={f} />}</AbsoluteFill>
);

const im = (s: number) => Math.round(s * 30);
const S11 = SHOTS.S11;

/** Repères sonores du chapitre (images GLOBALES ; `son` = nom de sons.json ; l'image marque le DÉBUT du fichier). */
export const CUES_C4: Cue[] = [
  // ——— S11 : le défrichage ———
  { id: 'c4_s11_whoosh', image: S11.from - im(sons.whoosh_coupe_b.repere_s.arrivee), son: 'whoosh_coupe_b', note: 'coupe S10 → S11' },
  { id: 'c4_s11_vent', image: S11.from, son: 'vent_chaud', note: `en boucle jusqu’à ${SHOTS.S12.from}` },
  { id: 'c4_s11_insectes', image: S11.from, son: 'caatinga_insectes', gain_db: -4, note: `en boucle jusqu’à ${SHOTS.S12.from}` },
  { id: 'c4_s11_oiseaux', image: S11.from + 10, son: 'oiseaux_caatinga', gain_db: -6, note: `en boucle jusqu’à ${SHOTS.S12.from}` },
  { id: 'c4_s11_branches1', image: S11.from + 12 - im(sons.branches_seches_a.repere_s.casse), son: 'branches_seches_a', gain_db: -3, note: 'une bande d’arbustes tombe' },
  { id: 'c4_s11_branches2', image: S11.from + 36 - im(sons.branches_seches_b.repere_s.casse), son: 'branches_seches_b', gain_db: -4, note: 'bande suivante' },
  { id: 'c4_s11_eboule', image: S11_COUPE - 30, son: 'terre_eboule', gain_db: -10, note: 'terre qui glisse sous les souches, très bas' },
  { id: 'c4_s11_tampon', image: S11_2018 - im(sons.tampon_claque.repere_s.impact), son: 'tampon_claque', note: 'tampon « 2018 » de l’habillage (une seule fois si l’habillage pose ses propres repères) ; le chercheur ébahi au même instant' },
  { id: 'c4_s11_branches3', image: S11_DEFRICHEE - im(sons.branches_seches_b.repere_s.casse), son: 'branches_seches_b', gain_db: -8, note: 'au loin, sur « défrichée »' },
  // ——— S12 : le chantier continue ———
  { id: 'c4_s12_whoosh', image: SHOTS.S12.from - im(sons.whoosh_coupe_a.repere_s.arrivee), son: 'whoosh_coupe_a', note: 'coupe S11 → S12' },
  { id: 'c4_s12_air', image: SHOTS.S12.from, son: 'sous_sol_air', gain_db: -4, note: `en boucle jusqu’à ${SHOTS.S13.from}` },
  { id: 'c4_s12_vent', image: SHOTS.S12.from, son: 'vent_chaud', gain_db: -12, note: 'surface calme, très bas' },
  { id: 'c4_s12_pas', image: S12_CREUSENT - 30, son: 'petits_pas', gain_db: -8, note: 'la boulette héros remonte (30 images), couper à « creusent »' },
  { id: 'c4_s12_pose', image: S12_CREUSENT + 9 - im(sons.boulette_pose_b.repere_s.impact), son: 'boulette_pose_b', note: 'la boulette se pose au sommet de la butte du milieu' },
  // ——— S13 : la chute ———
  { id: 'c4_s13_whoosh', image: SHOTS.S13.from - im(sons.whoosh_coupe_b.repere_s.arrivee), son: 'whoosh_coupe_b', gain_db: -2, note: 'coupe S12 → S13' },
  { id: 'c4_s13_vent', image: SHOTS.S13.from, son: 'vent_chaud', gain_db: -4, note: `en boucle jusqu’à la fin de marque (${FIN_MARQUE.from})` },
  { id: 'c4_s13_insectes', image: SHOTS.S13.from, son: 'caatinga_insectes', gain_db: -12, note: `en boucle jusqu’à ${FIN_MARQUE.from}, très bas` },
  { id: 'c4_s13_macro', image: S13_COUPE - im(sons.whoosh_coupe_a.repere_s.arrivee), son: 'whoosh_coupe_a', gain_db: -8, note: 'coupe vers la macro du sommet' },
  { id: 'c4_s13_pas', image: S13_COUPE, son: 'petits_pas', gain_db: -10, note: 'le termite piétine, couper à « gravats »' },
  { id: 'c4_s13_mondo', image: S13_COUPE + 10 - im(sons.mondo_apparait.repere_s.pop), son: 'mondo_apparait', gain_db: -4, note: 'Mondo arrive d’un bond à droite du termite' },
  { id: 'c4_s13_assis', image: S13_COUPE + 18 - im(sons.boulette_pose_c.repere_s.impact), son: 'boulette_pose_c', gain_db: -8, note: 'Mondo se pose (s’assoit) sur les grains' },
  { id: 'c4_s13_fier', image: S13_GRAVATS - 2 - im(sons.grains_roulent.repere_s.debut), son: 'grains_roulent', gain_db: -8, note: `le termite se dresse, fier, sur « gravats » (${motDe('L13', 'gravats')})` },
  { id: 'c4_coupe', image: FIN_MARQUE.from, son: '_coupe_musique' },
];
