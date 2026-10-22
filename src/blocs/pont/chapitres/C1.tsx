import React from 'react';
import { SHOTS } from '../timing';
import type { Cue } from '../timing';
import { CUES_S01, PLANTE_S01, PlanS01 } from './c1/S01';
import { ACCROCHE_S02, COUPS_S02, CUES_S02, PlanS02 } from './c1/S02';
import { CUES_S03, DING_S03, PlanS03 } from './c1/S03';

// Chapitre C1 « la vente » : S01 (l'accroche : la pancarte VENDU, L01), S02 (le pont s'enfonce, l'écriteau À VENDRE, L02),
// S03 (la poignée de main, la valise de billets, le compteur de dollars, L03).
// f = image GLOBALE de la vidéo. Aucun numéro d'image en dur : tout suit timing.ts (SHOTS, motDe).

export const C1: React.FC<{ f: number }> = ({ f }) => (f < SHOTS.S02.from ? <PlanS01 f={f} /> : f < SHOTS.S03.from ? <PlanS02 f={f} /> : <PlanS03 f={f} />);

/** Repères sonores du chapitre (images GLOBALES, sons du catalogue sons.json), triés. */
export const CUES_C1: Cue[] = [...CUES_S01, ...CUES_S02, ...CUES_S03].sort((a, b) => a.image - b.image);

/** Image où la pancarte « VENDU » se plante (choc du hook : à passer à `impact` de l'Habillage). */
export const IMPACT_C1 = PLANTE_S01;
/** Les trois à-coups du pont qui s'enfonce (S02), l'écriteau pendu, le ding du compteur (S03). */
export const COUPS_C1 = COUPS_S02;
export const ACCROCHE_C1 = ACCROCHE_S02;
export const DING_C1 = DING_S03;
