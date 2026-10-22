import React from 'react';
import { AbsoluteFill } from 'remotion';
import { SHOTS } from '../timing';
import type { Cue } from '../timing';
import sons from '../sons.json';
import {
  CABANE_IMPACT, CHASSE, CLAPET, CREUSES, CUVETTE_IMPACT, FLOTTEUR, FORT, GRELOTTE, HIVER, ODEURS, PORTE_CLAQUE, PlanS01, PlanS02,
  PlanS03, PlanS04, ROBINET, TROU_DEBUT, TUYAU, TUYAU_FIN,
} from './c1/plans';
import { im } from './c1/outils';

// Chapitre C1 de la vidéo 15 (les toilettes) : S01 (jardin en 3/4, le trou se creuse sur « creuses », la cabane
// tombe et se pose juste avant « toilettes »), S02 (odeurs et mouches sur « fort », bascule en hiver sur « hiver »,
// Mondo dans la neige se pince le nez avec sa lune et grelotte, la porte grince et claque sur « sortir »), S03 (maison
// ouverte : la cuvette s'écrase sur « cuvette », les tuyaux se tracent, puis la caméra suit le tuyau enterré qui file
// sous le jardin sur « tuyau » jusqu'au trou), S04 (gros plan du réservoir : chasse sur « eau », clapet qui claque sur
// « réservoir », le flotteur remonte et coupe sur « flotteur »).
// f = image GLOBALE. Aucun numéro d'image en dur : tout suit SHOTS / motDe.

export const C1: React.FC<{ f: number }> = ({ f }) => {
  let plan: React.ReactNode;
  if (f < SHOTS.S02.from) plan = <PlanS01 f={f} />;
  else if (f < SHOTS.S03.from) plan = <PlanS02 f={f} />;
  else if (f < SHOTS.S04.from) plan = <PlanS03 f={f} />;
  else plan = <PlanS04 f={f} />;
  return <AbsoluteFill style={{ background: '#000' }}>{plan}</AbsoluteFill>;
};

// ——— repères sonores (bruitages et ambiances ; la musique est calée sur les mots) ———
const s = sons as unknown as Record<string, { repere_s?: Record<string, number | number[]> }>;
const rep = (id: string, k: string) => {
  const v = s[id]?.repere_s?.[k];
  return im(typeof v === 'number' ? v : Array.isArray(v) ? v[0] : 0);
};
const S2 = SHOTS.S02, S3 = SHOTS.S03, S4 = SHOTS.S04;

export const CUES_C1: Cue[] = [
  // S01
  { id: 'c1_oiseaux', image: 0, son: 'oiseaux_printemps', gain_db: -21, note: `boucle sous S01-S02, fondu sur la bascule en hiver (image ${HIVER + 6})` },
  { id: 's01_trou', image: TROU_DEBUT, son: 'trou_creuse', note: '« creuses » : le trou se creuse, mottes' },
  { id: 's01_pelletees', image: CREUSES + 2, son: 'terre_pelletees', gain_db: -6, note: 'mottes qui volent' },
  { id: 's01_cabane', image: CABANE_IMPACT - rep('cabane_pose', 'thud'), son: 'cabane_pose', note: 'la cabane tombe, thud au contact (juste avant « toilettes »)' },
  { id: 's01_clac', image: CABANE_IMPACT, son: 'clac_a', note: 'la cabane est posée' },
  // S02
  { id: 's02_mondo', image: S2.from + 3 - rep('mondo_apparait', 'pop'), son: 'mondo_apparait', note: 'Mondo atterrit devant la cabane' },
  { id: 's02_mouches', image: ODEURS - 2, son: 'mouches', gain_db: -20, note: `boucle discrète, fondu jusqu'à l'image ${HIVER + 26} (le froid les chasse)` },
  { id: 's02_volutes', image: ODEURS + 3 - rep('volutes_montent', 'sommet'), son: 'volutes_montent', note: '« fort » : volutes vertes autour de la cabane' },
  { id: 's02_ohoh', image: FORT, son: 'mondo_ohoh', gain_db: -6, note: 'Mondo sursaute et se pince le nez' },
  { id: 's02_bascule', image: HIVER + 6 - rep('bascule_hiver', 'sommet'), son: 'bascule_hiver', note: '« hiver » : la neige s’installe' },
  { id: 's02_vent', image: HIVER, son: 'vent_hiver', gain_db: -18, note: `boucle jusqu'à la coupe (image ${S3.from})` },
  { id: 's02_grelotte', image: GRELOTTE, son: 'mondo_grelotte', note: 'Mondo grelotte' },
  { id: 's02_porte', image: PORTE_CLAQUE - rep('cabane_porte_grince', 'claque'), son: 'cabane_porte_grince', note: 'la porte s’entrouvre sur « personne », claque sur « sortir »' },
  // S03
  { id: 's03_coupe', image: S3.from - rep('whoosh_coupe_b', 'arrivee'), son: 'whoosh_coupe_b', note: 'coupe S02 → S03 (retour au printemps, maison ouverte)' },
  { id: 's03_oiseaux', image: S3.from, son: 'oiseaux_printemps', gain_db: -24, note: `boucle sous S03, jusqu'à l'image ${S4.from}` },
  { id: 's03_cuvette', image: CUVETTE_IMPACT - rep('cuvette_pose', 'clac'), son: 'cuvette_pose', note: '« cuvette » : le WC s’écrase en rebond' },
  { id: 's03_clac', image: CUVETTE_IMPACT + 1, son: 'clac_b', note: 'la cuvette est posée' },
  { id: 's03_recul', image: TUYAU + 14 - rep('whoosh_recul', 'sommet'), son: 'whoosh_recul', note: 'la caméra suit le tuyau sous le jardin' },
  { id: 's03_tuyau', image: TUYAU_FIN - rep('tuyau_enterre_pose', 'tonk'), son: 'tuyau_enterre_pose', note: '« tuyau » : il glisse sous le jardin, tonk quand il touche le trou' },
  { id: 's03_clac_tuyau', image: TUYAU_FIN, son: 'clac_c', note: 'le tuyau est raccordé au trou' },
  // S04
  { id: 's04_coupe', image: S4.from - rep('whoosh_coupe_a', 'arrivee'), son: 'whoosh_coupe_a', note: 'coupe sur le gros plan du réservoir' },
  { id: 's04_chasse', image: CHASSE - rep('chasse_eau', 'levier'), son: 'chasse_eau', note: '« eau » : la chasse part' },
  { id: 's04_plic_bas', image: ROBINET, son: 'plic_flotteur_a', note: 'le flotteur descend et ouvre le robinet' },
  {
    id: 's04_remplit', image: ROBINET - rep('reservoir_remplit', 'ouvre'), son: 'reservoir_remplit',
    note: `le robinet s'ouvre ; le fichier coupe à 5,0 s mais à l'image le robinet se ferme dès l'image ${FLOTTEUR} : couper le son à ${FLOTTEUR} (fondu 3 images)`,
  },
  { id: 's04_clapet', image: CLAPET, son: 'clac_a', note: '« réservoir » : le clapet se referme, le réservoir se remplit' },
  { id: 's04_plic_haut', image: FLOTTEUR, son: 'plic_flotteur_b', note: '« flotteur » : il remonte et coupe l’eau' },
].sort((a, b) => a.image - b.image);

/** pour la planche de contrôle : instants clés du chapitre */
export const INSTANTS_C1 = {
  creuses: CREUSES, cabane: CABANE_IMPACT, fort: FORT, hiver: HIVER, porte: PORTE_CLAQUE, cuvette: CUVETTE_IMPACT, tuyau: TUYAU,
  tuyauFin: TUYAU_FIN, chasse: CHASSE, robinet: ROBINET, clapet: CLAPET, flotteur: FLOTTEUR,
};
