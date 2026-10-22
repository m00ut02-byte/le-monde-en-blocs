import React from 'react';
import { AbsoluteFill } from 'remotion';
import sons from '../sons.json';
import { SHOTS, ligne } from '../timing';
import type { Cue } from '../timing';
import { PlanS10, S10_GRAINES, S10_TOXIQUES } from './c4/S10';
import { PlanS11, S11_CROC, S11_GRIMACE, S11_POUCE } from './c4/S11';
import { PlanS12, S12_AILLEURS, S12_CAMP, S12_OUEST } from './c4/S12';
export { POSITION_TOXIQUE_C4 } from './c4/S10';

// CHAPITRE C4 (vidéo 16) — S10 (cycas, main retirée, Mondo 3, TOXIQUE), S11 (brochettes, larve croquée, pouce levé),
// S12 (globe, zone rouge sur « ouest » ; camp : le T-rex se dresse derrière le voyageur insouciant, Mondo 4 se cache
// les yeux jusqu'à SHOTS.S12.to ; la fin de marque est posée par l'assemblage). f = image GLOBALE ; coupes franches.

export const C4: React.FC<{ f: number }> = ({ f }) => (
  <AbsoluteFill style={{ background: '#2d4a2a' }}>{f < SHOTS.S11.from ? <PlanS10 f={f} /> : f < SHOTS.S12.from ? <PlanS11 f={f} /> : <PlanS12 f={f} />}</AbsoluteFill>
);

const im = (s: number) => Math.round(s * 30);
const S10 = SHOTS.S10, S11 = SHOTS.S11, S12 = SHOTS.S12;

/** Repères sonores du chapitre (images GLOBALES ; `son` = nom de sons.json ; l'image marque le DÉBUT du fichier). */
export const CUES_C4: Cue[] = [
  // ——— S10 : le cycas ———
  { id: 'c4_s10_whoosh', image: S10.from - im(sons.whoosh_coupe_a.repere_s.arrivee), son: 'whoosh_coupe_a', gain_db: -4, note: 'coupe S09 → S10' },
  { id: 'c4_s10_ambiance', image: S10.from, son: 'ambiance_foret', gain_db: -14, note: `forêt, en boucle jusqu’à ${S12.from}` },
  { id: 'c4_s10_graines', image: S10_GRAINES, son: 'scintillement_court', gain_db: -8, note: 'les graines orange s’éveillent (« graines »)' },
  { id: 'c4_s10_mondo', image: S10_TOXIQUES - im(sons.mondo_apparait.repere_s.pop), son: 'mondo_apparait', gain_db: -2, note: 'Mondo 3 jaillit entre la main et le cycas' },
  { id: 'c4_s10_toxique', image: S10_TOXIQUES + 2 - im(sons.tampon_toxique.repere_s.tampon), son: 'tampon_toxique', gain_db: -3, note: 'panneau TOXIQUE (« toxiques »)' },
  // ——— S11 : brochettes et larve ———
  { id: 'c4_s11_whoosh', image: S11.from - im(sons.whoosh_coupe_b.repere_s.arrivee), son: 'whoosh_coupe_b', gain_db: -4, note: 'coupe S10 → S11' },
  { id: 'c4_s11_feu', image: S11.from, son: 'feu_crepite', gain_db: -10, note: `feu, en boucle jusqu’à ${S12.from}, puis de ${S12_CAMP} à ${S12.to}` },
  { id: 'c4_s11_croc', image: S11_CROC - im(sons.larve_croc.repere_s.croc), son: 'larve_croc', note: 'il croque la larve' },
  { id: 'c4_s11_beurk', image: S11_GRIMACE, son: 'beurk_trombone', gain_db: -4, note: 'grimace « beurk »' },
  { id: 'c4_s11_pouce', image: S11_POUCE - im(sons.jingle_content.repere_s.pouce), son: 'jingle_content', gain_db: -3, note: 'pouce levé (« cuits »)' },
  // ——— S12 : globe puis T-rex ———
  { id: 'c4_s12_whoosh', image: S12.from - im(sons.whoosh_coupe_a.repere_s.arrivee), son: 'whoosh_coupe_a', gain_db: -4, note: 'coupe S11 → globe' },
  { id: 'c4_s12_ping', image: S12_OUEST - im(sons.alerte_ping.repere_s.ping), son: 'alerte_ping', gain_db: -4, note: 'zone rouge sur « ouest »' },
  { id: 'c4_s12_camp', image: S12_CAMP - im(sons.whoosh_coupe_b.repere_s.arrivee), son: 'whoosh_coupe_b', gain_db: -6, note: 'retour au camp (« Avec »)' },
  { id: 'c4_s12_ambiance', image: S12_CAMP, son: 'ambiance_foret', gain_db: -16, note: `forêt, en boucle jusqu’à ${S12.to}` },
  { id: 'c4_s12_feu', image: S12_CAMP, son: 'feu_crepite', gain_db: -14, note: `feu, en boucle jusqu’à ${S12.to}` },
  { id: 'c4_s12_mondo', image: S12_CAMP + 10 - im(sons.mondo_apparait.repere_s.pop), son: 'mondo_apparait', gain_db: -4, note: 'Mondo 4 surgit' },
  { id: 'c4_s12_gronde', image: S12_AILLEURS - im(sons.grondement_final.repere_s.sommet), son: 'grondement_final', note: 'le T-rex se dresse, grondement au sommet sur « ailleurs »' },
  { id: 'c4_s12_ohoh', image: S12_AILLEURS + 6 - im(sons.mondo_ohoh.repere_s.oh), son: 'mondo_ohoh', gain_db: -3, note: `Mondo ferme les yeux et tremble (fin de voix ${ligne('L12').to})` },
];
