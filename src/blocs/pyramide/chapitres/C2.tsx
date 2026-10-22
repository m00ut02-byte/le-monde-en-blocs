import React from 'react';
import { getInputProps } from 'remotion';
import sons from '../sons.json';
import type { Cam } from '../../kit/camera';
import { CHAPITRES, Cue, SHOTS } from '../timing';
import { ticsBlocs } from '../habillage/ui';
import { S03 } from './c2/S03';
import { PALIERS_S04, S04 } from './c2/S04';
import { T3, T4, im } from './c2/reperes';

// CHAPITRE C2 « le compte » : S03 (l'accéléré, « Pendant une vingtaine d'années, selon la tradition. ») puis
// S04 (le dézoom du compte, « Fais le compte : environ 2,3 millions de blocs. »).
// f = image GLOBALE de la vidéo. Chaque plan a son propre <Stage> ; la coupe S03 → S04 est un changement de caméra
// à l'image SHOTS.S04.from. Tous les instants viennent de c2/reperes.ts (donc de timing.ts).

/**
 * Outil de contrôle (sans effet dans la vidéo) : `--props` avec {"c2cles":[230, 270, …]} fait rendre à l'image
 * locale i du chapitre l'image GLOBALE c2cles[i] (une planche d'images précises en un seul rendu) ;
 * {"c2essais":[{"f":290,"cam":{"pos":[…],"target":[…],"fov":60},"u":0.9}, …]} essaie en plus une caméra ou une heure.
 */
type Essai = { f: number; cam?: Cam; u?: number };
// (hors navigateur — le script de mixage lit CUES_C2 sous Node — il n'y a pas de props)
const PROPS = (typeof window === 'undefined' ? {} : getInputProps()) as { c2cles?: number[]; c2essais?: Essai[] };
const ESSAIS: Essai[] | undefined = PROPS.c2essais ?? PROPS.c2cles?.map((f) => ({ f }));

export const C2: React.FC<{ f: number }> = ({ f: brut }) => {
  const essai = ESSAIS ? ESSAIS[Math.min(ESSAIS.length - 1, Math.max(0, brut - CHAPITRES.C2.from))] : undefined;
  const f = essai ? essai.f : brut;
  return f < SHOTS.S04.from ? <S03 f={f} essai={essai} /> : <S04 f={f} essai={essai} />;
};

// ——— repères sonores (images GLOBALES ; `son` = nom du catalogue sons.json) ———
const TICS = ticsBlocs({ debut: T4.verrou, paliers: PALIERS_S04, deroule: T4.deroule, fin: T4.blocage });
const WHOOSH = ['whoosh_bond_a', 'whoosh_bond_a', 'whoosh_bond_b', 'whoosh_bond_c'];

const CUES: Cue[] = [
  // S03
  { id: 'c2_vent', image: T3.from, son: 'vent_sable', note: 'fond de S03 et S04 (boucle), très bas' },
  // (pas de « toc » séparé sur la coupe : le troisième toc de S02 tombe 4 images avant, et toc_accelere commence par un coup)
  { id: 'c2_accelere', image: T3.from, son: 'toc_accelere', note: 'un toc par paquet d’assises, de plus en plus serré, roulement ; finit sur le ding' },
  { id: 'c2_compteur_ans', image: T3.compteur, son: 'tic_compteur_a', note: 'le compteur d’années apparaît à 0' },
  { id: 'c2_ding', image: T3.ding, son: 'ding', note: '« 20 ANS » claque, la dernière assise ferme le contour' },
  { id: 'c2_ravalement', image: T3.ravDebut, son: 'vague_ravalement', note: 'le ravalement descend du sommet à la base' },
  // S04
  { id: 'c2_verrou', image: T4.verrou, son: 'tic_verrou', note: 'le cadre de visée se verrouille sur le cube, compteur à 1' },
  ...T4.bonds.map((b, i): Cue => ({ id: `c2_bond${i + 1}`, image: b, son: WHOOSH[i], note: ['bond : la rangée', 'bond : le pan de mur', 'bond : la face', 'dernier bond : la pyramide entière'][i] })),
  ...TICS.slice(0, -1).map((t, i): Cue => ({ id: `c2_tic${i + 1}`, image: t, son: i % 2 ? 'tic_compteur_b' : 'tic_compteur_a', note: 'le compteur saute (un tic par bond)' })),
  { id: 'c2_roulement', image: T4.blocage - 3 - im(sons.tics_roulement.duree_s), son: 'tics_roulement', gain_db: -6, note: 'tics en roulement, FIN calée 3 images AVANT le blocage (un souffle de vide avant le coup) ; le compteur tourne déjà pendant les paliers' },
  { id: 'c2_toc_final', image: T4.blocage, son: 'toc_final', note: 'le compteur se bloque sur « ≈ 2 300 000 » (halo, secousse)' },
  { id: 'c2_toc_final_clac', image: T4.blocage, son: 'etiquette_choc', gain_db: -7, note: 'attaque dans le médium sur le même coup : le toc de « millions » s’entend sur un téléphone' },
  { id: 'c2_vague', image: T4.vagueDebut, son: 'vague_ravalement', note: 'la vague de lumière descend, le parement se referme' },
];
/** Les repères sonores du chapitre, dans l'ordre des images. */
export const CUES_C2: Cue[] = [...CUES].sort((a, b) => a.image - b.image);
