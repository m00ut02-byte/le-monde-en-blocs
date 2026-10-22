import React from 'react';
import { AbsoluteFill } from 'remotion';
import sons from '../sons.json';
import { FIN_MARQUE, SHOTS } from '../timing';
import type { Cue } from '../timing';
import { PlanS11, S11_ECLAT, S11_GROS, S11_SAISIT } from './c4/S11';
import { PlanS12, S12_BETON, S12_DESCENTE, S12_TAMPON, S12_TRUELLE } from './c4/S12';
import { PlanS13, S13_REVEAL } from './c4/S13';

// CHAPITRE C4 — la chute : S11 (L11, la pièce de 1924 chez le légiste), S12 (L12, 1977, l'enterrement sous le béton),
// S13 (L13, She Freak au cinéma ; Mondo moment 3, reste pour la fin de marque). f = image GLOBALE ; coupes franches.

export const C4: React.FC<{ f: number }> = ({ f }) => (
  <AbsoluteFill style={{ background: '#0a0a0c' }}>{f < SHOTS.S12.from ? <PlanS11 f={f} /> : f < SHOTS.S13.from ? <PlanS12 f={f} /> : <PlanS13 f={f} />}</AbsoluteFill>
);

const im = (s: number) => Math.round(s * 30);

/** Repères sonores du chapitre (images GLOBALES ; `son` = nom du catalogue sons.json ; l'image marque le DÉBUT du fichier). */
export const CUES_C4: Cue[] = [
  // ——— S11 : le légiste ———
  { id: 'c4_s11_whoosh', image: SHOTS.S11.from - im(sons.whoosh_coupe_a.repere_s.arrivee), son: 'whoosh_coupe_a', gain_db: sons.whoosh_coupe_a.gain_db_conseille - 4, note: 'coupe S10 → S11 (à ne garder qu’une fois si C3 la pose aussi)' },
  { id: 'c4_s11_pince', image: S11_SAISIT, son: 'pince_metal', note: 'la pince saisit la pièce dans la bouche' },
  { id: 'c4_s11_piece', image: S11_GROS + 2, son: 'tintement_piece', gain_db: sons.tintement_piece.gain_db_conseille - 5, note: 'gros plan de la pièce (bas) ; l’éclat brille sur « 1924 »' },
  { id: 'c4_s11_eclat', image: S11_ECLAT - 1, son: 'tintement_piece', gain_db: sons.tintement_piece.gain_db_conseille - 9, note: 'petit éclat sur « 1924 » (très bas)' },
  // ——— S12 : le cimetière ———
  { id: 'c4_s12_whoosh', image: SHOTS.S12.from - im(sons.whoosh_coupe_a.repere_s.arrivee), son: 'whoosh_coupe_a', gain_db: sons.whoosh_coupe_a.gain_db_conseille - 4, note: 'coupe S11 → S12' },
  { id: 'c4_s12_tampon', image: S12_TAMPON + 5, son: 'tampon_claque', note: 'le tampon « 1977 » claque' },
  { id: 'c4_s12_betonniere', image: S12_DESCENTE[0], son: 'betonniere', note: `en boucle, monte doucement, jusqu’à la coupe vers S13 (image ${SHOTS.S13.from})` },
  { id: 'c4_s12_cercueil', image: S12_DESCENTE[1], son: 'cercueil_pose', note: 'le cercueil touche le fond de la fosse' },
  { id: 'c4_s12_beton', image: S12_BETON[0] - im(sons.beton_coule.repere_s.debut), son: 'beton_coule', note: 'la goulotte déverse, sur « béton »' },
  { id: 'c4_s12_truelle', image: S12_TRUELLE[1] + 2 - im(sons.truelle.repere_s.tape), son: 'truelle', note: 'trois passages de truelle, la tape finale à la fin du lissage (« jamais »)' },
  // ——— S13 : le cinéma ———
  { id: 'c4_s13_whoosh', image: SHOTS.S13.from - im(sons.whoosh_coupe_a.repere_s.arrivee), son: 'whoosh_coupe_a', gain_db: sons.whoosh_coupe_a.gain_db_conseille - 4, note: 'coupe S12 → S13' },
  { id: 'c4_s13_projecteur', image: SHOTS.S13.from, son: 'projecteur_cinema', note: `en boucle jusqu’à la fin de marque (image ${FIN_MARQUE.from})` },
  { id: 'c4_s13_mondo', image: SHOTS.S13.from + 16 - im(sons.mondo_apparait.repere_s.pop), son: 'mondo_apparait', gain_db: -4, note: 'Mondo glisse dans le cadre (haut à droite)' },
  { id: 'c4_s13_frisson', image: S13_REVEAL + 2, son: 'frisson_foule', note: 'l’affiche « SHE FREAK » s’allume, les spectateurs sursautent' },
  { id: 'c4_coupe', image: FIN_MARQUE.from, son: '_coupe_musique' },
];
