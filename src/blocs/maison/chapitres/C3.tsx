import React from 'react';
import { CHAPITRES, Cue, SHOTS, motDe } from '../timing';
import { PlanS10, T10 } from './c3/S10';
import { LAINE_A, LAINE_B, PlanS11, T11 } from './c3/S11';
import { PlanS12, T12, souffles12 } from './c3/S12';

// CHAPITRE C3 — LA CHALEUR ET L'HUMIDITÉ (plans S10, S11, S12 ; phrases L10, L11, L12).
//   S10 : nuit d'hiver, maison ouverte ; cadre serré sur le poêle et Mondo qui grelotte, le feu prend sur « poêle »,
//         Mondo se chauffe (penché, lune tendue, joues roses), lève les yeux sur « chaud » ; coupe à « tiers » − 10 sur le
//         grenier et le toit : les cubes de chaleur traversent le toit, la neige fond sur « file … toit » ;
//   S11 : plan large de la coupe, la laine remplit le grenier de « tapisses » à « laine », la chaleur rebondit dessous,
//         la neige revient et tient sur « neige » ;
//   S12 : jour d'hiver gris, les deux pièces en cadre serré : souffle sur « respirant », douche sur « douchant »,
//         nappe de vapeur sous le plafond jusqu'à « litres ».
// `f` = image GLOBALE. Aucun texte ici : le calque global pose « ≈ 1/3 » (S10) et « 10 L / JOUR » (S12).

export const C3: React.FC<{ f: number }> = ({ f }) => {
  if (f < CHAPITRES.C3.from || f >= CHAPITRES.C3.to) return null;
  if (f < SHOTS.S11.from) return <PlanS10 f={f} />;
  if (f < SHOTS.S12.from) return <PlanS11 f={f} />;
  return <PlanS12 f={f} />;
};

const S10 = SHOTS.S10, S11 = SHOTS.S11, S12 = SHOTS.S12;
const DIX = motDe('L12', '10');

/** Repères sonores du chapitre (images GLOBALES = DÉBUT du fichier ; `son` = un nom de sons.json), triés. */
export const CUES_C3: Cue[] = [
  // ——— S10 : nuit d'hiver, le poêle, la chaleur qui file ———
  { id: 'c3_s10_coupe', image: S10.from - 10, son: 'whoosh_coupe_a', gain_db: -10, note: 'coupe S09 → S10 (arrivée 0,34 s) ; une seule fois si C2 la pose' },
  { id: 'c3_s10_vent', image: S10.from, son: 'vent_hiver', gain_db: -20, note: `boucle jusqu'à ${S12.from} (fondu de 10 images), −24 dB pendant S11 sous la laine` },
  { id: 'c3_s10_allume', image: T10.poele - 3, son: 'poele_allume', gain_db: -6, note: 'fouf (0,15 s) sur le feu qui prend (« poêle »)' },
  { id: 'c3_s10_crepite', image: T10.poele + 6, son: 'poele_crepite', gain_db: -16, note: `boucle jusqu'à ${S12.to} ; −22 dB en S12 (jour)` },
  { id: 'c3_s10_mondo_chaud', image: T10.poele + 8, son: 'mondo_sourit', gain_db: -12, note: 'Mondo se penche vers le feu, joues roses' },
  { id: 'c3_s10_monte', image: T10.monte - 20, son: 'whoosh_chaud_a', gain_db: -8, note: 'sommet (0,65 s) sur « monte »' },
  { id: 'c3_s10_mondo_inquiet', image: T10.chaud + 4, son: 'mondo_ohoh', gain_db: -13, note: 'Mondo lève les yeux, inquiet' },
  { id: 'c3_s10_coupe_toit', image: T10.coupeToit - 13, son: 'whoosh_coupe_b', gain_db: -14, note: 'coupe vers le grenier et le toit (arrivée 0,42 s)' },
  { id: 'c3_s10_tiers', image: motDe('L10', 'tiers'), son: 'pop_etiquette_a', gain_db: -10, note: '« ≈ 1/3 » claque (calque global, debut + 5)' },
  { id: 'c3_s10_toit', image: T10.toit - 37, son: 'whoosh_chaud_b', gain_db: -9, note: 'sommet (1,23 s) sur « toit » : la chaleur passe le toit, la neige fond' },
  // ——— S11 : la laine ———
  { id: 'c3_s11_coupe', image: S11.from - 10, son: 'whoosh_coupe_a', gain_db: -12, note: 'coupe S10 → S11' },
  { id: 'c3_s11_pouf1', image: LAINE_A + 2, son: 'laine_pouf_a', gain_db: -6, note: 'premiers blocs de laine' },
  { id: 'c3_s11_pouf2', image: LAINE_A + 9, son: 'laine_pouf_b', gain_db: -6 },
  { id: 'c3_s11_pouf3', image: LAINE_A + 16, son: 'laine_pouf_c', gain_db: -6 },
  { id: 'c3_s11_pouf4', image: LAINE_A + 22, son: 'laine_pouf_a', gain_db: -4 },
  { id: 'c3_s11_clac', image: LAINE_B, son: 'clac_b', gain_db: -4, note: 'grenier plein : la pièce est posée' },
  { id: 'c3_s11_rebond', image: LAINE_B + 2, son: 'chaleur_rebondit', gain_db: -9, note: 'les cubes de chaleur rebondissent sous la laine' },
  { id: 'c3_s11_neige', image: T11.neige - 2, son: 'laine_pouf_c', gain_db: -12, note: 'la neige revient et tient sur le toit (pouf doux)' },
  // ——— S12 : la vapeur ———
  { id: 'c3_s12_coupe', image: S12.from - 13, son: 'whoosh_coupe_b', gain_db: -12, note: 'coupe S11 → S12 (jour gris)' },
  { id: 'c3_s12_compteur', image: T12.respirant - 4, son: 'pop_etiquette_c', gain_db: -10, note: 'le compteur « 10 L / JOUR » arrive (calque global)' },
  ...souffles12()
    .filter((b) => b - 17 >= S12.from)
    .map((b, i) => ({ id: `c3_s12_souffle${i + 1}`, image: b - 17, son: 'souffle_habitant', gain_db: -9, note: `expiration (0,55 s) sur la bouffée visible à ${b}` })),
  { id: 'c3_s12_casserole', image: T12.respirant, son: 'casserole_fremit', gain_db: -18, note: `boucle jusqu'à ${S12.to}` },
  { id: 'c3_s12_douche', image: T12.douchant - 3, son: 'douche', gain_db: -14, note: `boucle jusqu'à ${S12.to} (fondu 6 images)` },
  { id: 'c3_s12_vapeur', image: T12.douchant + 10, son: 'vapeur_siffle', gain_db: -20, note: `boucle jusqu'à ${S12.to}` },
  { id: 'c3_s12_grimpe', image: DIX - 30, son: 'compteur_grimpe_court', gain_db: -10, note: 'FIN nette sur « 10 »' },
  { id: 'c3_s12_ding', image: motDe('L12', 'litres'), son: 'ding_compteur', gain_db: -9, note: '« 10 L / JOUR » claque' },
].sort((a, b) => a.image - b.image);
