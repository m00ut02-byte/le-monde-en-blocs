import React from 'react';
import { CHAPITRES, Cue, SHOTS } from '../timing';
import { cale, gain } from './c2/commun';
import { COUPE_S05, I, PlanS04, PlanS05, PlanS06, RECUL_S04, RECUL_S05 } from './c2/plans';

// CHAPITRE C2 — vidéo 17 « comment 100 étages deviennent un gratte-ciel » (S04-S06).
// S04 coupe des étages du bas : fissures, tassement, poussière sur « écrasent » ; l'ossature d'acier tombe étage par étage
//     (premier poteau sur « ossature »), puis recul en contre-plongée : l'acier grimpe jusqu'au toit.
// S05 plan large : le vent souffle, la tour plie comme un roseau ; coupe serrée : le noyau monte (la caméra suit le coffrage),
//     la tour se redresse (plie 1 → 0,15) ; recul sur la tour droite.
// S06 plongée sur le sommet : allée de tourbillons vus de dessus sur « tourbillonne », la tour tremble sur « secoue ».
// f = image GLOBALE ; aucun numéro d'image en dur.
export { POSITION_NOYAU_C2, POSITION_OSSATURE_C2 } from './c2/plans';

export const C2: React.FC<{ f: number }> = ({ f }) => {
  if (f < CHAPITRES.C2.from || f >= CHAPITRES.C2.to) return null;
  if (f < SHOTS.S05.from) return <PlanS04 f={f} />;
  if (f < SHOTS.S06.from) return <PlanS05 f={f} />;
  return <PlanS06 f={f} />;
};

/** Repères sonores du chapitre (images GLOBALES ; l'image marque le DÉBUT du fichier), triés. */
export const CUES_C2: Cue[] = ([
  // ——— S04 ———
  { id: 'c2_coupe_s04', image: cale('whoosh_coupe_a', 'arrivee', SHOTS.S04.from), son: 'whoosh_coupe_a', gain_db: gain('whoosh_coupe_a', -3), note: 'coupe S03 → étages du bas' },
  { id: 'c2_beton_ecrase', image: cale('beton_ecrase', 'tassement', I.ecrasent + 2), son: 'beton_ecrase', gain_db: gain('beton_ecrase', 1), note: 'craquements dès « lourd », tassement sur « écrasent »' },
  { id: 'c2_ossature_clac', image: cale('clac_a', 'clac', I.ossature), son: 'clac_a', gain_db: gain('clac_a'), note: 'premier poteau d’acier sur « ossature »' },
  { id: 'c2_ossature_clang', image: cale('poutre_clang_a', 'impact', I.ossature), son: 'poutre_clang_a', gain_db: gain('poutre_clang_a'), note: 'premier poteau' },
  { id: 'c2_poutres', image: cale('poutres_rafale', 'debut', I.ossature + 3), son: 'poutres_rafale', gain_db: gain('poutres_rafale', -1), note: 'l’acier grimpe les étages du bas' },
  { id: 'c2_recul_s04', image: cale('whoosh_recul', 'sommet', RECUL_S04[1]), son: 'whoosh_recul', gain_db: gain('whoosh_recul', -4), note: 'recul : l’acier monte jusqu’au toit' },
  { id: 'c2_clang_toit', image: cale('poutre_clang_c', 'impact', SHOTS.S04.to - 6), son: 'poutre_clang_c', gain_db: gain('poutre_clang_c', -3), note: 'dernières poutres au sommet' },
  // ——— S05 ———
  { id: 'c2_coupe_s05', image: cale('whoosh_coupe_b', 'arrivee', SHOTS.S05.from), son: 'whoosh_coupe_b', gain_db: gain('whoosh_coupe_b', -3), note: 'coupe vers le plan large' },
  { id: 'c2_vent', image: I.vent - 12, son: 'vent_fort', gain_db: gain('vent_fort'), note: `vent fort, fondu de sortie vers −6 dB au début de S06 (image ${SHOTS.S06.from}), relayé par les tourbillons` },
  { id: 'c2_plie', image: cale('tour_plie', 'sommet', I.roseau + 4), son: 'tour_plie', gain_db: gain('tour_plie'), note: 'la tour plie, au plus fort sur « roseau »' },
  { id: 'c2_coupe_noyau', image: cale('whoosh_coupe_a', 'arrivee', COUPE_S05), son: 'whoosh_coupe_a', gain_db: gain('whoosh_coupe_a', -3), note: 'coupe sur le noyau (« Alors »)' },
  { id: 'c2_noyau_clac', image: cale('clac_b', 'clac', I.noyau), son: 'clac_b', gain_db: gain('clac_b'), note: 'le noyau sur « noyau »' },
  { id: 'c2_noyau_coule', image: cale('beton_coule', 'debut', I.noyau - 4), son: 'beton_coule', gain_db: gain('beton_coule', -2), note: 'le béton du noyau monte' },
  { id: 'c2_recul_s05', image: cale('whoosh_recul', 'sommet', RECUL_S05[1]), son: 'whoosh_recul', gain_db: gain('whoosh_recul', -5), note: 'recul sur la tour redressée' },
  // ——— S06 ———
  { id: 'c2_coupe_s06', image: cale('whoosh_coupe_b', 'arrivee', SHOTS.S06.from), son: 'whoosh_coupe_b', gain_db: gain('whoosh_coupe_b', -3), note: 'coupe vers la plongée sur le sommet' },
  { id: 'c2_tourbillons', image: I.tourbillonne - 14, son: 'tourbillons_sifflent', gain_db: gain('tourbillons_sifflent'), note: 'sifflements alternés ; continuer en S07 (C3) jusqu’à ce que les tourbillons se brisent' },
  { id: 'c2_secoue', image: cale('tour_plie', 'debut', I.secoue - 4), son: 'tour_plie', gain_db: gain('tour_plie', -3), note: 'craquements de la tour qui tremble (« secoue »)' },
] as Cue[]).sort((a, b) => a.image - b.image);
