import React from 'react';
import { SHOTS } from '../timing';
import type { Cue } from '../timing';
import { CUES_S01, PlanS01, POPS_S01 } from './c1/S01';
import { CUES_S02, DING_S02, PlanS02 } from './c1/S02';

// Chapitre C1 « le largage » : S01 (l'accroche en plein ciel, L01) puis S02 (le grand recul sur la vallée, L02).
// f = image GLOBALE de la vidéo (de CHAPITRES.C1.from à CHAPITRES.C1.to). Aucun numéro d'image en dur : tout suit
// timing.ts (SHOTS, motDe).

export const C1: React.FC<{ f: number }> = ({ f }) => (f < SHOTS.S02.from ? <PlanS01 f={f} /> : <PlanS02 f={f} />);

/** Repères sonores du chapitre (images GLOBALES, sons du catalogue sons.json), triés. */
export const CUES_C1: Cue[] = [...CUES_S01, ...CUES_S02].sort((a, b) => a.image - b.image);

/** Images des deux « pop » de S01 (les toiles qui s'ouvrent derrière l'avion). */
export const POPS_C1 = POPS_S01;
/** Image du « ding » de S02 (le compteur claque à 76). */
export const DING_C1 = DING_S02;
