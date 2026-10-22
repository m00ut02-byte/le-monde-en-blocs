import React from 'react';
import { Stage } from '../../../kit/Stage';
import { Cam, camKeys, project, V3 } from '../../../kit/camera';
import { CarteCanada, canadaVersMonde } from '../../../geo/CarteCanada';
import { BARRAGE_LAT, BARRAGE_LON } from '../../../geo/Globe';
import { Repere } from '../../../geo/Repere';
import { LOOK_MAQUETTE } from '../../../geo/looks';
import { E, kf, noise, wobble } from '../../../../anim/motion';
import { H, W } from '../../timing';
import { ALBERTA_MONTE, FONDU_FIN, PARC_DEBUT, PARC_PLEIN, PLONGEE_DEBUT, REPERE_DEBUT, REPERE_IMPACT, S06_DEBUT } from './minutage';

// S06 (1re partie) : la maquette du Canada posée sur sa table. L'Alberta sort de la carte,
// la caméra plonge vers le parc Wood Buffalo, le repère tombe sur « parc », puis on pique
// vers la forêt de la maquette (fondu vers la vraie forêt, voir PlanForet).

/** Le barrage sur la maquette (dessus de la forêt de la case). */
export const BARRAGE_CARTE: V3 = canadaVersMonde(BARRAGE_LAT, BARRAGE_LON);
/** Taille du repère (épingle) sur la maquette. */
export const REPERE_TAILLE = 1.6;

/**
 * Hauteur dont l'Alberta est sortie de la maquette (copie de la courbe de <CarteCanada surligne>, geo/CarteCanada.tsx) :
 * le barrage est en Alberta, son repère monte donc avec la province.
 */
export function monteeAlberta(f: number): number {
  const t = f - ALBERTA_MONTE;
  if (t < 0) return 0;
  return kf(t, [[0, 0], [5, -0.6, E.out], [16, 4.5, E.outBack]]) + wobble(t, 16, 0.4, 2.2, 5);
}

/** Pied du repère (sur l'Alberta levée). */
export const piedRepere = (f: number): V3 => [BARRAGE_CARTE[0], BARRAGE_CARTE[1] + monteeAlberta(f), BARRAGE_CARTE[2]];

const B = BARRAGE_CARTE;
// Vue d'ensemble en diagonale depuis le sud-ouest (cadre le Canada entier en vertical).
// La cible glisse de 40 % vers le barrage et descend sous la table : l'Alberta et le parc remontent au-dessus de la bande des sous-titres.
const versB = (x: number, z: number): V3 => [x + 0.4 * (B[0] - x), -30, z + 0.4 * (B[2] - z)];
const VUE: Cam = { pos: [-118, 236, 252], target: versB(-6, -14), fov: 40, bokeh: 2 };
const VUE2: Cam = { pos: [-100, 188, 200], target: versB(-18, -2), fov: 40, bokeh: 2 };
// Le parc : la caméra vient du sud-est, en plongée, le repère au tiers supérieur (l'étiquette au-dessus, les sous-titres libres).
const PARC: Cam = { pos: [B[0] + 40, B[1] + 52, B[2] + 34], target: [B[0] - 1, B[1] + 2, B[2] - 6], fov: 34, bokeh: 1.4 };
const PARC2: Cam = { pos: [B[0] + 30, B[1] + 40, B[2] + 26], target: [B[0] - 1, B[1] + 2.5, B[2] - 5], fov: 34, bokeh: 1.4 };
// Piqué final : presque à la verticale au-dessus des arbres de la maquette.
const PIQUE: Cam = { pos: [B[0] + 5, B[1] + 13, B[2] + 7], target: [B[0] - 2, B[1] + 2, B[2] - 7], fov: 40, bokeh: 0.6 };

export function camCarte(f: number): Cam {
  let c = camKeys(f, [
    [S06_DEBUT, VUE],
    [ALBERTA_MONTE + 12, VUE2, E.out],
    [PARC_PLEIN + 4, PARC, E.inOut],
    [PLONGEE_DEBUT, PARC2, E.out],
    [FONDU_FIN, PIQUE, E.in],
  ]);
  // caméra qui vit : léger flottement à la main
  const a = 0.35 * Math.max(0.2, Math.min(1, c.pos[1] / 60));
  const d: V3 = [a * noise('c3cx', f / 30), a * 0.6 * noise('c3cy', f / 36), a * noise('c3cz', f / 33)];
  c = { ...c, pos: [c.pos[0] + d[0], c.pos[1] + d[1], c.pos[2] + d[2]] };
  return c;
}

/** Point visé par l'étiquette (au-dessus de la tête du repère), en pixels écran. */
export function pointEtiquette(f: number): { x: number; y: number } {
  const p = piedRepere(f);
  const q = project(camCarte(f), [p[0], p[1] + 3.2 * REPERE_TAILLE + 1.4, p[2]], W, H);
  return { x: q.x, y: q.y };
}

export const PlanCarte: React.FC<{ f: number }> = ({ f }) => {
  const cam = camCarte(f);
  return (
    <Stage width={W} height={H} cam={cam} look={LOOK_MAQUETTE} frame={f}>
      <CarteCanada f={f} surligne="alberta" surligneDebut={ALBERTA_MONTE} parc={kf(f, [[PARC_DEBUT, 0], [PARC_PLEIN, 1]])} />
      <Repere at={piedRepere(f)} f={f} taille={REPERE_TAILLE} debut={REPERE_DEBUT} hauteurAnneaux={1.3} />
    </Stage>
  );
};

/** Pour le contrôle : image de l'impact du repère (son « repere_carte »). */
export const IMPACT_REPERE = REPERE_IMPACT;
