import React from 'react';
import { CHAPITRES, Cue, SHOTS } from '../timing';
import { cale, gain } from './c2/commun';
import { PlanS04, S04_INSTANTS as I4 } from './c2/S04';
import { PlanS05, S05_INSTANTS as I5 } from './c2/S05';
import { PlanS06, S06_INSTANTS as I6 } from './c2/S06';
import { PlanS07, S07_INSTANTS as I7 } from './c2/S07';

// CHAPITRE C2 — flash-back 1911, sépia, western au couchant, humour noir.
// S04 le train arrêté, Mondo et sa lanterne (« remontons le temps »), Elmer monte dans le wagon revolver au ciel ;
// S05 il ressort avec 46 $ et deux cruches, puis la grange de loin : éclair à la porte, corbeaux (rien de montré) ;
// S06 le croque-mort attend, montre, soupir ; Elmer embaumé exposé debout ; S07 la file, la pièce dans la bouche,
// le croque-mort se frotte les mains. f = image GLOBALE ; aucun numéro d'image en dur (tout vient de timing.ts).

export const C2: React.FC<{ f: number }> = ({ f }) => {
  if (f < CHAPITRES.C2.from || f >= CHAPITRES.C2.to) return null;
  if (f < SHOTS.S05.from) return <PlanS04 f={f} />;
  if (f < SHOTS.S06.from) return <PlanS05 f={f} />;
  if (f < SHOTS.S07.from) return <PlanS06 f={f} />;
  return <PlanS07 f={f} />;
};

/** Repères sonores du chapitre (images GLOBALES ; `son` = nom du catalogue sons.json ; l'image marque le DÉBUT du fichier), triés. */
export const CUES_C2: Cue[] = [
  // ——— S04 : 1911, le train ———
  { id: 'c2_bascule_1911', image: cale('whoosh_bascule_1911', 'arrivee', SHOTS.S04.from), son: 'whoosh_bascule_1911', note: 'bascule vers le flash-back : l’arrivée tombe sur la première image sépia' },
  { id: 'c2_vent', image: SHOTS.S04.from, son: 'vent_prairie', note: 'fond de prairie S04-S05 (boucle), couper à la coupe vers S06' },
  { id: 'c2_vapeur', image: SHOTS.S04.from, son: 'train_vapeur_souffle', note: 'le train arrêté qui souffle, S04 et début de S05 (couper à la grange)' },
  { id: 'c2_mondo', image: cale('mondo_apparait', 'pop', I4.surgit + 4), son: 'mondo_apparait', note: 'Mondo surgit du bord gauche avec sa lanterne' },
  { id: 'c2_tampon_1911', image: I4.tampon + 5, son: 'tampon_claque', note: 'tampon « 1911 »' },
  { id: 'c2_coupe_porte', image: cale('whoosh_coupe_a', 'arrivee', I4.coupe), son: 'whoosh_coupe_a', gain_db: gain('whoosh_coupe_a', -4), note: 'plan large → porte du wagon (discret)' },
  { id: 'c2_sifflet', image: I4.leve, son: 'sifflet_vapeur', note: 'revolver au ciel sur « braque » : le train siffle' },
  // ——— S05 : le butin, la grange ———
  { id: 'c2_coupe_s05', image: cale('whoosh_coupe_b', 'arrivee', SHOTS.S05.from), son: 'whoosh_coupe_b', note: 'coupe S04 → S05' },
  { id: 'c2_tics_46', image: I5.compteur + 2, son: 'tics_roulement_court', note: 'le compteur 46 $ qui roule' },
  { id: 'c2_ding_46', image: I5.compteurFin, son: 'ding_compteur', note: '« 46 $ » claque' },
  { id: 'c2_cruches', image: cale('cruches_tintent', 'tonk', I5.cruches), son: 'cruches_tintent', note: 'sur « cruches » : il serre les deux cruches' },
  { id: 'c2_porte_grange', image: cale('porte_grange', 'butee', I5.loin), son: 'porte_grange', gain_db: gain('porte_grange', -3), note: 'la porte de la grange claque à la coupe sur le plan de loin' },
  { id: 'c2_eclat', image: cale('eclat_etouffe', 'pic', I5.eclair), son: 'eclat_etouffe', note: 'sur « l’abat » : l’éclair à la porte (pic de 0,14 s sur le pic de lumière)' },
  { id: 'c2_corbeaux', image: cale('corbeaux_envol', 'envol', I5.envol), son: 'corbeaux_envol', note: 'les corbeaux s’envolent du faîte' },
  // ——— S06 : la boutique ———
  { id: 'c2_coupe_s06', image: cale('whoosh_coupe_a', 'arrivee', SHOTS.S06.from), son: 'whoosh_coupe_a', note: 'coupe S05 → S06' },
  { id: 'c2_horloge', image: SHOTS.S06.from, son: 'horloge_tictac', note: 'l’horloge bat la seconde pendant S06 (bas), couper à la fin de S07' },
  { id: 'c2_soupir', image: I6.souffle - 4, son: 'soupir', note: 'le croque-mort soupire (buée) après « corps »' },
  { id: 'c2_cercueil', image: I6.coin, son: 'cercueil_pose', gain_db: gain('cercueil_pose', -5), note: 'coupe sur le coin d’Elmer, cercueil dressé (sourd)' },
  // ——— S07 : la pièce ———
  { id: 'c2_coupe_s07', image: cale('whoosh_coupe_b', 'arrivee', SHOTS.S07.from), son: 'whoosh_coupe_b', note: 'coupe S06 → S07' },
  { id: 'c2_cloche', image: SHOTS.S07.from + 2, son: 'cloche_boutique', note: 'la cloche de la porte : les curieux entrent' },
  { id: 'c2_foule', image: SHOTS.S07.from, son: 'foule_foraine', gain_db: gain('foule_foraine', -6), note: 'murmure de la file (très bas), couper à la coupe vers S08' },
  { id: 'c2_piece', image: cale('tintement_piece', 'impact', I7.glisse), son: 'tintement_piece', note: 'la pièce entre dans la bouche, éclat' },
].sort((a, b) => a.image - b.image);
