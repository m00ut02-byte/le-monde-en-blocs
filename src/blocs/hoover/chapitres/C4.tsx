import React from 'react';
import { AbsoluteFill } from 'remotion';
import sons from '../sons.json';
import { CALQUES_GLOBAUX as CG } from '../Habillage';
import { ETIQUETTE_IMPACT, TAMPON_CLAQUE } from '../habillage/index';
import { FIN_MARQUE, SHOTS, motDe } from '../timing';
import type { Cue } from '../timing';
import { BETON_S15, PlanS13, PlanS14, PlanS15, PlanS16, T_DURCIR, T_LIGNE_FIN, T_LUMIERE, T_MONDO, T_PLEIN, T_POUCE, T_REMPLIT, T_SOMMET } from './c4/Plans';

// CHAPITRE C4 — S13 (coupe : le coulis remplit les tuyaux, pouce levé), S14 (accéléré : le barrage se finit, le lac
// monte ; 1935 et 2 ANS D'AVANCE posés par le calque global), S15 (la légende : crépuscule bleu et silhouettes, puis la
// lumière revient sur « Impossible » : l'ouvrier dans la couche pleine n'a que la tête dehors, il en sort ; ligne
// « 1,50 M »), S16 (le barrage aujourd'hui au couchant, étincelles sur « durcir », Mondo moment 4 jusqu'à la fin de
// marque). f = image GLOBALE ; coupes franches aux bornes de SHOTS.

export const C4: React.FC<{ f: number }> = ({ f }) => (
  <AbsoluteFill style={{ background: '#2a2420' }}>
    {f < SHOTS.S14.from ? <PlanS13 f={f} /> : f < SHOTS.S15.from ? <PlanS14 f={f} /> : f < SHOTS.S16.from ? <PlanS15 f={f} /> : <PlanS16 f={f} />}
  </AbsoluteFill>
);

type Son = { gain_db_conseille?: number; repere_s?: Record<string, number | number[]> };
const S = sons as unknown as Record<string, Son>;
const im = (s: number) => Math.round(s * 30);
const g = (id: string, d = 0) => (S[id].gain_db_conseille ?? 0) + d;
const rep = (id: string, nom: string) => {
  const r = S[id].repere_s?.[nom];
  return im(Array.isArray(r) ? r[0] : r ?? 0);
};

/** Repères sonores du chapitre (images GLOBALES ; `son` = id de sons.json ; l'image marque le DÉBUT du fichier). */
export const CUES_C4: Cue[] = [
  // ——— S13 ———
  { id: 'c4_s13_fond', image: SHOTS.S13.from, son: 'ambiance_chantier_lointain', gain_db: g('ambiance_chantier_lointain', -4), note: 'fond très bas, jusqu’à la coupe S14' },
  { id: 'c4_s13_pompe', image: Math.max(SHOTS.S13.from, T_REMPLIT - rep('pompe_manivelle', 'poum') + 4), son: 'pompe_manivelle', gain_db: g('pompe_manivelle'), note: 'la manivelle tourne (boucle 3,2 s jusqu’à la coupe S14)' },
  { id: 'c4_s13_coulis', image: T_REMPLIT, son: 'beton_coule', gain_db: g('beton_coule', -5), note: 'le coulis entre dans le collecteur' },
  { id: 'c4_s13_plein', image: T_PLEIN, son: 'tuyau_clong_a', gain_db: g('tuyau_clong_a'), note: 'le dernier serpentin est plein' },
  { id: 'c4_s13_pouce', image: T_POUCE, son: 'pouce_ting', gain_db: g('pouce_ting'), note: 'pouce levé sur « béton »' },
  { id: 'c4_coupe_s14', image: SHOTS.S14.from - rep('whoosh_coupe_a', 'arrivee'), son: 'whoosh_coupe_a', gain_db: g('whoosh_coupe_a') },
  // ——— S14 ———
  { id: 'c4_s14_fond', image: SHOTS.S14.from, son: 'ambiance_couchant', gain_db: g('ambiance_couchant'), note: 'S14 (boucle), à reprendre en S16' },
  { id: 'c4_s14_colonnes', image: T_SOMMET - rep('colonnes_montent', 'sommet'), son: 'colonnes_montent', gain_db: g('colonnes_montent'), note: 'scintillement = sommet atteint' },
  { id: 'c4_s14_lac', image: SHOTS.S14.from + 30, son: 'eau_monte', gain_db: g('eau_monte', -4), note: 'le lac monte derrière le barrage' },
  { id: 'c4_s14_1935', image: CG.t1935.debut + TAMPON_CLAQUE, son: 'tampon_claque', gain_db: g('tampon_claque'), note: 'tampon « 1935 » (calque global)' },
  { id: 'c4_s14_avance', image: CG.avance.debut + ETIQUETTE_IMPACT, son: 'pop_etiquette_c', gain_db: g('pop_etiquette_c'), note: '« 2 ANS D’AVANCE » se pose' },
  { id: 'c4_s14_ding', image: CG.avance.debut + ETIQUETTE_IMPACT - rep('ding_trophee', 'ding'), son: 'ding_trophee', gain_db: g('ding_trophee') },
  { id: 'c4_coupe_s15', image: SHOTS.S15.from - rep('whoosh_coupe_b', 'arrivee'), son: 'whoosh_coupe_b', gain_db: g('whoosh_coupe_b', -3) },
  // ——— S15 ———
  { id: 'c4_s15_cloche', image: SHOTS.S15.from, son: 'legende_cloche', gain_db: g('legende_cloche'), note: 'la lumière s’assombrit' },
  { id: 'c4_s15_ambiance', image: SHOTS.S15.from, son: 'legende_ambiance', gain_db: g('legende_ambiance'), note: `COUPER NET à l’image ${T_LUMIERE} (retour de la lumière)` },
  { id: 'c4_s15_accent', image: motDe('L15', 'ouvriers'), son: 'legende_accent', gain_db: g('legende_accent'), note: 'silhouettes à contre-jour' },
  { id: 'c4_s15_revient', image: T_LUMIERE - rep('legende_revient', 'carillon'), son: 'legende_revient', gain_db: g('legende_revient'), note: 'la lumière revient d’un coup sur « Impossible »' },
  { id: 'c4_s15_faux', image: CG.faux.debut + TAMPON_CLAQUE, son: 'tampon_claque', gain_db: g('tampon_claque'), note: 'tampon « FAUX » (calque global)' },
  { id: 'c4_s15_ligne', image: T_LIGNE_FIN, son: 'pop_etiquette_c', gain_db: g('pop_etiquette_c'), note: '« 1,50 M » claque' },
  { id: 'c4_s15_hisse', image: BETON_S15.sort + 2, son: 'pas_beton_frais_a', gain_db: g('pas_beton_frais_a'), note: 'il s’extirpe du béton' },
  { id: 'c4_s15_enjambe', image: BETON_S15.enjambe, son: 'pas_beton_frais_b', gain_db: g('pas_beton_frais_b', -2), note: 'genou sur le coffrage' },
  { id: 'c4_s15_secoue', image: BETON_S15.debout + 12, son: 'pas_beton_frais_a', gain_db: g('pas_beton_frais_a', -6), note: 'il secoue sa jambe' },
  // ——— S16 ———
  { id: 'c4_s16_fond', image: SHOTS.S16.from, son: 'ambiance_couchant', gain_db: g('ambiance_couchant'), note: 'jusqu’à la fin de S16 (boucle)' },
  { id: 'c4_s16_fleuve', image: SHOTS.S16.from, son: 'fleuve_lointain', gain_db: g('fleuve_lointain', -3) },
  { id: 'c4_s16_tics', image: CG.ans90.fin - im(2.0), son: 'tics_roulement', gain_db: g('tics_roulement', -4), note: '« 90 ANS » : fin des tics sur le ding (calque global)' },
  { id: 'c4_s16_ding', image: CG.ans90.fin, son: 'ding_compteur', gain_db: g('ding_compteur') },
  { id: 'c4_s16_mondo', image: T_MONDO - rep('mondo_apparait', 'pop'), son: 'mondo_apparait', gain_db: g('mondo_apparait', -3), note: 'Mondo surgit (moment 4)' },
  { id: 'c4_s16_durcit', image: T_DURCIR - 20, son: 'durcit_ticks', gain_db: g('durcit_ticks'), note: 'sous « continue de durcir », jusqu’à la fin' },
  { id: 'c4_s16_scintille', image: T_DURCIR - 2, son: 'scintillement', gain_db: g('scintillement'), note: 'étincelles sur la façade' },
  { id: 'c4_s16_sourit', image: T_DURCIR, son: 'mondo_sourit', gain_db: g('mondo_sourit'), note: 'Mondo sourit' },
  { id: 'c4_coupe', image: FIN_MARQUE.from, son: '_coupe_musique', note: 'coupe nette de la musique (fin de marque)' },
];
