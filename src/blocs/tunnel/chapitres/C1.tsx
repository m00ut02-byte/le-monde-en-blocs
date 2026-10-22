import React from 'react';
import { SHOTS } from '../timing';
import type { Cue } from '../timing';
import { CAILLOU_S01, COUPE_GLOBE_S01, CUES_S01, PlanS01, TRAIT_S01_SORTIE } from './c1/S01';
import { CUES_S02, DING_S02, PlanS02 } from './c1/S02';
import { CUES_S03, INSERT_S03, PlanS03, RECORD_S03 } from './c1/S03';

// Chapitre C1 : S01 (l'accroche : le trou carré de la prairie, puis le globe transpercé, L01, Mondo moment 1),
// S02 (la Terre en coupe, le tunnel se trace, « 12 742 KM », L02), S03 (le forage record, « RECORD : 12 KM »,
// le recul, la pelleteuse découragée, L03).
// f = image GLOBALE de la vidéo. Aucun numéro d'image en dur : tout suit timing.ts (SHOTS, motDe).

export const C1: React.FC<{ f: number }> = ({ f }) => (f < SHOTS.S02.from ? <PlanS01 f={f} /> : f < SHOTS.S03.from ? <PlanS02 f={f} /> : <PlanS03 f={f} />);

/** Repères sonores du chapitre (images GLOBALES, sons du catalogue sons.json), triés. */
export const CUES_C1: Cue[] = [...CUES_S01, ...CUES_S02, ...CUES_S03].sort((a, b) => a.image - b.image);

/** Temps forts du chapitre (images globales), pour le mixage et l'assemblage. */
export const REPERES_C1 = {
  caillou: CAILLOU_S01,
  coupeGlobe: COUPE_GLOBE_S01,
  traitSorti: TRAIT_S01_SORTIE,
  ding: DING_S02,
  record: RECORD_S03,
  insertPelleteuse: INSERT_S03,
};
