import React from 'react';
import { AbsoluteFill } from 'remotion';
import sons from '../sons.json';
import { FIN_MARQUE, SHOTS } from '../timing';
import type { Cue } from '../timing';
import { PlanS13, S13_ALORS, S13_DRAINS_DE, S13_SUINTE, S13_TUYAUX_CLAC } from './c4/S13';
import { PlanS14, S14_FILTRE_DE, S14_NAPPE, S14_PROPRE } from './c4/S14';
import {
  PlanS15, S15_ECOULE, S15_FELICITATIONS, S15_JOIE, S15_MONDO, S15_POSE, S15_RECUL, S15_ROULEAU_IMPACT, S15_VERROU_CLIC, S15_VERROU_POSE,
} from './c4/S15';

// CHAPITRE C4 (vidéo 15) — S13 (gravier et drains percés en peigne, l'eau suinte), S14 (l'eau descend dans le sol en
// s'éclaircissant jusqu'à la nappe), S15 (rouleau et verrou dans la salle de bain ; grand recul sur tout le circuit,
// Mondo moment 3 sort de la salle de bain et reste jusqu'à SHOTS.S15.to). f = image GLOBALE ; coupes franches.
// Aucun texte ici.

export const C4: React.FC<{ f: number }> = ({ f }) => (
  <AbsoluteFill style={{ background: '#a8cdf5' }}>{f < SHOTS.S14.from ? <PlanS13 f={f} /> : f < SHOTS.S15.from ? <PlanS14 f={f} /> : <PlanS15 f={f} />}</AbsoluteFill>
);

const im = (s: number) => Math.round(s * 30);
const S13 = SHOTS.S13, S14 = SHOTS.S14, S15 = SHOTS.S15;
const CLACS = ['clac_a', 'clac_b', 'clac_c'] as const;

/** Repères sonores du chapitre (images GLOBALES ; `son` = nom de sons.json ; l'image marque le DÉBUT du fichier). */
export const CUES_C4: Cue[] = [
  // ——— S13 : la fosse en service, gravier, drains percés, suintement ———
  { id: 'c4_s13_whoosh', image: S13.from - im(sons.whoosh_coupe_b.repere_s.arrivee), son: 'whoosh_coupe_b', gain_db: -2, note: 'coupe S12 → S13' },
  { id: 'c4_s13_bulles', image: S13.from, son: 'fosse_bulles', gain_db: -18, note: `ambiance de fosse, en boucle jusqu’à ${S15.from}` },
  { id: 'c4_s13_oiseaux', image: S13.from, son: 'oiseaux_printemps', gain_db: -10, note: `en boucle jusqu’à ${FIN_MARQUE.from}` },
  { id: 'c4_s13_gravier', image: S13_DRAINS_DE - im(sons.gravier_deverse.repere_s.debut), son: 'gravier_deverse', gain_db: -2, note: `le gravier des tranchées se déverse (« Alors » ${S13_ALORS})` },
  ...S13_TUYAUX_CLAC.map((a, i) => ({
    id: `c4_s13_drain${i + 1}`,
    image: a - im(sons[CLACS[i]].repere_s.clac),
    son: CLACS[i],
    gain_db: i === 0 ? 0 : -3,
    note: `tuyau percé ${i + 1} sur 3 dans sa tranchée (le 1er sur « drains »)`,
  })),
  { id: 'c4_s13_suinte', image: S13_SUINTE, son: 'suintement', gain_db: -16, note: `l’eau suinte par les trous (« gravier »), en boucle jusqu’à ${S15.from}` },
  // ——— S14 : filtration jusqu'à la nappe ———
  { id: 'c4_s14_whoosh', image: S14.from - im(sons.whoosh_coupe_a.repere_s.arrivee), son: 'whoosh_coupe_a', gain_db: -4, note: 'coupe S13 → S14' },
  { id: 'c4_s14_eclaircit', image: S14_PROPRE - im(sons.eau_s_eclaircit.repere_s.clair), son: 'eau_s_eclaircit', gain_db: -4, note: `l’eau descend et devient limpide sur « propre » (filtration depuis ${S14_FILTRE_DE})` },
  { id: 'c4_s14_nappe', image: S14_NAPPE + 1 - im(sons.goutte_nappe.repere_s.plic), son: 'goutte_nappe', note: 'l’eau touche la nappe (« nappe »)' },
  // ——— S15 : rouleau, verrou, Félicitations, recul, Mondo ———
  { id: 'c4_s15_whoosh', image: S15.from - im(sons.whoosh_coupe_b.repere_s.arrivee), son: 'whoosh_coupe_b', gain_db: -4, note: 'coupe S14 → S15 (salle de bain)' },
  { id: 'c4_s15_rouleau', image: S15_ROULEAU_IMPACT - im(sons.rouleau_pop.repere_s.pop), son: 'rouleau_pop', note: 'le rouleau se pose (« rouleau »)' },
  { id: 'c4_s15_rouleau_clac', image: S15_ROULEAU_IMPACT - im(sons.clac_a.repere_s.clac), son: 'clac_a', gain_db: -6, note: 'clac du leitmotiv sous le pop' },
  { id: 'c4_s15_verrou_pose', image: S15_VERROU_POSE - im(sons.clac_b.repere_s.clac), son: 'clac_b', gain_db: -4, note: 'la plaque du verrou se pose' },
  { id: 'c4_s15_verrou', image: S15_VERROU_CLIC - im(sons.verrou_clic.repere_s.clic), son: 'verrou_clic', note: 'la targette se ferme, voyant rouge (« verrou »)' },
  { id: 'c4_s15_ding', image: S15_FELICITATIONS - im(sons.felicitations_ding.repere_s.accord), son: 'felicitations_ding', note: '« Félicitations »' },
  { id: 'c4_s15_recul', image: S15_RECUL + 27 - im(sons.whoosh_recul.repere_s.sommet), son: 'whoosh_recul', gain_db: -4, note: 'grand recul sur tout le circuit' },
  { id: 'c4_s15_devale', image: S15_RECUL + 6, son: 'colonne_devale', gain_db: -10, note: 'la dernière chasse dévale la colonne' },
  { id: 'c4_s15_ecoule', image: S15_ECOULE, son: 'eau_tuyau', gain_db: -16, note: "l’eau file sous le jardin (pente douce)" },
  { id: 'c4_s15_mondo', image: S15_MONDO - im(sons.mondo_apparait.repere_s.pop), son: 'mondo_apparait', gain_db: -2, note: 'Mondo sort de la salle de bain' },
  { id: 'c4_s15_pose', image: S15_POSE, son: 'souffle_poussiere', gain_db: -8, note: 'il se pose au bord de la coupe' },
  { id: 'c4_s15_sourit', image: S15_JOIE - im(sons.mondo_sourit.repere_s.debut), son: 'mondo_sourit', note: 'saut de joie sur « toilettes »' },
  { id: 'c4_coupe', image: FIN_MARQUE.from, son: '_coupe_musique' },
];
