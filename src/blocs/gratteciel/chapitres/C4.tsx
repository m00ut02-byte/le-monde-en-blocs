import React from 'react';
import { CHAPITRES, Cue, SHOTS } from '../timing';
import { cale, gain } from './c4/commun';
import {
  COULE, COUPE_COUCHER, COUPE_ORAGE, COUPE_POMPES, COUPE_RELAIS, COUPE_ROBINET, DEMARRE_POMPE, DING, FIBRE, I, IMPACT_ECLAIR, MAT,
  MONDO_SURGIT, PlanS10, PlanS11, PlanS12, POMPES, RECUL, VITRES,
} from './c4/plans';

// CHAPITRE C4 — vidéo 17 « comment 100 étages deviennent un gratte-ciel » (S10-S12).
// S10 gros plan du robinet du 95e qui crachote ; sur « Alors », coupe de la gaine : la caméra part de l'eau qui stagne au
//     14e et monte palier par palier (pompes des étages 20, 40, 60, 80 qui démarrent l'une après l'autre) ; retour au robinet qui coule.
// S11 haut de la gaine unique : le câble s'étire et rougit, une fibre lâche sur « lourd » ; sur « Alors », le palier du 50e :
//     la gaine haute glisse, le palier se pose, flèches et ding sur « mi-hauteur », l'employé change de cabine.
// S12 dehors (tour fermée) : le mur-rideau monte étage par étage sur « vitres » ; ciel d'orage, le mât jaillit et l'éclair
//     frappe sur « paratonnerre » ; « Félicitations » : coucher, Mondo 4 surgit sur le toit, grand recul en contre-plongée,
//     fenêtres qui s'allument. f = image GLOBALE ; aucun numéro d'image en dur.
export { POSITION_SKYLOBBY_C4 } from './c4/plans';

export const C4: React.FC<{ f: number }> = ({ f }) => {
  if (f < CHAPITRES.C4.from || f >= CHAPITRES.C4.to) return null;
  if (f < SHOTS.S11.from) return <PlanS10 f={f} />;
  if (f < SHOTS.S12.from) return <PlanS11 f={f} />;
  return <PlanS12 f={f} />;
};

/** Repères sonores du chapitre (images GLOBALES ; l'image marque le DÉBUT du fichier), triés. */
export const CUES_C4: Cue[] = ([
  // ——— S10 ———
  { id: 'c4_coupe_s10', image: cale('whoosh_coupe_a', 'arrivee', SHOTS.S10.from), son: 'whoosh_coupe_a', gain_db: gain('whoosh_coupe_a', -3), note: 'coupe S09 → robinet' },
  { id: 'c4_crachote', image: cale('robinet_crachote', 'debut', I.robinet - 4), son: 'robinet_crachote', gain_db: gain('robinet_crachote'), note: `crachotements ; couper (fondu 4 i) à l'image ${COUPE_POMPES}, avant « coule »` },
  { id: 'c4_coupe_pompes', image: cale('whoosh_coupe_b', 'arrivee', COUPE_POMPES), son: 'whoosh_coupe_b', gain_db: gain('whoosh_coupe_b', -3), note: 'coupe sur la gaine (« Alors »)' },
  { id: 'c4_pompes_clac', image: cale('clac_a', 'clac', DEMARRE_POMPE[0]), son: 'clac_a', gain_db: gain('clac_a'), note: 'la pompe du 20e démarre sur « pompes »' },
  { id: 'c4_pompes', image: cale('pompes_demarrent', 'pompes', DEMARRE_POMPE[0]), son: 'pompes_demarrent', gain_db: gain('pompes_demarrent'), note: `démarrages visibles aux images ${DEMARRE_POMPE.join(', ')}` },
  { id: 'c4_ronron', image: DEMARRE_POMPE[0] + 4, son: 'pompes_ronron', gain_db: gain('pompes_ronron'), note: `fondu de sortie à l'image ${COUPE_ROBINET}` },
  { id: 'c4_eau_monte', image: cale('eau_monte', 'debut', POMPES[0] + 4), son: 'eau_monte', gain_db: gain('eau_monte'), note: 'l’eau monte par paliers' },
  { id: 'c4_coupe_robinet', image: cale('whoosh_coupe_a', 'arrivee', COUPE_ROBINET), son: 'whoosh_coupe_a', gain_db: gain('whoosh_coupe_a', -4), note: 'retour au robinet' },
  { id: 'c4_coule', image: cale('robinet_crachote', 'coule', COULE), son: 'robinet_crachote', gain_db: gain('robinet_crachote'), note: `ne garder que la partie « coule » (à partir de l'image ${COULE - 3}) ; l'eau arrive au robinet` },
  // ——— S11 ———
  { id: 'c4_coupe_s11', image: cale('whoosh_coupe_b', 'arrivee', SHOTS.S11.from), son: 'whoosh_coupe_b', gain_db: gain('whoosh_coupe_b', -3), note: 'coupe sur le haut de la gaine unique' },
  { id: 'c4_cable_grince', image: cale('cable_grince', 'grincements', I.cable + 2), son: 'cable_grince', gain_db: gain('cable_grince'), note: 'le câble s’étire de « câble » à « lourd »' },
  { id: 'c4_cable_claque', image: cale('cable_claque', 'claque', FIBRE + 1), son: 'cable_claque', gain_db: gain('cable_claque'), note: 'la fibre lâche sur « lourd »' },
  { id: 'c4_coupe_relais', image: cale('whoosh_coupe_a', 'arrivee', COUPE_RELAIS), son: 'whoosh_coupe_a', gain_db: gain('whoosh_coupe_a', -3), note: 'coupe sur le palier du 50e (« Alors »)' },
  { id: 'c4_relais_clac', image: cale('clac_b', 'clac', I.mi), son: 'clac_b', gain_db: gain('clac_b'), note: 'la gaine haute s’est posée, palier sur « mi-hauteur »' },
  { id: 'c4_ding', image: cale('ascenseur_ding', 'ding', DING), son: 'ascenseur_ding', gain_db: gain('ascenseur_ding'), note: 'flèches vertes allumées' },
  // ——— S12 ———
  { id: 'c4_coupe_s12', image: cale('whoosh_coupe_b', 'arrivee', SHOTS.S12.from), son: 'whoosh_coupe_b', gain_db: gain('whoosh_coupe_b', -3), note: 'coupe dehors : la tour fermée' },
  { id: 'c4_vitre', image: cale('vitre_pose_a', 'impact', I.vitres), son: 'vitre_pose_a', gain_db: gain('vitre_pose_a', 2), note: 'premières vitres sur « vitres »' },
  { id: 'c4_vitres', image: cale('vitres_rafale', 'debut', VITRES[0] + 2), son: 'vitres_rafale', gain_db: gain('vitres_rafale'), note: `le mur-rideau monte jusqu'au toit (image ${VITRES[1]})` },
  { id: 'c4_coupe_orage', image: cale('whoosh_coupe_a', 'arrivee', COUPE_ORAGE), son: 'whoosh_coupe_a', gain_db: gain('whoosh_coupe_a', -4), note: 'coupe sur le sommet, ciel d’orage' },
  { id: 'c4_mat_clac', image: cale('clac_c', 'clac', MAT[1] - 1), son: 'clac_c', gain_db: gain('clac_c'), note: 'le paratonnerre jaillit sur « paratonnerre »' },
  { id: 'c4_tonnerre', image: cale('tonnerre', 'coup', IMPACT_ECLAIR), son: 'tonnerre', gain_db: gain('tonnerre'), note: `l’éclair frappe la pointe ; fondu de sortie à l'image ${COUPE_COUCHER}` },
  { id: 'c4_felicitations', image: cale('felicitations_ding', 'accord', COUPE_COUCHER + 1), son: 'felicitations_ding', gain_db: gain('felicitations_ding'), note: '« Félicitations » : coucher de soleil' },
  { id: 'c4_mondo', image: cale('mondo_apparait', 'pop', MONDO_SURGIT), son: 'mondo_apparait', gain_db: gain('mondo_apparait'), note: 'Mondo 4 surgit sur le toit' },
  { id: 'c4_recul', image: cale('whoosh_recul', 'sommet', RECUL[1] - 10), son: 'whoosh_recul', gain_db: gain('whoosh_recul', -4), note: 'grand recul sur la tour finie' },
  { id: 'c4_sourit', image: cale('mondo_sourit', 'debut', I.gratte + 2), son: 'mondo_sourit', gain_db: gain('mondo_sourit'), note: 'Mondo rebondit sur « gratte-ciel »' },
  { id: 'c4_scintille', image: cale('scintillement_court', 'debut', RECUL[1] + 4), son: 'scintillement_court', gain_db: gain('scintillement_court', -2), note: 'les fenêtres s’allument' },
] as Cue[]).sort((a, b) => a.image - b.image);
