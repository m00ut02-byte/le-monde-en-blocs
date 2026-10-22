import React from 'react';
import sons from '../sons.json';
import { CHAPITRES, Cue, SHOTS } from '../timing';
import { im } from './c3/courbe';
import { PlanChute, T3 } from './c3/Plan';

// CHAPITRE C3 — LA CHUTE À TRAVERS LA TERRE (plans S06, S07, S08 ; phrases L06, L07, L08).
// Une seule traversée continue (c3/courbe.ts : profondeur, vitesse affichée, défilement des parois) :
//   S06 : la chute, les strates défilent de plus en plus vite, « 28 000 KM/H » claque sur « mille » ;
//   S07 : le centre blanc doré, tout est suspendu, « 0 KG », Mondo flotte et rattrape sa lune ; sur « Mais tu fonces »
//         tout repart d'un coup vers le haut ;
//   S08 : la remontée, tête en haut, de plus en plus lente ; le ciel étoilé s'ouvre au bout du conduit.
// `f` = image GLOBALE de la vidéo.

export const C3: React.FC<{ f: number }> = ({ f }) => {
  if (f < CHAPITRES.C3.from || f >= CHAPITRES.C3.to) return null;
  return <PlanChute f={f} />;
};

const S8 = SHOTS.S08;

/** Repères sonores du chapitre (images GLOBALES = DÉBUT du fichier ; `son` = un nom du catalogue sons.json). */
export const CUES_C3: Cue[] = [
  // ——— S06 : la chute ———
  { id: 'c3_s06_vent', image: T3.centre - im(sons.vent_chute_monte.duree_s), son: 'vent_chute_monte', note: `le vent monte pendant toute la chute et s'arrête NET à l'entrée du centre (image ${T3.centre}) : c'est le silence qui fait le plan suivant` },
  { id: 'c3_s06_tics', image: T3.claque - im(sons.tics_roulement.repere_s.fin), son: 'tics_roulement', note: 'le compteur grimpe ; la fin nette du roulement tombe sur le claquement' },
  { id: 'c3_s06_ding', image: T3.claque - im(sons.ding_compteur.repere_s.ding), son: 'ding_compteur', note: '« 28 000 KM/H » claque (panneau jaune, éclats) sur « mille »' },
  // ——— S07 : le centre ———
  { id: 'c3_s07_grondement', image: T3.centre - 24, son: 'noyau_grondement', gain_db: -24, note: `très bas, entre en fondu sous la fin de la chute ; le couper net à la relance (image ${T3.relance})` },
  { id: 'c3_s07_suspendu', image: T3.centre + 6, son: 'centre_suspendu', note: `tout se fige : musique au plus bas de l'image ${T3.centre} à ${T3.relance}` },
  { id: 'c3_s07_mondo', image: T3.mondo - im(sons.mondo_apparait.repere_s.pop), son: 'mondo_apparait', gain_db: -17, note: 'Mondo entre en flottant par la gauche (doux : le moment est suspendu)' },
  { id: 'c3_s07_poids', image: T3.poids + 5 - im(sons.tampon_claque.repere_s.impact), son: 'tampon_claque', gain_db: -14, note: '« 0 KG » jaillit sur « plus rien » (discret)' },
  { id: 'c3_s07_suspendu2', image: T3.poids + 8, son: 'centre_suspendu', note: 'la suspension dure 2,2 s : seconde nappe cristalline, coupée par la relance' },
  { id: 'c3_s07_lune', image: T3.rattrape, son: 'tic_compteur_b', gain_db: -4, note: 'Mondo rattrape sa lune partie à la dérive (petit « tic »)' },
  { id: 'c3_s07_relance', image: T3.relance - im(sons.relance_whoosh.repere_s.impact), son: 'relance_whoosh', note: '« Mais tu fonces » : éclair, secousse, les parois repartent d\'un coup vers le bas (il file vers le haut)' },
  // ——— S08 : la remontée ———
  { id: 'c3_s08_vent', image: S8.to - im(sons.vent_chute_descend.duree_s), son: 'vent_chute_descend', note: `le vent retombe pendant toute la remontée et s'éteint à la coupe vers l'île (image ${S8.to}) ; il enchaîne sur la queue du whoosh de relance` },
  ...[8, 14, 21, 29, 38, 48, 59, 71].map((d, i): Cue => ({ id: `c3_s08_tic${i + 1}`, image: S8.from + d, son: i % 2 ? 'tic_compteur_b' : 'tic_compteur_a', gain_db: -6, note: 'le compteur redescend : tics de plus en plus espacés' })),
  { id: 'c3_s08_ciel', image: T3.ciel + 6, son: 'centre_suspendu', gain_db: -30, note: 'le ciel étoilé s\'ouvre au bout du conduit (facultatif, à peine audible)' },
].sort((a, b) => a.image - b.image);

