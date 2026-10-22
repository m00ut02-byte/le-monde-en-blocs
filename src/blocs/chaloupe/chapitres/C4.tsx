import React from 'react';
import { AbsoluteFill } from 'remotion';
import sons from '../sons.json';
import { FIN_MARQUE, SHOTS, motDe } from '../timing';
import type { Cue } from '../timing';
import { PlanS11, PlanS12, S11_ACCUSE, S12_IMPACT, S12_JUGE2, S12_MARTEAU, S12_PIOCHE, S12_TIRAGE } from './c4/Tribunal';
import { PlanS13, S13_HAUSSE } from './c4/S13';

// CHAPITRE C4 — le procès et la question : S11 (tribunal de Philadelphie, 1842), S12 (marteau, 6 MOIS, insert du
// tirage au sort), S13 (Holmes à l'aube dans la chaloupe, HÉROS ? / MEURTRIER ? ; Mondo moment 3, reste jusqu'à
// SHOTS.S13.to). f = image GLOBALE ; coupes franches. Aucun texte ici : l'habillage global pose tout.

export const C4: React.FC<{ f: number }> = ({ f }) => (
  <AbsoluteFill style={{ background: '#0b0a0c' }}>{f < SHOTS.S12.from ? <PlanS11 f={f} /> : f < SHOTS.S13.from ? <PlanS12 f={f} /> : <PlanS13 f={f} />}</AbsoluteFill>
);

const im = (s: number) => Math.round(s * 30);

/** Repères sonores du chapitre (images GLOBALES ; `son` = nom du catalogue sons.json ; l'image marque le DÉBUT du fichier). */
export const CUES_C4: Cue[] = [
  // ——— S11 : le tribunal ———
  { id: 'c4_s11_whoosh', image: SHOTS.S11.from - im(sons.whoosh_coupe_b.repere_s.arrivee), son: 'whoosh_coupe_b', note: 'coupe S10 → S11 (sortie du silence de S10)' },
  { id: 'c4_s11_salle', image: SHOTS.S11.from, son: 'tribunal_salle', note: `ambiance de salle en boucle jusqu’à l’insert du tirage (image ${S12_TIRAGE})` },
  { id: 'c4_s11_murmure', image: motDe('L11', 'rescap') - 4, son: 'tribunal_murmure', note: `les rescapés désignent Holmes ; s’éteint à la coupe sur l’accusé (image ${S11_ACCUSE})` },
  { id: 'c4_s11_tampon', image: motDe('L11', 'Philadelphie') - im(sons.tampon_claque.repere_s.impact), son: 'tampon_claque', note: 'tampon « 1842 » de l’habillage (une seule fois si l’habillage a ses propres repères)' },
  // ——— S12 : verdict ———
  { id: 'c4_s12_marteau', image: S12_IMPACT - im(sons.marteau_a.repere_s.impact), son: 'marteau_a', note: `gros plan du marteau (coupe à ${S12_MARTEAU}) ; le coup tombe sur « mois » avec le tampon « 6 MOIS »` },
  { id: 'c4_s12_marteau_salle', image: S12_JUGE2 - 18, son: 'tribunal_murmure', gain_db: -10, note: 'petit murmure de la salle après le verdict, très bas' },
  { id: 'c4_s12_whoosh', image: S12_TIRAGE - im(sons.whoosh_coupe_a.repere_s.arrivee), son: 'whoosh_coupe_a', gain_db: -6, note: 'entrée dans l’insert imaginaire du tirage au sort' },
  { id: 'c4_s12_papiers', image: S12_TIRAGE + 2, son: 'papiers_froisses', note: 'la main fouille les papiers pliés' },
  { id: 'c4_s12_pioche', image: motDe('L12', 'sort') - im(sons.papier_pioche.repere_s.sort), son: 'papier_pioche', note: `le papier sort du chapeau sur « sort » (pioche depuis ${S12_PIOCHE})` },
  // ——— S13 : la question ———
  { id: 'c4_s13_whoosh', image: SHOTS.S13.from - im(sons.whoosh_coupe_a.repere_s.arrivee), son: 'whoosh_coupe_a', gain_db: -4, note: 'coupe S12 → S13, retour à l’aube' },
  { id: 'c4_s13_clapotis', image: SHOTS.S13.from, son: 'clapotis_calme', note: `en boucle jusqu’à la fin de marque (image ${FIN_MARQUE.from})` },
  { id: 'c4_s13_vent', image: SHOTS.S13.from, son: 'vent_aube', gain_db: -8, note: 'en boucle, très bas' },
  { id: 'c4_s13_mondo', image: SHOTS.S13.from + 14 - im(sons.mondo_apparait.repere_s.pop), son: 'mondo_apparait', gain_db: -4, note: 'Mondo glisse dans le cadre à droite de Holmes' },
  { id: 'c4_s13_heros', image: motDe('L13', 'sauvé') - im(sons.pop_etiquette_a.repere_s.pop), son: 'pop_etiquette_a', note: 'étiquette « HÉROS ? » (habillage)' },
  { id: 'c4_s13_meurtrier', image: motDe('L13', 'meurtrier') - im(sons.pop_etiquette_b.repere_s.pop), son: 'pop_etiquette_b', note: 'étiquette « MEURTRIER ? » (habillage)' },
  { id: 'c4_s13_hausse', image: S13_HAUSSE - im(sons.mondo_hausse.repere_s.bof), son: 'mondo_hausse', note: 'Mondo hausse les épaules' },
  { id: 'c4_coupe', image: FIN_MARQUE.from, son: '_coupe_musique' },
];
