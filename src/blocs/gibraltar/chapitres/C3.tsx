import React from 'react';
import { CHAPITRES, Cue, SHOTS, motDe } from '../timing';
import type { PositionsLigne } from '../Habillage';
import { PlanS08, T8, ligneSelS08 } from './c3/S08';
import { PlanS09, T9 } from './c3/S09';
import { PlanS10, T10 } from './c3/S10';

// CHAPITRE C3 — LE SEL ET LA CASCADE (plans S08, S09, S10 ; phrases L08, L09, L10). Le moment spectaculaire.
//   S08 : coupe du fond marin, le forage entre dans le sel (« couche »), coupe franche sur le pont : le géologue soulève
//         la carotte blanche (« kilomètre ») ;
//   S09 : époque ancienne, la digue de roche se fissure, le filet passe, elle cède sur « cédé » ;
//   S10 : la cascade (débit 0 → 1 dès « L'Atlantique ») : plongée depuis le seuil, Mondo sur son rocher, profil avec la
//         tour de 330 m pour l'échelle.
// `f` = image GLOBALE. Aucun texte ici : le calque global pose « + DE 1 KM » (S08) et « × 1 000 AMAZONE » (S10).

export const C3: React.FC<{ f: number }> = ({ f }) => {
  if (f < CHAPITRES.C3.from || f >= CHAPITRES.C3.to) return null;
  if (f < SHOTS.S09.from) return <PlanS08 f={f} />;
  if (f < SHOTS.S10.from) return <PlanS09 f={f} />;
  return <PlanS10 f={f} />;
};

/**
 * S08 : tracé de la ligne « + DE 1 KM » (prop `ligneSel` de `Habillage`) : haut puis bas de la couche de sel
 * (`REPERES_GROSPLANS.sel.haut/bas`) projetés avec la caméra du plan ; points hors champ après la coupe vers le pont.
 */
export const LIGNE_SEL_C3 = (f: number): PositionsLigne => ligneSelS08(f);

const S8 = SHOTS.S08, S9 = SHOTS.S09, S10 = SHOTS.S10;

/** Repères sonores du chapitre (images GLOBALES = DÉBUT du fichier ; `son` = un nom de sons.json), triés. */
export const CUES_C3: Cue[] = [
  // ——— S08 : coupe du fond marin, forage, carotte ———
  { id: 'c3_s08_coupe', image: S8.from - 10, son: 'whoosh_coupe_a', note: 'coupe S07 → S08 (arrivée à 0,34 s) ; une seule fois si C2 la pose' },
  { id: 'c3_s08_forage', image: T8.forage, son: 'forage', gain_db: -17, note: `boucle jusqu'à ${T8.coupePont + 20} (fondu), moteur et tiges` },
  { id: 'c3_s08_sel', image: T8.couche - 8, son: 'sel_craque', gain_db: -8, note: `le trépan entre dans le sel ; jusqu'à ${T8.coupePont}` },
  { id: 'c3_s08_ligne', image: motDe('L08', 'couche') - 2, son: 'pop_etiquette_b', note: 'la ligne « + DE 1 KM » apparaît' },
  { id: 'c3_s08_roulement', image: motDe('L08', 'kilomètre') + 4 - 30, son: 'tics_roulement_court', gain_db: -6, note: 'FIN sur le claquement de « + DE 1 KM »' },
  { id: 'c3_s08_pont', image: T8.coupePont - 10, son: 'whoosh_coupe_b', gain_db: -15, note: 'coupe franche vers le pont' },
  { id: 'c3_s08_vagues', image: T8.coupePont, son: 'vagues_ressac', gain_db: -20, note: `fond sur le pont, jusqu'à ${S8.to}` },
  // ——— S09 : la digue cède ———
  { id: 'c3_s09_coupe', image: S9.from - 13, son: 'whoosh_coupe_b', note: 'coupe S08 → S09 (arrivée à 0,42 s)' },
  { id: 'c3_s09_courant', image: S9.from, son: 'courant_detroit', gain_db: -20, note: `océan contre la digue, jusqu'à ${S10.from + 10}` },
  { id: 'c3_s09_craque_a', image: T9.jour, son: 'roche_craque_a', gain_db: -8, note: 'premières fissures' },
  { id: 'c3_s09_filet', image: T9.barriere - 3, son: 'fissures_courent', note: 'le filet passe, la roche se lézarde' },
  { id: 'c3_s09_craque_b', image: T9.barriere + 16, son: 'roche_craque_b', gain_db: -7, note: 'tremblement' },
  { id: 'c3_s09_effondre', image: T9.cede - 2, son: 'roche_effondre', note: 'caler 0,0 s sur la rupture (« cédé »)' },
  // ——— S10 : la cascade ———
  { id: 'c3_s10_grondement', image: S10.from, son: 'cascade_grondement', note: 'caler 0,0 s sur la coupe vers S10 ; boom à 3,6 s ; enchaîner cascade_gronde à la fin (11 s, vers S11)' },
  { id: 'c3_s10_mondo', image: T10.coupeMondo - 8, son: 'mondo_apparait', gain_db: -14, note: 'Mondo sur son rocher (pop à 0,26 s)' },
  { id: 'c3_s10_craque', image: T10.coupeMondo + 2, son: 'roche_craque_b', gain_db: -9, note: 'Mondo vacille sur son rocher' },
  { id: 'c3_s10_mille', image: motDe('L10', '1') + 3, son: 'pop_etiquette_a', gain_db: -10, note: '« × 1 000 » claque (calque global, debut + 6)' },
  { id: 'c3_s10_amazone', image: motDe('L10', 'Amazone') - 2, son: 'pop_etiquette_a', note: 'bandeau « AMAZONE » (calque global)' },
].sort((a, b) => a.image - b.image);
