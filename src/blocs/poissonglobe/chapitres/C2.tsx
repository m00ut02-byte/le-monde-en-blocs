import React from 'react';
import { CHAPITRES, Cue, SHOTS } from '../timing';
import { cale, gain } from './c2/commun';
import { PlanS04, S04_INSTANTS as I4 } from './c2/S04';
import { PlanS05, S05_INSTANTS as I5 } from './c2/S05';
import { PlanS06, S06_INSTANTS as I6 } from './c2/S06';
import { PlanS07, S07_INSTANTS as I7 } from './c2/S07';

// CHAPITRE C2 — S04 trois hypothèses en gags (courants, plongeur farceur au râteau, soucoupe ; Mondo moment 1) ;
// S05 2011 : le photographe embusqué, flash, photo figée ; S06 gros plan du poisson-globe gêné, « 12 CM » ;
// S07 le cercle à l'échelle humaine (30 m), plongeur minuscule découragé (Mondo moment 2).
// f = image GLOBALE ; aucun numéro d'image en dur (tout vient de timing.ts).

export const C2: React.FC<{ f: number }> = ({ f }) => {
  if (f < CHAPITRES.C2.from || f >= CHAPITRES.C2.to) return null;
  if (f < SHOTS.S05.from) return <PlanS04 f={f} />;
  if (f < SHOTS.S06.from) return <PlanS05 f={f} />;
  if (f < SHOTS.S07.from) return <PlanS06 f={f} />;
  return <PlanS07 f={f} />;
};

const S4 = SHOTS.S04, S5 = SHOTS.S05, S6 = SHOTS.S06, S7 = SHOTS.S07;
const TAMPON_CLAQUE = 5;
const ETIQUETTE_IMPACT = 5;

/** Repères sonores du chapitre (images GLOBALES ; `son` = id de sons.json ; l'image marque le DÉBUT du fichier), triés. */
export const CUES_C2: Cue[] = [
  { id: 'c2_ambiance', image: CHAPITRES.C2.from, son: 'ambiance_mer', gain_db: gain('ambiance_mer', -6), note: 'ambiance sous-marine très basse (boucle), tout le chapitre' },
  // ——— S04 : les hypothèses ———
  { id: 'c2_coupe_s04', image: cale('whoosh_coupe_a', 'arrivee', S4.from), son: 'whoosh_coupe_a', note: 'coupe S03 → S04' },
  { id: 'c2_courant', image: cale('courant_souffle', 'sommet', I4.courants), son: 'courant_souffle', gain_db: gain('courant_souffle', -2), note: 'les flèches de courant tournent autour du cercle' },
  { id: 'c2_pop_courants', image: cale('pop_etiquette_a', 'pop', I4.courants - 2), son: 'pop_etiquette_a', note: 'étiquette COURANTS ?' },
  { id: 'c2_pan', image: cale('whoosh_coupe_b', 'arrivee', I4.pan1), son: 'whoosh_coupe_b', gain_db: gain('whoosh_coupe_b', -5), note: 'panoramique vif vers le plongeur' },
  { id: 'c2_rateau', image: cale('rateau_gratte', 'passages', I4.pan0 + 2), son: 'rateau_gratte', note: 'il ratisse le bord du cercle (4 passages), se fige sur « farceurs »' },
  { id: 'c2_pop_farceurs', image: cale('pop_etiquette_b', 'pop', I4.farceurs - 2), son: 'pop_etiquette_b', note: 'étiquette FARCEURS ?' },
  { id: 'c2_sifflote', image: cale('bulles_detendeur_a', 'pic', I4.farceurs + 8), son: 'bulles_detendeur_a', gain_db: gain('bulles_detendeur_a', -3), note: 'il sifflote des bulles, l’air innocent' },
  { id: 'c2_recul', image: cale('whoosh_recul', 'sommet', I4.recul1), son: 'whoosh_recul', gain_db: gain('whoosh_recul', -6), note: 'recul vers la vue large (discret)' },
  { id: 'c2_mondo_s04', image: cale('mondo_apparait', 'pop', I4.mondo), son: 'mondo_apparait', note: 'Mondo surgit en bas à gauche' },
  { id: 'c2_pop_extra', image: cale('pop_etiquette_c', 'pop', I4.extra - 2), son: 'pop_etiquette_c', note: 'étiquette EXTRATERRESTRES ?' },
  { id: 'c2_soucoupe', image: cale('soucoupe_wiiou', 'sommet', I4.extra + 2), son: 'soucoupe_wiiou', note: 'la soucoupe file en trombe au-dessus du cercle' },
  // ——— S05 : la photo ———
  { id: 'c2_coupe_s05', image: cale('whoosh_coupe_b', 'arrivee', S5.from), son: 'whoosh_coupe_b', note: 'coupe S04 → S05' },
  { id: 'c2_labour_s05', image: S5.from, son: 'sable_laboure', gain_db: gain('sable_laboure', -6), note: 'le poisson laboure au loin (boucle), couper au flash' },
  { id: 'c2_bulles_photographe', image: cale('bulles_detendeur_b', 'pic', S5.from + 14), son: 'bulles_detendeur_b', gain_db: gain('bulles_detendeur_b', -5), note: 'le photographe respire, à l’affût' },
  { id: 'c2_palme_vise', image: cale('palme_a', 'pic', I5.leve + 4), son: 'palme_a', gain_db: gain('palme_a', -3), note: 'il relève le buste et vise (sable soulevé)' },
  { id: 'c2_flash', image: cale('flash_photo', 'declic', I5.flash), son: 'flash_photo', note: 'flash sur « surprend » : la 3D se fige dans le cadre photo' },
  { id: 'c2_tampon_2011', image: cale('tampon_eau', 'impact', I5.tampon + TAMPON_CLAQUE), son: 'tampon_eau', note: 'le tampon « 2011 » claque sur la photo' },
  // ——— S06 : le poisson gêné ———
  { id: 'c2_coupe_s06', image: cale('whoosh_coupe_a', 'arrivee', S6.from), son: 'whoosh_coupe_a', note: 'coupe S05 → S06' },
  { id: 'c2_revelation', image: cale('revelation', 'pic', I6.gene + 4), son: 'revelation', gain_db: gain('revelation', -2), note: 'la révélation : c’est lui l’artiste' },
  { id: 'c2_sursaut', image: cale('fwip_nageoire', 'impact', I6.gene), son: 'fwip_nageoire', note: 'il sursaute, gêné, et se retourne' },
  { id: 'c2_regle', image: cale('pop_etiquette_a', 'pop', I6.regle), son: 'pop_etiquette_a', note: 'la règle 12 CM se pose' },
  // ——— S07 : le cercle géant ———
  { id: 'c2_coupe_s07', image: cale('whoosh_coupe_b', 'arrivee', S7.from), son: 'whoosh_coupe_b', note: 'coupe S06 → S07' },
  { id: 'c2_grue', image: cale('whoosh_recul', 'sommet', I7.grue1 - 4), son: 'whoosh_recul', gain_db: gain('whoosh_recul', -2), note: 'grande grue qui révèle le cercle de 30 m' },
  { id: 'c2_mondo_s07', image: cale('mondo_apparait', 'pop', I7.mondo), son: 'mondo_apparait', note: 'Mondo surgit à droite' },
  { id: 'c2_30m', image: cale('tampon_claque', 'impact', I7.etiquette + ETIQUETTE_IMPACT), son: 'tampon_claque', note: 'l’étiquette 30 M tombe et claque' },
  { id: 'c2_soupir', image: cale('bulles_detendeur_b', 'pic', I7.soupir), son: 'bulles_detendeur_b', gain_db: gain('bulles_detendeur_b', -2), note: 'gros soupir de bulles du plongeur découragé' },
].sort((a, b) => a.image - b.image);
