import React from 'react';
import { AbsoluteFill } from 'remotion';
import { SHOTS, motDe } from '../timing';
import type { Cue } from '../timing';
import sons from '../sons.json';
import { CALQUES_GLOBAUX } from '../Habillage';
import type { PositionsGel } from '../Habillage';
import {
  BANDE_POSEE, COULES, CREUSES, FEND, FISSURE_DEBUT, GELE, GLISSES, GONFLE, GRIMPE, HIVER, MAISON_IMPACT, MOISI_DEBUT, MURS_DEBUT,
  MURS_DERNIERE, PlanS01, PlanS02, PlanS03, PlanS04, PlanS05, SECHAGE_DEBUT, SOULEVE, SOULEVE_HAUT, ligneGelC1,
} from './c1/plans';
import { im } from './c1/outils';

// Chapitre C1 de la vidéo 14 (la maison) : S01 (vue A, terrain nu, les quatre murs montent rangée par rangée, la
// dernière claque sur « maison »), S02 (bascule en hiver sur « hiver », la glace gonfle sous le pignon, le coin se
// soulève, le pignon se fend), S03 (printemps : tranchée sur « creuses », limite du gel sur « plus bas », le béton
// coule sur « coules », la maison se repose droite sur « fondations »), S04 (bas du pignon : l'humidité grimpe sur
// « grimpe », moisissure sur « bas des murs moisit »), S05 (la bande étanche glisse sur « glisses », le mur sèche).
// f = image GLOBALE. Aucun numéro d'image en dur : tout suit SHOTS / motDe / CALQUES_GLOBAUX.

export const C1: React.FC<{ f: number }> = ({ f }) => {
  let plan: React.ReactNode;
  if (f < SHOTS.S02.from) plan = <PlanS01 f={f} />;
  else if (f < SHOTS.S03.from) plan = <PlanS02 f={f} />;
  else if (f < SHOTS.S04.from) plan = <PlanS03 f={f} />;
  else if (f < SHOTS.S05.from) plan = <PlanS04 f={f} />;
  else plan = <PlanS05 f={f} />;
  return <AbsoluteFill style={{ background: '#000' }}>{plan}</AbsoluteFill>;
};

/** Positions écran de la ligne « LIMITE DU GEL » de S03 (elle suit la caméra) : `<Habillage ligneGel={LIGNE_GEL_C1} />`. */
export const LIGNE_GEL_C1: ((f: number) => PositionsGel) | undefined = ligneGelC1;

// ——— repères sonores (bruitages et ambiances ; la musique est calée sur les mots) ———
const s = sons as unknown as Record<string, { repere_s?: Record<string, number | number[]> }>;
const rep = (id: string, k: string) => {
  const v = s[id]?.repere_s?.[k];
  return im(typeof v === 'number' ? v : Array.isArray(v) ? v[0] : 0);
};
const C = CALQUES_GLOBAUX;

export const CUES_C1: Cue[] = [
  // S01
  { id: 'c1_oiseaux', image: 0, son: 'oiseaux_printemps', gain_db: -4, note: `boucle sous S01, jusqu'à l'image ${SHOTS.S02.from + 8}` },
  { id: 's01_murs', image: MURS_DERNIERE - rep('briques_rafale', 'tonk'), son: 'briques_rafale', note: `les murs montent rangée par rangée dès « poses » (${MURS_DEBUT}), tonk sur « maison »` },
  { id: 's01_clac', image: MURS_DERNIERE, son: 'clac_a', note: 'la dernière assise claque (« maison », avec le hook)' },
  // S02
  { id: 's02_bascule', image: SHOTS.S02.from - 4, son: 'bascule_hiver', note: 'coupe S01 → S02 et bascule en hiver (sommet juste après « hiver », quand la neige tombe)' },
  { id: 's02_vent', image: HIVER, son: 'vent_hiver', gain_db: -3, note: `boucle sous S02, jusqu'à l'image ${SHOTS.S03.from}` },
  { id: 's02_glace', image: GELE, son: 'glace_craque_a', note: '« gèle » : l’eau du sol devient glace' },
  { id: 's02_gonfle', image: GONFLE - 2, son: 'glace_gonfle', note: '« gonfle »' },
  { id: 's02_coin', image: SOULEVE_HAUT - rep('coin_souleve', 'tonk'), son: 'coin_souleve', note: '« soulève » : le coin avant-droit monte' },
  { id: 's02_fend', image: FISSURE_DEBUT + 2, son: 'mur_fend', note: '« mur se fend » : le zigzag court sur le pignon' },
  { id: 's02_craque', image: FEND, son: 'glace_craque_b', gain_db: -4, note: '« fend »' },
  // S03
  { id: 's03_coupe', image: SHOTS.S03.from - rep('whoosh_coupe_b', 'arrivee'), son: 'whoosh_coupe_b', note: 'coupe S02 → S03 (retour au printemps)' },
  { id: 's03_oiseaux', image: SHOTS.S03.from, son: 'oiseaux_printemps', gain_db: -6, note: `boucle sous S03-S05, jusqu'à l'image ${SHOTS.S06.from}` },
  { id: 's03_tranchee', image: CREUSES - 1, son: 'tranchee_ouvre', note: '« creuses » : la tranchée s’ouvre, mottes' },
  { id: 's03_pelletees', image: CREUSES + 2, son: 'terre_pelletees', gain_db: -4, note: 'mottes qui volent' },
  { id: 's03_pointilles', image: C.gel.etiquette - rep('pointilles_bleus', 'ting'), son: 'pointilles_bleus', note: '« plus bas que le gel » : la ligne bleue se trace, ting quand l’étiquette se pose' },
  { id: 's03_pop_gel', image: C.gel.etiquette - rep('pop_etiquette_a', 'pop'), son: 'pop_etiquette_a', note: 'LIMITE DU GEL se pose' },
  { id: 's03_beton', image: COULES - 2 - rep('beton_coule', 'debut'), son: 'beton_coule', note: '« coules » : le béton remplit la tranchée' },
  { id: 's03_fissure', image: MAISON_IMPACT - rep('fissure_ferme', 'claque'), son: 'fissure_ferme', note: 'la fissure se referme' },
  { id: 's03_pose', image: MAISON_IMPACT, son: 'maison_se_pose', note: 'la maison se repose droite sur le béton' },
  { id: 's03_clac', image: MAISON_IMPACT + 1, son: 'clac_b', note: '« fondations » : clac' },
  // S04
  { id: 's04_coupe', image: SHOTS.S04.from - rep('whoosh_coupe_a', 'arrivee'), son: 'whoosh_coupe_a', note: 'avancée sur le bas du pignon' },
  { id: 's04_humidite', image: GRIMPE - 2, son: 'humidite_grimpe', note: '« grimpe » : la tache monte brique par brique' },
  { id: 's04_moisi', image: MOISI_DEBUT, son: 'moisissure_pousse', note: '« bas des murs moisit »' },
  // S05
  { id: 's05_bande', image: BANDE_POSEE - rep('bande_glisse', 'arret'), son: 'bande_glisse', note: `« glisses » (${GLISSES}) : la bande file, arrêt sur « étanche »` },
  { id: 's05_clac', image: BANDE_POSEE, son: 'clac_c', note: 'la bande est posée' },
  { id: 's05_seche', image: SECHAGE_DEBUT, son: 'mur_seche', note: 'le mur sèche du haut vers le bas' },
].sort((a, b) => a.image - b.image);

/** pour la planche de contrôle : instants clés du chapitre */
export const INSTANTS_C1 = {
  mursDebut: MURS_DEBUT, mursFin: MURS_DERNIERE, hiver: HIVER, gele: GELE, souleve: SOULEVE, fend: FEND, creuses: CREUSES,
  gel: C.gel.etiquette, coules: COULES, pose: MAISON_IMPACT, grimpe: GRIMPE, moisit: motDe('L04', 'moisit'), glisses: GLISSES, bande: BANDE_POSEE,
};
