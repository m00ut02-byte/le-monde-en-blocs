import React from 'react';
import { CHAPITRES, Cue, SHOTS } from '../timing';
import { impactFuite } from '../decors/index';
import { cale, gain } from './c2/commun';
import { GOUTTE_TETE, PlanS06, S06_INSTANTS as I6, fuiteS06 } from './c2/S06';
import { CLAC_PLIE, PlanS07, TUILES } from './c2/S07';
import { PlanS08, S08_INSTANTS as I8 } from './c2/S08';
import { PlanS09, S09_INSTANTS as I9, S09_POSES, SORTIE_EAU } from './c2/S09';

// CHAPITRE C2 — le toit et l'eau (vidéo 14, « comment quatre murs deviennent une maison »).
// S06 toit plat, flaque, la maison s'ouvre : il pleut dans le salon (Mondo moment 1, le seau, la goutte sur la tête) ;
// S07 vue A, le toit se plie en deux pentes, les tuiles se posent ; S08 rideau d'eau, flaque boueuse, fondations
// détrempées ; S09 gouttière, descente, tuyau enterré, l'eau ressort loin dans le jardin, la pluie cesse.
// f = image GLOBALE ; aucun numéro d'image en dur (tout vient de timing.ts).

export const C2: React.FC<{ f: number }> = ({ f }) => {
  if (f < CHAPITRES.C2.from || f >= CHAPITRES.C2.to) return null;
  if (f < SHOTS.S07.from) return <PlanS06 f={f} />;
  if (f < SHOTS.S08.from) return <PlanS07 f={f} />;
  if (f < SHOTS.S09.from) return <PlanS08 f={f} />;
  return <PlanS09 f={f} />;
};

/** gouttes qui tombent dans le seau pendant que le salon est à l'image (ploc) */
const plocsS06 = (): number[] => {
  const vus = new Set<number>();
  for (let f = I6.infiltre + 10; f < SHOTS.S06.to; f++) {
    const i = impactFuite(f, fuiteS06(f));
    if (i !== undefined && i >= I6.infiltre + 10 && i < SHOTS.S06.to) vus.add(Math.round(i));
  }
  return [...vus].sort((a, b) => a - b);
};
const PLOCS = ['ploc_seau_a', 'ploc_seau_b', 'ploc_seau_c'];
/** rangées de tuiles qui claquent (6 coups en série du bas vers le faîte) */
const COUPS_TUILES = [0, 1, 2, 3, 4, 5].map((k) => Math.round(TUILES[0] + 2 + (k * (TUILES[1] - TUILES[0] - 6)) / 5));

/** Repères sonores du chapitre (images GLOBALES ; `son` = nom du catalogue sons.json ; l'image marque le DÉBUT du fichier), triés. */
export const CUES_C2: Cue[] = ([
  // ——— S06 : toit plat, flaque, fuite dans le salon ———
  { id: 'c2_coupe_s06', image: cale('whoosh_coupe_a', 'arrivee', SHOTS.S06.from), son: 'whoosh_coupe_a', gain_db: gain('whoosh_coupe_a', -3), note: 'coupe S05 → pluie' },
  { id: 'c2_pluie', image: SHOTS.S06.from, son: 'pluie_herbe', gain_db: gain('pluie_herbe', 2), note: `boucle de pluie de S06 à S09 : fondu de sortie jusqu’à la fin de S09 (image ${SHOTS.S09.to}), relayée par pluie_cesse` },
  { id: 'c2_toit_plat_clac', image: cale('clac_a', 'clac', I6.plat), son: 'clac_a', gain_db: gain('clac_a'), note: 'le toit plat claque sur « plat »' },
  { id: 'c2_toit_plat_dalle', image: cale('dalle_pose', 'impact', I6.plat), son: 'dalle_pose', gain_db: gain('dalle_pose'), note: 'corps du toit plat qui se pose' },
  { id: 'c2_pluie_toit', image: I6.plat + 2, son: 'pluie_toit', gain_db: gain('pluie_toit'), note: `pluie sur le toit (plat puis tuiles), boucle jusqu’à la fin de S08 (image ${SHOTS.S08.to})` },
  { id: 'c2_flaque', image: cale('flaque_grossit', 'debut', I6.stagne - 2), son: 'flaque_grossit', gain_db: gain('flaque_grossit'), note: 'la flaque s’étale sur le toit plat (« stagne »)' },
  { id: 'c2_ouverture', image: cale('whoosh_coupe_b', 'arrivee', I6.infiltre + 8), son: 'whoosh_coupe_b', gain_db: gain('whoosh_coupe_b', -1), note: 'le pignon s’envole, la caméra plonge dans le salon (« s’infiltre »)' },
  { id: 'c2_seau_gouttes', image: I6.infiltre + 10, son: 'seau_gouttes', gain_db: gain('seau_gouttes', -3), note: `gouttes du plafond, boucle jusqu’à la fin de S06 (image ${SHOTS.S06.to})` },
  ...plocsS06().map((im, k) => ({ id: `c2_ploc_${k + 1}`, image: cale(PLOCS[k % 3], 'ploc', im), son: PLOCS[k % 3], gain_db: gain(PLOCS[k % 3]), note: 'goutte dans le seau' })),
  { id: 'c2_goutte_tete', image: cale('goutte_tete', 'impact', GOUTTE_TETE), son: 'goutte_tete', gain_db: gain('goutte_tete'), note: 'la goutte tombe sur la tête de Mondo (sursaut)' },
  // ——— S07 : le toit se plie, les tuiles se posent ———
  { id: 'c2_coupe_s07', image: cale('whoosh_coupe_a', 'arrivee', SHOTS.S07.from), son: 'whoosh_coupe_a', gain_db: gain('whoosh_coupe_a', -3), note: 'coupe salon → vue A' },
  { id: 'c2_plie_whoosh', image: cale('whoosh_coupe_b', 'arrivee', CLAC_PLIE), son: 'whoosh_coupe_b', gain_db: gain('whoosh_coupe_b', -2), note: 'les deux pans se lèvent' },
  { id: 'c2_plie_clac', image: cale('clac_b', 'clac', CLAC_PLIE), son: 'clac_b', gain_db: gain('clac_b'), note: 'le toit claque en pente (« penches »)' },
  ...COUPS_TUILES.map((im, k) => ({ id: `c2_tuile_${k + 1}`, image: cale(k % 2 ? 'tuile_pose_b' : 'tuile_pose_a', 'clac', im), son: k % 2 ? 'tuile_pose_b' : 'tuile_pose_a', gain_db: gain(k % 2 ? 'tuile_pose_b' : 'tuile_pose_a', -1), note: 'rangées de tuiles en série (« tuiles »)' })),
  { id: 'c2_faitieres_clac', image: cale('clac_c', 'clac', TUILES[1]), son: 'clac_c', gain_db: gain('clac_c', -2), note: 'les faîtières ferment le toit (« chevauchent »)' },
  // ——— S08 : rideau d'eau, pied mouillé, fondations détrempées ———
  { id: 'c2_coupe_s08', image: cale('whoosh_coupe_b', 'arrivee', SHOTS.S08.from), son: 'whoosh_coupe_b', gain_db: gain('whoosh_coupe_b', -3), note: 'coupe vue A → bord du toit' },
  { id: 'c2_rideau', image: SHOTS.S08.from + 2, son: 'rideau_eau', gain_db: gain('rideau_eau', 4), note: `rideau d’eau du bord du toit, boucle jusqu’à l’image ${I9.gouttiere + 14} (la gouttière le recueille, fondu de 8 images)` },
  { id: 'c2_boue', image: cale('eclaboussure_boue', 'impact', I8.pied), son: 'eclaboussure_boue', gain_db: gain('eclaboussure_boue'), note: 'flaque boueuse au pied du mur (« pied »)' },
  { id: 'c2_detrempe', image: cale('boue_succion', 'ploc', I8.detrempe + 4), son: 'boue_succion', gain_db: gain('boue_succion'), note: 'la terre fonce autour du béton (« détrempe »)' },
  // ——— S09 : gouttière, descente, tuyau, sortie ———
  { id: 'c2_coupe_s09', image: cale('whoosh_coupe_a', 'arrivee', SHOTS.S09.from), son: 'whoosh_coupe_a', gain_db: gain('whoosh_coupe_a', -3), note: 'coupe vers le coin de la gouttière' },
  { id: 'c2_gouttiere_clac', image: cale('clac_a', 'clac', S09_POSES.gouttiere), son: 'clac_a', gain_db: gain('clac_a'), note: 'la gouttière claque (« gouttière »)' },
  { id: 'c2_gouttiere_pose', image: cale('gouttiere_pose', 'clac', S09_POSES.gouttiere), son: 'gouttiere_pose', gain_db: gain('gouttiere_pose'), note: 'zinc de la gouttière' },
  { id: 'c2_descente_pose', image: cale('descente_pose', 'clac', S09_POSES.descente), son: 'descente_pose', gain_db: gain('descente_pose'), note: 'la descente touche le sol' },
  { id: 'c2_gargouille', image: S09_POSES.gouttiere + 10, son: 'gouttiere_gargouille', gain_db: gain('gouttiere_gargouille', 3), note: `l’eau court dans la gouttière, boucle jusqu’à la fin de S09 (image ${SHOTS.S09.to})` },
  { id: 'c2_tuyau_clac', image: cale('clac_c', 'clac', S09_POSES.tuyau), son: 'clac_c', gain_db: gain('clac_c', -1), note: 'le tuyau enterré et la sortie se posent (« tuyau »)' },
  { id: 'c2_eau_tuyau', image: I9.tuyau + 4, son: 'eau_tuyau', gain_db: gain('eau_tuyau', 3), note: `l’eau file sous terre, boucle jusqu’à la fin de S09 (image ${SHOTS.S09.to})` },
  { id: 'c2_sortie', image: cale('eau_sort_jardin', 'sortie', SORTIE_EAU), son: 'eau_sort_jardin', gain_db: gain('eau_sort_jardin'), note: 'l’eau jaillit loin dans le jardin (« loin »)' },
  { id: 'c2_pluie_cesse', image: cale('pluie_cesse', 'debut', I9.loin - 10), son: 'pluie_cesse', gain_db: gain('pluie_cesse'), note: 'la pluie se calme en fin de plan' },
] as Cue[]).sort((a, b) => a.image - b.image);
