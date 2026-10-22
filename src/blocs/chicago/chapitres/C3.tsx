import React from 'react';
import sons from '../sons.json';
import { CHAPITRES, Cue, SHOTS, motDe } from '../timing';
import { GLISSES, T7, calageDe, essaiDe, PlanS07 } from './c3/S07';
import { COUPE_B, CRANS, FINS, PlanS08 } from './c3/S08';

// CHAPITRE C3 — SOUS LES MURS (plans S07, S08 ; phrases L07, L08). Décor commun : la tranchée au pied d'une façade de
// brique soulevée sur ses vérins (`c3/decor.tsx`), pénombre chaude, lanternes, rais de jour qui passent sous l'immeuble.
//   S07 : ouvriers à genoux qui glissent des vérins sous la poutre, travelling latéral, compteur « 6 000 VÉRINS » ;
//   S08 : le contremaître siffle, la rangée pousse sa barre du même geste sur « tour », l'immeuble monte d'un cran,
//         trois crans de plus en rythme sur « tous en même temps » ; compteur « 600 OUVRIERS ».
// `f` = image GLOBALE de la vidéo.

export const C3: React.FC<{ f: number }> = ({ f }) => {
  if (f < CHAPITRES.C3.from || f >= CHAPITRES.C3.to) return null;
  if (f < SHOTS.S08.from) return <PlanS07 f={f} />;
  return <PlanS08 f={f} />;
};

const im = (s: number) => Math.round(s * 30);
const S7 = SHOTS.S07, S8 = SHOTS.S08;
const CLIQ = ['cliquet_verin_a', 'cliquet_verin_b', 'cliquet_verin_c'] as const;

/** Repères sonores du chapitre (images GLOBALES = DÉBUT du fichier ; `son` = un nom du catalogue sons.json), triés. */
export const CUES_C3: Cue[] = [
  // ——— S07 ———
  { id: 'c3_s07_coupe', image: S7.from - im(sons.whoosh_coupe_b.repere_s.arrivee), son: 'whoosh_coupe_b', gain_db: sons.whoosh_coupe_b.gain_db_conseille, note: 'coupe S06 → S07 (à ne garder qu’une fois si C2 la pose aussi)' },
  { id: 'c3_ambiance', image: S7.from, son: 'ambiance_verins', gain_db: sons.ambiance_verins.gain_db_conseille - 8, note: `boucle très basse sous S07 et S08, fondu de sortie de ${motDe('L08', 'sifflet')} à ${motDe('L08', 'sifflet') + 15}, couper à ${S8.to}` },
  ...GLISSES.map((o, k): Cue => ({
    id: `c3_s07_glisse${k + 1}`,
    image: calageDe(o.t0) - im(sons.verin_glisse.repere_s.tok),
    son: 'verin_glisse',
    gain_db: sons.verin_glisse.gain_db_conseille - [0, 7, 10, 12][k],
    note: `ouvrier à genoux n° ${k + 1} (vérin de façade ${o.i}) : « tok » du calage, cran d'essai à ${essaiDe(o.t0)}`,
  })),
  { id: 'c3_s07_compteur', image: T7.verinsFin - im(sons.compteur_grimpe.duree_s), son: 'compteur_grimpe', gain_db: sons.compteur_grimpe.gain_db_conseille, note: '« 6 000 VÉRINS » : la FIN du son tombe sur le claquement du compteur' },
  { id: 'c3_s07_poutre', image: essaiDe(GLISSES[0].t0) - im(sons.poutre_grince.repere_s.craquements[0]), son: 'poutre_grince', gain_db: sons.poutre_grince.gain_db_conseille - 4, note: 'la poutre prend le poids du vérin du premier plan' },
  // ——— S08 ———
  { id: 'c3_s08_coupe', image: S8.from - im(sons.whoosh_coupe_a.repere_s.arrivee), son: 'whoosh_coupe_a', gain_db: sons.whoosh_coupe_a.gain_db_conseille, note: 'coupe S07 → S08' },
  { id: 'c3_s08_siffle', image: motDe('L08', 'sifflet') - im(sons.sifflet_contremaitre.repere_s.debut), son: 'sifflet_contremaitre', gain_db: sons.sifflet_contremaitre.gain_db_conseille, note: 'le contremaître siffle (joues gonflées)' },
  { id: 'c3_s08_coupe2', image: COUPE_B - im(sons.whoosh_coupe_b.repere_s.arrivee), son: 'whoosh_coupe_b', gain_db: sons.whoosh_coupe_b.gain_db_conseille - 6, note: 'coupe interne : du contremaître à la rangée vue de haut (discret, sous le sifflet)' },
  { id: 'c3_s08_compteur', image: motDe('L08', 'ouvriers') + 2 - im(sons.compteur_grimpe_court.duree_s), son: 'compteur_grimpe_court', gain_db: sons.compteur_grimpe_court.gain_db_conseille, note: '« 600 OUVRIERS » : la FIN du son tombe sur le claquement' },
  { id: 'c3_s08_tension', image: CRANS[CRANS.length - 1] + 3 - im(sons.craquement_monte.repere_s.craque), son: 'craquement_monte', gain_db: sons.craquement_monte.gain_db_conseille - 6, note: 'le bois se tend pendant les crans ; grand craquement sur le dernier cran' },
  { id: 'c3_s08_rafale', image: CRANS[0] - im(sons.cliquets_rafale.repere_s.clac), son: 'cliquets_rafale', gain_db: sons.cliquets_rafale.gain_db_conseille, note: 'sur « tour » : toute la rangée pousse, l’immeuble monte d’un cran' },
  { id: 'c3_s08_poutre', image: FINS[0] - im(sons.poutre_grince.repere_s.craquements[0]), son: 'poutre_grince', gain_db: sons.poutre_grince.gain_db_conseille, note: 'la poutre gémit au tassement du premier cran' },
  ...CRANS.slice(1).map((c, k): Cue => ({ id: `c3_s08_cran${k + 2}`, image: c + 1, son: CLIQ[k % 3], gain_db: 2, note: `cran ${k + 2} en rythme (« tous en même temps »), toute la rangée` })),
].sort((a, b) => a.image - b.image);

