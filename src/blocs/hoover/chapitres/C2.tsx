import React from 'react';
import { CHAPITRES, Cue, SHOTS } from '../timing';
import { cale, gain } from './c2/commun';
import { PlanS05, S05_INSTANTS as I5 } from './c2/S05';
import { PlanS06, S06_INSTANTS as I6 } from './c2/S06';
import { PlanS07, S07_INSTANTS as I7 } from './c2/S07';
import { PlanS08, S08_INSTANTS as I8 } from './c2/S08';

// CHAPITRE C2 — S05 la benne déverse le premier béton (Mondo moment 1 : « oh oh ») ; S06 le béton chauffe,
// le thermomètre monte au rouge, l'ouvrier saute d'une botte sur l'autre ; S07 le monolithe rougeoie, 125 ANS,
// fissures ; S08 le monolithe se redécoupe en colonnes (Mondo moment 2 : clin d'œil).
// f = image GLOBALE ; aucun numéro d'image en dur (tout vient de timing.ts).

export const C2: React.FC<{ f: number }> = ({ f }) => {
  if (f < CHAPITRES.C2.from || f >= CHAPITRES.C2.to) return null;
  if (f < SHOTS.S06.from) return <PlanS05 f={f} />;
  if (f < SHOTS.S07.from) return <PlanS06 f={f} />;
  if (f < SHOTS.S08.from) return <PlanS07 f={f} />;
  return <PlanS08 f={f} />;
};

const S5 = SHOTS.S05, S6 = SHOTS.S06, S7 = SHOTS.S07, S8 = SHOTS.S08;

/** Repères sonores du chapitre (images GLOBALES ; `son` = id de sons.json ; l'image marque le DÉBUT du fichier), triés. */
export const CUES_C2: Cue[] = [
  // ——— S05 : la benne ———
  { id: 'c2_coupe_s05', image: cale('whoosh_coupe_b', 'arrivee', S5.from), son: 'whoosh_coupe_b', note: 'coupe S04 → S05' },
  { id: 'c2_chantier_s05', image: S5.from, son: 'ambiance_chantier_lointain', gain_db: gain('ambiance_chantier_lointain', -2), note: 'chantier au loin (boucle), tout S05' },
  { id: 'c2_cable', image: S5.from, son: 'cable_benne', note: 'le câble grince sous la benne qui descend (boucle), tout S05' },
  { id: 'c2_grince', image: I5.arrivee - 14, son: 'corde_grince', gain_db: gain('corde_grince', -4), note: 'les câbles se tendent quand la benne freine' },
  { id: 'c2_verse', image: cale('benne_verse', 'verrou', I5.verse), son: 'benne_verse', note: 'trappes qui s’ouvrent sur « béton », jet, paquet qui s’affale' },
  { id: 'c2_coule', image: cale('beton_coule', 'debut', I5.verse + 6), son: 'beton_coule', gain_db: gain('beton_coule', -4), note: 'renfort du jet de béton' },
  { id: 'c2_mondo_s05', image: cale('mondo_apparait', 'pop', I5.mondo), son: 'mondo_apparait', note: 'Mondo surgit en haut à droite' },
  { id: 'c2_ohoh', image: cale('mondo_ohoh', 'oh', I5.grimace), son: 'mondo_ohoh', note: 'grimace « oh oh » sur « problème »' },
  // ——— S06 : le béton chauffe ———
  { id: 'c2_coupe_s06', image: cale('whoosh_coupe_a', 'arrivee', S6.from), son: 'whoosh_coupe_a', note: 'coupe S05 → S06' },
  { id: 'c2_gresille_s06', image: S6.from, son: 'beton_chaud_gresille', gain_db: gain('beton_chaud_gresille', 2), note: 'le béton frais fume et grésille (boucle), tout S06' },
  { id: 'c2_cigales', image: S6.from, son: 'cigales_chaleur', gain_db: gain('cigales_chaleur', -3), note: 'midi écrasant (boucle), tout S06' },
  { id: 'c2_vent_s06', image: S6.from, son: 'vent_chaud_canyon', gain_db: gain('vent_chaud_canyon', -2), note: 'vent chaud (boucle), S06-S07' },
  { id: 'c2_thermo', image: cale('thermometre_monte', 'ting', I6.rouge + 2), son: 'thermometre_monte', note: 'glissando, ting quand le rouge arrive en haut sur « Énormément »' },
  // ——— S07 : le monolithe ———
  { id: 'c2_coupe_s07', image: cale('whoosh_coupe_b', 'arrivee', S7.from), son: 'whoosh_coupe_b', note: 'coupe S06 → S07' },
  { id: 'c2_chauffe', image: I7.chauffe0 - 6, son: 'monolithe_chauffe', note: 'le monolithe rougeoie (bourdonnement, craquements)' },
  { id: 'c2_gresille_s07', image: I7.chauffe0, son: 'beton_chaud_gresille', gain_db: gain('beton_chaud_gresille', -2), note: 'friture de chaleur (boucle), jusqu’à la coupe' },
  { id: 'c2_tics', image: I7.ding - 60, son: 'tics_roulement', note: 'le compteur d’années file ; la FIN tombe sur le ding' },
  { id: 'c2_ding', image: cale('ding_compteur', 'ding', I7.ding), son: 'ding_compteur', note: '« 125 ANS » arrivé' },
  { id: 'c2_fissures', image: cale('fissures_courent', 'debut', I7.fissures0 - 3), son: 'fissures_courent', note: 'les fissures courent sur « fissurant » ; morceaux qui tombent sur « partout »' },
  { id: 'c2_craque_a', image: I7.fissures0 + 3, son: 'fissure_craque_a', gain_db: gain('fissure_craque_a', -3), note: 'première fissure qui claque' },
  { id: 'c2_craque_b', image: I7.fissures0 + 12, son: 'fissure_craque_b', gain_db: gain('fissure_craque_b', -4), note: 'fissure (grave)' },
  { id: 'c2_eboulement', image: cale('eboulement_facade', 'craque', I7.partout + 2), son: 'eboulement_facade', gain_db: gain('eboulement_facade', -3), note: 'pans de façade qui tombent' },
  { id: 'c2_poussiere', image: I7.partout + 14, son: 'souffle_poussiere', gain_db: gain('souffle_poussiere', -3), note: 'poussière des morceaux tombés' },
  // ——— S08 : le damier ———
  { id: 'c2_coupe_s08', image: cale('whoosh_coupe_a', 'arrivee', S8.from), son: 'whoosh_coupe_a', note: 'coupe S07 → S08 (la caméra monte)' },
  { id: 'c2_mondo_s08', image: cale('mondo_apparait', 'pop', I8.mondo), son: 'mondo_apparait', note: 'Mondo surgit en bas à droite' },
  { id: 'c2_rafale', image: cale('blocs_clac_rafale', 'tonk', I8.complet), son: 'blocs_clac_rafale', note: 'LEITMOTIV : 14 clacs de gauche à droite, tonk quand le damier est complet' },
  { id: 'c2_clin', image: cale('mondo_clin', 'ping', I8.clin), son: 'mondo_clin', note: 'clin d’œil complice sur « blocs »' },
].sort((a, b) => a.image - b.image);
