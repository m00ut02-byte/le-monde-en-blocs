import React from 'react';
import type { V3 } from '../../../kit/camera';
import { E, kf } from '../../../../anim/motion';
import { Humain, placeAuBord } from '../../../persos/Humain';
import type { Etape } from '../../../persos/Humain';
import { REPERES_DECORS as RD } from '../../decors/index';
import type { PropsCrabe } from '../../decors/index';
import { SHOTS, motDe } from '../../timing';

// Ce que S09 et S10 partagent sur l'île : le voyageur (un seul enchaînement de gestes, continu d'un plan à l'autre),
// le crabe, et les instants (images GLOBALES).

const S9 = SHOTS.S09, S10 = SHOTS.S10;

// ——— les instants ———
/** il s'immobilise en l'air au ras du bord, sur « pile à l'arrêt » */
export const ARRET = motDe('L09', 'pile') + 4;
/** la main se pose sur le bord, sur « attraper » */
export const MAIN = motDe('L09', 'attraper') + 1;
/** il se hisse */
export const HISSE = MAIN + 8;
const CLES_HISSE = { deux: 3, pousse: 9, assis: 18 };
/** il retombe assis sur le bord (poussière) */
export const ASSIS = HISSE + CLES_HISSE.assis;
const ETAPE_ASSIS = HISSE + 24;
/** S10 : le chronomètre claque sur « 42 » */
export const CLAC = motDe('L10', '42');
/** S10 : il lève le poignet pour regarder sa montre (la caméra redescend sur lui) */
export const MONTRE = CLAC + 7;
const CLES_MONTRE = { leve: 5, regarde: 12, hausse: 24, fin: 46 };
/** il hausse les épaules */
export const HAUSSE = MONTRE + CLES_MONTRE.hausse;
/** le crabe lève les pinces (salut) */
export const PINCES = ASSIS + 3;
/** début du fichier « crabe_clics » : tic-tic (0 s), petite course (0,55-1,2 s), clic-clic final (1,45 s) sur PINCES */
export const CRABE_SON = PINCES - 43;

// ——— le voyageur ———
/** centre du corps suspendu : dos à l'arête NORD du trou, face au sud (à la caméra) */
export const AT: V3 = placeAuBord([0, RD.trou.margelle.hauteur, -RD.trou.demi], 0);
/** d'où il part : tout entier sous le bord, caché par la margelle sud (caméra basse) */
const Y_FOND = AT[1] - 2.5;
const PRELUDE = 300;
const SUITE: Etape[] = [
  { de: -PRELUDE, action: 'remonte', frein: 1 },
  { de: 0, action: 'attrapeBord', cles: { pose: MAIN - ARRET } },
  { de: HISSE - ARRET, action: 'seHisse', fondu: 4, cles: CLES_HISSE },
  { de: ETAPE_ASSIS - ARRET, action: 'assisBord', fondu: 4, cles: { epoussette: 3, fin: 42 } },
  { de: MONTRE - ARRET, action: 'regardeMontre', fondu: 5, cles: CLES_MONTRE },
];
/** hauteur du centre pendant la montée : de plus en plus lente, à l'arrêt pile au bord */
const yMontee = (f: number) => kf(f, [[S9.from - 2, Y_FOND], [ARRET, AT[1], E.out]]);
/** où est sa tête (pour le regard du crabe et la mise au point) */
export function teteVoyageur(f: number): V3 {
  if (f < HISSE + CLES_HISSE.pousse) return [AT[0], yMontee(f) + 0.72, AT[2]];
  return [AT[0], 1.22, AT[2] - 0.25];
}

export const Voyageur: React.FC<{ f: number }> = ({ f }) =>
  f < ARRET ? (
    <Humain f={f - ARRET + PRELUDE} action="remonte" frein={kf(f, [[S9.from, 0.45], [ARRET - 6, 1]])} tenue="voyageur" at={[AT[0], yMontee(f), AT[2]]} graine="zoe" />
  ) : (
    <Humain f={f - ARRET} sequence={SUITE} tenue="voyageur" at={AT} graine="zoe" />
  );

// ——— le crabe : sur la margelle nord, à l'ouest du voyageur (à sa droite à l'image : à GAUCHE de l'écran) ———
const CRABE_Y = RD.trou.margelle.hauteur;
const CRABE_Z = -(RD.trou.demi + RD.trou.margelle.largeur / 2);
export function crabe(f: number, regard: V3 = teteVoyageur(f)): Partial<PropsCrabe> {
  // il trottine de côté vers le voyageur (pendant la « course » du son), puis salue des deux pinces
  const c0 = CRABE_SON + 16, c1 = CRABE_SON + 36;
  const x = kf(f, [[S9.from, -1.62], [S9.from + 14, -1.5, E.out], [c0, -1.5], [c1, -1.2, E.inOut]]);
  const marche = (f < S9.from + 14) || (f >= c0 && f < c1);
  const pinces =
    kf(f, [[CRABE_SON, 0], [CRABE_SON + 3, 0.45, E.out], [CRABE_SON + 9, 0, E.in], [PINCES - 2, 0], [PINCES + 4, 1, E.outBack], [S10.from + 14, 1], [S10.from + 30, 0.25], [CLAC, 0.25], [CLAC + 4, 1, E.outBack], [MONTRE + 16, 1], [MONTRE + 30, 0.5]])
    * (0.86 + 0.14 * Math.sin(f * 0.5));
  return { at: [x, CRABE_Y, CRABE_Z], yaw: 14, regard, pinces: Math.max(0, pinces), pas: marche ? f * 0.6 : 0, ech: 1.05 };
}
