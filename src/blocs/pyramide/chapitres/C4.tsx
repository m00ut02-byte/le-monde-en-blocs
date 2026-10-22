import React from 'react';
import { getInputProps } from 'remotion';
import { CHAPITRES, Cue, SHOTS } from '../timing';
import { PlanS08, T08 } from './c4/S08';
import { BLOC_DANS_LE_CHAMP, PlanS09, T09 } from './c4/S09';
import type { EssaiC4 } from './c4/S09';

// CHAPITRE C4 — le labo et les bras (plans S08 et S09, phrases L08 et L09).
//   S08 : rupture en look studio, Mondo fait l'expérience du sable mouillé avec sa lune (c4/S08.tsx) ;
//   S09 : retour sur la piste, le soir, à contre-jour : le meneur et ses mains sur la corde, puis toute l'équipe (c4/S09.tsx).
// `f` = image GLOBALE de la vidéo. La coupe S08 → S09 est un changement de plan à SHOTS.S09.from.

/**
 * Mode essai de S09 (réglage du plan large et de la lumière, une image par essai) :
 *   npx remotion render src/index.ts PyramideC4 dossier --sequence --image-format=png --frames=0-N --gl=angle --props=essais.json
 *   essais.json : {"c4essais":[{"f":945,"large":[7.6,2.1,-6.4,0,0.35,-1.6,46],"look":{"saturation":0.2},"appoint":1.1}, …]}
 */
const ESSAIS = ((typeof window === 'undefined' ? {} : getInputProps()) as { c4essais?: EssaiC4[] }).c4essais;

export const C4: React.FC<{ f: number }> = ({ f }) => {
  if (f < CHAPITRES.C4.from || f >= CHAPITRES.C4.to) return null;
  if (ESSAIS) {
    const e = ESSAIS[Math.min(ESSAIS.length - 1, Math.max(0, f - CHAPITRES.C4.from))];
    return <PlanS09 f={e.f} essai={e} />;
  }
  return f < SHOTS.S09.from ? <PlanS08 f={f} /> : <PlanS09 f={f} />;
};

const S8 = SHOTS.S08, S9 = SHOTS.S09;
const HANS = ['han_equipe_a', 'han_equipe_b'], RACLES = ['traineau_racle_a', 'traineau_racle_b'];

/** Repères sonores du chapitre (images GLOBALES ; `son` = un nom du catalogue sons.json). */
export const CUES_C4: Cue[] = [
  // ——— S08, le labo (aucune ambiance de chantier : la rupture s'entend aussi) ———
  { id: 'c4_s08_onglet', image: S8.from + 3, son: 'tampon_claque', gain_db: -13, note: "l'onglet « EN LABORATOIRE » claque" },
  { id: 'c4_s08_laboure', image: T08.coupsSec[0], son: 'sable_laboure', note: 'couloir sec : deux tractions, le patin laboure (à-coups du fichier à 0 et 0,55 s)' },
  { id: 'c4_s08_gouttes', image: T08.impacts[0], son: 'gouttes_sable', note: `quatre gouttes sur « mouillant… le sable » (impacts aux images ${T08.impacts.join(', ')})` },
  { id: 'c4_s08_glisse', image: T08.coupMouille, son: 'glisse_sable_humide', note: 'sur « divisé » : le traîneau file sur le sable mouillé' },
  { id: 'c4_s08_ding', image: T08.ding, son: 'ding_resultat', note: '« EFFORT ÷ 2 » sur « par deux »' },
  { id: 'c4_s08_reserve', image: T08.seconde + 4, son: 'tampon_claque', gain_db: -8, note: 'la bande « SUR LE CHANTIER : PAS PROUVÉ » CLAQUE (dès « labo » ; le tic d’avant était inaudible)' },
  { id: 'c4_s08_environ', image: T08.complement + 3, son: 'tic_verrou', gain_db: -6, note: '« ENVIRON » complète la ligne (un clic franc : le tic d’avant était inaudible)' },
  // ——— S09, les bras ———
  // raccord son ANTICIPÉ (tour 1) : le chantier et la corde s'entendent 8 à 9 images avant la coupe, dans le silence de
  // la fin du labo (il n'y avait là ni voix, ni mouvement, ni son pendant 0,4 s)
  { id: 'c4_s09_raccord', image: S9.from - 11, son: 'whoosh_bond_b', note: 'souffle de raccord : il s’élance dans le silence de la fin du labo et s’arrête PILE sur la coupe' },
  { id: 'c4_s09_vent', image: S9.from, son: 'vent_sable', note: 'ambiance, boucle (retour sur le plateau)' },
  { id: 'c4_s09_chantier', image: S9.from - 8, son: 'ambiance_chantier', note: 'ambiance, boucle, fond très bas ; entre 8 images avant la coupe' },
  { id: 'c4_s09_foule', image: S9.from - 8, son: 'foule_effort', note: 'ambiance, boucle : la foule devinée, à monter pendant le recul ; entre 8 images avant la coupe' },
  { id: 'c4_s09_coup_coupe', image: S9.from, son: 'toc_court_b', note: '(tour 2) accent de la coupe labo → chantier : le traîneau cogne en repartant, PILE sur la coupe (elle était muette)' },
  { id: 'c4_s09_corde', image: S9.from - 9, son: 'corde_grince', note: 'les mains du meneur sur la corde tendue : la corde grince AVANT la coupe' },
  // (tour 2) le premier à-coup tombe SUR LA COUPE (S9.from + 1) : son « han » et son raclement accentuent la coupe labo → chantier
  ...T09.aCoups.flatMap((t, i): Cue[] => [
    { id: `c4_s09_han_${i + 1}`, image: t, son: HANS[(i + 1) % 2], note: i === 0 ? 'à-coup SUR LA COUPE (accent sonore de la coupe)' : i === 1 ? 'à-coup pile sur « bras » (le meneur a lancé le « ho » 11 images avant)' : 'à-coup' },
    { id: `c4_s09_racle_${i + 1}`, image: t + 1, son: RACLES[i % 2], note: 'le traîneau avance d’un cran' },
  ]),
  { id: 'c4_s09_recul', image: T09.reculDebut + 6, son: 'whoosh_bond_c', note: 'la caméra recule le long de la corde' },
  ...(BLOC_DANS_LE_CHAMP ? [{ id: 'c4_s09_viseur', image: T09.cadre, son: 'tic_verrou', note: 'le cadre de visée se verrouille sur notre bloc' }] : []),
  { id: 'c4_s09_etiquette', image: T09.etiquette, son: 'etiquette_choc', note: '« QUELQUES MILLIERS À 20 000 HOMMES » sur « 20 000 »' },
].sort((a, b) => a.image - b.image);
