import React from 'react';
import { AbsoluteFill } from 'remotion';
import { Stage } from '../../../kit/Stage';
import type { Cam } from '../../../kit/camera';
import { JeteePort, LOOK_GROSPLANS_SOLEIL, REPERES_GROSPLANS as R } from '../../decors/index';
import { SHOTS, motDe } from '../../timing';
import { H, W, derive, lerp, ss } from './commun';

// S04 — « Sans l'Atlantique, elle baisse de près d'un mètre par an. »
// Gros plan sur la jetée : l'eau descend le long de la règle graduée (0 → −4,2 m), algues et coquillages découverts,
// la barque se cabre au bout de sa corde. La caméra descend avec l'eau (départ à u ≈ 0,12 de la caméra conseillée
// pour ne pas avoir la moitié basse d'eau vide).

export const S04_INSTANTS = { baisse: motDe('L04', 'baisse'), metre: motDe('L04', 'mètre') };
const I = S04_INSTANTS;

/** progression de la descente : lente au départ, franche sur « baisse », elle file jusqu'à la coupe */
const descente = (f: number) => 0.18 * ss(SHOTS.S04.from, I.baisse, f) + 0.82 * ss(I.baisse - 6, SHOTS.S04.to + 4, f);
export const niveauS04 = (f: number) => lerp(-0.15, -4.2, descente(f));

const camS04 = (f: number): Cam => {
  const k = lerp(0.12, 0.56, descente(f));
  const n = niveauS04(f);
  // trajectoire de la caméra conseillée R.cameras.s04, mais la hauteur suit l'eau : la ligne d'eau reste dans le quart
  // bas (vue presque horizontale), le mur (règle, échelle, coquillages découverts) remplit l'image
  const c: Cam = {
    pos: [lerp(7.2, 7.0, k), n + 1.7, lerp(9.6, 10.2, k) - 0.4 * ss(SHOTS.S04.from, SHOTS.S04.to, f)],
    target: [lerp(0.2, 0.5, k), n + 1.45, 0],
    fov: 46,
  };
  return derive(c, f, 0.05);
};

export const PlanS04: React.FC<{ f: number }> = ({ f }) => (
  <AbsoluteFill>
    <Stage width={W} height={H} cam={camS04(f)} look={LOOK_GROSPLANS_SOLEIL} frame={f} {...R.ombres.s04}>
      <JeteePort f={f} niveau={niveauS04(f)} />
    </Stage>
  </AbsoluteFill>
);
