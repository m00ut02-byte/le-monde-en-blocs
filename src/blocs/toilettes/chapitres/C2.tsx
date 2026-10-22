import React from 'react';
import { CHAPITRES, Cue, SHOTS } from '../timing';
import { cale, gain } from './c2/commun';
import { CHAPEAU, CLAC_S, GLOUGLOU_SON, PLANS_C2, SURSAUT, T } from './c2/plans';

// CHAPITRE C2 — le siphon et la ventilation (vidéo 15, « comment un trou devient des toilettes »).
// S05 les odeurs remontent par le tuyau et sortent de la cuvette ; S06 le tuyau se tord en S (clac), bouchon d'eau :
// le siphon ; S07 la chasse, l'eau dévale, le siphon du lavabo est aspiré (glouglou), Mondo penché sur le lavabo
// sursaute ; S08 la colonne monte et sort du toit (chapeau), l'air entre, les siphons restent pleins.
// f = image GLOBALE ; aucun numéro d'image en dur (tout vient de timing.ts).

export const C2: React.FC<{ f: number }> = ({ f }) => {
  if (f < CHAPITRES.C2.from || f >= CHAPITRES.C2.to) return null;
  if (f < SHOTS.S06.from) return <PLANS_C2.S05 f={f} />;
  if (f < SHOTS.S07.from) return <PLANS_C2.S06 f={f} />;
  if (f < SHOTS.S08.from) return <PLANS_C2.S07 f={f} />;
  return <PLANS_C2.S08 f={f} />;
};

/** Repères sonores du chapitre (images GLOBALES ; `son` = nom du catalogue sons.json ; l'image marque le DÉBUT du fichier), triés. */
export const CUES_C2: Cue[] = ([
  // ——— S05 : les odeurs remontent ———
  { id: 'c2_coupe_s05', image: cale('whoosh_coupe_a', 'arrivee', SHOTS.S05.from), son: 'whoosh_coupe_a', gain_db: gain('whoosh_coupe_a', -3), note: 'coupe réservoir → salle de bain' },
  { id: 'c2_volutes_montent', image: cale('volutes_montent', 'sommet', T.remontent + 4), son: 'volutes_montent', gain_db: gain('volutes_montent'), note: 'volutes qui remontent par le tuyau (« remontent »)' },
  { id: 'c2_volutes_sortent', image: cale('volutes_montent', 'sommet', T.salle - 2), son: 'volutes_montent', gain_db: gain('volutes_montent', -3), note: 'le panache sort de la cuvette (« salle de bain »)' },
  // ——— S06 : le siphon ———
  { id: 'c2_coupe_s06', image: cale('whoosh_coupe_b', 'arrivee', SHOTS.S06.from), son: 'whoosh_coupe_b', gain_db: gain('whoosh_coupe_b', -3), note: 'coupe, gros plan du siphon' },
  { id: 'c2_tuyau_tord', image: cale('tuyau_tord', 'tonk', CLAC_S), son: 'tuyau_tord', gain_db: gain('tuyau_tord'), note: 'le tuyau se plie en S (« tords »)' },
  { id: 'c2_tord_clac', image: cale('clac_b', 'clac', CLAC_S), son: 'clac_b', gain_db: gain('clac_b'), note: 'clac du S' },
  { id: 'c2_bouchon_eau', image: cale('bouchon_eau', 'bloup', T.bouche + 2), son: 'bouchon_eau', gain_db: gain('bouchon_eau', 2), note: 'le bouchon d’eau bleue monte (« bouche »)' },
  { id: 'c2_volute_butte', image: cale('volute_butte', 'choc', T.bouche + 12), son: 'volute_butte', gain_db: gain('volute_butte'), note: 'les volutes butent sur le bouchon' },
  // ——— S07 : la chasse aspire le lavabo (Mondo) ———
  { id: 'c2_coupe_s07', image: cale('whoosh_coupe_a', 'arrivee', SHOTS.S07.from), son: 'whoosh_coupe_a', gain_db: gain('whoosh_coupe_a', -3), note: 'coupe vers le lavabo' },
  { id: 'c2_chasse', image: cale('chasse_eau', 'levier', T.chasse), son: 'chasse_eau', gain_db: gain('chasse_eau'), note: 'on tire la chasse (« chasse »)' },
  { id: 'c2_colonne_devale', image: cale('colonne_devale', 'debut', T.devale - 2), son: 'colonne_devale', gain_db: gain('colonne_devale'), note: 'l’eau dévale la colonne (« dévale »)' },
  { id: 'c2_glouglou', image: cale('glouglou_siphon', 'debut', GLOUGLOU_SON), son: 'glouglou_siphon', gain_db: gain('glouglou_siphon', 3), note: 'le son vedette : le siphon du lavabo est aspiré (slurp quand le niveau touche le creux), déborde un peu sur S08' },
  { id: 'c2_bulles', image: T.aspire + 14, son: 'bulles_petites', gain_db: gain('bulles_petites', -2), note: 'bulles qui remontent dans la vasque' },
  { id: 'c2_mondo_sursaut', image: cale('mondo_ohoh', 'oh', SURSAUT), son: 'mondo_ohoh', gain_db: gain('mondo_ohoh'), note: 'Mondo sursaute au glouglou' },
  // ——— S08 : ventilation ———
  { id: 'c2_coupe_s08', image: cale('whoosh_coupe_b', 'arrivee', SHOTS.S08.from), son: 'whoosh_coupe_b', gain_db: gain('whoosh_coupe_b', -3), note: 'coupe, salle de bain en moyen' },
  { id: 'c2_colonne_monte', image: cale('colonne_monte', 'tonk', CHAPEAU - 4), son: 'colonne_monte', gain_db: gain('colonne_monte'), note: 'le tuyau monte et perce le toit (« monter »)' },
  { id: 'c2_recul', image: cale('whoosh_recul', 'sommet', CHAPEAU - 6), son: 'whoosh_recul', gain_db: gain('whoosh_recul', -2), note: 'la caméra recule en suivant le tuyau' },
  { id: 'c2_chapeau', image: cale('chapeau_pose', 'clac', CHAPEAU), son: 'chapeau_pose', gain_db: gain('chapeau_pose', 2), note: 'le chapeau se pose (« toit »)' },
  { id: 'c2_chapeau_clac', image: cale('clac_c', 'clac', CHAPEAU), son: 'clac_c', gain_db: gain('clac_c'), note: 'clac du chapeau' },
  { id: 'c2_air_colonne', image: cale('air_colonne', 'sommet', T.air + 4), son: 'air_colonne', gain_db: gain('air_colonne'), note: 'l’air entre par le haut (« air »)' },
  { id: 'c2_air_neuf', image: cale('air_neuf', 'carillon', T.air + 6), son: 'air_neuf', gain_db: gain('air_neuf', -2), note: 'petit carillon : les siphons restent pleins' },
] as Cue[]).sort((a, b) => a.image - b.image);
