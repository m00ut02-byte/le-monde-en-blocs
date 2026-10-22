import React from 'react';
import { AbsoluteFill } from 'remotion';
import { SHOTS, motDe } from '../timing';
import type { Cue } from '../timing';
import sons from '../sons.json';
import { CALQUES_GLOBAUX } from '../Habillage';
import { CHOC, COUPE_S03, PlanS01, PlanS02, PlanS03, RETOMBEE_V1, RETOMBEE_V2, SURGIT, nombreS03 } from './c1/plans';
import { im } from './c1/outils';

// Chapitre C1 de la vidéo 11 (l'ACCROCHE) : S01 (nuit, la chaloupe pleine à ras de l'eau, une vague passe par-dessus,
// lent zoom), S02 (1841 : le trois-mâts en contre-jour percute l'iceberg ; Mondo surgit sur son glaçon et grelotte),
// S03 (le canot du capitaine file à la rame ; coupe : la chaloupe se remplit au rythme du compteur « 41 », le navire
// sombre derrière). f = image GLOBALE. Aucun numéro d'image en dur : tout suit SHOTS / motDe / CALQUES_GLOBAUX.

export const C1: React.FC<{ f: number }> = ({ f }) => (
  <AbsoluteFill style={{ background: '#0b1626' }}>
    {f < SHOTS.S02.from ? <PlanS01 f={f} /> : f < SHOTS.S03.from ? <PlanS02 f={f} /> : <PlanS03 f={f} />}
  </AbsoluteFill>
);

// ——— repères sonores ———
const s = sons as unknown as Record<string, { repere_s?: Record<string, number> }>;
const rep = (id: string, k: string) => im(s[id]?.repere_s?.[k] ?? 0);
const P41 = CALQUES_GLOBAUX.p41;
/** un tic par personne qui saute dans la chaloupe (alterné a / b), au plus un toutes les 2 images */
const TICS: Cue[] = (() => {
  const out: Cue[] = [];
  let avant = 0, der = -99;
  for (let g = COUPE_S03; g <= P41.fin; g++) {
    const n = nombreS03(g);
    if (n > avant && g - der >= 2) {
      out.push({ id: `s03_tic${out.length}`, image: g, son: out.length % 2 ? 'tic_compteur_b' : 'tic_compteur_a', gain_db: -6, note: 'un passager saute dans la chaloupe' });
      der = g;
    }
    avant = n;
  }
  return out;
})();

export const CUES_C1: Cue[] = [
  { id: 'c1_houle', image: 0, son: 'houle_nuit', note: 'boucle sous S01-S03 (très bas, plus présente en S03)' },
  { id: 'c1_vent', image: 0, son: 'vent_nuit', note: 'boucle, fond très bas S01-S03' },
  { id: 's01_grince', image: 0, son: 'coque_grince_boucle', note: 'la chaloupe surchargée grince (S01, et S03 après la coupe)' },
  { id: 's01_vague1', image: Math.max(0, RETOMBEE_V1 - rep('vague_passe', 'retombee')), son: 'vague_passe', note: 'la vague passe par-dessus le plat-bord dès l’image 0 (début du son coupé si négatif)' },
  { id: 's01_craque', image: motDe('L01', 'chaloupe') + 4, son: 'coque_craque_a', gain_db: -8 },
  { id: 's01_vague2', image: RETOMBEE_V2 - rep('vague_passe', 'retombee'), son: 'vague_passe', note: 'deuxième vague sur « passer par-dessus bord »' },
  { id: 's01_craque2', image: RETOMBEE_V2 + 2, son: 'coque_craque_b', gain_db: -6 },
  { id: 's02_coupe', image: SHOTS.S02.from - rep('whoosh_coupe_a', 'arrivee'), son: 'whoosh_coupe_a', note: 'coupe S01 → S02' },
  { id: 's02_mondo', image: SURGIT - rep('mondo_apparait', 'pop'), son: 'mondo_apparait', note: 'Mondo surgit de derrière son glaçon' },
  { id: 's02_grelotte', image: SURGIT + 8, son: 'mondo_grelotte', note: 'Mondo grelotte' },
  { id: 's02_choc', image: CHOC - rep('choc_glace', 'choc'), son: 'choc_glace', note: '« percute » : l’étrave heurte l’iceberg' },
  { id: 's02_eclats', image: CHOC + 1, son: 'eclats_bois' },
  { id: 's02_gite', image: CHOC + 6, son: 'navire_gite', note: 'le navire gîte' },
  { id: 's03_coupe', image: SHOTS.S03.from - rep('whoosh_coupe_b', 'arrivee'), son: 'whoosh_coupe_b', note: 'coupe S02 → S03 : le canot' },
  { id: 's03_rames', image: SHOTS.S03.from, son: 'rames_canot', note: 'le canot s’éloigne (fondu vers la coupe)' },
  { id: 's03_gite', image: SHOTS.S03.from + 20, son: 'navire_gite', gain_db: -6, note: 'le trois-mâts s’enfonce, poupe levée' },
  { id: 's03_rames_loin', image: COUPE_S03, son: 'rames_loin', gain_db: -6, note: 'le canot au loin, sous la coupe' },
  ...TICS,
  { id: 's03_41', image: P41.fin + 1 - rep('compteur_sombre', 'tonk'), son: 'compteur_sombre', note: '« 41 » atteint' },
  { id: 's03_craque', image: P41.fin + 3, son: 'coque_craque_c', gain_db: -6, note: 'la chaloupe pleine s’enfonce' },
].sort((a, b) => a.image - b.image);
