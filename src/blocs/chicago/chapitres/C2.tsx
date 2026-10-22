import React from 'react';
import { CHAPITRES, Cue, SHOTS, motDe } from '../timing';
import { cale, gain } from './c2/commun';
import { PlanS04, S04_INSTANTS as I4 } from './c2/S04';
import { PlanS05, S05_INSTANTS as I5 } from './c2/S05';
import { PlanS06, S06_INSTANTS as I6 } from './c2/S06';

// CHAPITRE C2 — S04 la rue malade (crépuscule verdâtre, passant au mouchoir, tampon CHOLÉRA) ; S05 la coupe de la rue en
// maquette (la conduite se pose, la terre la recouvre, la rue monte, les immeubles remontent ; Mondo moment 2) ; S06 la
// maison de bois qui roule sur ses rondins, tirée par la mule, la famille à table, l'enfant fait coucou.
// f = image GLOBALE ; aucun numéro d'image en dur (tout vient de timing.ts).

export const C2: React.FC<{ f: number }> = ({ f }) => {
  if (f < CHAPITRES.C2.from || f >= CHAPITRES.C2.to) return null;
  if (f < SHOTS.S05.from) return <PlanS04 f={f} />;
  if (f < SHOTS.S06.from) return <PlanS05 f={f} />;
  return <PlanS06 f={f} />;
};

const S4 = SHOTS.S04, S5 = SHOTS.S05, S6 = SHOTS.S06;
const pelletees = ['terre_pelletee_a', 'terre_pelletee_b', 'terre_pelletee_a'];
const cliquets = ['cliquet_verin_a', 'cliquet_verin_b', 'cliquet_verin_c'];

/** Repères sonores du chapitre (images GLOBALES ; `son` = id du catalogue sons.json ; l'image marque le DÉBUT du fichier), triés. */
export const CUES_C2: Cue[] = [
  // ——— S04 : la rue malade ———
  { id: 'c2_coupe_s04', image: cale('whoosh_coupe_a', 'arrivee', S4.from), son: 'whoosh_coupe_a', note: 'coupe S03 → S04' },
  { id: 'c2_brume', image: S4.from, son: 'brume_inquietante', gain_db: gain('brume_inquietante', -3), note: 'nappe du choléra (boucle), tout S04, couper à la coupe S04 → S05' },
  { id: 'c2_mouches', image: S4.from + 4, son: 'mouches_bourdon', gain_db: gain('mouches_bourdon', -6), note: 'mouches autour des flaques vertes, très bas (boucle), couper à la coupe S04 → S05' },
  { id: 'c2_pas_passant', image: cale('pas_boue_a', 'impact', I4.evite - 2), son: 'pas_boue_a', gain_db: gain('pas_boue_a', -7), note: 'le passant arrive au bord de la flaque' },
  { id: 'c2_saut_passant', image: cale('pas_boue_b', 'impact', I4.evite + 8), son: 'pas_boue_b', gain_db: gain('pas_boue_b', -4), note: 'il retombe après son écart sautillé' },
  { id: 'c2_tampon', image: cale('tampon_cholera', 'impact', I4.tampon + 5), son: 'tampon_cholera', note: 'le tampon « CHOLÉRA » claque sur le mot' },
  // ——— S05 : la coupe ———
  { id: 'c2_coupe_s05', image: cale('whoosh_coupe_b', 'arrivee', S5.from), son: 'whoosh_coupe_b', note: 'coupe S04 → S05' },
  { id: 'c2_conduite', image: cale('conduite_posee', 'impact', I5.poseImpact), son: 'conduite_posee', note: 'la conduite de brique se pose sur « égouts »' },
  { id: 'c2_pop_egout', image: cale('pop_etiquette_a', 'pop', I5.egout), son: 'pop_etiquette_a', note: 'étiquette ÉGOUT' },
  { id: 'c2_recul', image: cale('whoosh_recul', 'sommet', Math.round((I5.recul0 + I5.recul1) / 2)), son: 'whoosh_recul', gain_db: gain('whoosh_recul', -5), note: 'recul serré → large (discret)' },
  { id: 'c2_pop_ancienne', image: cale('pop_etiquette_b', 'pop', I5.ancienne), son: 'pop_etiquette_b', note: 'étiquette ANCIENNE RUE' },
  ...I5.tranches.filter((_, k) => k % 2 === 0).map((t, k) => ({ id: `c2_pelletee_${k + 1}`, image: cale(pelletees[k], 'pof', t), son: pelletees[k], gain_db: gain(pelletees[k], -1), note: `tranche de terre ${2 * k + 1} posée` })),
  { id: 'c2_rue_monte', image: cale('rue_monte', 'sommet', I5.remblai1), son: 'rue_monte', gain_db: gain('rue_monte', -2), note: 'la rue monte avec le remblai (sommet quand la chaussée arrive)' },
  { id: 'c2_pop_nouvelle', image: cale('pop_etiquette_c', 'pop', I5.nouvelle), son: 'pop_etiquette_c', note: 'étiquette NOUVELLE RUE' },
  { id: 'c2_mondo', image: cale('mondo_apparait', 'pop', I5.mondo), son: 'mondo_apparait', note: 'Mondo surgit en haut à droite' },
  { id: 'c2_fleche', image: cale('whoosh_saut', 'cale', I5.fleche + 6), son: 'whoosh_saut', gain_db: gain('whoosh_saut', -4), note: 'la flèche ↑ jaillit sur « remonter »' },
  { id: 'c2_immeubles', image: I5.levee0 - 4, son: 'immeuble_monte', gain_db: gain('immeuble_monte', -2), note: 'les immeubles remontent (6 crans) ; couper à la coupe S05 → S06' },
  ...I5.crans.filter((_, k) => k % 2 === 0).map((t, k) => ({ id: `c2_cran_${k + 1}`, image: cale(cliquets[k], 'tik', t + 1), son: cliquets[k], gain_db: gain(cliquets[k], -10), note: `cran ${2 * k + 1} des vérins sous les immeubles` })),
  // ——— S06 : la maison sur rondins ———
  { id: 'c2_coupe_s06', image: cale('whoosh_coupe_a', 'arrivee', S6.from), son: 'whoosh_coupe_a', note: 'coupe S05 → S06' },
  { id: 'c2_rue', image: S6.from, son: 'rue_1860', gain_db: gain('rue_1860', -3), note: 'fond de rue (boucle), tout S06' },
  { id: 'c2_rondins', image: S6.from, son: 'rondins_roulent', note: 'les rondins roulent sous la maison (boucle), tout S06' },
  { id: 'c2_charpente', image: cale('charpente_grince', 'gemissements', S6.from + 4), son: 'charpente_grince', note: 'la charpente travaille en roulant' },
  { id: 'c2_mule', image: cale('mule_souffle', 'debut', S6.from + 12), son: 'mule_souffle', gain_db: gain('mule_souffle', -3), note: 'la mule souffle en tirant (à droite du cadre)' },
  { id: 'c2_vaisselle', image: S6.from + 6, son: 'vaisselle_couverts', gain_db: gain('vaisselle_couverts', -2), note: 'la famille dîne (boucle, très bas)' },
  { id: 'c2_pas_porteurs_a', image: cale('pas_boue_a', 'impact', motDe('L06', 'rouler')), son: 'pas_boue_a', gain_db: gain('pas_boue_a', -6), note: 'les porteurs pressés dans la boue' },
  { id: 'c2_pas_porteurs_b', image: cale('pas_boue_b', 'impact', motDe('L06', 'rondins')), son: 'pas_boue_b', gain_db: gain('pas_boue_b', -6), note: 'les porteurs pressés dans la boue' },
  { id: 'c2_coucou', image: cale('coucou_enfant', 'cloche1', I6.habitants + 2), son: 'coucou_enfant', note: 'l’enfant fait coucou à la caméra sur « habitants »' },
].sort((a, b) => a.image - b.image);
