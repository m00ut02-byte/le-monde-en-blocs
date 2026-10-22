import React from 'react';
import { AbsoluteFill } from 'remotion';
import sons from '../sons.json';
import { CALQUES_GLOBAUX as CG } from '../Habillage';
import { SHOTS, motDe } from '../timing';
import type { Cue } from '../timing';
import { PlanS09, S09_COULEE, S09_LIGNE } from './c3/S09';
import { PlanS10, S10_EAU, S10_GLACEE } from './c3/S10';
import { PlanS11, S11_CHUTES, S11_MONDO } from './c3/S11';
import { PlanS12, S12_ALLUME, S12_LIGNE } from './c3/S12';

// CHAPITRE C3 — S09 (L09, la couche de 1,50 m coulée dans le coffrage), S10 (L10, coupe : l'eau glacée dans les
// serpentins), S11 (L11, l'usine à glace, Mondo moment 3 qui grelotte), S12 (L12, le barrage en verre fumé, 900 KM).
// f = image GLOBALE ; coupes franches aux bornes de SHOTS.

export const C3: React.FC<{ f: number }> = ({ f }) => (
  <AbsoluteFill style={{ background: '#2b2420' }}>
    {f < SHOTS.S10.from ? <PlanS09 f={f} /> : f < SHOTS.S11.from ? <PlanS10 f={f} /> : f < SHOTS.S12.from ? <PlanS11 f={f} /> : <PlanS12 f={f} />}
  </AbsoluteFill>
);

const im = (s: number) => Math.round(s * 30);
type Id = keyof typeof sons;
const g = (id: Id, d = 0) => ((sons[id] as { gain_db_conseille?: number }).gain_db_conseille ?? 0) + d;
const rep = (id: Id, cle: string) => im(((sons[id] as { repere_s?: Record<string, number> }).repere_s ?? {})[cle] ?? 0);

/** Repères sonores du chapitre (images GLOBALES ; `son` = id de sons.json ; l'image marque le DÉBUT du fichier). */
export const CUES_C3: Cue[] = [
  // ——— S09 : la couche coulée ———
  { id: 'c3_s09_whoosh', image: SHOTS.S09.from - rep('whoosh_coupe_b', 'arrivee'), son: 'whoosh_coupe_b', gain_db: g('whoosh_coupe_b', -4), note: 'coupe S08 → S09 (à retirer si C2 la pose déjà)' },
  { id: 'c3_s09_ambiance', image: SHOTS.S09.from, son: 'ambiance_chantier_lointain', gain_db: g('ambiance_chantier_lointain', -2), note: `fond très bas jusqu’à l’image ${SHOTS.S09.to}` },
  { id: 'c3_s09_beton', image: S09_COULEE - rep('beton_coule', 'debut'), son: 'beton_coule', gain_db: g('beton_coule'), note: 'la couche fraîche monte dans le coffrage' },
  { id: 'c3_s09_pop', image: CG.colonnes.debut, son: 'pop_etiquette_b', gain_db: g('pop_etiquette_b'), note: '« 200 COLONNES » apparaît (calque global)' },
  { id: 'c3_s09_grimpe', image: CG.colonnes.fin - rep('compteur_grimpe_court', 'fin'), son: 'compteur_grimpe_court', gain_db: g('compteur_grimpe_court'), note: 'le compteur monte à 200' },
  { id: 'c3_s09_ding', image: CG.colonnes.fin, son: 'ding_compteur', gain_db: g('ding_compteur'), note: '200 COLONNES arrivé' },
  { id: 'c3_s09_regle', image: S09_LIGNE.debut, son: 'scintillement_court', gain_db: g('scintillement_court'), note: 'la ligne 1,50 M se déroule' },
  { id: 'c3_s09_clac', image: S09_LIGNE.fin, son: 'blocs_clac_a', gain_db: g('blocs_clac_a', -4), note: '« 1,50 M » claque' },
  // ——— S10 : la coupe, l'eau glacée ———
  { id: 'c3_s10_whoosh', image: SHOTS.S10.from - rep('whoosh_coupe_a', 'arrivee'), son: 'whoosh_coupe_a', gain_db: g('whoosh_coupe_a', -4), note: 'coupe S09 → S10' },
  { id: 'c3_s10_clong1', image: motDe('L10', 'couche'), son: 'tuyau_clong_a', gain_db: g('tuyau_clong_a', -2), note: '« couche »' },
  { id: 'c3_s10_clong2', image: motDe('L10', 'tuyaux'), son: 'tuyau_clong_b', gain_db: g('tuyau_clong_b'), note: '« tuyaux »' },
  { id: 'c3_s10_vapeur', image: S10_EAU, son: 'vapeur_froide', gain_db: g('vapeur_froide', -3), note: 'l’eau glacée arrive dans le collecteur' },
  { id: 'c3_s10_eau', image: S10_EAU, son: 'eau_glacee_tuyau', gain_db: g('eau_glacee_tuyau'), note: `l’eau circule (fond) jusqu’à l’image ${SHOTS.S10.to}` },
  { id: 'c3_s10_scintille', image: S10_GLACEE, son: 'scintillement_court', gain_db: g('scintillement_court'), note: 'l’eau devient glacée dans les serpentins' },
  // ——— S11 : l'usine à glace, Mondo grelotte ———
  { id: 'c3_s11_whoosh', image: SHOTS.S11.from - rep('whoosh_coupe_b', 'arrivee'), son: 'whoosh_coupe_b', gain_db: g('whoosh_coupe_b', -4), note: 'coupe S10 → S11' },
  { id: 'c3_s11_ronron', image: SHOTS.S11.from, son: 'usine_ronron', gain_db: g('usine_ronron'), note: `fond jusqu’à l’image ${SHOTS.S11.to}` },
  { id: 'c3_s11_vapeur', image: SHOTS.S11.from, son: 'vapeur_froide', gain_db: g('vapeur_froide'), note: 'vapeur froide aux portes' },
  ...S11_CHUTES.map((c, i): Cue => ({ id: `c3_s11_pain${i + 1}`, image: Math.max(SHOTS.S11.from, c - rep('pain_glace_glisse', 'arret')), son: 'pain_glace_glisse', gain_db: g('pain_glace_glisse', i % 2 ? -3 : -1), note: 'un pain glisse et tombe dans la charrette' })),
  { id: 'c3_s11_mondo', image: S11_MONDO - rep('mondo_apparait', 'pop'), son: 'mondo_apparait', gain_db: g('mondo_apparait'), note: 'Mondo entre par la gauche' },
  { id: 'c3_s11_grelotte', image: S11_MONDO + 6, son: 'mondo_grelotte', gain_db: g('mondo_grelotte'), note: 'Mondo grelotte, glaçon sur la lune' },
  { id: 'c3_s11_pop', image: CG.glace.debut, son: 'pop_etiquette_a', gain_db: g('pop_etiquette_a'), note: '« 1 000 T / JOUR » apparaît (calque global)' },
  { id: 'c3_s11_grimpe', image: CG.glace.fin - rep('compteur_grimpe', 'fin'), son: 'compteur_grimpe', gain_db: g('compteur_grimpe'), note: 'le compteur monte à 1 000' },
  { id: 'c3_s11_ding', image: CG.glace.fin, son: 'ding_compteur', gain_db: g('ding_compteur'), note: '1 000 T / JOUR arrivé' },
  // ——— S12 : 900 KM de tuyaux ———
  { id: 'c3_s12_whoosh', image: SHOTS.S12.from - rep('whoosh_coupe_a', 'arrivee'), son: 'whoosh_coupe_a', gain_db: g('whoosh_coupe_a', -4), note: 'coupe S11 → S12' },
  { id: 'c3_s12_eau', image: SHOTS.S12.from, son: 'eau_glacee_tuyau', gain_db: g('eau_glacee_tuyau', 2), note: `réseau d’eau (fond) jusqu’à l’image ${SHOTS.S12.to}` },
  { id: 'c3_s12_allume', image: S12_ALLUME.debut - rep('tuyaux_allument', 'debut'), son: 'tuyaux_allument', gain_db: g('tuyaux_allument'), note: 'les tuyaux s’allument par vagues (accord ≈ « noyés »)' },
  { id: 'c3_s12_pop', image: S12_LIGNE.debut, son: 'pop_etiquette_b', gain_db: g('pop_etiquette_b'), note: '« 900 KM » se déroule' },
  { id: 'c3_s12_tics', image: S12_LIGNE.fin - rep('tics_roulement_court', 'fin'), son: 'tics_roulement_court', gain_db: g('tics_roulement_court', -4), note: 'le compteur de km roule' },
  { id: 'c3_s12_ding', image: S12_LIGNE.fin, son: 'ding_compteur', gain_db: g('ding_compteur'), note: '900 KM arrivé' },
  ...[0, 1, 2].map((i): Cue => ({ id: `c3_s12_scintille${i + 1}`, image: S12_ALLUME.debut + 10 + i * 12, son: 'scintillement_court', gain_db: g('scintillement_court', -4 - 2 * i), note: 'une vague de tuyaux s’allume' })),
];
