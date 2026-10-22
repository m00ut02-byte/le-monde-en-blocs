import React from 'react';
import { AbsoluteFill } from 'remotion';
import { SHOTS, motDe } from '../timing';
import type { Cue } from '../timing';
import sons from '../sons.json';
import { CALQUES_GLOBAUX } from '../Habillage';
import {
  COUPE_CAATINGA, COUPE_MACRO, LACHE_S01, OUVRE_S04, PIQURE, PlanS01Large, PlanS01Macro, PlanS02Caatinga, PlanS02Orbite, PlanS03, PlanS04,
  TASSE_S01, lignesButteC1,
} from './c1/plans';
import { im } from './c1/outils';

// Chapitre C1 de la vidéo 12 (termites) : S01 (survol rasant de la plaine aux buttes au soleil bas ; sur « termites »,
// coupe en macro : un termite pose sa boulette au sommet), S02 (le globe plonge vers le Nord-Est du Brésil, coupe sous
// 200 m dans la caatinga ; Mondo se faufile, se pique, souffle sur son doigt), S03 (le chercheur mesure la butte au mètre
// ruban, calé sur « haut » et « large »), S04 (la butte s'ouvre en écorché : terre pleine).
// f = image GLOBALE. Aucun numéro d'image en dur : tout suit SHOTS / motDe / CALQUES_GLOBAUX.

export const C1: React.FC<{ f: number }> = ({ f }) => {
  let plan: React.ReactNode;
  if (f < COUPE_MACRO) plan = <PlanS01Large f={f} />;
  else if (f < SHOTS.S02.from) plan = <PlanS01Macro f={f} />;
  else if (f < COUPE_CAATINGA) plan = <PlanS02Orbite f={f} />;
  else if (f < SHOTS.S03.from) plan = <PlanS02Caatinga f={f} />;
  else if (f < SHOTS.S04.from) plan = <PlanS03 f={f} />;
  else plan = <PlanS04 f={f} />;
  return <AbsoluteFill style={{ background: '#000' }}>{plan}</AbsoluteFill>;
};

/** Positions écran des lignes « 2,5 M » / « 9 M » de S03 (elles suivent la caméra) : `<Habillage lignesButte={LIGNES_BUTTE_C1} />`. */
export const LIGNES_BUTTE_C1 = lignesButteC1;

// ——— repères sonores ———
const s = sons as unknown as Record<string, { repere_s?: Record<string, number> }>;
const rep = (id: string, k: string) => im(s[id]?.repere_s?.[k] ?? 0);
const C = CALQUES_GLOBAUX;

export const CUES_C1: Cue[] = [
  { id: 'c1_vent', image: 0, son: 'vent_chaud', note: 'boucle sous S01-S03 (bas)' },
  { id: 'c1_insectes', image: 0, son: 'caatinga_insectes', note: 'boucle S01-S03, couper pendant le globe (S02 début) et reprendre à la caatinga' },
  { id: 's01_macro', image: COUPE_MACRO, son: 'petits_pas', note: 'le termite arrive au bord du tas (jusqu’à la fin de S01)' },
  { id: 's01_pose', image: LACHE_S01 - rep('boulette_pose_a', 'impact'), son: 'boulette_pose_a', note: 'il lâche sa boulette' },
  { id: 's01_tasse', image: TASSE_S01, son: 'boulette_pose_b', gain_db: -6, note: 'il la tasse' },
  { id: 's02_coupe', image: SHOTS.S02.from - rep('whoosh_coupe_a', 'arrivee'), son: 'whoosh_coupe_a', note: 'coupe S01 → S02 (globe)' },
  { id: 's02_globe', image: SHOTS.S02.from, son: 'souffle_altitude', note: 'boucle pendant la descente du globe, coupée à la caatinga' },
  { id: 's02_plongee', image: COUPE_CAATINGA - rep('whoosh_recul', 'sommet'), son: 'whoosh_recul', gain_db: -4, note: 'la plongée finit sur la coupe vers la caatinga' },
  { id: 's02_oiseaux', image: COUPE_CAATINGA, son: 'oiseaux_caatinga', note: 'boucle S02 caatinga - S03' },
  { id: 's02_mondo', image: COUPE_CAATINGA + 2 - rep('mondo_apparait', 'pop'), son: 'mondo_apparait', gain_db: -4, note: 'Mondo entre par la gauche' },
  { id: 's02_branches', image: PIQURE - rep('branches_seches_a', 'casse'), son: 'branches_seches_a', note: 'il se faufile, se pique sur « épineuse »' },
  { id: 's02_roulement', image: motDe('L02', 'millions') - im(1.0), son: 'tics_roulement_court', note: 'le compteur 200 000 000 défile' },
  { id: 's02_claque', image: C.c200m.fin - rep('tic_compteur_a', 'tic'), son: 'tic_compteur_a', note: '« millions » : le compteur claque' },
  { id: 's03_coupe', image: SHOTS.S03.from - rep('whoosh_coupe_b', 'arrivee'), son: 'whoosh_coupe_b', note: 'coupe S02 → S03' },
  { id: 's03_25', image: C.lignes.debutV - rep('pop_etiquette_a', 'pop'), son: 'pop_etiquette_a', note: 'ligne 2,5 M' },
  { id: 's03_9', image: C.lignes.debutH - rep('pop_etiquette_b', 'pop'), son: 'pop_etiquette_b', note: 'ligne 9 M' },
  { id: 's04_coupe', image: SHOTS.S04.from - rep('whoosh_coupe_a', 'arrivee'), son: 'whoosh_coupe_a', note: 'coupe S03 → S04' },
  { id: 's04_ouvre', image: OUVRE_S04, son: 'terre_eboule', note: 'la butte s’ouvre en coupe' },
  { id: 's04_nid', image: motDe('L04', 'nid') - rep('pop_etiquette_a', 'pop'), son: 'pop_etiquette_a', note: 'NID tombe' },
  { id: 's04_nid_barre', image: motDe('L04', 'nid') + 9 - rep('trait_barre_a', 'tap'), son: 'trait_barre_a', note: 'NID barré' },
  { id: 's04_reine', image: motDe('L04', 'reine') - rep('pop_etiquette_b', 'pop'), son: 'pop_etiquette_b', note: 'REINE tombe' },
  { id: 's04_reine_barre', image: motDe('L04', 'reine') + 9 - rep('trait_barre_b', 'tap'), son: 'trait_barre_b', note: 'REINE barrée' },
].sort((a, b) => a.image - b.image);
