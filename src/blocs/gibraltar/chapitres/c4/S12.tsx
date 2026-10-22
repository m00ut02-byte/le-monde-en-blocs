import React from 'react';
import { AbsoluteFill } from 'remotion';
import { Stage } from '../../../kit/Stage';
import type { Cam } from '../../../kit/camera';
import { mixCam } from '../../../kit/camera';
import { mixLook } from '../../../kit/saisons';
import { CAMERAS_MAQUETTE, LOOK_MAQUETTE_ANCIEN, LOOK_MAQUETTE_SOLEIL, MaquetteMediterranee } from '../../decors/index';
import { H, SHOTS, W, motDe } from '../../timing';
import { lerp, rampe, vivante } from './commun';

// S12 — L12 « En moins de 2 ans, la Méditerranée était de nouveau pleine. »
// La maquette (look ancien) se remplit en accéléré depuis Gibraltar : au début la chute d'écume du goulet (mur 0,
// eau basse), la caméra part du goulet et recule vers toute la mer ; `vide` 1 → 0 ; sur « pleine » le look revient
// au soleil d'aujourd'hui (ancien 1 → 0, les villes réapparaissent). Aucun texte ici.

const S = SHOTS.S12;
/** départ un peu plus bas que la caméra conseillée (moins « carte ») */
const C = { ...CAMERAS_MAQUETTE.S12, debut: { ...CAMERAS_MAQUETTE.S12.debut, pos: [-60, 58, 62] as [number, number, number] } };
export const S12_PLEINE = motDe('L12', 'pleine');
/** la mer est pleine un peu avant « pleine » */
const PLEIN = S12_PLEINE - 4;
/** vide 1 → 0 : lent au début (on voit la chute du goulet), puis le bleu gagne vite */
export const videS12 = (f: number) => {
  const t = Math.min(1, Math.max(0, (f - S.from - 4) / (PLEIN - S.from - 4)));
  return 1 - t * t * (1.6 - 0.6 * t);
};
/** virage vers la mer d'aujourd'hui, calé sur « pleine » */
export const ancienS12 = (f: number) => 1 - rampe(f, S12_PLEINE - 14, S12_PLEINE + 10);
export const camS12 = (f: number): Cam => vivante(mixCam(C.debut, C.fin, rampe(f, S.from, S.to + 6)), f, 0.25);

export const PlanS12: React.FC<{ f: number }> = ({ f }) => {
  const a = ancienS12(f);
  const v = videS12(f);
  return (
    <AbsoluteFill style={{ background: lerp(0, 1, a) > 0.5 ? '#d08a52' : '#7fb4dc' }}>
      <Stage width={W} height={H} cam={camS12(f)} look={mixLook(LOOK_MAQUETTE_SOLEIL, LOOK_MAQUETTE_ANCIEN, a)} frame={f} shadowSize={C.ombreTaille}>
        <MaquetteMediterranee f={f} vide={v} sel={Math.min(1, v * 1.3)} mur={0} look="ancien" ancien={a} villes />
      </Stage>
    </AbsoluteFill>
  );
};
