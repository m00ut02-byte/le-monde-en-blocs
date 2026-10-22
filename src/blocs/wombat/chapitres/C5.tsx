import React from 'react';
import { AbsoluteFill } from 'remotion';
import sons from '../sons.json';
import { SHOTS } from '../timing';
import type { Cue } from '../timing';
import { ECLAIRS, PENSE, PRIX, PlanS10, RIRE } from './c5/S10';
import { BAILLE_DEBUT, BAILLE_SOMMET, CLIN_MONDO, COUPE_PREMIER, DEBUT_RAFALE, DEPART, POP, PlanS11 } from './c5/S11';

// CHAPITRE C5 — « Le prix et la chute » : plans S10 (L10) et S11 (L11).
//   S10 : une petite salle de remise de prix (estrade, rideau bordeaux, projecteur, fauteuils en amorce). La chercheuse
//         brandit le trophée au cube sur « prix » (ding, éclair, confettis en blocs), rit sur « rire », puis le serre
//         contre elle, main au menton, sur « réfléchir ». Au premier rang, de trois quarts, le wombat assis applaudit.
//   S11 : le bush à l'aube. (1) Grand recul : une pile de cubes surgit sur chaque piédestal du sentier, vers le soleil
//         levant. (2) Sur « fabrique des blocs », le premier plan, écho de l'image 0 : la pierre plate et sa rangée, le
//         quatrième cube surgit (« pop ») sur « blocs », le wombat bâille et s'éloigne vers son terrier. Mondo regarde
//         ses propres blocs, le cube, puis nous : clin d'œil. Coupe franche vers la fin de marque.
// f = image GLOBALE de la vidéo. Coupe franche à SHOTS.S11.from.

export const C5: React.FC<{ f: number }> = ({ f }) => (
  <AbsoluteFill style={{ background: '#2a1420' }}>{f < SHOTS.S11.from ? <PlanS10 f={f} /> : <PlanS11 f={f} />}</AbsoluteFill>
);

const im = (s: number) => Math.round(s * 30);

/** Repères sonores du chapitre (images GLOBALES ; `son` = nom du catalogue sons.json ; l'image marque le DÉBUT du fichier). */
export const CUES_C5: Cue[] = [
  // ——— S10 : le prix ———
  { id: 'c5_s10_whoosh', image: SHOTS.S10.from - im(sons.whoosh_coupe_b.repere_s.arrivee), son: 'whoosh_coupe_b', note: 'arrive sur la coupe S09 → S10' },
  { id: 'c5_s10_applaudissements', image: SHOTS.S10.from, son: 'applaudissements', note: `la salle applaudit dès la coupe ; elle s’éteint d’elle-même vers l’image ${SHOTS.S10.from + im(sons.applaudissements.repere_s.extinction)}, quand la chercheuse se met à réfléchir (image ${PENSE})` },
  { id: 'c5_s10_flash', image: PRIX - im(sons.flash_appareil_a.repere_s.flash), son: 'flash_appareil_a', note: `le grand éclair, sur « prix » (image ${PRIX}) : la charge monte avant` },
  { id: 'c5_s10_ding', image: PRIX - im(sons.ding_trophee.repere_s.ding), son: 'ding_trophee', note: 'elle brandit le trophée, sur « prix »' },
  { id: 'c5_s10_confettis', image: PRIX + 1 - im(sons.confettis.repere_s.pop), son: 'confettis', note: 'les deux canons à confettis, une image après le ding' },
  ...ECLAIRS.map((image, i): Cue => ({ id: `c5_s10_eclair_${i + 1}`, image: image - im(sons.flash_appareil_b.repere_s.flash), son: 'flash_appareil_b', gain_db: sons.flash_appareil_b.gain_db_conseille - 3 - i, note: 'appareil photo dans la salle' })),
  { id: 'c5_s10_rire', image: RIRE, son: 'grognement_content', gain_db: sons.grognement_content.gain_db_conseille - 4, note: 'le wombat, ravi, pendant qu’elle rit (facultatif : pas de rire de voix humaine au catalogue)' },
  // ——— S11 : l'aube ———
  { id: 'c5_s11_whoosh', image: SHOTS.S11.from - im(sons.whoosh_coupe_b.repere_s.arrivee), son: 'whoosh_coupe_b', note: 'arrive sur la coupe S10 → S11' },
  { id: 'c5_s11_ambiance', image: SHOTS.S11.from, son: 'ambiance_aube', note: 'fond, boucle, jusqu’à la fin de marque' },
  { id: 'c5_s11_recul', image: SHOTS.S11.from, son: 'whoosh_recul', gain_db: sons.whoosh_recul.gain_db_conseille - 3, note: 'la caméra recule sur le sentier (souffle bas, sous la voix)' },
  { id: 'c5_s11_rafale', image: DEBUT_RAFALE, son: 'pop_rafale', gain_db: sons.pop_rafale.gain_db_conseille - 6, note: `les piles surgissent sur les piédestaux, du plus proche au plus lointain ; à couper (fondu de 3 images) à la coupe du premier plan, image ${COUPE_PREMIER}` },
  { id: 'c5_s11_pop', image: POP - im(sons.pop_d.repere_s.pop), son: 'pop_d', note: 'LEITMOTIV : le dernier cube, sur « blocs. » (accord final de la musique)' },
  { id: 'c5_s11_baillement', image: BAILLE_SOMMET - im(sons.baillement.repere_s.sommet), son: 'baillement', note: `le wombat bâille dès le premier plan : début à l’image ${BAILLE_DEBUT}, gueule grande ouverte à ${BAILLE_SOMMET}, juste après le pop (le fichier commence sous la voix : le garder bas, ou le rogner de 0,5 s)` },
  { id: 'c5_s11_trot', image: DEPART + 3, son: 'trottine_wombat', gain_db: sons.trottine_wombat.gain_db_conseille - 2, note: 'il repart en trottinant vers son terrier et sort du cadre (à couper à la fin de marque)' },
  { id: 'c5_s11_clin', image: CLIN_MONDO, son: 'clic_coin_b', gain_db: sons.clic_coin_b.gain_db_conseille - 8, note: 'clin d’œil de Mondo (éclat discret ; à retirer s’il gêne la fin de l’accord)' },
];
