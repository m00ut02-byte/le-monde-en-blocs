import React from 'react';
import { SHOTS } from '../timing';
import type { Cue } from '../timing';
import { CUES_S01, PlanS01, POP_S01 } from './c1/S01';
import { CUES_S02, DING_S02, PlanS02 } from './c1/S02';

// Chapitre C1 « l'animal aux cubes » : S01 (l'accroche, L01) puis S02 (le cube en vitrine, le sentier couvert de cubes, L02).
// f = image GLOBALE de la vidéo. Aucun numéro d'image en dur : tout suit timing.ts (SHOTS, motDe).

export const C1: React.FC<{ f: number }> = ({ f }) => (f < SHOTS.S02.from ? <PlanS01 f={f} /> : <PlanS02 f={f} />);

/** Repères sonores du chapitre (images GLOBALES, sons du catalogue sons.json), triés. */
export const CUES_C1: Cue[] = [...CUES_S01, ...CUES_S02].sort((a, b) => a.image - b.image);

/** Image du « pop » de S01 (le quatrième cube). */
export const POP_C1 = POP_S01;
/** Image du « ding » de S02 (le compteur claque à « ≈ 100 »). */
export const DING_C1 = DING_S02;
