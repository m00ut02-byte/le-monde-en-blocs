import React from 'react';
import { AbsoluteFill } from 'remotion';
import { Stage } from '../../../kit/Stage';
import type { Cam, V3 } from '../../../kit/camera';
import { E, noise } from '../../../../anim/motion';
import { Humain, MOUCHOIR_VITESSE } from '../../../persos/Humain';
import { RueBoueuse, LOOK_MIASME, REPERES_RUE as RR } from '../../decors/index';
import { TamponCholera, TAMPON_CLAQUE } from '../../habillage/index';
import { SHOTS, motDe } from '../../timing';
import { W, H, add, lerp, lisse, solLisse } from './commun';

// S04 — « Sans égouts, l'eau sale stagne… et le choléra frappe. »
// La rue de S03 au crépuscule verdâtre (malade = 1 d'un bout à l'autre : en fondu, l'eau traverserait le relief) :
// flaques vertes au premier plan, brume jaune-vert, volets clos, drapeau jaune, réverbères allumés. Un passant voûté,
// le mouchoir sur le nez, vient vers nous en diagonale et fait un écart sautillé devant une flaque verte (sur « stagne ») ;
// la caméra s'avance doucement vers lui. Sur « choléra », le tampon rouge claque en haut (au-dessus de sa tête).

const S = SHOTS.S04;
const m = (q: string) => motDe('L04', q);

/** le tampon claque SUR le mot */
const TAMPON = m('choléra') - TAMPON_CLAQUE;

// ——— le passant ———
/** il marchait déjà avant la coupe (images de marche « avant » le plan) */
const PREROLL = 10;
/** direction de marche : vers la caméra, un peu vers la gauche de l'image */
const YAW = -61.5;
const DIR: V3 = [Math.sin((YAW * Math.PI) / 180), 0, Math.cos((YAW * Math.PI) / 180)];
/** point de départ de l'action (image locale 0 du geste) */
const DEPART: [number, number] = [45.45, 7.11];
/** l'écart : il arrive au bord nord de la longue flaque verte (44,9 ; 8,5) et saute de côté pour la franchir (sur « sale ») */
const EVITE = m('sale') - S.from + PREROLL - 4;
const local = (f: number) => f - S.from + PREROLL;
const posPassant = (f: number): V3 => {
  const d = MOUCHOIR_VITESSE * local(f);
  const x = DEPART[0] + DIR[0] * d, z = DEPART[1] + DIR[2] * d;
  return [x, solLisse(x, z) - 0.03, z];
};

// ——— caméra : l'enfilade de RR.cameras.s04, qui s'avance lentement vers le passant ———
const C0 = RR.cameras.s04;
export function camS04(f: number): Cam {
  const u = E.inOut(lisse(S.from, S.to, f));
  const avant = 1.3 * u;
  const fw: V3 = [0.768, 0, -0.641];
  const p = posPassant(f);
  const pos = add(C0.pos, [fw[0] * avant + 0.02 * noise('c4x', f / 23), 0.05 * u + 0.015 * noise('c4y', f / 27), fw[2] * avant]);
  // la cible glisse un peu vers le passant (sans le coller)
  const target: V3 = [lerp(C0.target[0], p[0] + 2.2, 0.25), C0.target[1] - 0.15 * u, lerp(C0.target[2], p[2] - 2.5, 0.25)];
  return { pos, target, fov: lerp(52, 47, u), bokeh: 0.6 };
}

export const S04_INSTANTS = { tampon: TAMPON, evite: S.from + EVITE - PREROLL };

export const PlanS04: React.FC<{ f: number }> = ({ f }) => {
  const c = camS04(f);
  const p = posPassant(f);
  // at du geste = départ ; le geste ajoute lui-même son avance (MOUCHOIR_VITESSE × image locale) : on la retire
  const d = MOUCHOIR_VITESSE * local(f);
  const at: V3 = [p[0] - DIR[0] * d, p[1], p[2] - DIR[2] * d];
  return (
    <AbsoluteFill>
      <Stage width={W} height={H} cam={c} look={LOOK_MIASME} frame={f} {...RR.ombres(c)}>
        <RueBoueuse f={f} malade={1} allume={1} lumieresX={RR.scene} />
        <Humain f={local(f)} action="marcheMouchoir" tenue="passant" at={at} yaw={YAW} cles={{ evite: EVITE }} cible={[0.55, 0, 0]} graine="passant" />
      </Stage>
      <TamponCholera f={f} debut={TAMPON} y={470} />
    </AbsoluteFill>
  );
};
