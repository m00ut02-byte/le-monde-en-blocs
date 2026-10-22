import React from 'react';
import { AbsoluteFill } from 'remotion';
import sons from '../sons.json';
import { FIN_MARQUE, SHOTS } from '../timing';
import type { Cue } from '../timing';
import { PlanS13, S13_BUEE, S13_GOUTTES, S13_TACHES } from './c4/S13';
import { PlanS14, S14_ASPIRE, S14_COUPE_B, S14_COUPE_C, S14_VMC } from './c4/S14';
import {
  PlanS15, S15_ARRIVE, S15_ATTERRIT, S15_ESSUIE, S15_FELICITATIONS, S15_MONDO, S15_PAILLASSON, S15_PORTE, S15_RECUL, S15_TOURNE, S15_VOLETS_CLAC,
} from './c4/S15';

// CHAPITRE C4 — S13 (gros plan de la fenêtre de la cuisine : buée, gouttes, tache noire dans l'angle), S14 (la VMC se
// pose dans la maison ouverte et aspire la vapeur, la vitre se désembue, « C'est une VMC » sur le caisson), S15 (porte,
// volets, paillasson ; Mondo moment 3 sur le paillasson ; grand recul sur la maison finie au soleil, jusqu'à
// SHOTS.S15.to). f = image GLOBALE ; coupes franches. Aucun texte ici (le calque global pose la plaque VMC).

export const C4: React.FC<{ f: number }> = ({ f }) => (
  <AbsoluteFill style={{ background: '#cdd4dc' }}>{f < SHOTS.S14.from ? <PlanS13 f={f} /> : f < SHOTS.S15.from ? <PlanS14 f={f} /> : <PlanS15 f={f} />}</AbsoluteFill>
);

const im = (s: number) => Math.round(s * 30);
const S13 = SHOTS.S13, S14 = SHOTS.S14, S15 = SHOTS.S15;
// impacts des pièces de la VMC (rampe linéaire de 36 images depuis S14_VMC ; seuils de la brique intérieur)
const VMC_BOUCHES = S14_VMC + Math.round(0.1 * 36);
const VMC_CAISSON = S14_VMC + Math.round(0.5 * 36);
const VMC_REJET = S14_VMC + Math.round(0.72 * 36);
const VMC_TOURNE = S14_VMC + Math.round(0.6 * 36);

/** Repères sonores du chapitre (images GLOBALES ; `son` = nom de sons.json ; l'image marque le DÉBUT du fichier). */
export const CUES_C4: Cue[] = [
  // ——— S13 : la fenêtre s'embue, la tache noire envahit l'angle ———
  { id: 'c4_s13_whoosh', image: S13.from - im(sons.whoosh_coupe_b.repere_s.arrivee), son: 'whoosh_coupe_b', gain_db: -2, note: 'coupe S12 → S13' },
  { id: 'c4_s13_casserole', image: S13.from, son: 'casserole_fremit', gain_db: -8, note: `ambiance de cuisine, en boucle jusqu’à ${S15.from}` },
  { id: 'c4_s13_buee', image: S13_BUEE - im(sons.buee_couine.repere_s.debut), son: 'buee_couine', note: 'la buée gagne la vitre (« colle », « vitres »)' },
  { id: 'c4_s13_gouttes', image: S13_GOUTTES - im(sons.gouttes_vitre.repere_s.gouttes[0]), son: 'gouttes_vitre', note: 'les gouttes coulent (« froides »)' },
  { id: 'c4_s13_moisi', image: S13_TACHES - im(sons.moisissure_pousse.repere_s.debut), son: 'moisissure_pousse', note: 'la tache noire part de l’angle (« taches »)' },
  // ——— S14 : la VMC se pose, aspire ; la vitre se désembue ———
  { id: 'c4_s14_whoosh', image: S14.from - im(sons.whoosh_coupe_a.repere_s.arrivee), son: 'whoosh_coupe_a', gain_db: -2, note: 'coupe S13 → S14' },
  { id: 'c4_s14_bouches', image: VMC_BOUCHES - im(sons.clac_a.repere_s.clac), son: 'clac_a', note: 'les bouches se posent au plafond (« ventilation »)' },
  { id: 'c4_s14_caisson', image: VMC_CAISSON - im(sons.clac_b.repere_s.clac), son: 'clac_b', gain_db: -2, note: 'le caisson se pose dans le grenier' },
  { id: 'c4_s14_rejet', image: VMC_REJET - im(sons.clac_c.repere_s.clac), son: 'clac_c', gain_db: -4, note: 'le chapeau de rejet se pose sur le toit' },
  { id: 'c4_s14_demarre', image: VMC_TOURNE - im(sons.vmc_demarre.repere_s.debut), son: 'vmc_demarre', note: 'le ventilateur se met à tourner' },
  { id: 'c4_s14_ronron', image: VMC_TOURNE + im(sons.vmc_demarre.repere_s.plein), son: 'vmc_ronron', gain_db: -4, note: `en boucle jusqu’à ${S15.from}` },
  { id: 'c4_s14_aspire', image: S14_ASPIRE - im(sons.vapeur_aspire.repere_s.debut), son: 'vapeur_aspire', note: 'la vapeur file vers les bouches (« aspire »)' },
  { id: 'c4_s14_fenetre', image: S14_COUPE_B - im(sons.whoosh_coupe_b.repere_s.arrivee), son: 'whoosh_coupe_b', gain_db: -6, note: 'retour sur la fenêtre' },
  { id: 'c4_s14_air', image: S14_COUPE_B + 3 - im(sons.air_neuf.repere_s.carillon), son: 'air_neuf', note: 'la grille d’entrée d’air se pose, l’air neuf entre' },
  { id: 'c4_s14_desembue', image: S14_COUPE_B + 2 - im(sons.vitre_desembue.repere_s.debut), son: 'vitre_desembue', note: 'la vitre se dégage du haut vers le bas' },
  { id: 'c4_s14_caisson2', image: S14_COUPE_C - im(sons.whoosh_coupe_a.repere_s.arrivee), son: 'whoosh_coupe_a', gain_db: -6, note: 'coupe sur le caisson (« C’est une VMC »)' },
  { id: 'c4_s14_plaque', image: S14_COUPE_C + 15 - im(sons.pop_etiquette_a.repere_s.pop), son: 'pop_etiquette_a', gain_db: -4, note: 'claque de la plaque VMC de l’habillage (« VMC ») : à retirer si l’habillage a déjà le sien' },
  // ——— S15 : porte, volets, paillasson, Mondo ; recul sur la maison finie ———
  { id: 'c4_s15_whoosh', image: S15.from - im(sons.whoosh_coupe_b.repere_s.arrivee), son: 'whoosh_coupe_b', gain_db: -2, note: 'coupe S14 → S15 (retour au printemps)' },
  { id: 'c4_s15_oiseaux', image: S15.from, son: 'oiseaux_printemps', gain_db: -2, note: `en boucle jusqu’à ${FIN_MARQUE.from}` },
  { id: 'c4_s15_porte', image: S15_PORTE + 1 - im(sons.porte_pose.repere_s.thud), son: 'porte_pose', note: 'la porte se pose (« porte »)' },
  ...S15_VOLETS_CLAC.map((a, i) => ({
    id: `c4_s15_volet${i + 1}`,
    image: a - im(sons.volet_clac_a.repere_s.clac),
    son: i % 2 === 0 ? 'volet_clac_a' : 'volet_clac_b',
    gain_db: i === 0 ? 0 : -2,
    note: `volet ${i + 1} sur 4 (« volets »)`,
  })),
  { id: 'c4_s15_paillasson', image: S15_PAILLASSON + 1 - im(sons.clac_c.repere_s.clac), son: 'clac_c', note: 'le paillasson se pose (« paillasson »)' },
  { id: 'c4_s15_mondo', image: S15_MONDO - im(sons.mondo_apparait.repere_s.pop), son: 'mondo_apparait', gain_db: -2, note: 'Mondo arrive en trois bonds' },
  { id: 'c4_s15_atterrit', image: S15_ATTERRIT, son: 'souffle_poussiere', gain_db: -6, note: 'il atterrit sur le paillasson' },
  { id: 'c4_s15_frotte', image: S15_ESSUIE[0] - im(sons.paillasson_frotte.repere_s.frotte[0]), son: 'paillasson_frotte', note: `il s’essuie les pieds (rebonds aux images ${S15_ESSUIE.join(', ')})` },
  { id: 'c4_s15_ding', image: S15_FELICITATIONS - im(sons.felicitations_ding.repere_s.accord), son: 'felicitations_ding', note: '« Félicitations »' },
  { id: 'c4_s15_recul', image: S15_RECUL + 26 - im(sons.whoosh_recul.repere_s.sommet), son: 'whoosh_recul', gain_db: -4, note: 'grand recul sur la maison finie' },
  { id: 'c4_s15_sourit', image: S15_TOURNE - im(sons.mondo_sourit.repere_s.debut), son: 'mondo_sourit', note: 'Mondo se tourne vers nous, content' },
  { id: 'c4_s15_vient', image: S15_ARRIVE, son: 'souffle_poussiere', gain_db: -8, note: 'voix finie : Mondo saute vers nous sur la pelouse et atterrit' },
  { id: 'c4_coupe', image: FIN_MARQUE.from, son: '_coupe_musique' },
];
