import React from 'react';
import { CHAPITRES, Cue, SHOTS } from '../timing';
import { cale, gain } from './c3/commun';
import {
  CHASSE_DOUCE, CHASSE_PLAT, CHASSE_RAIDE, CLAC_DOUCE, CLAC_PLAT, CLAC_RAIDE, PlanTuyau, S10_INSTANTS as I10,
} from './c3/Tuyau';
import { BACTERIES, COUCHES, DEBORDE, FOSSE, IMPACT_CUVE, PlanFosse, S11_INSTANTS as I11, S12_INSTANTS as I12 } from './c3/Fosse';

// CHAPITRE C3 — la pente et la fosse (vidéo 15, « comment un trou devient des toilettes »).
// S09 tuyau trop plat (stagne) puis trop penché (l'eau abandonne les cubes) ; S10 pente douce, tout glisse ensemble ;
// S11 le trou déborde, la fosse septique tombe et s'enterre ; S12 trois couches et bactéries.
// f = image GLOBALE ; aucun numéro d'image en dur (tout vient de timing.ts).

export const C3: React.FC<{ f: number }> = ({ f }) => {
  if (f < CHAPITRES.C3.from || f >= CHAPITRES.C3.to) return null;
  if (f < SHOTS.S11.from) return <PlanTuyau f={f} />;
  return <PlanFosse f={f} />;
};

/** bactéries qui apparaissent une à une (0-0,55 de leur progression) : un « miam » sur trois d'entre elles */
const MIAMS = [1, 3, 5].map((k) => Math.round(BACTERIES[0] + ((k / 7) * 0.55 + 0.03) * (BACTERIES[1] - BACTERIES[0])));
const SONS_MIAM = ['miam_a', 'miam_b', 'miam_c'];

/** Repères sonores du chapitre (images GLOBALES ; `son` = nom du catalogue sons.json ; l'image marque le DÉBUT du fichier), triés. */
export const CUES_C3: Cue[] = ([
  // ——— S09 : trop plat, puis trop penché ———
  { id: 'c3_coupe_s09', image: cale('whoosh_coupe_a', 'arrivee', SHOTS.S09.from), son: 'whoosh_coupe_a', gain_db: gain('whoosh_coupe_a', -3), note: 'coupe salle de bain → tuyau enterré en coupe' },
  { id: 'c3_plat_clac', image: cale('clac_a', 'clac', CLAC_PLAT), son: 'clac_a', gain_db: gain('clac_a'), note: 'le tuyau se couche à plat (« plat »)' },
  { id: 'c3_eau_stagne', image: CHASSE_PLAT[0] + 4, son: 'eau_stagne', gain_db: gain('eau_stagne', 4), note: `l’eau avance et stagne, boucle jusqu’à l’image ${CLAC_RAIDE} (fondu de 6 images)` },
  { id: 'c3_raide_tonk', image: cale('tuyau_penche', 'tonk', CLAC_RAIDE), son: 'tuyau_penche', gain_db: gain('tuyau_penche'), note: 'le tuyau bascule raide (« penché »)' },
  { id: 'c3_raide_clac', image: cale('clac_b', 'clac', CLAC_RAIDE), son: 'clac_b', gain_db: gain('clac_b', -2), note: 'claquement de la bascule' },
  { id: 'c3_eau_file', image: CHASSE_RAIDE[0], son: 'eau_file', gain_db: gain('eau_file', 4), note: `l’eau file seule (« file »), boucle jusqu’à l’image ${Math.round(CHASSE_RAIDE[0] + 0.5 * (CHASSE_RAIDE[1] - CHASSE_RAIDE[0]))} (fondu de 8 images : l’eau est sortie)` },
  { id: 'c3_cubes_restent', image: cale('cubes_restent', 'debut', Math.round(CHASSE_RAIDE[0] + 0.13 * (CHASSE_RAIDE[1] - CHASSE_RAIDE[0]))), son: 'cubes_restent', gain_db: gain('cubes_restent'), note: 'les cubes s’arrêtent en route (« abandonne »)' },
  // ——— S10 : pente douce ———
  { id: 'c3_coupe_s10', image: cale('whoosh_coupe_b', 'arrivee', SHOTS.S10.from), son: 'whoosh_coupe_b', gain_db: gain('whoosh_coupe_b', -3), note: 'coupe vers le 3/4 du tuyau' },
  { id: 'c3_douce_tonk', image: cale('tuyau_penche', 'tonk', CLAC_DOUCE), son: 'tuyau_penche', gain_db: gain('tuyau_penche'), note: 'le tuyau se règle en pente douce (« penches »)' },
  { id: 'c3_douce_clac', image: cale('clac_c', 'clac', CLAC_DOUCE), son: 'clac_c', gain_db: gain('clac_c'), note: 'claquement de la bonne pente' },
  { id: 'c3_eau_tuyau', image: CHASSE_DOUCE[0], son: 'eau_tuyau', gain_db: gain('eau_tuyau', 4), note: `tout glisse ensemble, boucle jusqu’à l’image ${DEBORDE[1]} (fin du débordement de S11, fondu de 8 images)` },
  { id: 'c3_plaque_pente', image: cale('pop_etiquette_a', 'pop', I10.centimetres), son: 'pop_etiquette_a', gain_db: gain('pop_etiquette_a', 2), note: 'claque de la plaque « 1 À 3 CM / M » (calque global) : à retirer si l’habillage a déjà le sien' },
  // ——— S11 : débordement, la fosse ———
  { id: 'c3_coupe_s11', image: cale('whoosh_coupe_a', 'arrivee', SHOTS.S11.from), son: 'whoosh_coupe_a', gain_db: gain('whoosh_coupe_a', -3), note: 'coupe vers la cabane en plongée' },
  { id: 'c3_deborde', image: cale('deborde', 'debut', DEBORDE[0] + 4), son: 'deborde', gain_db: gain('deborde', 2), note: `le trou déborde (« déborder ») ; couper à l’image ${I11.enterres + 4} (fondu de 6 images) : la flaque s’efface` },
  { id: 'c3_cabane_part', image: FOSSE[0] + 2, son: 'souffle_poussiere', gain_db: gain('souffle_poussiere'), note: 'la cabane et le trou s’effacent dans la poussière (« enterres »)' },
  { id: 'c3_cuve_whoosh', image: cale('whoosh_coupe_b', 'arrivee', IMPACT_CUVE - 2), son: 'whoosh_coupe_b', gain_db: gain('whoosh_coupe_b', -1), note: 'la cuve tombe du ciel' },
  { id: 'c3_cuve_pose', image: cale('cuve_pose', 'impact', IMPACT_CUVE), son: 'cuve_pose', gain_db: gain('cuve_pose', 2), note: 'la cuve s’enterre (« cuve »), gros thud' },
  { id: 'c3_cuve_clac', image: cale('clac_a', 'clac', IMPACT_CUVE), son: 'clac_a', gain_db: gain('clac_a', -2), note: 'clac de pose de la cuve' },
  { id: 'c3_plaque_fosse', image: cale('pop_etiquette_b', 'pop', I11.fosse), son: 'pop_etiquette_b', gain_db: gain('pop_etiquette_b', 2), note: 'claque de la plaque « FOSSE SEPTIQUE » (calque global) : à retirer si l’habillage a déjà le sien' },
  { id: 'c3_fosse_bulles', image: Math.round(FOSSE[0] + 0.62 * (FOSSE[1] - FOSSE[0])), son: 'fosse_bulles', gain_db: gain('fosse_bulles'), note: `la fosse se remplit et vit, boucle jusqu’à la fin de S12 (image ${SHOTS.S12.to})` },
  // ——— S12 : couches et bactéries ———
  { id: 'c3_coupe_s12', image: cale('whoosh_coupe_b', 'arrivee', SHOTS.S12.from), son: 'whoosh_coupe_b', gain_db: gain('whoosh_coupe_b', -4), note: 'coupe serrée sur la fosse' },
  { id: 'c3_couches', image: cale('couches_fosse', 'depot', COUCHES[0] + 3), son: 'couches_fosse', gain_db: gain('couches_fosse', 3), note: 'dépôt sur « lourd », eau, croûte vers « croûte »' },
  { id: 'c3_lourd_clac', image: cale('clac_b', 'clac', I12.lourd), son: 'clac_b', gain_db: gain('clac_b', -5), note: 'le dépôt touche le fond (« lourd »)' },
  { id: 'c3_gras_clac', image: cale('clac_c', 'clac', I12.croute), son: 'clac_c', gain_db: gain('clac_c', -5), note: 'la croûte se ferme (« croûte »)' },
  ...MIAMS.map((im, k) => ({ id: `c3_miam_${k + 1}`, image: cale(SONS_MIAM[k], 'miam', im), son: SONS_MIAM[k], gain_db: gain(SONS_MIAM[k]), note: 'une bactérie apparaît (« bactéries »)' })),
  { id: 'c3_miam_rafale', image: cale('miam_rafale', 'debut', I12.devorent), son: 'miam_rafale', gain_db: gain('miam_rafale'), note: 'les bactéries grignotent (« dévorent »)' },
] as Cue[]).sort((a, b) => a.image - b.image);

// Pas de silence demandé : les poses tombent toutes dans le rythme de la voix. Positions des plaques : celles par défaut
// de l'habillage (haut de l'écran, ciel et maison) conviennent, le tuyau et la fosse sont plus bas.
