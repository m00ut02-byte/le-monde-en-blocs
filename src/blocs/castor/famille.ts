import type { V3 } from '../kit/camera';
import { getMonde } from './monde';
import { TASSE_BOUE_COUPS } from './perso/poses';
import type { ActionCastor } from './perso/poses';
import { BEATS, SHOTS } from './timing';

// Famille du plan D (générations : 1 / 0,8 / 0,6). Source unique : le rendu (BarrageCastor.tsx)
// et l'outil de contrôle (tests/.check_assemblage.ts) lisent tous deux famille().

export type Membre = {
  action: ActionCastor;
  at: V3;
  yaw: number;
  taille: number;
  graine: string;
  /** image absolue où l'action démarre (image locale 0) */
  debut: number;
  regard?: [number, number];
};

/**
 * Placement v2 (caméra D rapprochée, voir camera.ts) : le trio père / petit / mère au premier plan,
 * la hutte rejetée au fond à gauche (hors cadre en haut), les nageurs en arrière-plan.
 * Le « guetteur » sur la hutte a été retiré : avec ce cadrage serré il tombait sous la pastille « ANIMAUX ».
 * Vérifié par projection (tests/.check_assemblage.ts) : tout le monde dans le cadre pendant tout le plan,
 * nageurs hors de la hutte.
 */
export function famille(): Membre[] {
  const m = getMonde();
  const sol = (x: number, z: number): V3 => [x, m.grid.top(Math.floor(x), Math.floor(z), true) + 1, z];
  const eau = (x: number, z: number): V3 => [x, m.waterY, z];
  const D0 = SHOTS.D.from;
  return [
    // le père porte une branche le long de la crête, vers −X (= vers la droite de l'image) ;
    // il démarre juste après la coupe (anticipation visible)
    { action: 'porteBranche', at: sol(216.4, 168.5), yaw: -115, taille: 1, graine: 'pere', debut: D0 + 14 },
    // le petit le suit en trottinant (cycle plus court) et lève les yeux vers lui : le fils imite le père
    { action: 'porteBranche', at: sol(217.6, 169.0), yaw: -115, taille: 0.6, graine: 'petit', debut: D0 - 2, regard: [0.3, 0.45] },
    // la mère tasse la boue sur la crête, de 3/4 face caméra (claque de queue sur BEATS.queueClaque) ;
    // le père lui apporte sa branche
    { action: 'tasseBoue', at: sol(214.5, 169.4), yaw: 165, taille: 0.8, graine: 'mere', debut: BEATS.queueClaque - TASSE_BOUE_COUPS[2] },
    // un adulte nage devant la hutte, vers −X
    { action: 'nage', at: eau(218.6, 177.8), yaw: -95, taille: 1, graine: 'nageur', debut: D0 - 30 },
    // une jeune adulte nage parallèlement au barrage (ne rentre plus dans la hutte)
    { action: 'nage', at: eau(215.0, 181), yaw: 100, taille: 0.8, graine: 'nageuse', debut: D0 - 30 },
  ];
}
