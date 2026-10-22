import React from 'react';
import { AbsoluteFill } from 'remotion';
import { Stage } from '../../../kit/Stage';
import { mixCam } from '../../../kit/camera';
import type { Cam } from '../../../kit/camera';
import { ETATS_MAISON, InterieurMaison, LOOKS_MAISON, MaisonTerrain, orbiteMaison } from '../../decors/index';
import { H, SHOTS, W, motDe } from '../../timing';
import { entre, vivre } from './commun';

// S12 — L12 « Mais l'humidité reste coincée dedans : rien qu'en respirant et en se douchant, une famille en rejette
// 10 litres par jour. »
// Jour d'hiver gris, les deux pièces en coupe, cadre SERRÉ (elles remplissent la largeur ; plafond vers y ≈ 575, sol
// vers y ≈ 1065 : le haut reste au compteur « 10 L / JOUR » du calque global). L'habitant souffle de petits nuages
// (une bouffée calée sur « respirant »), la douche fume sur « douchant », la casserole aussi ; la vapeur s'accumule
// sous le plafond jusqu'à « litres ». Poussée lente.

const S = SHOTS.S12;
const RESPIRANT = motDe('L12', 'respirant');
const DOUCHANT = motDe('L12', 'douchant');
const LITRES = motDe('L12', 'litres');
export const T12 = { respirant: RESPIRANT, douchant: DOUCHANT, litres: LITRES };

/** Décalage de l'horloge de l'intérieur : une bouffée de souffle (période 46) part sur « respirant » + 1. */
const PERIODE_SOUFFLE = 46;
export const DECALAGE_S12 = (PERIODE_SOUFFLE - ((RESPIRANT + 1) % PERIODE_SOUFFLE)) % PERIODE_SOUFFLE;
/** images globales où partent les bouffées pendant le plan */
export const souffles12 = (): number[] => {
  const r: number[] = [];
  for (let f = S.from; f < S.to; f++) if ((f + DECALAGE_S12) % PERIODE_SOUFFLE === 0) r.push(f);
  return r;
};

const D0 = orbiteMaison([2.2, 0.8, -0.05], 90, 6, 13.2, 40);
const D1 = orbiteMaison([2.2, 0.86, -0.05], 87, 7, 12.4, 40);
/** look intérieur un peu resserré (exposition, contraste, couleurs) : le jour gris délave les murs blancs et la vapeur */
const LOOK_S12 = { ...LOOKS_MAISON.interieur, exposure: 0.86, contrast: 0.16, saturation: 0.16, bloom: 0.3 };
export const camS12 = (f: number): Cam => vivre(mixCam(D0, D1, entre(f, S.from, S.to + 10)), f, 0.8);

/** vapeur : à peine (l'habitant est là et respire), sources sur « respirant », la douche sur « douchant », la nappe s'épaissit jusqu'à « litres » */
export const vapeurS12 = (f: number) =>
  0.012 + 0.2 * entre(f, RESPIRANT - 4, DOUCHANT) + 0.25 * entre(f, DOUCHANT - 2, DOUCHANT + 14) + 0.538 * entre(f, DOUCHANT + 10, LITRES + 4);

export const PlanS12: React.FC<{ f: number }> = ({ f }) => (
  <AbsoluteFill style={{ background: '#9aa6b2' }}>
    <Stage width={W} height={H} cam={camS12(f)} look={LOOK_S12} shadowSize={8} shadowCenter={[2.2, 1.4, 0]} frame={f}>
      <MaisonTerrain f={f} look="interieur" {...ETATS_MAISON.S12} />
      <InterieurMaison f={f + DECALAGE_S12} look="interieur" poele={1} vapeur={vapeurS12(f)} />
    </Stage>
  </AbsoluteFill>
);
