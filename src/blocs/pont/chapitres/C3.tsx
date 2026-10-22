import React from 'react';
import { CHAPITRES, Cue, SHOTS } from '../timing';
import sons from '../sons.json';
import { essaisC3, im } from './c3/commun';
import type { EssaiC3 } from './c3/commun';
import { PlanS06, T06 } from './c3/S06';
import { PlanS07, T07, TOCS_S07 } from './c3/S07';

// CHAPITRE C3 — « Le voyage et le remontage » (plans S06 et S07, phrases L06 et L07). Mondo n'y apparaît pas.
//   S06 : trois vignettes d'une seconde : le cargo chargé de blocs numérotés, le globe et son pointillé
//         Londres → Panama → Californie, la file de camions dans le désert (c3/S06.tsx) ;
//   S07 : Arizona, plein soleil : l'acheteur tient le plan à l'envers puis le retourne pendant que le pont se
//         remonte ; l'ouvrier cherche, porte et cale le bloc n° 7 : clic (c3/S07.tsx).
// `f` = image GLOBALE. Aucun numéro d'image en dur : chaque plan cale ses instants sur les mots (motDe) et les
// exporte (T06, T07) pour les repères sonores.

const Plan: React.FC<{ f: number; essai?: EssaiC3 }> = ({ f, essai }) => {
  if (f < CHAPITRES.C3.from || f >= CHAPITRES.C3.to) return null;
  return f < SHOTS.S07.from ? <PlanS06 f={f} essai={essai} /> : <PlanS07 f={f} essai={essai} />;
};

export const C3: React.FC<{ f: number }> = ({ f }) => {
  // mode essai (réglage des cadrages, voir c3/commun.tsx) : jamais actif dans la vidéo finale
  const essais = essaisC3();
  if (essais) {
    const e = essais[Math.min(essais.length - 1, Math.max(0, f - CHAPITRES.C3.from))];
    return <Plan f={e.f} essai={e} />;
  }
  return <Plan f={f} />;
};

/** Gain ABSOLU d'un repère : le gain conseillé du catalogue plus un écart en dB (négatif = plus discret). */
const gain = (son: string, ecart: number): number => {
  const conseille = (sons as unknown as Record<string, { gain_db_conseille?: number }>)[son]?.gain_db_conseille ?? 0;
  return Math.round((conseille + ecart) * 10) / 10;
};
const TOC = ['toc_a', 'toc_b', 'toc_c'];

/** Repères sonores du chapitre (images GLOBALES ; `son` = un nom du catalogue sons.json ; l'image marque le DÉBUT du fichier). */
export const CUES_C3: Cue[] = [
  // ——— S06 a : le cargo ———
  { id: 'c3_coupe_s06', image: SHOTS.S06.from - im(sons.whoosh_coupe_a.repere_s.arrivee), son: 'whoosh_coupe_a', note: 'coupe S05 → S06 : le « tup » tombe sur la coupe' },
  { id: 'c3_vagues', image: T06.cargo, son: 'vagues_mer', note: 'fond d’océan, en boucle ; à baisser de 6 dB sur le globe et à couper net à la coupe vers les camions (image ' + T06.camions + ')' },
  { id: 'c3_corne', image: T06.cargo + 1, son: 'corne_cargo', gain_db: gain('corne_cargo', -2), note: 'la corne du cargo dès l’ouverture de la vignette (pleine 0,25 s plus tard, avant « Un cargo ») ; à fondre sur 10 images à partir de l’image ' + T06.camions },
  // ——— S06 b : le globe ———
  { id: 'c3_coupe_globe', image: T06.globe - im(sons.whoosh_coupe_a.repere_s.arrivee), son: 'whoosh_coupe_a', gain_db: gain('whoosh_coupe_a', -3), note: 'coupe cargo → globe' },
  { id: 'c3_londres', image: T06.londres, son: 'tic_compteur_a', gain_db: gain('tic_compteur_a', -2), note: 'l’étiquette « LONDRES » jaillit' },
  { id: 'c3_panama', image: T06.panama, son: 'tic_compteur_b', gain_db: gain('tic_compteur_b', -1), note: 'le pointillé atteint Panama, l’étiquette jaillit (sur « Panama »)' },
  { id: 'c3_californie', image: T06.californie, son: 'tic_compteur_a', gain_db: gain('tic_compteur_a', -2), note: 'le pointillé atteint la Californie, l’étiquette jaillit' },
  // ——— S06 c : les camions ———
  { id: 'c3_coupe_camions', image: T06.camions - im(sons.whoosh_coupe_b.repere_s.arrivee), son: 'whoosh_coupe_b', gain_db: gain('whoosh_coupe_b', -3), note: 'coupe globe → camions' },
  { id: 'c3_vent', image: T06.camions, son: 'vent_desert', note: 'fond de désert, en boucle jusqu’à la fin du chapitre (et au-delà : S08, S09)' },
  { id: 'c3_convoi', image: T06.camions, son: 'camions_convoi', note: 'la file de camions passe ; à fondre sur 12 images à partir de la coupe vers S07 (image ' + SHOTS.S07.from + ')' },
  // ——— S07 A : le plan à l'envers, le pont se remonte ———
  { id: 'c3_coupe_s07', image: SHOTS.S07.from - im(sons.whoosh_coupe_b.repere_s.arrivee), son: 'whoosh_coupe_b', note: 'coupe S06 → S07 (l’Arizona)' },
  { id: 'c3_grillons', image: T07.debut, son: 'grillon_desert', gain_db: gain('grillon_desert', -3), note: 'grillons, en boucle jusqu’à la fin du chapitre' },
  ...TOCS_S07.map((t, k) => ({ id: `c3_toc_${k + 1}`, image: t, son: TOC[k % 3], gain_db: gain(TOC[k % 3], k % 2 ? -7 : -5), note: 'un bloc se pose sur le pont (le remontage, en rythme)' })),
  { id: 'c3_plan_retourne', image: T07.retourne - im(sons.whoosh_coupe_a.repere_s.arrivee) + 6, son: 'whoosh_coupe_a', gain_db: gain('whoosh_coupe_a', -6), note: 'l’acheteur retourne le plan d’un coup (froissement d’air court, discret)' },
  { id: 'c3_plan_ah', image: T07.ah, son: 'tic_compteur_a', gain_db: gain('tic_compteur_a', -1), note: '« ah ! » : petit bond de l’acheteur' },
  // ——— S07 B : le bloc n° 7 ———
  { id: 'c3_coupe_bloc7', image: T07.coupe - im(sons.whoosh_coupe_a.repere_s.arrivee), son: 'whoosh_coupe_a', gain_db: gain('whoosh_coupe_a', -4), note: 'coupe vers le pied de la pile' },
  { id: 'c3_bloc7_vu', image: T07.vu, son: 'tic_compteur_b', gain_db: gain('tic_compteur_b', 0), note: 'il voit le bloc n° 7 à ses pieds : le « 7 » s’allume' },
  { id: 'c3_bloc7_souleve', image: T07.souleve - im(sons.bloc_retire_a.repere_s.decolle), son: 'bloc_retire_a', gain_db: gain('bloc_retire_a', -2), note: 'il arrache le bloc du sol (le « tok » du décollement tombe quand le bloc quitte le sable)' },
  { id: 'c3_coupe_contrechamp', image: T07.contrechamp - im(sons.whoosh_coupe_b.repere_s.arrivee), son: 'whoosh_coupe_b', gain_db: gain('whoosh_coupe_b', -6), note: 'contrechamp : il a fait demi-tour, le bloc dans les bras (coupe discrète)' },
  { id: 'c3_bloc7_pose', image: T07.pose, son: 'toc_court_b', note: 'il pose le bloc devant son logement' },
  { id: 'c3_bloc7_cale', image: T07.clic - im(sons.bloc_cale.repere_s.clic), son: 'bloc_cale', gain_db: gain('bloc_cale', 3), note: 'LE CLIC : le bloc n° 7 se cale (sur l’étincelle de la musique, « géant » + 0,35 s) ; secousse de caméra, poussière' },
  { id: 'c3_pont_fini', image: T07.fin, son: 'toc_lourd', gain_db: gain('toc_lourd', -6), note: 'le dernier bloc du pont se pose, juste avant la coupe vers S08 (discret, sous le clic)' },
].sort((a, b) => a.image - b.image);
