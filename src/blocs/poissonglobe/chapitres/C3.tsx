import React from 'react';
import { AbsoluteFill } from 'remotion';
import sons from '../sons.json';
import { CHAPITRES, SHOTS, motDe } from '../timing';
import type { Cue } from '../timing';
import { PlanS08, S08_ELLIPSE, S08_POUSSEES } from './c3/S08';
import { PlanS09, S09_JOURS } from './c3/S09';
import { PlanS10, S10_COUPS, S10_RECUL } from './c3/S10';

// CHAPITRE C3 — S08 (L08, il laboure, sillon après sillon), S09 (L09, accéléré jour/nuit, JOUR 1 → 8),
// S10 (L10, il décore les crêtes d'éclats de coquillages). f = image GLOBALE ; coupes franches aux bornes de SHOTS.

export const C3: React.FC<{ f: number }> = ({ f }) => (
  <AbsoluteFill style={{ background: '#0f3a4a' }}>
    {f < SHOTS.S09.from ? <PlanS08 f={f} /> : f < SHOTS.S10.from ? <PlanS09 f={f} /> : <PlanS10 f={f} />}
  </AbsoluteFill>
);

const im = (s: number) => Math.round(s * 30);
type Id = keyof typeof sons;
const g = (id: Id, d = 0) => ((sons[id] as { gain_db_conseille?: number }).gain_db_conseille ?? 0) + d;
const POSE: Id[] = ['coquillage_pose_a', 'coquillage_pose_b', 'coquillage_pose_c'];

/** Repères sonores du chapitre (images GLOBALES ; `son` = id de sons.json ; l'image marque le DÉBUT du fichier). */
export const CUES_C3: Cue[] = [
  { id: 'c3_ambiance', image: CHAPITRES.C3.from, son: 'ambiance_mer', gain_db: g('ambiance_mer', -8), note: `très basse, en boucle jusqu’à l’image ${CHAPITRES.C3.to}` },
  // ——— S08 : il laboure ———
  { id: 'c3_s08_laboure', image: SHOTS.S08.from, son: 'sable_laboure', gain_db: g('sable_laboure'), note: 'frottement continu des nageoires dans le sable' },
  ...S08_POUSSEES.map((t, i): Cue => ({ id: `c3_s08_gerbe${i + 1}`, image: t - im(sons.gerbe_grains.repere_s.jet), son: 'gerbe_grains', gain_db: g('gerbe_grains', i % 2 ? -5 : -3), note: 'poussée : gerbe de grains' })),
  { id: 'c3_s08_ellipse', image: S08_ELLIPSE - im(sons.whoosh_coupe_b.repere_s.arrivee), son: 'whoosh_coupe_b', gain_db: g('whoosh_coupe_b', -6), note: 'ellipse : 2e sillon' },
  { id: 'c3_s08_laboure2', image: S08_ELLIPSE, son: 'sable_laboure', gain_db: g('sable_laboure', -2), note: '2e sillon (recouvre la fin du premier)' },
  // ——— S09 : accéléré jour / nuit ———
  { id: 'c3_s09_whoosh', image: SHOTS.S09.from - im(sons.whoosh_coupe_a.repere_s.arrivee), son: 'whoosh_coupe_a', gain_db: g('whoosh_coupe_a', -4), note: 'coupe S08 → S09' },
  { id: 'c3_s09_balayage', image: SHOTS.S09.from, son: 'balayage_jour_nuit', gain_db: g('balayage_jour_nuit'), note: 'les jours défilent' },
  { id: 'c3_s09_jour1', image: SHOTS.S09.from + 2, son: 'tic_compteur_a', gain_db: -10, note: '« JOUR 1 » apparaît' },
  ...S09_JOURS.map((t, i): Cue => ({ id: `c3_s09_jour${i + 2}`, image: t - im(sons.jour_suivant.repere_s.impact), son: 'jour_suivant', gain_db: g('jour_suivant', i * 0.5), note: `« JOUR ${i + 2} »` })),
  { id: 'c3_s09_ding', image: S09_JOURS[S09_JOURS.length - 1], son: 'ding_compteur', gain_db: g('ding_compteur'), note: 'JOUR 8' },
  // ——— S10 : il décore ———
  { id: 'c3_s10_whoosh', image: SHOTS.S10.from - im(sons.whoosh_coupe_b.repere_s.arrivee), son: 'whoosh_coupe_b', gain_db: g('whoosh_coupe_b', -4), note: 'coupe S09 → S10' },
  ...S10_COUPS.map((t, i): Cue => ({ id: `c3_s10_coup${i + 1}`, image: t - im(sons.coquillage_pose_a.repere_s.impact), son: POSE[i % 3], gain_db: g(POSE[i % 3], i === 3 ? 1 : 0), note: i === 3 ? 'il replace l’éclat' : 'coup de museau sur l’éclat' })),
  { id: 'c3_s10_recul', image: S10_RECUL - im(sons.fwip_nageoire.repere_s.impact), son: 'fwip_nageoire', gain_db: g('fwip_nageoire', -2), note: 'il recule pour juger' },
  ...[0, 1, 2, 3, 4].map((i): Cue => ({ id: `c3_s10_perle${i + 1}`, image: motDe('L10', 'coquillages') + 6 + i * 9, son: POSE[(i + 1) % 3], gain_db: g(POSE[(i + 1) % 3], -7 - i), note: 'les crêtes se perlent de blanc (loin)' })),
];
