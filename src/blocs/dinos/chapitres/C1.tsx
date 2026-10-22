import React from 'react';
import { AbsoluteFill } from 'remotion';
import { SHOTS, motDe } from '../timing';
import type { Cue } from '../timing';
import sons from '../sons.json';
import { ACCROUPIS, BOND, COUPE_S03, ENFUIT, MONDO_S01, PIC, PlanS01, PlanS02, PlanS03, TREX_MOT } from './c1/plans';

// Chapitre C1 de la vidéo 16 (dinosaures) : S01 (éclair de téléportation au pied de la grande fougère, le voyageur
// arrive accroupi, se relève, ébahi ; silhouette du T-rex dans la brume sur « T-rex », Mondo surgit et la pointe),
// S02 (départ en courant sur « cours », il se ravise, s'accroupit sous la fronde sur « Accroupis », regards sur
// « observe »), S03 (gros plan : il retient son souffle ; plan rasant : le lézard détale sur « enfuit », le raptor
// jaillit des fougères sur « proie », coupe en plein vol, avant toute prise).
// f = image GLOBALE. Aucun numéro d'image en dur : tout suit SHOTS / motDe.

export const C1: React.FC<{ f: number }> = ({ f }) => {
  let plan: React.ReactNode;
  if (f < SHOTS.S02.from) plan = <PlanS01 f={f} />;
  else if (f < SHOTS.S03.from) plan = <PlanS02 f={f} />;
  else plan = <PlanS03 f={f} />;
  return <AbsoluteFill style={{ background: '#000' }}>{plan}</AbsoluteFill>;
};

// ——— repères sonores (bruitages et ambiances ; la musique est déjà calée) ———
const s = sons as unknown as Record<string, { repere_s?: Record<string, number | number[]> }>;
const rep = (id: string, k: string) => {
  const v = s[id]?.repere_s?.[k];
  return Math.round(30 * (typeof v === 'number' ? v : Array.isArray(v) ? v[0] : 0));
};
const S2 = SHOTS.S02, S3 = SHOTS.S03, S4 = SHOTS.S04;

export const CUES_C1: Cue[] = [
  { id: 'c1_foret', image: 0, son: 'ambiance_foret', gain_db: -20, note: `boucle sous tout C1 (jusqu'à l'image ${S4.from})` },
  { id: 's01_eclair', image: PIC - rep('eclair_teleport', 'flash'), son: 'eclair_teleport', gain_db: -7, note: 'flash au pic de l’éclair, le voyageur apparaît' },
  { id: 's01_rugit', image: TREX_MOT - rep('rugissement_lointain', 'debut'), son: 'rugissement_lointain', gain_db: -11, note: '« T-rex » : silhouette dans la brume (sous la voix)' },
  { id: 's01_mondo', image: MONDO_S01 - rep('mondo_apparait', 'pop'), son: 'mondo_apparait', gain_db: -12.5, note: 'Mondo surgit à droite (pop à « Et »)' },
  { id: 's02_coupe', image: S2.from - rep('whoosh_coupe_a', 'arrivee'), son: 'whoosh_coupe_a', gain_db: -11.4, note: 'coupe S01 → S02' },
  { id: 's02_vent', image: S2.from, son: 'vent_leger', gain_db: -18, note: `boucle très basse jusqu'à l'image ${S3.from}` },
  { id: 's02_pastille', image: motDe('L02', 'Priorité'), son: 'pop_etiquette_a', gain_db: -8.9, note: 'pastille « 1 » (à retirer si l’assemblage la pose déjà)' },
  { id: 's02_fronde', image: ACCROUPIS - 2 - rep('fronde_froisse', 'debut'), son: 'fronde_froisse', gain_db: -10.8, note: '« Accroupis » : il s’accroupit sous la fronde' },
  { id: 's03_coupe', image: S3.from - rep('whoosh_coupe_b', 'arrivee'), son: 'whoosh_coupe_b', gain_db: -11.4, note: 'coupe S02 → S03 (gros plan, il retient son souffle)' },
  { id: 's03_lezard', image: ENFUIT - rep('lezard_detale', 'debut'), son: 'lezard_detale', gain_db: -8, note: `« enfuit » : le lézard détale (plan rasant dès l'image ${COUPE_S03})` },
  { id: 's03_course', image: BOND + 9 - rep('raptor_course', 'bond'), son: 'raptor_course', gain_db: -9, note: 'course cachée puis bond sur « proie » ; COUPER à la coupe S03 → S04 (pas d’atterrissage à l’image)' },
  { id: 's03_feule', image: BOND - rep('raptor_feule', 'kek'), son: 'raptor_feule', gain_db: -14.8, note: 'le raptor jaillit des fougères' },
].sort((a, b) => a.image - b.image);

/** pour la planche de contrôle : instants clés du chapitre */
export const INSTANTS_C1 = { pic: PIC, mondo: MONDO_S01, trex: TREX_MOT, accroupis: ACCROUPIS, coupeS03: COUPE_S03, enfuit: ENFUIT, bond: BOND };
