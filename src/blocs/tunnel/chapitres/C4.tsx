import React from 'react';
import { AbsoluteFill } from 'remotion';
import sons from '../sons.json';
import { SHOTS } from '../timing';
import type { Cue } from '../timing';
import { ASSIS, CLAC, CRABE_SON, MAIN, PINCES } from './c4/ile';
import { PlanS09 } from './c4/S09';
import { PlanS10 } from './c4/S10';
import { CASCADE, ETIQ_PARIS, ETIQ_TOKYO, MONDO_ENTRE, PlanS11, TRACE } from './c4/S11';

// CHAPITRE C4 — « L'arrivée et les 42 minutes » : plans S09 (L09), S10 (L10) et S11 (L11).
//   S09 : l'île de nuit. Le voyageur sort du trou de plus en plus lentement, s'immobilise au ras du bord sur « pile à
//         l'arrêt », pose une main sur « attraper », se hisse, s'assied, époussette son casque ; le crabe le salue.
//   S10 : même décor. Le gros chronomètre flotte dans le ciel au-dessus de lui, court et claque sur « 42 » ; la caméra
//         redescend : il regarde sa montre et hausse les épaules.
//   S11 : le globe sur fond d'étoiles : Paris → Tokyo se trace (« PARIS », « TOKYO », « 42 MIN »), puis trois autres
//         tunnels, tous « 42 ». Mondo dit la phrase, se tâte, soulagé, clin d'œil ; il reste jusqu'à la dernière image.
// f = image GLOBALE de la vidéo. Coupes franches à SHOTS.S10.from et SHOTS.S11.from.

export const C4: React.FC<{ f: number }> = ({ f }) => (
  <AbsoluteFill style={{ background: '#0a1536' }}>{f < SHOTS.S10.from ? <PlanS09 f={f} /> : f < SHOTS.S11.from ? <PlanS10 f={f} /> : <PlanS11 f={f} />}</AbsoluteFill>
);

const im = (s: number) => Math.round(s * 30);
const POPS = ['pop_42_a', 'pop_42_b', 'pop_42_c', 'pop_42_d'] as const;

/** Repères sonores du chapitre (images GLOBALES ; `son` = nom du catalogue sons.json ; l'image marque le DÉBUT du fichier). */
export const CUES_C4: Cue[] = [
  // ——— S09 : l'arrivée sur l'île ———
  { id: 'c4_s09_whoosh', image: SHOTS.S09.from - im(sons.whoosh_coupe_a.repere_s.arrivee), son: 'whoosh_coupe_a', gain_db: sons.whoosh_coupe_a.gain_db_conseille - 4, note: 'arrive sur la coupe S08 → S09 (doux : le plan est calme)' },
  { id: 'c4_s09_vagues', image: SHOTS.S09.from, son: 'vagues_nuit', note: `fond de l’île, en boucle jusqu’à la coupe vers S11 (image ${SHOTS.S11.from})` },
  { id: 'c4_s09_grillons', image: SHOTS.S09.from, son: 'grillons_tropicaux', note: `fond de l’île, en boucle jusqu’à la coupe vers S11 (image ${SHOTS.S11.from})` },
  { id: 'c4_s09_main', image: MAIN, son: 'main_attrape', note: 'la main se pose sur le bord, sur « attraper »' },
  { id: 'c4_s09_crabe', image: CRABE_SON, son: 'crabe_clics', note: `le crabe : tic-tic, il trottine vers le voyageur, lève les deux pinces à l’image ${PINCES} (clic-clic final)` },
  { id: 'c4_s09_assis', image: ASSIS, son: 'sable_tombe', gain_db: sons.sable_tombe.gain_db_conseille - 8, note: 'il retombe assis sur le bord, un peu de sable (très bas)' },
  // ——— S10 : le chronomètre ———
  { id: 'c4_s10_chrono', image: CLAC - im(sons.chrono_tictac.repere_s.clac), son: 'chrono_tictac', note: `le « clac » tombe à l’image ${CLAC}, sur « 42 » ; le fichier commence ${SHOTS.S10.from - (CLAC - im(sons.chrono_tictac.repere_s.clac))} images AVANT la coupe S09 → S10 : le garder en prélude très bas ou rogner son début à l’image ${SHOTS.S10.from}` },
  { id: 'c4_s10_crabe', image: CLAC + 3, son: 'crabe_clics', gain_db: -4, note: 'le crabe sursaute au clac et relève les pinces (facultatif)' },
  // ——— S11 : tous les tunnels ———
  { id: 'c4_s11_whoosh', image: SHOTS.S11.from - im(sons.whoosh_coupe_a.repere_s.arrivee), son: 'whoosh_coupe_a', note: 'arrive sur la coupe S10 → S11 ; le globe finit sa rotation' },
  { id: 'c4_s11_mondo', image: MONDO_ENTRE - im(sons.mondo_apparait.repere_s.pop), son: 'mondo_apparait', note: 'Mondo surgit par la droite' },
  { id: 'c4_s11_zip', image: TRACE, son: 'zip_globe', note: 'le tunnel Paris → Tokyo se trace, sur « même » ; « tic » de l’arrivée à Tokyo' },
  { id: 'c4_s11_paris', image: ETIQ_PARIS + 5, son: 'tampon_claque', gain_db: sons.tampon_claque.gain_db_conseille - 6, note: '« PARIS » se pose (bas, sous la voix)' },
  { id: 'c4_s11_tokyo', image: ETIQ_TOKYO + 5, son: 'tampon_claque', gain_db: sons.tampon_claque.gain_db_conseille - 6, note: '« TOKYO » se pose (bas, sous la voix)' },
  ...CASCADE.map((c, k): Cue => ({ id: `c4_s11_pop_${k + 1}`, image: c.pastille + 2, son: POPS[k], note: k === 0 ? '« 42 MIN » surgit sur le tunnel Paris → Tokyo, sur « 42 »' : `pastille « 42 » du tunnel n° ${k + 1} (cascade, la dernière sur « aussi »)` })),
];
