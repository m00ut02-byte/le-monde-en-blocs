import React from 'react';
import { AbsoluteFill } from 'remotion';
import { SHOTS } from '../timing';
import type { Cue } from '../timing';
import sons from '../sons.json';
import { CALQUES_GLOBAUX } from '../Habillage';
import type { PositionNom } from '../Habillage';
import {
  ALORS, CONTACTS_PIEUX, ENFONCE, ETAGES_DEBUT, ETAGES_FIN, MONDO_SURGIT, PENCHE, PlanS01, PlanS02, PlanS03, RADIER_PLEIN, TOUR_POSEE,
  positionPieux,
} from './c1/plans';

// Chapitre C1 de la vidéo 17 (gratte-ciel) : S01 (les 100 étages s'empilent, la caméra monte avec la pile, Mondo surgit
// sur le toit), S02 (coupe du sol : la tour s'enfonce, la boue remonte, elle penche), S03 (la tour soulevée, cinq pieux
// jusqu'au rocher, radier coulé, la tour se repose droite). f = image GLOBALE ; tout suit SHOTS / motDe.

export const C1: React.FC<{ f: number }> = ({ f }) => {
  let plan: React.ReactNode;
  if (f < SHOTS.S02.from) plan = <PlanS01 f={f} />;
  else if (f < SHOTS.S03.from) plan = <PlanS02 f={f} />;
  else plan = <PlanS03 f={f} />;
  return <AbsoluteFill style={{ background: '#000' }}>{plan}</AbsoluteFill>;
};

/** S03 : position de « PIEUX » (tiers haut) et pointe sur le pieu du milieu : `<Habillage positionPieux={POSITION_PIEUX_C1} />`. */
export const POSITION_PIEUX_C1: (f: number) => PositionNom = positionPieux;

// ——— repères sonores (bruitages ; la musique est déjà calée) ———
type Son = { repere_s?: Record<string, number | number[]>; gain_db_conseille?: number };
const s = sons as unknown as Record<string, Son>;
const rep = (id: string, k: string) => {
  const v = s[id]?.repere_s?.[k];
  return Math.round((typeof v === 'number' ? v : Array.isArray(v) ? v[0] : 0) * 30);
};
const g = (id: string, d = 0) => (s[id]?.gain_db_conseille ?? 0) + d;

export const CUES_C1: Cue[] = [
  // S01
  { id: 's01_etages', image: ETAGES_DEBUT + 2 - rep('etages_tombent', 'debut'), son: 'etages_tombent', gain_db: g('etages_tombent'), note: '« empiles » : les étages tombent l’un sur l’autre' },
  { id: 's01_monte', image: ETAGES_FIN - rep('whoosh_recul', 'sommet'), son: 'whoosh_recul', gain_db: g('whoosh_recul'), note: 'la caméra monte avec la pile' },
  { id: 's01_dernier', image: ETAGES_FIN, son: 'etage_tombe_c', gain_db: g('etage_tombe_c'), note: 'le dernier étage se pose (tour complète avant « gratte-ciel »)' },
  { id: 's01_mondo', image: MONDO_SURGIT - rep('mondo_apparait', 'pop'), son: 'mondo_apparait', gain_db: g('mondo_apparait'), note: 'Mondo surgit sur le toit' },
  // S02
  { id: 's02_coupe', image: SHOTS.S02.from - rep('whoosh_coupe_a', 'arrivee'), son: 'whoosh_coupe_a', gain_db: g('whoosh_coupe_a'), note: 'coupe S01 → S02' },
  { id: 's02_enfonce', image: ENFONCE - 3, son: 'tour_senfonce', gain_db: g('tour_senfonce'), note: '« s’enfonce »' },
  { id: 's02_boue', image: ENFONCE + 16 - rep('boue_succion', 'ploc'), son: 'boue_succion', gain_db: g('boue_succion', -3), note: 'la boue remonte autour' },
  { id: 's02_penche', image: PENCHE - 2, son: 'tour_plie', gain_db: g('tour_plie', -4), note: '« penche » : la tour bascule de 4°' },
  // S03
  { id: 's03_coupe', image: SHOTS.S03.from - rep('whoosh_coupe_b', 'arrivee'), son: 'whoosh_coupe_b', gain_db: g('whoosh_coupe_b'), note: 'coupe S02 → S03' },
  { id: 's03_leve', image: ALORS + 8 - rep('boue_succion', 'ploc'), son: 'boue_succion', gain_db: g('boue_succion', -2), note: '« Alors » : la tour sort de la boue et se redresse' },
  ...CONTACTS_PIEUX.map((im, i) => ({
    id: `s03_pieu${i + 1}`, image: im, son: i % 2 ? 'pieu_bang_b' : 'pieu_bang_a', gain_db: g('pieu_bang_a'),
    note: i === 0 ? '« pieux » : le 1er pieu touche le rocher' : i === 4 ? '« rocher » : le 5e pieu' : `pieu ${i + 1}`,
  })),
  { id: 's03_pop_pieux', image: CALQUES_GLOBAUX.pieux.claque - rep('pop_etiquette_a', 'pop'), son: 'pop_etiquette_a', gain_db: g('pop_etiquette_a'), note: 'PIEUX se pose' },
  { id: 's03_beton', image: RADIER_PLEIN - 12 - rep('beton_coule', 'debut'), son: 'beton_coule', gain_db: g('beton_coule'), note: 'le radier se coule (plein sur « dalle »)' },
  { id: 's03_clac', image: TOUR_POSEE, son: 'clac_a', gain_db: 0, note: 'la tour se repose droite sur le radier' },
].sort((a, b) => a.image - b.image);

/** pour la planche de contrôle : instants clés du chapitre */
export const INSTANTS_C1 = { ETAGES_DEBUT, ETAGES_FIN, MONDO_SURGIT, ENFONCE, PENCHE, ALORS, CONTACTS_PIEUX, RADIER_PLEIN, TOUR_POSEE };
