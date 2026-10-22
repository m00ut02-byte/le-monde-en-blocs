import React from 'react';
import sons from '../sons.json';
import { CHAPITRES, Cue, SHOTS } from '../timing';
import { CLAC, COUPE_B, DEPART, PlanS08, T8 } from './c3/S08';
import { CLAQUES_S09, COUPE_ENTREE, COUPE_MUSEE, PlanS09 } from './c3/S09';
import { PlanS10, T10 } from './c3/S10';

// CHAPITRE C3 — LES FAUX FRÈRES, 60 ANS DE FOIRES, LE MANNEQUIN (plans S08, S09, S10 ; phrases L08, L09, L10).
// Le milieu de la vidéo, le plus rythmé : coupes et claques calées sur les mots, orgue de foire dessous.
//   S08 : pleurs exagérés, coup d'œil sur « frères » ; coupe ; tape dans la main sur « l'emportent », la charrette part ;
//   S09 : tente « LE BANDIT » / « MUSÉE DU CRIME » / entrée du « TRAIN FANTÔME », tampons 1916 → 1976 ;
//   S10 : le pinceau géant le repeint en orange fluo en trois couches, « MANNEQUIN » claque sur « vrai », Mondo gêné.
// `f` = image GLOBALE de la vidéo.

export const C3: React.FC<{ f: number }> = ({ f }) => {
  if (f < CHAPITRES.C3.from || f >= CHAPITRES.C3.to) return null;
  if (f < SHOTS.S09.from) return <PlanS08 f={f} />;
  if (f < SHOTS.S10.from) return <PlanS09 f={f} />;
  return <PlanS10 f={f} />;
};

const im = (s: number) => Math.round(s * 30);
const S8 = SHOTS.S08, S9 = SHOTS.S09, S10 = SHOTS.S10;

/** Repères sonores du chapitre (images GLOBALES = DÉBUT du fichier ; `son` = un nom du catalogue sons.json), triés. */
export const CUES_C3: Cue[] = [
  // ——— S08 ———
  { id: 'c3_s08_pose', image: T8.rend + 6, son: 'cercueil_pose', gain_db: -16, note: 'le croque-mort pose la main sur le cercueil (petit toc de bois)' },
  { id: 'c3_s08_coupe', image: COUPE_B - im(sons.whoosh_coupe_b.repere_s.arrivee), son: 'whoosh_coupe_b', gain_db: -16, note: 'coupe vers la charrette (discret)' },
  { id: 'c3_s08_tape', image: CLAC - im(sons.tape_main.repere_s.clac), son: 'tape_main', note: 'tape dans la main sur « l\'emportent »' },
  { id: 'c3_s08_charrette', image: DEPART, son: 'charrette_roule', note: `la charrette part ; couper en fondu à la fin de S08 (image ${S8.to})` },
  // ——— S09 ———
  { id: 'c3_s09_coupe1', image: S9.from - im(sons.whoosh_coupe_a.repere_s.arrivee), son: 'whoosh_coupe_a', note: 'coupe vers la tente' },
  { id: 'c3_s09_foule', image: S9.from, son: 'foule_foraine', note: `foule de la fête foraine, couper à ${COUPE_MUSEE}` },
  { id: 'c3_s09_coupe2', image: COUPE_MUSEE - im(sons.whoosh_coupe_b.repere_s.arrivee), son: 'whoosh_coupe_b', note: 'coupe vers le musée du crime' },
  { id: 'c3_s09_coupe3', image: COUPE_ENTREE - im(sons.whoosh_coupe_a.repere_s.arrivee), son: 'whoosh_coupe_a', note: 'coupe vers l\'entrée du train fantôme' },
  { id: 'c3_s09_neon', image: COUPE_ENTREE - im(sons.neon_gresille.repere_s.allume) + 2, son: 'neon_gresille', gain_db: -12, note: 'l\'enseigne « TRAIN FANTÔME » grésille' },
  { id: 'c3_s09_wagonnet', image: COUPE_ENTREE + 8, son: 'grincement_wagonnet', gain_db: -10, note: 'grincement de rails sous l\'entrée' },
  ...CLAQUES_S09.map((a, i): Cue => ({ id: `c3_s09_tampon${i + 1}`, image: a - im(sons.tampon_claque.repere_s.impact), son: 'tampon_claque', note: `tampon ${['1916', '1933', '1967', '1976'][i]}` })),
  // ——— S10 ———
  { id: 'c3_s10_coupe', image: S10.from - im(sons.whoosh_coupe_a.repere_s.arrivee), son: 'whoosh_coupe_a', note: 'coupe vers l\'atelier' },
  { id: 'c3_s10_mondo', image: T10.mondo - im(sons.mondo_apparait.repere_s.pop), son: 'mondo_apparait', gain_db: -16, note: 'Mondo glisse dans le cadre (doux)' },
  { id: 'c3_s10_pinceau', image: T10.couches[0] - im(sons.pinceau_geant.repere_s.debut), son: 'pinceau_geant', note: '1re couche (tête et buste)' },
  { id: 'c3_s10_pinceau2', image: T10.couches[1] - im(sons.pinceau_un.repere_s.coup), son: 'pinceau_un', note: '2e couche' },
  { id: 'c3_s10_pinceau3', image: T10.couches[2] - im(sons.pinceau_un.repere_s.coup), son: 'pinceau_un', note: '3e couche (jambes)' },
  { id: 'c3_s10_etiquette', image: T10.vrai - im(sons.tampon_mannequin.repere_s.impact), son: 'tampon_mannequin', note: '« MANNEQUIN » claque sur « vrai »' },
].sort((a, b) => a.image - b.image);

