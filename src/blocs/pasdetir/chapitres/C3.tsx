import React from 'react';
import { CHAPITRES, Cue, SHOTS } from '../timing';
import { PlanS07, T07 } from './c3/S07';
import { PlanS08, T08 } from './c3/S08';
import { PlanS09, T09 } from './c3/S09';

export { POSITION_PINCES_C3 } from './c3/S08';

// CHAPITRE C3 — FOUDRE, PINCES, CIERGES (plans S07, S08, S09 ; phrases L07, L08, L09).
//   S07 : plan large sous l'orage ; un éclair frôle la coiffe sur « foudre », la caméra recule sur « Alors »,
//         les 3 paratonnerres sortent en télescope jusqu'à « paratonnerres », l'éclair suivant frappe le mât (40, 0, −50) ;
//   S08 : base de trois quarts ; bras repliés (retrait 1), la tuyère 2 toussote sur « moteur », recul et bascule
//         sur « travers » (gag), rebobinage de 12 images (à l'envers, teinte froide, sans flash), les pinces jaillissent
//         et serrent la jupe (clac sur « pinces »), poussée pleine, elles s'ouvrent sur « fond » ;
//   S09 : au ras de la table, sous les tuyères, par l'écorché : halo d'hydrogène, gerbes des cierges, petites flammes ;
//         Mondo 3 émerveillé.
// `f` = image GLOBALE. Étiquette « BRAS DE MAINTIEN » : calque global, position exportée ci-dessus.

export const C3: React.FC<{ f: number }> = ({ f }) => {
  if (f < CHAPITRES.C3.from || f >= CHAPITRES.C3.to) return null;
  if (f < SHOTS.S08.from) return <PlanS07 f={f} />;
  if (f < SHOTS.S09.from) return <PlanS08 f={f} />;
  return <PlanS09 f={f} />;
};

const S07 = SHOTS.S07, S08 = SHOTS.S08, S09 = SHOTS.S09;

/** Repères sonores du chapitre (images GLOBALES = DÉBUT du fichier ; `son` = un nom de sons.json), triés. */
export const CUES_C3: Cue[] = [
  // ——— S07 : la foudre ———
  { id: 'c3_s07_coupe', image: S07.from - 10, son: 'whoosh_coupe_a', gain_db: -12, note: 'coupe S06 → S07 (arrivée 0,34 s)' },
  { id: 'c3_s07_orage', image: S07.from, son: 'orage_ambiance', gain_db: -14, note: `fondu d'entrée 10 images, jusqu'à ${S08.from} (fondu 8 images)` },
  { id: 'c3_s07_eclair1', image: T07.impact1, son: 'eclair', gain_db: -8, note: 'l’éclair frôle la coiffe sur « foudre »' },
  { id: 'c3_s07_tonnerre1', image: T07.impact1 + 12, son: 'tonnerre', gain_db: -9 },
  { id: 'c3_s07_sortent', image: T07.entoures - 2, son: 'paratonnerres_sortent', gain_db: -9, note: 'les 3 mâts sortent en télescope' },
  { id: 'c3_s07_clac', image: T07.para + 5, son: 'clac_a', gain_db: -5, note: 'dernier mât calé (leitmotiv)' },
  { id: 'c3_s07_eclair2', image: T07.impact2, son: 'eclair', gain_db: -7, note: 'l’éclair frappe le mât (40, 0, −50)' },
  { id: 'c3_s07_tonnerre2', image: T07.impact2 + 12, son: 'tonnerre', gain_db: -11, note: 'déborde sur S08, fondu de sortie 10 images' },
  // ——— S08 : les pinces ———
  { id: 'c3_s08_coupe', image: S08.from - 13, son: 'whoosh_coupe_b', gain_db: -12, note: 'coupe S07 → S08 (arrivée 0,42 s)' },
  { id: 'c3_s08_bras', image: S08.from + 1, son: 'bras_hydraulique_a', gain_db: -15, note: 'les bras de la tour se replient (retrait)' },
  { id: 'c3_s08_feu', image: T08.moteur - 8, son: 'mise_a_feu', gain_db: -10, note: `couper net au rembobinage (${T08.rewA})` },
  { id: 'c3_s08_toussote', image: T08.moteur - 2, son: 'moteur_toussote_serie', gain_db: -8, note: 'la tuyère 2 crachote' },
  { id: 'c3_s08_bascule', image: T08.part, son: 'fusee_bascule', gain_db: -8, note: `couper net au rembobinage (${T08.rewA}) : l’impact n’arrive jamais` },
  { id: 'c3_s08_rembobinage', image: T08.rewA, son: 'rembobinage', gain_db: -14, note: '12 images à l’envers' },
  { id: 'c3_s08_sortie_pinces', image: T08.retiens - 3, son: 'bras_hydraulique_b', gain_db: -13, note: 'les pinces jaillissent de la table' },
  { id: 'c3_s08_clamp', image: T08.clac - 5, son: 'pince_clamp_a', gain_db: -7, note: 'contact à 0,17 s = clac des pinces sur « pinces »' },
  { id: 'c3_s08_clac', image: T08.clac, son: 'clac_b', gain_db: -5, note: 'leitmotiv' },
  { id: 'c3_s08_grondement', image: T08.clac + 2, son: 'grondement_moteurs', gain_db: -12, note: `monte jusqu'à ${T08.pousse} (−6 dB), jusqu'à ${S08.to} (fondu 6 images)` },
  { id: 'c3_s08_ouvre', image: T08.fond - 8, son: 'pince_clamp_b', gain_db: -9, note: 'les pinces s’ouvrent en grand sur « fond »' },
  // ——— S09 : les cierges ———
  { id: 'c3_s09_coupe', image: S09.from - 10, son: 'whoosh_coupe_a', gain_db: -12, note: 'coupe S08 → S09' },
  { id: 'c3_s09_fuite', image: T09.hydrogene - 4, son: 'vapeur_siffle', gain_db: -22, note: `fuite d'hydrogène, sifflement discret jusqu'à ${T09.brulent + 10}` },
  { id: 'c3_s09_mondo', image: T09.hydrogene - 2, son: 'mondo_apparait', gain_db: -13, note: 'Mondo surgit (pop à 0,26 s)' },
  { id: 'c3_s09_etincelles', image: T09.cierges - 3, son: 'etincelles_crepitent', gain_db: -9, note: `boucle jusqu'à ${S09.to}` },
  { id: 'c3_s09_clac', image: T09.cierges + 3, son: 'clac_c', gain_db: -5, note: 'cierges allumés (leitmotiv)' },
  { id: 'c3_s09_mondo_sourit', image: T09.cierges + 14, son: 'mondo_sourit', gain_db: -12, note: 'Mondo émerveillé' },
  { id: 'c3_s09_fwoosh1', image: T09.brulent - 2, son: 'fwoosh_a', gain_db: -10, note: 'l’hydrogène brûle' },
  { id: 'c3_s09_fwoosh2', image: T09.brulent + 6, son: 'fwoosh_b', gain_db: -12 },
].sort((a, b) => a.image - b.image);
