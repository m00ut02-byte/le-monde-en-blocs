import React from 'react';
import { Eclair, flashEclair } from '../../../gratteciel/objets/effets/Eclair';
import type { V3 } from './outils';

// ÉCLAIR (S07) : reprend tel quel `Eclair` de la vidéo 17 (zigzag violet-bleu, 2 branches, étincelles, lumière brève),
// mis à l'échelle du pas de tir : du ciel vers `cible` (pointe de la fusée [0, 62, −10] ou d'un paratonnerre
// [40, 90, −50]). `t` 0…1 : 0-0,1 il descend ; 0,1-0,45 frappe (deux scintillements) ; éteint à 0,58.

export type PropsEclairPasDeTir = { t: number; cible?: V3; depart?: V3; epaisseur?: number; graine?: number; lumiere?: boolean };

export const EclairPasDeTir: React.FC<PropsEclairPasDeTir> = ({ t, cible = [0, 62, -10], depart = [-45, 240, -30], epaisseur = 1.3, graine = 0, lumiere = true }) => (
  <Eclair t={t} cible={cible} depart={depart} epaisseur={epaisseur} graine={graine} lumiere={lumiere} />
);

export { flashEclair };
