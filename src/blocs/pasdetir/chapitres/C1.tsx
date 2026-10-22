import React from 'react';
import { AbsoluteFill } from 'remotion';
import { SHOTS } from '../timing';
import type { Cue } from '../timing';
import sons from '../sons.json';
import { CALQUES_GLOBAUX, IMAGE_PAS_DE_TIR } from '../Habillage';
import type { PositionNom } from '../Habillage';
import {
  ALLUMAGE, COTE, CREUSES, DEBRIS_DEBUT, DEFLECTEUR, ENVOIE, IMPACT_S01, MITRAILLENT, MONDO_SURGIT, PULVERISE, PlanS01, PlanS02, PlanS03,
  REBOBINE, positionDeflecteur,
} from './c1/plans';

// Chapitre C1 de la vidéo 18 (pas de tir) : S01 (la fusée se pose sur la dalle nue, Mondo tombe à côté), S02 (mise à feu,
// la dalle explose, les débris mitraillent la fusée, rebobinage), S03 (écorché : tranchée, déflecteur, essai de flamme).
// f = image GLOBALE ; tout suit SHOTS / motDe.

export const C1: React.FC<{ f: number }> = ({ f }) => {
  let plan: React.ReactNode;
  if (f < SHOTS.S02.from) plan = <PlanS01 f={f} />;
  else if (f < SHOTS.S03.from) plan = <PlanS02 f={f} />;
  else plan = <PlanS03 f={f} />;
  return <AbsoluteFill style={{ background: '#000' }}>{plan}</AbsoluteFill>;
};

/** S03 : position de « DÉFLECTEUR » (tiers haut), pointe sur la rampe : `<Habillage positionDeflecteur={POSITION_DEFLECTEUR_C1} />`. */
export const POSITION_DEFLECTEUR_C1: (f: number) => PositionNom = positionDeflecteur;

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
  { id: 's01_pose', image: IMPACT_S01 - rep('fusee_pose', 'impact'), son: 'fusee_pose', gain_db: g('fusee_pose'), note: '« poses » : la fusée touche la dalle' },
  { id: 's01_clac', image: IMPACT_S01, son: 'clac_a', gain_db: -2, note: 'clac leitmotiv de la pose' },
  { id: 's01_mondo', image: MONDO_SURGIT - rep('mondo_apparait', 'pop'), son: 'mondo_apparait', gain_db: g('mondo_apparait'), note: 'Mondo tombe sur la dalle' },
  { id: 's01_hook', image: IMAGE_PAS_DE_TIR - rep('pop_etiquette_c', 'pop'), son: 'pop_etiquette_c', gain_db: g('pop_etiquette_c'), note: 'hook « PAS DE TIR »' },
  // S02
  { id: 's02_coupe', image: SHOTS.S02.from - rep('whoosh_coupe_a', 'arrivee'), son: 'whoosh_coupe_a', gain_db: g('whoosh_coupe_a'), note: 'coupe S01 → S02' },
  { id: 's02_feu', image: ALLUMAGE - rep('mise_a_feu', 'allumage'), son: 'mise_a_feu', gain_db: g('mise_a_feu'), note: '« décollage » : mise à feu' },
  { id: 's02_gronde', image: ALLUMAGE + 40, son: 'grondement_moteurs', gain_db: g('grondement_moteurs'), note: `boucle en fondu d’entrée, coupée net au rebobinage (image ${REBOBINE})` },
  { id: 's02_beton', image: PULVERISE + 2 - rep('beton_explose', 'impact'), son: 'beton_explose', gain_db: g('beton_explose'), note: '« pulvérise » : la dalle éclate' },
  { id: 's02_mitraille', image: MITRAILLENT - rep('eclats_mitraille', 'debut'), son: 'eclats_mitraille', gain_db: g('eclats_mitraille'), note: '« mitraillent » : rafale sur la fusée' },
  { id: 's02_ricoche', image: DEBRIS_DEBUT + 20, son: 'eclat_ricoche_b', gain_db: g('eclat_ricoche_b', -2), note: 'un éclat ricoche sur la fusée' },
  { id: 's02_rewind', image: REBOBINE - rep('rembobinage', 'debut'), son: 'rembobinage', gain_db: -14, note: 'rebobinage rapide jusqu’à l’état propre (couper feu et grondement ici)' },
  // S03
  { id: 's03_coupe', image: SHOTS.S03.from - rep('whoosh_coupe_b', 'arrivee'), son: 'whoosh_coupe_b', gain_db: g('whoosh_coupe_b'), note: 'coupe S02 → S03' },
  { id: 's03_pelle', image: CREUSES - rep('pelleteuse_creuse', 'godets'), son: 'pelleteuse_creuse', gain_db: g('pelleteuse_creuse', -2), note: '« creuses » : 1er coup de godet' },
  { id: 's03_rampe', image: DEFLECTEUR - rep('rampe_clang', 'impact'), son: 'rampe_clang', gain_db: g('rampe_clang'), note: '« déflecteur » : la rampe claque' },
  { id: 's03_clac', image: DEFLECTEUR, son: 'clac_b', gain_db: -2, note: 'clac leitmotiv du déflecteur' },
  { id: 's03_pop', image: CALQUES_GLOBAUX.deflecteur.claque - rep('pop_etiquette_a', 'pop'), son: 'pop_etiquette_a', gain_db: g('pop_etiquette_a'), note: 'DÉFLECTEUR se pose' },
  { id: 's03_souffle', image: ENVOIE - 6, son: 'flamme_souffle', gain_db: g('flamme_souffle'), note: `essai : la flamme déviée sort par le côté sur « côté » (image ${COTE}) ; fondu de sortie à la coupe` },
].sort((a, b) => a.image - b.image);

/** pour la planche de contrôle : instants clés du chapitre */
export const INSTANTS_C1 = { IMPACT_S01, MONDO_SURGIT, ALLUMAGE, PULVERISE, MITRAILLENT, REBOBINE, CREUSES, DEFLECTEUR, ENVOIE, COTE };
