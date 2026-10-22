import React from 'react';
import { Humain } from '../../../persos/Humain';
import type { V3 } from './outils';

// Le piéton technicien (tenue `ouvrierChantier`, casque) qui double le crawler d'un pas normal (≈ 0,97 m/s, soit
// 3,5 km/h : deux fois plus vite que le crawler chargé). Il avance tout seul le long de son +Z local (brique humain).

export const Pieton: React.FC<{
  f: number;
  /** position de départ (au sol) */
  at?: V3;
  /** cap (rad) ; 0 = il marche vers +Z, comme le crawler */
  yaw?: number;
  /** image à laquelle il se met en marche (avant : debout, vivant) */
  debut?: number;
  /** variante de l'équipe ('0', '1', '2') */
  graine?: string;
  /** tête tournée vers la caméra en passant (degrés, > 0 = vers sa gauche) */
  tourne?: number;
}> = ({ f, at = [0, 0, 0], yaw = 0, debut = 0, graine = '1', tourne }) => {
  const fl = f - debut;
  return <Humain f={Math.max(0, fl)} action={fl > 0 ? 'marche' : 'idle'} tenue="ouvrierChantier" at={at} yaw={yaw} graine={graine} tourne={tourne} expr="content" />;
};
