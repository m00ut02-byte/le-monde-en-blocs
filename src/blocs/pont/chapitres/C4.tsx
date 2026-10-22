import React from 'react';
import sons from '../sons.json';
import { CHAPITRES, Cue, SHOTS } from '../timing';
import { im } from './c4/commun';
import { PlanS08, T08 } from './c4/S08';
import { PlanS09, T09 } from './c4/S09';

// CHAPITRE C4 — PAS D'EAU (plans S08, S09 ; phrases L08, L09) : le gag puis « le moment à revoir ».
//   S08 : le pont fini, superbe… posé sur du sable sec. L'acheteur cherche l'eau par-dessus le parapet, la caméra
//         s'arrache en plan large, puis l'arche, le saguaro, le lézard, « 0 GOUTTE » ; Mondo guide, dépité (c4/S08.tsx) ;
//   S09 : les pelleteuses creusent le canal sous les arches, la vanne s'ouvre, la vague bleue file sous le pont,
//         l'acheteur saute de joie, un bateau passe (c4/S09.tsx).
// Décor : `Arizona` + le vrai `Pont` entier (c4/commun.tsx). `f` = image GLOBALE de la vidéo.

export const C4: React.FC<{ f: number }> = ({ f }) => {
  if (f < CHAPITRES.C4.from || f >= CHAPITRES.C4.to) return null;
  return f < SHOTS.S09.from ? <PlanS08 f={f} /> : <PlanS09 f={f} />;
};

const S8 = SHOTS.S08, S9 = SHOTS.S09;

/** Repères sonores du chapitre (images GLOBALES = DÉBUT du fichier ; `son` = un nom du catalogue sons.json). */
export const CUES_C4: Cue[] = [
  // ——— S08 : le gag ———
  { id: 'c4_s08_vent', image: S8.from, son: 'vent_desert', note: `fond de S08 et du début de S09 (boucle) ; le baisser sous la vague à partir de l'image ${T09.pont - 20}` },
  { id: 'c4_s08_grillon', image: S8.from, son: 'grillon_desert', gain_db: -12, note: `le « silence » du désert : grillons bien présents pendant tout S08, à couper net à la coupe de S09 (image ${S9.from})` },
  { id: 'c4_s08_mondo', image: T08.mondo - im(sons.mondo_apparait.repere_s.pop), son: 'mondo_apparait', note: 'Mondo entre par la gauche (pop à son arrivée)' },
  { id: 'c4_s08_recul', image: T08.large - im(sons.whoosh_recul.repere_s.sommet), son: 'whoosh_recul', gain_db: -17, note: `la caméra s'arrache du parapet (image ${T08.recul}) ; le sommet du souffle tombe quand le plan large est en place, sur « plein »` },
  { id: 'c4_s08_pont_pose', image: T08.large, son: 'toc_lourd', gain_db: -9, note: 'le plan large se cale : le pont, lourd, posé sur le sable sec (discret, sous la voix)' },
  { id: 'c4_s08_goutte', image: T08.goutte - im(sons.tampon_claque.repere_s.impact), son: 'tampon_claque', note: '« 0 GOUTTE » se plaque sur le mot « goutte »' },
  { id: 'c4_s08_gratte', image: T08.gratte, son: 'boing_effort', gain_db: -18, note: 'il se gratte le chapeau, perplexe (très bas : le wah-wah de la musique porte le gag)' },
  // ——— S09 : on creuse, l'eau arrive ———
  { id: 'c4_s09_pelleteuse', image: T09.racleA - im(sons.pelleteuse_creuse.repere_s.racle[0]), son: 'pelleteuse_creuse', note: `le fichier commence à la coupe de S09 ; son premier raclage (0,8 s) tombe sur le premier coup de godet de la pelleteuse du fond (image ${T09.racleA}) ; fondre à partir de l'image ${T09.vanne0}` },
  ...T09.deverseA.map((t, i): Cue => ({ id: `c4_s09_sable_a${i + 1}`, image: t, son: 'sable_tombe', gain_db: -13, note: 'la pelleteuse du fond vide son godet' })),
  ...T09.deverseB.map((t, i): Cue => ({ id: `c4_s09_sable_b${i + 1}`, image: t, son: 'sable_tombe', gain_db: -11, note: 'la pelleteuse du premier plan vide son godet' })),
  { id: 'c4_s09_vanne', image: T09.butee - im(sons.vanne_ouvre.repere_s.clong), son: 'vanne_ouvre', note: `la vanne se lève au loin (à partir de l'image ${T09.vanne0}) ; le « clong » tombe quand les vantaux butent en haut` },
  { id: 'c4_s09_vague', image: T09.pont - im(sons.grande_vague_eau.repere_s.sommet), son: 'grande_vague_eau', note: `la crête (3,4 s) tombe quand le front passe sous le pont (image ${T09.pont}, « pont », grand accord de la musique) ; le fichier commence ${S9.from - (T09.pont - im(sons.grande_vague_eau.repere_s.sommet))} images AVANT la coupe de S09 : ne le faire entrer en fondu qu'à l'ouverture de la vanne (image ${T09.vanne0})` },
  { id: 'c4_s09_eau_monte', image: T09.frontCam, son: 'eau_monte', note: 'la vague est passée, le canal se remplit (se prolonge sous le début de S10)' },
  { id: 'c4_s09_bateau', image: T09.bateau - 4, son: 'bateau_moteur', gain_db: -12, note: `le petit bateau sort de sous l'arche dans le sillage de la vague ; le « pouët » (2,5 s) tombe après la coupe de S10 : couper le fichier à l'image ${S9.to} si C5 ne montre pas de bateau` },
].sort((a, b) => a.image - b.image);
