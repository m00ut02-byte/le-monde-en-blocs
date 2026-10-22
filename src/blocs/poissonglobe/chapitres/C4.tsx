import React from 'react';
import { AbsoluteFill } from 'remotion';
import sons from '../sons.json';
import { CHAPITRES, SHOTS, motDe } from '../timing';
import type { Cue } from '../timing';
import { PONTE } from '../../persos/PoissonGlobe';
import { PlanS11, S11_ARRET, S11_COEURS, S11_ENTREE, S11_MONDO } from './c4/S11';
import { PlanS12, S12_PIROUETTE, S12_PONDRE, S12_PREMIER_OEUF } from './c4/S12';
import { PlanS13, S13_CALME, S13_COURANT } from './c4/S13';

// CHAPITRE C4 — S11 (L11, la femelle arrive, le mâle ému ; Mondo moment 3 : cœurs), S12 (L12, inspection au doré,
// ponte au centre, pirouette), S13 (L13, coupe : le labyrinthe calme le courant autour des œufs).
// f = image GLOBALE ; coupes franches aux bornes de SHOTS.

export const C4: React.FC<{ f: number }> = ({ f }) => (
  <AbsoluteFill style={{ background: '#1d4a5a' }}>{f < SHOTS.S12.from ? <PlanS11 f={f} /> : f < SHOTS.S13.from ? <PlanS12 f={f} /> : <PlanS13 f={f} />}</AbsoluteFill>
);

const im = (s: number) => Math.round(s * 30);
type Son = { gain_db_conseille?: number; repere_s?: Record<string, number | number[]> };
const g = (id: keyof typeof sons, d = 0) => ((sons[id] as Son).gain_db_conseille ?? 0) + d;

/** Repères sonores du chapitre (images GLOBALES ; `son` = id de sons.json ; l'image marque le DÉBUT du fichier). */
export const CUES_C4: Cue[] = [
  { id: 'c4_ambiance', image: CHAPITRES.C4.from, son: 'ambiance_mer', gain_db: g('ambiance_mer', -8), note: `en boucle jusqu’à l’image ${CHAPITRES.C4.to}, très basse` },
  // ——— S11 ———
  { id: 'c4_s11_femelle', image: S11_ARRET - 4 - im(sons.femelle_arrive.repere_s.etincelles[0]), son: 'femelle_arrive', gain_db: g('femelle_arrive'), note: 'étincelles quand la femelle arrive près de lui' },
  { id: 'c4_s11_fwip', image: S11_ENTREE + 2, son: 'fwip_nageoire', gain_db: g('fwip_nageoire', -4), note: 'elle entre dans le cadre' },
  { id: 'c4_s11_mondo', image: S11_MONDO - im(sons.mondo_apparait.repere_s.pop), son: 'mondo_apparait', gain_db: g('mondo_apparait', -3), note: 'Mondo surgit en haut à gauche' },
  { id: 'c4_s11_coeurs', image: S11_COEURS[0], son: 'coeurs_pling', gain_db: g('coeurs_pling', 2), note: 'trois cœurs (0 / 0,17 / 0,34 s)' },
  // ——— S12 ———
  { id: 'c4_s12_coupe', image: SHOTS.S12.from - im(sons.whoosh_coupe_b.repere_s.arrivee), son: 'whoosh_coupe_b', gain_db: g('whoosh_coupe_b', -6), note: 'coupe S11 → S12 (douce)' },
  { id: 'c4_s12_hmm', image: motDe('L12', 'inspecte') + 6, son: 'question_pop', gain_db: g('question_pop', -8), note: 'elle inspecte, l’air critique (petit « boing » discret)' },
  { id: 'c4_s12_file', image: S12_PONDRE - 14, son: 'fwip_nageoire', gain_db: g('fwip_nageoire', -2), note: 'elle file au centre' },
  { id: 'c4_s12_pose', image: S12_PONDRE + PONTE.pose, son: 'sable_coup', gain_db: g('sable_coup', -8), note: 'elle se pose sur le sable' },
  { id: 'c4_s12_oeuf1', image: S12_PREMIER_OEUF, son: 'oeuf_pop_a', gain_db: g('oeuf_pop_a', -1), note: 'premier œuf' },
  { id: 'c4_s12_oeufs', image: S12_PREMIER_OEUF + 4, son: 'oeufs_pondus', gain_db: g('oeufs_pondus', -2), note: 'les œufs sortent un à un' },
  { id: 'c4_s12_oeuf2', image: S12_PREMIER_OEUF + 20, son: 'oeuf_pop_b', gain_db: g('oeuf_pop_b', -4) },
  { id: 'c4_s12_pirouette', image: S12_PIROUETTE + 6, son: 'fwip_nageoire', gain_db: g('fwip_nageoire'), note: 'pirouette de joie du mâle' },
  { id: 'c4_s12_joie', image: S12_PIROUETTE + 18, son: 'oeuf_pop_c', gain_db: g('oeuf_pop_c', -6), note: 'fin de pirouette (petit pop joyeux)' },
  // ——— S13 ———
  { id: 'c4_s13_coupe', image: SHOTS.S13.from - im(sons.whoosh_coupe_a.repere_s.arrivee), son: 'whoosh_coupe_a', gain_db: g('whoosh_coupe_a', -3), note: 'coupe vers le schéma en coupe' },
  { id: 'c4_s13_courant', image: S13_COURANT + 8 - im(sons.courant_souffle.repere_s.sommet), son: 'courant_souffle', gain_db: g('courant_souffle'), note: 'le courant s’installe' },
  { id: 'c4_s13_calme', image: S13_CALME, son: 'ding', gain_db: g('ding', 2), note: 'halo doré sur les œufs immobiles' },
];
