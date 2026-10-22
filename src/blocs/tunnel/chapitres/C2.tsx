import React from 'react';
import { CHAPITRES, Cue, SHOTS } from '../timing';
import sons from '../sons.json';
import { gain, im } from './c2/commun';
import { PlanS04, S04_INSTANTS as I4 } from './c2/S04';
import { PlanS05, S05_INSTANTS as I5 } from './c2/S05';

// CHAPITRE C2 — « La chaleur, le saut » : S04 (la caméra descend jusqu'à la graine qui pulse, le thermomètre éclate,
// « ≈ 5 500 °C », le petit Soleil bat avec elle) et S05 (la prairie : le voyageur ajuste ses lunettes, prend son
// élan et plonge dans le trou ; Mondo fait un clin d'œil puis se cache les yeux derrière sa lune).
// f = image GLOBALE. Aucun numéro d'image en dur : tout vient de timing.ts ; chaque plan exporte ses instants.

export const C2: React.FC<{ f: number }> = ({ f }) => {
  if (f < CHAPITRES.C2.from || f >= CHAPITRES.C2.to) return null;
  if (f < SHOTS.S05.from) return <PlanS04 f={f} />;
  return <PlanS05 f={f} />;
};

/** Repères sonores du chapitre (images GLOBALES ; `son` = nom du catalogue sons.json ; l'image marque le DÉBUT du fichier). */
export const CUES_C2: Cue[] = [
  // ——— S04 : le centre aussi chaud que le Soleil ———
  { id: 'c2_coupe_s04', image: SHOTS.S04.from - im(sons.whoosh_coupe_a.repere_s.arrivee), son: 'whoosh_coupe_a', note: 'coupe S03 → S04 : le « tup » tombe sur la coupe (à retirer si C1 la pose déjà)' },
  { id: 'c2_noyau', image: SHOTS.S04.from, son: 'noyau_grondement', note: 'grondement du noyau pendant tout S04 : monter pendant la descente, couper à la coupe vers S05 (4,2 s sur les 8 de la boucle)' },
  { id: 'c2_thermometre', image: I4.eclat - im(sons.thermometre_eclate.repere_s.eclat), son: 'thermometre_eclate', note: 'le mercure monte en sifflant, le thermomètre éclate juste après « chaud »' },
  { id: 'c2_5500', image: I4.impact, son: 'tampon_claque', note: '« ≈ 5 500 °C » se pose sous la graine, sur « surface »' },
  { id: 'c2_soleil', image: I4.soleil, son: 'ding_compteur', gain_db: gain('ding_compteur', -6), note: 'le petit Soleil surgit sur « Soleil » (discret : la musique a déjà son accord)' },
  // ——— S05 : le saut ———
  { id: 'c2_coupe_s05', image: SHOTS.S05.from - im(sons.whoosh_coupe_b.repere_s.arrivee), son: 'whoosh_coupe_b', note: 'coupe S04 → S05 : retour à la prairie' },
  { id: 'c2_oiseaux', image: SHOTS.S05.from, son: 'oiseaux_prairie', note: 'fond de la prairie pendant tout S05 (très bas), couper à la coupe vers S06' },
  { id: 'c2_mondo', image: I5.surgit - im(sons.mondo_apparait.repere_s.pop), son: 'mondo_apparait', note: 'Mondo surgit en haut à gauche, le pop quand il est en place' },
  { id: 'c2_lunettes', image: I5.clac, son: 'main_attrape', gain_db: gain('main_attrape', -3), note: 'les lunettes claquent sur ses yeux (tap de gant)' },
  { id: 'c2_elan', image: I5.elan + 1, son: 'elan_pas', note: 'les deux foulées d’élan, la seconde sur la margelle' },
  { id: 'c2_plongeon', image: I5.appel - im(sons.plongeon.repere_s.saut), son: 'plongeon', gain_db: gain('plongeon', 2), note: '« hop ! » : son pied quitte la margelle sur « sautes », puis le souffle du puits' },
  { id: 'c2_poussiere', image: I5.appel + 2, son: 'sable_tombe', gain_db: gain('sable_tombe', -6), note: 'la poussière et les grains du bord qui tombent dans le trou' },
];
