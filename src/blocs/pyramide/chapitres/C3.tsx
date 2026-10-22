import React from 'react';
import type { Cam } from '../../kit/camera';
import { CHAPITRES, Cue, SHOTS } from '../timing';
import sons from '../sons.json';
import { essaisC3 } from './c3/commun';
import { PlanS05, S05_INSTANTS as I5 } from './c3/S05';
import { PlanS06, S06_INSTANTS as I6 } from './c3/S06';
import { PlanS07, S07_INSTANTS as I7 } from './c3/S07';

// CHAPITRE C3 — « La carrière et la question » : S05 (la carrière : cuivre, pierre, bois ; notre bloc se décolle),
// S06 (le poids : un ouvrier seul pousse, le bloc ne bouge pas), S07 (la bascule : Mondo pose la question, sa lune
// entraîne la caméra hors de la fosse, la pyramide est juste à côté).
// f = image GLOBALE de la vidéo. Aucun numéro d'image en dur : tout vient de timing.ts (SHOTS, motDe) ; chaque plan
// exporte ses instants (S0x_INSTANTS), repris ici par les repères sonores. Une coupe = changement de plan à SHOTS.x.from.

const Plan: React.FC<{ f: number; camEssai?: Cam }> = ({ f, camEssai }) => {
  if (f < CHAPITRES.C3.from || f >= CHAPITRES.C3.to) return null;
  if (f < SHOTS.S06.from) return <PlanS05 f={f} camEssai={camEssai} />;
  if (f < SHOTS.S07.from) return <PlanS06 f={f} camEssai={camEssai} />;
  return <PlanS07 f={f} camEssai={camEssai} />;
};

export const C3: React.FC<{ f: number }> = ({ f }) => {
  // mode essai (réglage des cadrages, voir c3/commun.ts) : jamais actif dans la vidéo finale
  const essais = essaisC3();
  if (essais) {
    const e = essais[Math.min(essais.length - 1, Math.max(0, f - CHAPITRES.C3.from))];
    return <Plan f={e.f} camEssai={e.cam} />;
  }
  return <Plan f={f} />;
};

/**
 * Gain ABSOLU d'un repère (convention du mixage, comme pour la vidéo 1) : le gain conseillé du catalogue plus un écart
 * en dB (négatif = plus discret). Un repère sans `gain_db` est joué au gain conseillé.
 */
const gain = (son: string, ecart: number): number => {
  const conseille = (sons as unknown as Record<string, { gain_db_conseille?: number }>)[son]?.gain_db_conseille ?? 0;
  return Math.round((conseille + ecart) * 10) / 10;
};
/** un nombre de secondes du catalogue, en images */
const im = (s: number) => Math.round(s * 30);
const MAILLETS = ['maillet_ciseau_a', 'maillet_ciseau_b', 'maillet_ciseau_c'];
const PICS = ['pic_pierre_a', 'pic_pierre_b'];

/** Repères sonores du chapitre (images GLOBALES ; `son` = nom du catalogue sons.json). */
export const CUES_C3: Cue[] = [
  // ——— S05 : la carrière ———
  { id: 'c3_amb_chantier', image: SHOTS.S05.from, son: 'ambiance_chantier', note: 'fond très bas, en boucle de S05 à S07 (jusqu’à la coupe de S08)' },
  { id: 'c3_tampon', image: I5.tampon, son: 'tampon_claque', note: '« IL Y A PLUS DE 4 500 ANS » claque sur le silence avant la voix' },
  ...I5.coupsTaille.map((t, i): Cue => ({ id: `c3_maillet_${i + 1}`, image: t, son: MAILLETS[i % 3], gain_db: gain(MAILLETS[i % 3], i === 3 ? 0 : -4), note: i === 3 ? 'gros plan, PILE sur « cuivre »' : 'tic : maillet de bois sur ciseau de cuivre' })),
  ...I5.coupsPic.map((t, i): Cue => ({ id: `c3_pic_${i + 1}`, image: t, son: PICS[i % 2], gain_db: gain(PICS[i % 2], t >= I5.coupePierre ? 0 : -5), note: t === I5.coupsPic[I5.coupsPic.length - 2] ? 'gros plan, PILE sur « pierre »' : 'tac : pic à tête de pierre, à contretemps' })),
  { id: 'c3_eclats_cuivre', image: I5.coupsTaille[3] + 2, son: 'eclats_pierre', gain_db: gain('eclats_pierre', -4), note: 'éclats de calcaire après le coup de ciseau' },
  { id: 'c3_eclats_pierre', image: I5.coupsPic[I5.coupsPic.length - 2] + 2, son: 'eclats_pierre', gain_db: gain('eclats_pierre', -3), note: 'éclats après le coup de pic' },
  { id: 'c3_leviers_glisses', image: I5.coupeBois, son: 'bois_frotte', note: 'les leviers de bois, à la coupe sur « du bois »' },
  { id: 'c3_levier_craque', image: I5.decolle - im(0.5), son: 'levier_craque', note: 'le craquement (0,5 s dans le fichier) tombe sur « bois »' },
  { id: 'c3_bloc_decolle', image: I5.decolle - im(0.2), son: 'bloc_decolle', note: 'le CRAC (0,2 s dans le fichier) tombe sur « bois » : notre bloc se décolle' },
  { id: 'c3_poussiere_decolle', image: I5.decolle, son: 'souffle_poussiere', gain_db: gain('souffle_poussiere', -3), note: 'bouffée de poussière sous le bloc' },
  { id: 'c3_verrou_notre_bloc', image: I5.verrou, son: 'tic_verrou', note: 'le cadre de visée se verrouille : NOTRE BLOC' },
  // ——— S06 : le poids ———
  { id: 'c3_verrou_raccord', image: I6.viseeFin - 12, son: 'tic_verrou', gain_db: gain('tic_verrou', -6), note: 'le viseur clignote puis s’efface (raccord sur notre bloc)' },
  { id: 'c3_pieds_patinent', image: I6.glisse - im(0.66), son: 'pieds_patinent', note: 'quatre appuis qui dérapent sur « 2 à 3 », la glissade (0,66 s dans le fichier) part 4 images avant « tonnes »' },
  { id: 'c3_etiquette_tonnes', image: I6.etiquette, son: 'etiquette_choc', note: '« 2 À 3 TONNES » s’abat sur le bloc, PILE sur « tonnes » (la joue s’écrase au même instant)' },
  { id: 'c3_toc_tonnes', image: I6.etiquette, son: 'toc_court_b', gain_db: gain('toc_court_b', -4), note: 'renfort sourd du choc (rappel du leitmotiv)' },
  { id: 'c3_poussiere_tonnes', image: I6.etiquette + 1, son: 'souffle_poussiere', note: 'la poussière du sol saute autour du bloc' },
  // (tour 2) accents sur ce qui était muet : la coupe vers le gros plan, puis le pied qui gratte dans le silence de la fin du plan
  { id: 'c3_gros_plan', image: I6.grosPlan - im(sons.whoosh_bond_a.repere_s.arret), son: 'whoosh_bond_a', gain_db: gain('whoosh_bond_a', -8), note: 'coupe vers le gros plan du regard caméra : le « tup » du fichier tombe sur la coupe' },
  { id: 'c3_gratte_fin', image: SHOTS.S06.to - 9, son: 'pieds_patinent', gain_db: gain('pieds_patinent', -3), note: 'le pied gratte encore : la « glissade » du fichier (extrait 0,62-1,15 s) calée ici par le mixage' },
  // ——— S07 : la bascule ———
  { id: 'c3_verrou_traineau', image: SHOTS.S07.from, son: 'tic_verrou', gain_db: gain('tic_verrou', -4), note: 'ellipse : notre bloc est sur son traîneau, le viseur clignote' },
  ...I7.aCoups.flatMap((t, i): Cue[] => [
    { id: `c3_han_${i + 1}`, image: t, son: i % 2 ? 'han_equipe_b' : 'han_equipe_a', gain_db: gain('han_equipe_a', t === I7.rythme ? 0 : t < I7.rythme ? -6 : -6), note: t === I7.rythme ? 'à-coup PILE sur « rythme »' : t < I7.rythme ? 'l’équipe tire dès la coupe (sous la voix)' : 'la cadence continue pendant le panoramique (lointain)' },
    { id: `c3_racle_${i + 1}`, image: t + 1, son: i % 2 ? 'traineau_racle_b' : 'traineau_racle_a', gain_db: gain('traineau_racle_a', t === I7.rythme ? 0 : t < I7.rythme ? -6 : -8), note: 'le traîneau racle et avance d’un cran' },
  ]),
  { id: 'c3_corde', image: I7.rythme - 4, son: 'corde_grince_court', gain_db: gain('corde_grince_court', -3), note: 'la corde se tend juste avant l’à-coup de « rythme »' },
  { id: 'c3_whoosh_pan', image: Math.round((I7.pan + I7.arrivee) / 2) - im(1.3), son: 'whoosh_recul', note: 'le sommet du souffle (1,3 s dans le fichier) tombe au milieu du panoramique entraîné par la lune' },
  { id: 'c3_vent_plateau', image: I7.pan, son: 'vent_sable', note: 'le vent du plateau quand la caméra sort de la fosse (jusqu’à la coupe de S08)' },
  { id: 'c3_etiquette_cote', image: I7.etiquette, son: 'etiquette_choc', gain_db: gain('etiquette_choc', -3), note: '« JUSTE À CÔTÉ » (surtitre « LA CARRIÈRE ») s’abat' },
  { id: 'c3_ding_cote', image: I7.ligneFin, son: 'ding', note: 'le bout de la ligne pointillée touche le pied de la pyramide, sur « côté »' },
];

