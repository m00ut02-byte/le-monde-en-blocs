import React from 'react';
import { CHAPITRES, Cue, SHOTS, motDe } from '../timing';
import { PlanS07, T07 } from './c3/S07';
import { PlanS08, T08 } from './c3/S08';
import { PlanS09, T09 } from './c3/S09';

export { POSITION_660T_C3, POSITION_AMORTISSEUR_C3 } from './c3/S09';

// CHAPITRE C3 — LA FORME ET LE PENDULE (plans S07, S08, S09 ; phrases L07, L08, L09).
//   S07 : trois quarts sur le haut de la tour (sans coupe) : angles arrondis sur « arrondis », sommet en gradins sur
//         « affines », les tourbillons se brisent, la secousse retombe (tremble 1 → 0,2) ;
//   S08 : coupe serrée sur l'étage 95 du bureau : tout tangue sur « balance » (balance 1), la tasse se renverse,
//         Mondo 2 verdâtre, spirales de mal de mer sur « mal » ;
//   S09 : caméra FIXE en coupe sur l'atrium : la boule descend sur « boule » (clac sur « tonnes »), la tour balance et la
//         boule part à contre-temps (fil à plomb fixe + flèches opposées), la tour se calme sur « amortisseur » ; Mondo 3.
// `f` = image GLOBALE. Textes (« 660 T », AMORTISSEUR) : calque global, positions exportées ci-dessus.

export const C3: React.FC<{ f: number }> = ({ f }) => {
  if (f < CHAPITRES.C3.from || f >= CHAPITRES.C3.to) return null;
  if (f < SHOTS.S08.from) return <PlanS07 f={f} />;
  if (f < SHOTS.S09.from) return <PlanS08 f={f} />;
  return <PlanS09 f={f} />;
};

const S07 = SHOTS.S07, S08 = SHOTS.S08, S09 = SHOTS.S09;

/** Repères sonores du chapitre (images GLOBALES = DÉBUT du fichier ; `son` = un nom de sons.json), triés. */
export const CUES_C3: Cue[] = [
  // ——— S07 : la forme ———
  { id: 'c3_s07_coupe', image: S07.from - 10, son: 'whoosh_coupe_a', gain_db: -12, note: 'coupe S06 → S07 (arrivée 0,34 s) ; une seule fois si C2 la pose' },
  { id: 'c3_s07_vent', image: S07.from, son: 'vent_fort', gain_db: -20, note: `boucle jusqu'à ${S08.from} (fondu 8 images)` },
  { id: 'c3_s07_tourbillons', image: S07.from, son: 'tourbillons_sifflent', gain_db: -16, note: `boucle, fondu de sortie de ${T07.arrondis} à ${T07.sommet + 8} (les tourbillons se brisent)` },
  { id: 'c3_s07_clac_angles', image: T07.arrondis + 8, son: 'clac_a', gain_db: -5, note: 'angles arrondis posés' },
  { id: 'c3_s07_clac_sommet', image: T07.sommet + 4, son: 'clac_c', gain_db: -5, note: 'sommet en gradins posé' },
  // ——— S08 : le mal de mer ———
  { id: 'c3_s08_coupe', image: S08.from - 13, son: 'whoosh_coupe_b', gain_db: -12, note: 'coupe S07 → S08 (arrivée 0,42 s)' },
  { id: 'c3_s08_vent', image: S08.from, son: 'vent_fort', gain_db: -28, note: `boucle étouffée (intérieur) jusqu'à ${S09.to}` },
  { id: 'c3_s08_tasse', image: T08.balance - 2, son: 'tasse_glisse', gain_db: -9, note: 'la tasse bascule et se renverse (arrêt 0,65 s)' },
  { id: 'c3_s08_verre', image: T08.balance + 10, son: 'verre_glisse', gain_db: -14, note: 'la chaise et les objets glissent' },
  { id: 'c3_s08_malmer', image: T08.mal - 3, son: 'mal_de_mer', gain_db: -9, note: 'spirales vertes au-dessus de Mondo' },
  { id: 'c3_s08_mondo', image: T08.mer + 2, son: 'mondo_ohoh', gain_db: -13, note: 'Mondo verdâtre hoche la tête' },
  // ——— S09 : le pendule ———
  { id: 'c3_s09_coupe', image: S09.from - 10, son: 'whoosh_coupe_a', gain_db: -12, note: 'coupe S08 → S09' },
  { id: 'c3_s09_descente', image: T09.boule - 2, son: 'whoosh_recul', gain_db: -16, note: 'la sphère descend dans l’atrium' },
  { id: 'c3_s09_660', image: motDe('L09', '660'), son: 'pop_etiquette_a', gain_db: -10, note: '« 660 T » claque (calque global) ; une seule fois si l’habillage le pose' },
  { id: 'c3_s09_clac', image: T09.clac, son: 'clac_b', gain_db: -4, note: 'la boule est accrochée (vérins sortis)' },
  { id: 'c3_s09_pendule', image: T09.quand - 4, son: 'pendule_grondement', gain_db: -8, note: 'grondement qui va et vient, contre-temps de la boule' },
  { id: 'c3_s09_amortisseur', image: T09.amortisseur, son: 'pop_etiquette_b', gain_db: -10, note: 'AMORTISSEUR claque ; une seule fois si l’habillage le pose' },
  { id: 'c3_s09_mondo', image: T09.amortisseur + 4, son: 'mondo_sourit', gain_db: -12, note: 'Mondo émerveillé, la tour se calme' },
].sort((a, b) => a.image - b.image);
