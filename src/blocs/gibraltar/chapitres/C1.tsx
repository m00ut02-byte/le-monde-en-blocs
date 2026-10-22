import React from 'react';
import { AbsoluteFill } from 'remotion';
import { SHOTS, motDe } from '../timing';
import type { Cue } from '../timing';
import sons from '../sons.json';
import { CALQUES_GLOBAUX } from '../Habillage';
import type { PositionsLigne } from '../Habillage';
import {
  FLEUVES_DEBUT, IMPACTS_LENTS, IMPACT_DERNIER, PlanS01, PlanS02, PlanS03, RAFALE_DEBUT, VAPEUR_DEBUT, ligne14KmC1,
} from './c1/plans';
import { im } from './c1/outils';

// Chapitre C1 de la vidéo 13 (Gibraltar) : S01 (le détroit en 3/4, le mur de blocs se pose du nord vers le sud ; la
// caméra descend sur la plage marocaine où Mondo pose le dernier bloc sur « mur », s'essuie le front, content),
// S02 (le goulet de la maquette avec son petit mur, puis grand dézoom jusqu'à toute la Méditerranée fermée),
// S03 (maquette en plein soleil : la vapeur monte sur « s'évapore », les fleuves coulent sur « fleuves »).
// f = image GLOBALE. Aucun numéro d'image en dur : tout suit SHOTS / motDe / CALQUES_GLOBAUX.

export const C1: React.FC<{ f: number }> = ({ f }) => {
  let plan: React.ReactNode;
  if (f < SHOTS.S02.from) plan = <PlanS01 f={f} />;
  else if (f < SHOTS.S03.from) plan = <PlanS02 f={f} />;
  else plan = <PlanS03 f={f} />;
  return <AbsoluteFill style={{ background: '#000' }}>{plan}</AbsoluteFill>;
};

/** Positions écran de la ligne « 14 KM » de S02 (elle suit le dézoom) : `<Habillage ligne14Km={LIGNE_14KM_C1} />`. */
export const LIGNE_14KM_C1: (f: number) => PositionsLigne = ligne14KmC1;

// ——— repères sonores ———
const s = sons as unknown as Record<string, { repere_s?: Record<string, number> }>;
const rep = (id: string, k: string) => im(s[id]?.repere_s?.[k] ?? 0);
const C = CALQUES_GLOBAUX;

export const CUES_C1: Cue[] = [
  { id: 'c1_courant', image: 0, son: 'courant_detroit', gain_db: -4, note: 'boucle sous S01' },
  { id: 'c1_mouettes', image: 0, son: 'mouettes', gain_db: -8, note: 'boucle sous S01' },
  { id: 's01_bloc1', image: IMPACTS_LENTS[0] - rep('bloc_pierre_pose_a', 'impact'), son: 'bloc_pierre_pose_a', note: 'premier bloc' },
  { id: 's01_bloc2', image: IMPACTS_LENTS[1] - rep('bloc_pierre_pose_c', 'impact'), son: 'bloc_pierre_pose_c', note: 'deuxième bloc' },
  { id: 's01_rafale', image: RAFALE_DEBUT - rep('blocs_mur_rafale', 'debut'), son: 'blocs_mur_rafale', gain_db: -3, note: 'les blocs tombent en rafale vers le Maroc' },
  { id: 's01_dernier', image: IMPACT_DERNIER - rep('bloc_pierre_pose_b', 'impact'), son: 'bloc_pierre_pose_b', note: '« mur » : Mondo pose le dernier bloc' },
  { id: 's02_coupe', image: SHOTS.S02.from - rep('whoosh_coupe_a', 'arrivee'), son: 'whoosh_coupe_a', note: 'coupe S01 → S02 (maquette)' },
  { id: 's02_vagues', image: SHOTS.S02.from, son: 'vagues_ressac', gain_db: -12, note: 'boucle douce sous S02-S03' },
  { id: 's02_14km', image: C.ligne14Km.fin - rep('pop_etiquette_a', 'pop'), son: 'pop_etiquette_a', note: '14 KM claque' },
  { id: 's02_dezoom', image: motDe('L02', 'relie') + 8 - rep('whoosh_dezoom', 'sommet'), son: 'whoosh_dezoom', gain_db: -4, note: 'grand dézoom vers toute la mer' },
  { id: 's02_robinet', image: C.robinet.ferme - rep('tic_compteur_a', 'tic'), son: 'tic_compteur_a', note: 'le robinet se ferme' },
  { id: 's03_coupe', image: SHOTS.S03.from - rep('whoosh_coupe_b', 'arrivee'), son: 'whoosh_coupe_b', note: 'coupe S02 → S03' },
  { id: 's03_vent', image: SHOTS.S03.from, son: 'vent_chaud', gain_db: -8, note: 'boucle S03' },
  { id: 's03_vapeur', image: VAPEUR_DEBUT, son: 'vapeur_siffle', gain_db: -4, note: 'la vapeur monte (jusqu’à la fin de S03)' },
  { id: 's03_fleche_vapeur', image: C.fleches.debutVapeur - rep('pop_etiquette_a', 'pop'), son: 'pop_etiquette_a', note: 'flèche VAPEUR' },
  { id: 's03_fleuves', image: Math.max(FLEUVES_DEBUT, C.fleches.debutFleuves) - rep('pop_etiquette_b', 'pop'), son: 'pop_etiquette_b', note: 'flèches FLEUVES' },
].sort((a, b) => a.image - b.image);
