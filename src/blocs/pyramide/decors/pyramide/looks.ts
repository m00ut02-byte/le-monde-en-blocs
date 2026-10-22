import type { Look } from '../../../kit/Stage';

/**
 * Look pour un GRAND RECUL sur la pyramide : la brume du look est repoussée selon la distance de la caméra
 * (sans cela, à plusieurs centaines d'unités, la brume des looks du désert efface la pyramide).
 * `distance` = distance caméra → cible. Le soleil, le ciel et l'étalonnage ne changent pas : l'éclairage
 * d'ambiance du Stage n'est pas recalculé.
 */
export function lookGrandRecul(look: Look, distance: number): Look {
  return { ...look, fogNear: Math.max(look.fogNear, distance * 0.75), fogFar: Math.max(look.fogFar, distance * 3.6) };
}

/**
 * Look pour les plans tournés SUR L'ASSISE DE TRAVAIL (S01, S02, arrivée de S11) : la brume de distance est
 * repoussée une fois pour toutes (elle commence à 300 unités et finit à 1 900). De près rien ne change ; dès que
 * la caméra s'élève (recul de S01), le plateau reste lisible très loin en contrebas, avec la grande ombre de la
 * pyramide : c'est ce qui donne le vide. Le même look sert du gros plan au recul (aucun saut de brume).
 */
export function lookAssise(look: Look): Look {
  return { ...look, fogNear: Math.max(look.fogNear, 300), fogFar: Math.max(look.fogFar, 1900) };
}
