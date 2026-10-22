import React from 'react';
import { AbsoluteFill } from 'remotion';
import sons from '../sons.json';
import { SHOTS } from '../timing';
import type { Cue } from '../timing';
import { ARIZONA_DEPLIE, BATEAU_SORT, ETIQUETTE, FLASHS, PlanS10, TAMPON } from './c5/S10';
import { CLIN, MONDO_ENTRE, NUMERO, PlanS11, RAFALE, RECUL, VAGUE_FIN } from './c5/S11';

// CHAPITRE C5 — « La carte postale et la chute » : plans S10 (L10) et S11 (L11).
//   S10 : depuis un belvédère de la rive est, au couchant : le pont gris de Londres en enfilade sur l'eau turquoise,
//         soleil doré dans l'axe, palmiers, roche rouge. L'acheteur pose devant son pont, ravi, et saute de joie sur
//         « enjambe » ; des touristes le mitraillent (flashs) ; un bateau sort de sous une arche. Tampon « 1971 » puis
//         étiquette « LONDRES → ARIZONA ».
//   S11 : très gros plan sur le bloc n° 3118 du parapet dont le numéro peint réapparaît ; recul lent et large, la vague
//         des numéros gagne tout le pont. Mondo dit la phrase, regarde ses blocs, le pont, puis nous : clin d'œil ; il
//         reste, souriant, jusqu'à la dernière image (la fin de marque s'enchaîne en coupe franche).
// f = image GLOBALE de la vidéo. Coupe franche à SHOTS.S11.from.

export const C5: React.FC<{ f: number }> = ({ f }) => (
  <AbsoluteFill style={{ background: '#3a2430' }}>{f < SHOTS.S11.from ? <PlanS10 f={f} /> : <PlanS11 f={f} />}</AbsoluteFill>
);

const im = (s: number) => Math.round(s * 30);

/** Repères sonores du chapitre (images GLOBALES ; `son` = nom du catalogue sons.json ; l'image marque le DÉBUT du fichier). */
export const CUES_C5: Cue[] = [
  // ——— S10 : la carte postale ———
  { id: 'c5_s10_whoosh', image: SHOTS.S10.from - im(sons.whoosh_coupe_b.repere_s.arrivee), son: 'whoosh_coupe_b', note: 'arrive sur la coupe S09 → S10' },
  { id: 'c5_s10_clapot', image: SHOTS.S10.from, son: 'clapot_tamise', gain_db: sons.clapot_tamise.gain_db_conseille - 3, note: 'l’eau du lac, fond très bas, boucle jusqu’à la fin de S11' },
  { id: 'c5_s10_tampon', image: TAMPON, son: 'tampon_claque', note: 'le tampon « 1971 » claque, sur « Trois ans plus tard »' },
  { id: 'c5_s10_etiquette', image: ETIQUETTE, son: 'toc_court_a', note: '« LONDRES » se pose, sur « Londres »' },
  { id: 'c5_s10_arizona', image: ARIZONA_DEPLIE, son: 'toc_court_c', note: '« → ARIZONA » se déplie, sur « d’Arizona » (temps fort de la musique)' },
  ...FLASHS.map(([image], i): Cue => {
    const son = i % 3 === 0 ? 'declic_appareil_a' : 'declic_appareil_b';
    return { id: `c5_s10_declic_${i + 1}`, image, son, gain_db: sons[son].gain_db_conseille - (i > 3 ? 3 : 0), note: 'un touriste photographie le pont (flash à cette image)' };
  }),
  { id: 'c5_s10_bateau', image: BATEAU_SORT - im(0.6), son: 'bateau_moteur', gain_db: sons.bateau_moteur.gain_db_conseille - 4, note: `le petit bateau sort de sous l’arche à l’image ${BATEAU_SORT} (loin : le garder bas ; « pouët » ${im(sons.bateau_moteur.repere_s.pouet)} images après le début)` },
  // ——— S11 : la chute ———
  { id: 'c5_s11_whoosh', image: SHOTS.S11.from - im(sons.whoosh_coupe_b.repere_s.arrivee), son: 'whoosh_coupe_b', note: 'arrive sur la coupe S10 → S11' },
  { id: 'c5_s11_mondo', image: MONDO_ENTRE - im(sons.mondo_apparait.repere_s.pop), son: 'mondo_apparait', note: 'Mondo surgit par la gauche (le fichier commence avant la coupe : le rogner si besoin)' },
  { id: 'c5_s11_numero', image: NUMERO + 2 - im(sons.bloc_cale.repere_s.clic), son: 'bloc_cale', note: 'le numéro 3118 réapparaît sur le bloc du parapet' },
  { id: 'c5_s11_recul', image: RECUL, son: 'whoosh_recul', gain_db: sons.whoosh_recul.gain_db_conseille - 3, note: 'la caméra recule (souffle bas, sous la voix)' },
  { id: 'c5_s11_rafale', image: RAFALE, son: 'toc_rafale', gain_db: sons.toc_rafale.gain_db_conseille - 5, note: `LEITMOTIV : la vague des numéros gagne le pont ; le dernier toc tombe à l’image ${VAGUE_FIN}, quand tout le pont est numéroté (sous la voix : la garder basse)` },
  { id: 'c5_s11_toc', image: VAGUE_FIN + 6, son: 'toc_c', gain_db: sons.toc_c.gain_db_conseille - 3, note: 'un dernier toc clair après la voix, avant le clin d’œil (à retirer s’il double l’accord final de la musique)' },
  { id: 'c5_s11_clin', image: CLIN, son: 'toc_court_b', gain_db: sons.toc_court_b.gain_db_conseille - 6, note: 'clin d’œil de Mondo (ponctuation discrète)' },
];
