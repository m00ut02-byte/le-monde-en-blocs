import React from 'react';
import { AbsoluteFill } from 'remotion';
import sons from '../sons.json';
import { FIN_MARQUE, SHOTS } from '../timing';
import type { Cue } from '../timing';
import { CHASSE } from '../../persos/PoissonGlobe';
import { PlanS14, PlanS15, PlanS16, T_CHASSE, T_DEPART, T_ECLOSION, T_EFFACE, T_FUITE, T_MONDO, T_ZERO, T_ZERO2 } from './c5/Plans';

// CHAPITRE C5 — S14 (L14 : il garde les œufs, chasse un crabe, éclosion), S15 (L15 : il s'en va, la mer efface le
// cercle, vue de dessus en accéléré), S16 (L16 : sable lisse, il revient, nous fixe, premier coup de nageoire d'un
// nouveau cercle ; Mondo moment 4 jusqu'à la fin de marque). f = image GLOBALE ; coupes franches aux bornes de SHOTS.

export const C5: React.FC<{ f: number }> = ({ f }) => (
  <AbsoluteFill style={{ background: '#1d4a5a' }}>
    {f < SHOTS.S15.from ? <PlanS14 f={f} /> : f < SHOTS.S16.from ? <PlanS15 f={f} /> : <PlanS16 f={f} />}
  </AbsoluteFill>
);

const im = (s: number) => Math.round(s * 30);
const g = (id: keyof typeof sons, d = 0) => ((sons[id] as { gain_db_conseille?: number }).gain_db_conseille ?? 0) + d;

/** Repères sonores du chapitre (images GLOBALES ; `son` = id de sons.json ; l'image marque le DÉBUT du fichier). */
export const CUES_C5: Cue[] = [
  // ——— S14 ———
  { id: 'c5_s14_crabe', image: T_FUITE - im(1.05), son: 'crabe_pinces', gain_db: g('crabe_pinces', -2), note: 'cliquetis pendant qu’il approche, trottinement quand il détale' },
  { id: 'c5_s14_ouste', image: T_CHASSE + CHASSE.elan, son: 'sable_coup', gain_db: g('sable_coup', -3), note: 'le mâle fonce sur le crabe (« ouste »)' },
  { id: 'c5_s14_eclosion', image: T_ECLOSION - im(0.3), son: 'eclosion', gain_db: g('eclosion'), note: 'les œufs éclosent, les larves montent' },
  // ——— S15 ———
  { id: 'c5_s15_depart', image: T_DEPART, son: 'gerbe_grains', gain_db: g('gerbe_grains', -8), note: 'il décolle du sable et s’en va' },
  { id: 'c5_s15_efface', image: T_EFFACE, son: 'efface_sable', gain_db: g('efface_sable'), note: 'début de l’accéléré : le courant efface le cercle' },
  { id: 'c5_s15_eclats1', image: T_EFFACE + 30, son: 'coquillage_pose_a', gain_db: g('coquillage_pose_a', -10), note: 'les éclats roulent' },
  { id: 'c5_s15_eclats2', image: T_EFFACE + 36, son: 'coquillage_pose_c', gain_db: g('coquillage_pose_c', -12), note: 'les éclats roulent' },
  // ——— S16 ———
  { id: 'c5_s16_mondo', image: T_MONDO - im(sons.mondo_apparait.repere_s.pop), son: 'mondo_apparait', gain_db: g('mondo_apparait', -3), note: 'Mondo surgit en haut à droite (moment 4)' },
  { id: 'c5_s16_fwip', image: T_ZERO, son: 'fwip_nageoire', gain_db: g('fwip_nageoire'), note: 'premier coup de nageoire sur « zéro »' },
  { id: 'c5_s16_coup', image: T_ZERO, son: 'sable_coup', gain_db: g('sable_coup'), note: 'le sable creusé' },
  { id: 'c5_s16_gerbe', image: T_ZERO, son: 'gerbe_grains', gain_db: g('gerbe_grains', -2), note: 'gerbe de grains' },
  { id: 'c5_s16_coup2', image: T_ZERO2, son: 'sable_coup', gain_db: g('sable_coup', -3), note: 'deuxième poussée : il continue' },
  { id: 'c5_s16_gerbe2', image: T_ZERO2, son: 'gerbe_grains', gain_db: g('gerbe_grains', -5) },
  { id: 'c5_coupe', image: FIN_MARQUE.from, son: '_coupe_musique', note: 'coupe nette de la musique (= _musique.coupe_musique_image)' },
];
