import React from 'react';
import { CHAPITRES, Cue, SHOTS, motAt, motDe } from '../timing';
import { PlanS08, T8 } from './c3/S08';
import { PlanS09, T9, altitudeS09 } from './c3/S09';
import { PlanS10, T10 } from './c3/S10';

// CHAPITRE C3 — L'ÉCHELLE (plans S08, S09, S10 ; phrases L08, L09, L10). Le moment spectaculaire du milieu.
//   S08 : la terre des buttes s'envole et monte la pyramide héros, la caméra recule, les rangées se posent puis le
//         champ EXPLOSE jusqu'à l'horizon sur « pyramides » ; Mondo compte sur sa lune, abandonne, bouche bée ;
//   S09 : dézoom continu (log) de 60 m à l'espace, la Grande-Bretagne se pose sur « Grande-Bretagne », Terre ronde
//         sur fond noir étoilé sur « l'espace » ;
//   S10 : retour au sol en plein jour, la butte en coupe aux couches datées, ombres qui tournent en accéléré.
// `f` = image GLOBALE de la vidéo. Aucun texte ici : le calque global pose 10 KM³ / 4 000 PYRAMIDES, GRANDE-BRETAGNE
// et ≈ 4 000 ANS.

export const C3: React.FC<{ f: number }> = ({ f }) => {
  if (f < CHAPITRES.C3.from || f >= CHAPITRES.C3.to) return null;
  if (f < SHOTS.S09.from) return <PlanS08 f={f} />;
  if (f < SHOTS.S10.from) return <PlanS09 f={f} />;
  return <PlanS10 f={f} />;
};

/**
 * S09 : pointe de l'étiquette GRANDE-BRETAGNE (prop `pointGB` du calque global), en px écran.
 * La caméra de VueOrbite vise le centre de la zone (= centre de la silhouette) : la pointe se pose sur le nord de
 * l'île, qui remonte vers le centre de l'écran quand on s'éloigne.
 */
export function pointGBC3(f: number): { x: number; y: number } {
  const alt = altitudeS09(Math.min(Math.max(f, SHOTS.S09.from), SHOTS.S09.to - 1));
  // mesuré sur les images : centre de l'île vers (545, 930), demi-hauteur ≈ 387 px à 1 600 km, ∝ altitude^-0,8
  const dy = 387 * Math.pow(1_600_000 / alt, 0.8);
  return { x: 545, y: Math.round(940 - dy) };
}

const S8 = SHOTS.S08, S9 = SHOTS.S09, S10 = SHOTS.S10;

/** Repères sonores du chapitre (images GLOBALES = DÉBUT du fichier ; `son` = un nom de sons.json), triés. */
export const CUES_C3: Cue[] = [
  // ——— S08 : la terre s'envole, 4 000 pyramides ———
  { id: 'c3_s08_coupe', image: S8.from - 13, son: 'whoosh_coupe_b', note: 'coupe S07 → S08 (arrivée à 0,42 s) ; à ne garder qu\'une fois si C2 la pose aussi' },
  { id: 'c3_s08_vent', image: S8.from, son: 'vent_chaud', gain_db: -21, note: `fond, boucle ; fondu de sortie jusqu'à ${S9.from + 20}` },
  { id: 'c3_s08_mondo', image: S8.from - 4, son: 'mondo_apparait', gain_db: -14, note: 'Mondo est là dès la coupe (pop à 0,26 s)' },
  { id: 'c3_s08_terre_a', image: T8.flux, son: 'grains_roulent', gain_db: -9, note: 'la terre quitte les buttes' },
  { id: 'c3_s08_terre_b', image: T8.flux + 22, son: 'grains_roulent', gain_db: -10, note: 'les rubans convergent sur la pyramide' },
  { id: 'c3_s08_km3', image: motDe('L08', '10') - 3, son: 'pop_etiquette_b', note: 'plaque « 10 KM³ » (calque global)' },
  { id: 'c3_s08_terre_c', image: T8.flux + 46, son: 'grains_roulent', gain_db: -12, note: 'dernières assises' },
  { id: 'c3_s08_recul', image: T8.vagues - 8, son: 'whoosh_recul', note: 'la caméra recule, les premières rangées se posent' },
  { id: 'c3_s08_pose_a', image: T8.vagues + 8, son: 'pyramide_pose_a', note: 'première pyramide du champ (caler 0,0 s sur la pose)' },
  { id: 'c3_s08_pose_b', image: T8.vagues + 18, son: 'pyramide_pose_b' },
  { id: 'c3_s08_pose_c', image: T8.vagues + 26, son: 'pyramide_pose_a', gain_db: -11 },
  { id: 'c3_s08_roulement', image: T8.explosion + 3 - 30, son: 'tics_roulement_court', note: 'compteur 4 000 (calque global) : FIN du roulement sur le claquement (pyramides + 3)' },
  { id: 'c3_s08_rafale', image: T8.explosion, son: 'pyramides_rafale', note: 'sur « pyramides » : le champ explose jusqu\'à l\'horizon' },
  { id: 'c3_s08_compteur', image: T8.explosion + 3, son: 'tic_compteur_a', note: '« 4 000 PYRAMIDES » claque' },
  // ——— S09 : dézoom jusqu'à l'espace ———
  { id: 'c3_s09_dezoom', image: S9.from + 4, son: 'whoosh_dezoom', note: 'sur « Le tout » : départ du dézoom' },
  { id: 'c3_s09_altitude', image: S9.from + 18, son: 'souffle_altitude', note: `monter pendant le dézoom ; fondu de sortie sur 10 images jusqu'à ${S10.from}` },
  { id: 'c3_s09_gb', image: T9.gb, son: 'pop_etiquette_a', note: 'GRANDE-BRETAGNE (étiquette du calque global) ; les blocs de l\'île se posent' },
  { id: 'c3_s09_espace', image: T9.espace - 10, son: 'whoosh_recul', gain_db: -18, note: 'dernier recul vers la Terre ronde' },
  // ——— S10 : retour au sol, couches datées ———
  { id: 'c3_s10_coupe', image: S10.from - 10, son: 'whoosh_coupe_a', note: 'coupe S09 → S10 (arrivée à 0,34 s)' },
  { id: 'c3_s10_vent', image: S10.from, son: 'vent_chaud', gain_db: -19, note: `fond, boucle jusqu'à ${S10.to}` },
  { id: 'c3_s10_insectes', image: S10.from, son: 'caatinga_insectes', gain_db: -20, note: `fond, boucle jusqu'à ${S10.to}` },
  { id: 'c3_s10_coupe_butte', image: T10.ouvre, son: 'terre_eboule', gain_db: -12, note: 'la coupe finit de s\'ouvrir' },
  { id: 'c3_s10_couches', image: T10.couches, son: 'pop_etiquette_b', gain_db: -14, note: 'les couches datées s\'allument' },
  { id: 'c3_s10_tampon', image: motAt('L10', 14), son: 'tampon_claque', note: '« ≈ 4 000 ANS » (calque global, claque sur « 4 »)' },
].sort((a, b) => a.image - b.image);
