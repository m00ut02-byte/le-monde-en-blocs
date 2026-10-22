import React from 'react';
import { CHAPITRES, Cue, SHOTS } from '../timing';
import { cale, gain } from './c2/commun';
import { CLACS_BRAS, I, PlanS04, PlanS05, PlanS06, RECUL_S05 } from './c2/plans';

// CHAPITRE C2 — vidéo 18 « comment une dalle de béton devient un pas de tir » (S04-S06).
// S04 base de la fusée, moteurs à fond : anneaux de bruit sur « bruit », la fusée tremble, boulons et plaques sautent sur « casser ».
// S05 plan moyen sur la table : le déluge jaillit sur « inondes », les anneaux s'éteignent ; recul jusqu'au plan large,
//     le nuage de vapeur gonfle jusqu'à « nuage » ; Mondo 2 surgit, surpris, dans le nuage.
// S06 plan moyen 3/4 gauche : la fusée s'ouvre, les réservoirs baissent sur « remplir », la tour monte sur « tour »,
//     les bras se branchent (clac) sur « bras », les réservoirs remontent.
// f = image GLOBALE ; aucun numéro d'image en dur.
export { POSITION_MILLION_C2, POSITION_TOUR_C2 } from './c2/plans';

export const C2: React.FC<{ f: number }> = ({ f }) => {
  if (f < CHAPITRES.C2.from || f >= CHAPITRES.C2.to) return null;
  if (f < SHOTS.S05.from) return <PlanS04 f={f} />;
  if (f < SHOTS.S06.from) return <PlanS05 f={f} />;
  return <PlanS06 f={f} />;
};

const P6 = SHOTS.S06;
const niveaux = [0, 1, 2, 3, 4, 5].map((k) => Math.round(I.tour - 6 + k * ((I.bras - 12 - (I.tour - 6)) / 5)));

/** Repères sonores du chapitre (images GLOBALES ; l'image marque le DÉBUT du fichier), triés. */
export const CUES_C2: Cue[] = ([
  // ——— S04 ———
  { id: 'c2_coupe_s04', image: cale('whoosh_coupe_a', 'arrivee', SHOTS.S04.from), son: 'whoosh_coupe_a', gain_db: gain('whoosh_coupe_a', -3), note: 'coupe S03 → base de la fusée' },
  { id: 'c2_grondement', image: SHOTS.S04.from, son: 'grondement_moteurs', gain_db: gain('grondement_moteurs'), note: `moteurs à fond tout S04-S05 ; fondu de sortie à la coupe S06 (image ${P6.from})` },
  { id: 'c2_flamme', image: SHOTS.S04.from, son: 'flamme_souffle', gain_db: gain('flamme_souffle', -2), note: `flamme dans la tranchée, jusqu'à la coupe S06 (image ${P6.from})` },
  { id: 'c2_bruit', image: cale('bruit_enorme', 'coup', I.casser), son: 'bruit_enorme', gain_db: gain('bruit_enorme'), note: 'pulsations dès « bruit », coup sur « casser »' },
  { id: 'c2_boulon_a', image: cale('boulon_ping_a', 'impact', I.casser + 3), son: 'boulon_ping_a', gain_db: gain('boulon_ping_a'), note: 'les boulons sautent' },
  { id: 'c2_boulon_c', image: cale('boulon_ping_c', 'impact', I.casser + 8), son: 'boulon_ping_c', gain_db: gain('boulon_ping_c', -1) },
  { id: 'c2_boulon_b', image: cale('boulon_ping_b', 'impact', I.casser + 14), son: 'boulon_ping_b', gain_db: gain('boulon_ping_b', -2) },
  // ——— S05 ———
  { id: 'c2_coupe_s05', image: cale('whoosh_coupe_b', 'arrivee', SHOTS.S05.from), son: 'whoosh_coupe_b', gain_db: gain('whoosh_coupe_b', -3), note: 'coupe vers la table (« Alors »)' },
  { id: 'c2_deluge', image: I.inondes - 4, son: 'deluge_torrent', gain_db: gain('deluge_torrent'), note: `déluge sur « inondes », fondu de sortie à la coupe S06 (image ${P6.from})` },
  { id: 'c2_clac_deluge', image: cale('clac_b', 'clac', I.inondes), son: 'clac_b', gain_db: gain('clac_b', -2), note: 'leitmotiv : les lances s’ouvrent' },
  { id: 'c2_vapeur', image: I.inondes + 18, son: 'vapeur_siffle', gain_db: gain('vapeur_siffle', 2), note: `le nuage gonfle, au plus fort au recul (${RECUL_S05[1]}) ; fondu de sortie à la coupe S06` },
  { id: 'c2_mondo', image: cale('mondo_apparait', 'pop', I.nuage - 3), son: 'mondo_apparait', gain_db: gain('mondo_apparait'), note: 'Mondo 2 surgit dans le nuage' },
  // ——— S06 ———
  { id: 'c2_coupe_s06', image: cale('whoosh_coupe_a', 'arrivee', P6.from), son: 'whoosh_coupe_a', gain_db: gain('whoosh_coupe_a', -3), note: 'coupe : la fusée s’ouvre (réservoirs)' },
  { id: 'c2_gargouille_bas', image: I.remplir - 2, son: 'reservoirs_gargouillent', gain_db: gain('reservoirs_gargouillent', -2), note: 'les réservoirs baissent' },
  ...niveaux.map((im, k) => ({ id: `c2_niveau_${k}`, image: cale(k % 2 ? 'tour_clang_b' : 'tour_clang_a', 'impact', im), son: k % 2 ? 'tour_clang_b' : 'tour_clang_a', gain_db: gain('tour_clang_a', -2 + k * 0.4), note: 'la tour monte niveau par niveau' })),
  { id: 'c2_clac_tour', image: cale('clac_c', 'clac', I.tour), son: 'clac_c', gain_db: gain('clac_c', -2), note: 'leitmotiv sur « tour »' },
  ...CLACS_BRAS.map((im, i) => ({ id: `c2_bras_${i}`, image: cale(['bras_hydraulique_a', 'bras_hydraulique_b', 'bras_hydraulique_c'][i], 'verrou', im), son: ['bras_hydraulique_a', 'bras_hydraulique_b', 'bras_hydraulique_c'][i], gain_db: gain('bras_hydraulique_a', -1 - i), note: `bras ${i + 1} branché` })),
  { id: 'c2_clac_bras', image: cale('clac_a', 'clac', I.bras), son: 'clac_a', gain_db: gain('clac_a'), note: 'leitmotiv : le premier bras se branche sur « bras »' },
  { id: 'c2_gargouille_haut', image: I.bras + 2, son: 'reservoirs_gargouillent', gain_db: gain('reservoirs_gargouillent', -1), note: 'les réservoirs remontent ; continuer en fondu sur la coupe S07' },
] as Cue[]).sort((a, b) => a.image - b.image);
