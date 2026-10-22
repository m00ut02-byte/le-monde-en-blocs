import React from 'react';
import { CHAPITRES, Cue, SHOTS } from '../timing';
import { FORCE_S08, PlanS08, T8 } from './c3/S08';
import { PlanS09, T9 } from './c3/S09';
import { PlanS10, T10 } from './c3/S10';

// CHAPITRE C3 — LE BILAN, L'AUBE, LES PLACES VIDES (plans S08, S09, S10 ; phrases L08, L09, L10).
//   S08 : vue de haut, de nuit, la chaloupe à moitié vide ; seulement les vagues (le « 14 » est posé par l'habillage) ;
//   S09 : l'aube rose, une voile au loin qui grandit, un rescapé se lève et agite son chapeau ;
//   S10 : plan fixe au matin, places vides, châle sur un banc ; Mondo retire son bonnet et baisse la tête. Musique coupée.
// `f` = image GLOBALE de la vidéo. La chaloupe reste à moitié vide dans les trois plans (PLACES_VIDEES).

export const C3: React.FC<{ f: number }> = ({ f }) => {
  if (f < CHAPITRES.C3.from || f >= CHAPITRES.C3.to) return null;
  if (f < SHOTS.S09.from) return <PlanS08 f={f} />;
  if (f < SHOTS.S10.from) return <PlanS09 f={f} />;
  return <PlanS10 f={f} />;
};
void FORCE_S08;

const S8 = SHOTS.S08, S9 = SHOTS.S09, S10 = SHOTS.S10;

/** Repères sonores du chapitre (images GLOBALES = DÉBUT du fichier ; `son` = un nom du catalogue sons.json), triés. */
export const CUES_C3: Cue[] = [
  // ——— S08 : seulement les vagues ———
  { id: 'c3_s08_houle', image: S8.from, son: 'houle_nuit', gain_db: -17, note: `fond du plan, boucle ; fondu de sortie sur 10 images jusqu'à ${S9.from}` },
  { id: 'c3_s08_coque', image: S8.from, son: 'coque_grince_boucle', gain_db: -16, note: `la coque travaille, bas ; couper à ${S9.from}` },
  { id: 'c3_s08_remous', image: S8.from, son: 'remous', gain_db: -20, note: 'derniers remous qui s\'étalent à tribord (début du plan)' },
  { id: 'c3_s08_14', image: T8.quatorze, son: 'compteur_sombre', note: '« 14 » (calque de l\'habillage) : un seul tonk grave, sans effet festif' },
  // ——— S09 : l'aube ———
  { id: 'c3_s09_mouettes', image: S9.from, son: 'aube_mouettes', gain_db: -19, note: `fond du plan dès la coupe ; continuer plus bas en S10 (-24 dB) jusqu'à ${S10.to}` },
  { id: 'c3_s09_vent', image: S9.from, son: 'vent_aube', gain_db: -21, note: `couper à ${S10.from}` },
  { id: 'c3_s09_cloche', image: T9.navire, son: 'cloche_lointaine', gain_db: -14, note: 'sur « navire » : la voile grandit à l\'horizon' },
  // ——— S10 : silence de musique (couper la musique de S10.from à S11.from) ———
  { id: 'c3_s10_clapotis', image: S10.from, son: 'clapotis_calme', gain_db: -18, note: `seul fond du plan : la MUSIQUE S'ARRÊTE de ${S10.from} à ${S10.to} (fondu de 8 images avant la coupe)` },
  { id: 'c3_s10_mondo', image: T10.retire, son: 'mondo_triste', gain_db: -16, note: 'la lune de Mondo saisit son bonnet par le pompon' },
].sort((a, b) => a.image - b.image);
