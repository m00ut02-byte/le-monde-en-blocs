import React from 'react';
import { AbsoluteFill } from 'remotion';
import sons from '../sons.json';
import { SHOTS } from '../timing';
import type { Cue } from '../timing';
import { CLAC_PREMIER, CLAC_TARD, CONTACT_TARD, IMPACT_ARBRE, PLOUF, PlanS10, SEUL } from './c5/S10';
import { CLAC, CLIN, CONTACT, CONTACTS_3, COUPE_BARRAGE, COUPE_PRAIRIE, POSE_MONDO, PlanS11 } from './c5/S11';

// CHAPITRE C5 — « Le bilan et la chute » : plans S10 (L10) et S11 (L11).
//   S10 : la vallée au matin. Au premier plan une caisse s'ouvre (clac), son castor bondit dehors, sonné, puis file
//         vers le ruisseau ; derrière, caisses ouvertes et toiles affaissées, castors qui filent, un qui saute à
//         l'eau, un dernier parachute qui se pose, un arbre rongé qui tombe. « ARRIVÉS VIVANTS / 75 SUR 76 » sur « seul ».
//   S11 : (1) le ciel, écho de S01 : Geronimo serein sous son parachute, Mondo suspendu à sa lune pose la question,
//         recul sur les autres parachutes ; (2) la prairie : contact sur « bon », clac, il sort le premier, les trois
//         autres caisses se posent sur « avec trois » ; (3) sur « femelles » : le barrage neuf, Geronimo fier, clin
//         d'œil, Mondo se pose. Coupe franche vers la fin de marque.
// f = image GLOBALE de la vidéo. Coupe franche à SHOTS.S11.from.

export const C5: React.FC<{ f: number }> = ({ f }) => (
  <AbsoluteFill style={{ background: '#9fc4e8' }}>{f < SHOTS.S11.from ? <PlanS10 f={f} /> : <PlanS11 f={f} />}</AbsoluteFill>
);

const im = (s: number) => Math.round(s * 30);

/** Repères sonores du chapitre (images GLOBALES ; `son` = nom du catalogue sons.json). */
export const CUES_C5: Cue[] = [
  // ——— S10 ———
  { id: 'c5_s10_ambiance', image: SHOTS.S10.from, son: 'ambiance_vallee', note: 'fond, boucle, jusqu’à la coupe S11' },
  { id: 'c5_s10_clapotis', image: SHOTS.S10.from, son: 'clapotis', gain_db: -20, note: 'le ruisseau, très bas, boucle, jusqu’à la coupe S11' },
  { id: 'c5_s10_clac_premier', image: CLAC_PREMIER, son: 'caisse_clac_b', note: 'la caisse du premier plan s’ouvre, 3 images après la coupe' },
  { id: 'c5_s10_etiquette', image: SEUL, son: 'ding_final', note: '« 75 SUR 76 » se pose, sur « seul »' },
  { id: 'c5_s10_plouf', image: PLOUF, son: 'plouf', gain_db: -13, note: 'un castor saute dans le ruisseau, au second plan' },
  { id: 'c5_s10_tard_sol', image: CONTACT_TARD, son: 'caisse_sol_herbe', gain_db: -11, note: 'le dernier parachute touche l’herbe, à droite' },
  { id: 'c5_s10_tard_clac', image: CLAC_TARD, son: 'caisse_clac_c', gain_db: -7, note: 'sa caisse s’ouvre (au second plan : plus bas que le clac du premier plan)' },
  { id: 'c5_s10_tard_toile', image: CONTACT_TARD + 2, son: 'toile_affaisse', gain_db: -15 },
  { id: 'c5_s10_arbre', image: IMPACT_ARBRE - im(sons.arbre_ronge_loin.repere_s.impact), son: 'arbre_ronge_loin', note: `l’arbre rongé touche le sol à l’image ${IMPACT_ARBRE} (impact à 2,0 s dans le fichier)` },
  // ——— S11 : le ciel ———
  { id: 'c5_s11_whoosh', image: SHOTS.S11.from - im(sons.whoosh_coupe_b.repere_s.arrivee), son: 'whoosh_coupe_b', note: 'arrive sur la coupe S10 → S11' },
  { id: 'c5_s11_vent', image: SHOTS.S11.from, son: 'vent_chute', note: `fond du ciel, boucle, coupé net à l’image ${COUPE_PRAIRIE}` },
  { id: 'c5_s11_toile', image: SHOTS.S11.from + 3, son: 'toile_claque', gain_db: -13, note: 'la toile de Geronimo ballotte' },
  // ——— S11 : la prairie ———
  { id: 'c5_s11_vallee', image: COUPE_PRAIRIE, son: 'ambiance_vallee', note: 'fond, boucle, jusqu’à la fin de marque' },
  { id: 'c5_s11_sol', image: CONTACT, son: 'caisse_sol_herbe', note: 'Geronimo touche l’herbe, sur « bon »' },
  { id: 'c5_s11_clac', image: CLAC, son: 'caisse_clac_a', note: 'LE clac : la caisse de Geronimo s’ouvre' },
  { id: 'c5_s11_affaisse', image: CONTACT + 2, son: 'toile_affaisse', gain_db: -14 },
  ...CONTACTS_3.map((image, i): Cue => ({ id: `c5_s11_femelle_${i + 1}`, image, son: 'caisse_sol_herbe', gain_db: -12 - i, note: 'les trois autres caisses se posent derrière lui, sur « avec trois »' })),
  { id: 'c5_s11_clac_femelle', image: CONTACTS_3[0] + 3, son: 'caisse_clac_c', gain_db: -9, note: 'la première des trois s’ouvre' },
  // ——— S11 : le barrage neuf ———
  { id: 'c5_s11_plouf', image: COUPE_BARRAGE + 2, son: 'plouf', gain_db: -14, note: 'les femelles à l’eau, sous le grand accord' },
  { id: 'c5_s11_clapotis', image: COUPE_BARRAGE, son: 'clapotis', gain_db: -17, note: 'la retenue, boucle, jusqu’à la fin de marque' },
  { id: 'c5_s11_mondo', image: POSE_MONDO, son: 'toile_pop', gain_db: -14, note: 'Mondo se pose sur le barrage (pouf feutré)' },
  { id: 'c5_s11_clin', image: CLIN, son: 'ding_idee', gain_db: -22, note: 'clin d’œil de Geronimo (éclat discret ; à retirer s’il gêne la fin de l’accord)' },
];
