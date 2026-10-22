import React from 'react';
import { AbsoluteFill } from 'remotion';
import sons from '../sons.json';
import { SHOTS } from '../timing';
import type { Cue } from '../timing';
import { A_COUPS_S10, BOIT, PlanS10, T_BOIT } from './c5/S10';
import { ARRET_BLOC, ARRIVEE, A_COUPS_S11, DECOLLE, INTERRO, LACHE, PlanS11, VERROU } from './c5/S11';

// CHAPITRE C5 — « Le démenti et le débat » : plans S10 (L10) et S11 (L11).
//   S10 : plan rapproché sur l'homme de tête ; à-coup sur « mobilisés », il boit à la jarre sur « nourris », regard fier
//         et hochement sur « pas des esclaves », la file repart.
//   S11 : notre bloc s'arrête au pied de la pyramide, l'équipe lève la tête ; la caméra remonte l'arête en gradins ;
//         en haut, le logement est vide : silence, « ? », Mondo.
// f = image GLOBALE de la vidéo. Une coupe = changement de plan à SHOTS.S11.from.

export const C5: React.FC<{ f: number }> = ({ f }) => (
  <AbsoluteFill style={{ background: '#1a130d' }}>{f < SHOTS.S11.from ? <PlanS10 f={f} /> : <PlanS11 f={f} />}</AbsoluteFill>
);

const im = (s: number) => Math.round(s * 30);
const [A0, A1, A2] = A_COUPS_S10;

/** Repères sonores du chapitre (images GLOBALES ; `son` = nom du catalogue sons.json, sauf le repère de coupure de la musique). */
export const CUES_C5: Cue[] = [
  // ——— S10 ———
  { id: 'c5_s10_ambiance', image: SHOTS.S10.from, son: 'ambiance_chantier', note: 'fond bas, boucle, jusqu’au décollage de S11' },
  { id: 'c5_s10_foule', image: SHOTS.S10.from, son: 'foule_effort', gain_db: -20, note: 'très bas, boucle, jusqu’à la fin de S10' },
  { id: 'c5_s10_han_coupe', image: A0, son: 'han_equipe_b', note: 'à-coup à cheval sur la coupe S09 → S10' },
  { id: 'c5_s10_racle_coupe', image: A0, son: 'traineau_racle_a' },
  { id: 'c5_s10_han_mobilises', image: A1, son: 'han_equipe_a', note: 'à-coup sur « mobilisés »' },
  { id: 'c5_s10_racle_mobilises', image: A1, son: 'traineau_racle_b' },
  { id: 'c5_s10_corde', image: A1 + 2, son: 'corde_grince_court' },
  { id: 'c5_s10_gorgees', image: BOIT, son: 'gorgees_eau', note: `il boit (jarre prise à ${T_BOIT + 10}, sur « nourris ») ; le « ah » tombe sur le regard fier` },
  { id: 'c5_s10_han_reprise', image: A2, son: 'han_equipe_b', note: 'la file repart ; le même à-coup ouvre S11 (la coupe tombe dans le son)' },
  { id: 'c5_s10_racle_reprise', image: A2, son: 'traineau_racle_a' },
  // ——— S11 ———
  { id: 'c5_s11_vent', image: SHOTS.S11.from, son: 'vent_sable', note: 'fond, boucle, jusqu’à l’arrivée en haut' },
  { id: 'c5_s11_han', image: A_COUPS_S11[A_COUPS_S11.length - 1], son: 'han_equipe_a', note: 'dernier à-coup, sur « tirait »' },
  { id: 'c5_s11_racle', image: A_COUPS_S11[A_COUPS_S11.length - 1], son: 'traineau_racle_b' },
  { id: 'c5_s11_bute', image: ARRET_BLOC, son: 'toc_court_a', note: 'le traîneau bute contre le premier gradin' },
  { id: 'c5_s11_poussiere', image: ARRET_BLOC, son: 'souffle_poussiere' },
  { id: 'c5_s11_viseur', image: VERROU, son: 'tic_verrou', note: 'viseur « NOTRE BLOC », sur « blocs »' },
  { id: 'c5_s11_corde_lachee', image: LACHE + 6, son: 'corde_grince_court', gain_db: -9, note: 'la corde tombe des mains' },
  { id: 'c5_s11_montee', image: ARRIVEE - im(sons.riser_arete.duree_s), son: 'riser_arete', note: `finit pile à l'arrivée en haut (décollage de la caméra à ${DECOLLE})` },
  { id: 'c5_s11_coupe_musique', image: ARRIVEE, son: '_coupe_musique', note: 'la musique se coupe NET ici ; le « toc » attendu ne vient pas' },
  { id: 'c5_s11_vent_seul', image: ARRIVEE, son: 'vent_seul', note: 'vent seul jusqu’à la fin de marque' },
  { id: 'c5_s11_question', image: INTERRO, son: 'question', note: 'le grand « ? », sur « débat »' },
];
