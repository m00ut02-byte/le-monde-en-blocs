import React from 'react';
import { SHOTS } from '../timing';
import type { Cue } from '../timing';
import { TOC_S01, TOCS_S02 } from './c1/commun';
import { CUES_S01, PlanS01 } from './c1/S01';
import { CUES_S02, PlanS02 } from './c1/S02';

// Chapitre C1 « le métronome » : S01 (l'accroche, L01) puis S02 (la cadence, L02), sur l'assise de travail à l'aube.
// f = image GLOBALE de la vidéo (de CHAPITRES.C1.from à CHAPITRES.C1.to). Une coupe = changement de plan (donc de
// caméra) à l'image de début du plan suivant. Aucun numéro d'image en dur : tout suit timing.ts (SHOTS, motDe).

export const C1: React.FC<{ f: number }> = ({ f }) => (f < SHOTS.S02.from ? <PlanS01 f={f} /> : <PlanS02 f={f} />);

/** Repères sonores du chapitre (images GLOBALES, sons du catalogue sons.json), triés. */
export const CUES_C1: Cue[] = [...CUES_S01, ...CUES_S02].sort((a, b) => a.image - b.image);

/**
 * Image du « toc » de S01 (le bloc se cale juste après « posé », dans la pause de la voix) : à passer à <Habillage impact={IMPACT_S01} /> pour que le hook
 * et la pastille sursautent sur le même coup (la valeur par défaut de l'habillage tombe 5 images plus tard).
 */
export const IMPACT_S01 = TOC_S01;
/** Images des trois « toc » de S02 (réguliers : avant « 10 », avant « tous », après « jours. »). */
export const IMPACTS_S02 = TOCS_S02;
