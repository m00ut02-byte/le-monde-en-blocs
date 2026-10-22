import React from 'react';
import { CHAPITRES, Cue, SHOTS } from '../timing';
import { cale, gain } from './c4/commun';
import {
  ALLUMAGE, COUPE_FINALE, COUPE_PIETON, DEZOOM, FENTE, I, LACHE, MONDO_SURGIT, PlanS10, PlanS11, PlanS12, PORTE, S11,
} from './c4/plans';

// CHAPITRE C4 — vidéo 18 « comment une dalle de béton devient un pas de tir » (S10-S12).
// S10 plan large : la porte du hangar monte, le crawler sort chargé de la fusée et de la tour (accéléré en douce) ;
//     sur « Avec », plan bas de 3/4 à vitesse vraie (chenilles, plateforme, fusée) : le piéton double le crawler.
// S11 coupe de la route : goudron qui se fend sous la chenille, lits de galets sur « cailloux », la chenille repasse.
// S12 pas de tir complet au coucher, dézoom vers le globe sur « océan », flèche vers l'est sur « élan » ;
//     « Félicitations » : retour au pas de tir, déluge et vapeur, allumage, pinces lâchées sur « tir », décollage,
//     Mondo 4 au premier plan. f = image GLOBALE ; aucun numéro d'image en dur.

export const C4: React.FC<{ f: number }> = ({ f }) => {
  if (f < CHAPITRES.C4.from || f >= CHAPITRES.C4.to) return null;
  if (f < SHOTS.S11.from) return <PlanS10 f={f} />;
  if (f < SHOTS.S12.from) return <PlanS11 f={f} />;
  return <PlanS12 f={f} />;
};

/** Repères sonores du chapitre (images GLOBALES ; l'image marque le DÉBUT du fichier), triés. */
export const CUES_C4: Cue[] = ([
  // ——— S10 ———
  { id: 'c4_coupe_s10', image: cale('whoosh_coupe_a', 'arrivee', SHOTS.S10.from), son: 'whoosh_coupe_a', gain_db: gain('whoosh_coupe_a', -3), note: 'coupe S09 → hangar' },
  { id: 'c4_porte', image: cale('hangar_porte', 'debut', PORTE[0]), son: 'hangar_porte', gain_db: gain('hangar_porte'), note: `la porte monte ; fondu de sortie à l'image ${COUPE_PIETON + 6}` },
  { id: 'c4_chenilles', image: PORTE[0] + 24, son: 'chenilles_cliquetis', gain_db: gain('chenilles_cliquetis', 2), note: `boucle jusqu'à la fin de S10 (${SHOTS.S11.from}) ; plus fort après la coupe ${COUPE_PIETON}` },
  { id: 'c4_coupe_pieton', image: cale('whoosh_coupe_b', 'arrivee', COUPE_PIETON), son: 'whoosh_coupe_b', gain_db: gain('whoosh_coupe_b', -5), note: 'coupe au ras du sol (« Avec »)' },
  { id: 'c4_pas', image: COUPE_PIETON, son: 'pas_pieton', gain_db: gain('pas_pieton'), note: `le technicien marche jusqu'à la fin de S10 (${SHOTS.S11.from})` },
  // ——— S11 ———
  { id: 'c4_coupe_s11', image: cale('whoosh_coupe_b', 'arrivee', SHOTS.S11.from), son: 'whoosh_coupe_b', gain_db: gain('whoosh_coupe_b', -3), note: 'coupe sur la coupe de la route' },
  { id: 'c4_chenille_arrive', image: SHOTS.S11.from + 2, son: 'chenilles_cliquetis', gain_db: gain('chenilles_cliquetis', 3), note: `la chenille arrive ; fondu de sortie à l'image ${S11.galets1[1]}` },
  { id: 'c4_goudron', image: cale('goudron_craque', 'fente', FENTE), son: 'goudron_craque', gain_db: gain('goudron_craque'), note: 'le goudron se fend sur « goudron » (secousse de caméra)' },
  { id: 'c4_galets_clac', image: cale('clac_b', 'clac', I.cailloux), son: 'clac_b', gain_db: gain('clac_b'), note: 'premier lit de galets sur « cailloux »' },
  { id: 'c4_galets', image: cale('galets_versement', 'lits', S11.galets2[0] + 3), son: 'galets_versement', gain_db: gain('galets_versement'), note: '3 lits de galets (couper après le 3e lit)' },
  { id: 'c4_chenille_passe', image: S11.passe[0] - 4, son: 'chenilles_cliquetis', gain_db: gain('chenilles_cliquetis', 3), note: `la chenille repasse sur « encaissent » ; fondu de sortie à l'image ${SHOTS.S12.from}` },
  { id: 'c4_crunch', image: cale('galets_crunch_a', 'debut', I.encaissent), son: 'galets_crunch_a', gain_db: gain('galets_crunch_a'), note: 'les galets encaissent' },
  // ——— S12 ———
  { id: 'c4_coupe_s12', image: cale('whoosh_coupe_a', 'arrivee', SHOTS.S12.from), son: 'whoosh_coupe_a', gain_db: gain('whoosh_coupe_a', -3), note: 'coupe sur le pas de tir complet au coucher' },
  { id: 'c4_globe', image: cale('whoosh_globe', 'sommet', DEZOOM[1]), son: 'whoosh_globe', gain_db: gain('whoosh_globe'), note: 'dézoom vers le globe sur « océan »' },
  { id: 'c4_felicitations', image: cale('felicitations_ding', 'accord', COUPE_FINALE + 1), son: 'felicitations_ding', gain_db: gain('felicitations_ding'), note: '« Félicitations » : retour au pas de tir' },
  { id: 'c4_deluge', image: COUPE_FINALE, son: 'deluge_torrent', gain_db: gain('deluge_torrent', 2), note: 'le déluge coule jusqu’à la fin du plan' },
  { id: 'c4_mondo', image: cale('mondo_apparait', 'pop', MONDO_SURGIT), son: 'mondo_apparait', gain_db: gain('mondo_apparait'), note: 'Mondo 4 surgit' },
  { id: 'c4_etincelles', image: COUPE_FINALE + 2, son: 'etincelles_crepitent', gain_db: gain('etincelles_crepitent', -4), note: `les cierges crachent ; fondu de sortie à l'image ${ALLUMAGE + 26}` },
  { id: 'c4_decollage', image: cale('decollage_final', 'debut', ALLUMAGE), son: 'decollage_final', gain_db: gain('decollage_final'), note: 'allumage ; fondu avant la fin de marque' },
  { id: 'c4_vapeur', image: ALLUMAGE + 6, son: 'vapeur_siffle', gain_db: gain('vapeur_siffle'), note: 'la vapeur gonfle' },
  { id: 'c4_sourit', image: cale('mondo_sourit', 'debut', I.construit), son: 'mondo_sourit', gain_db: gain('mondo_sourit'), note: 'Mondo rebondit sur « construit »' },
  { id: 'c4_pinces', image: cale('pince_clamp_a', 'clamp', LACHE + 1), son: 'pince_clamp_a', gain_db: gain('pince_clamp_a', -3), note: 'les pinces lâchent sur « tir »' },
  { id: 'c4_tir_clac', image: cale('clac_c', 'clac', LACHE), son: 'clac_c', gain_db: gain('clac_c'), note: 'leitmotiv : « tir », la fusée part' },
] as Cue[]).sort((a, b) => a.image - b.image);
