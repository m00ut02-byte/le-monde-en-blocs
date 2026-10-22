import React from 'react';
import { AbsoluteFill } from 'remotion';
import { Stage } from '../../../kit/Stage';
import { Cam, camKeys, shake, V3 } from '../../../kit/camera';
import type { Look } from '../../../kit/Stage';
import { E, kf, noise } from '../../../../anim/motion';
import { CielEtoile, Halo, LOOK_COUPE, PetitSoleil, SEUIL_ECLAT, TerreCoupe, Thermometre } from '../../objets/index';
import { EtiquetteTemperature, ETIQUETTE_IMPACT } from '../../habillage/index';
import { SHOTS, motDe } from '../../timing';
import { H, W, lisse, sat } from './commun';

// S04 — « Et au centre, il fait aussi chaud qu'à la surface du Soleil. » (4,2 s)
//   La Terre en coupe, cadrée gros : la caméra DESCEND le long du tunnel jusqu'à la graine, qui pulse fort.
//   À gauche le thermomètre monte, tremble et ÉCLATE sur « chaud » ; « ≈ 5 500 °C » tombe sous la graine sur
//   « surface » ; le petit Soleil surgit en haut à droite sur « Soleil », même couleur, et bat AVEC la graine.

const S = SHOTS.S04;
const m = (fragment: string, occurrence = 0) => motDe('L04', fragment, occurrence);

// ——— la partition (images GLOBALES) ———
/** la caméra est arrivée sur la graine : sur « il fait » */
const ARRIVEE = Math.max(S.from + 26, m('il') + 2);
/** le thermomètre surgit, monte, éclate juste après « chaud » */
const THERMO = S.from + 16;
const ECLAT = m('chaud') + 4;
/** « ≈ 5 500 °C » : sur « surface » (impact ETIQUETTE_IMPACT images plus tard) */
const ETIQUETTE = m('surface') - 2;
/** le petit Soleil surgit : sur « Soleil » */
const SOLEIL = m('Soleil') - 3;

export const S04_INSTANTS = { arrivee: ARRIVEE, thermo: THERMO, eclat: ECLAT, etiquette: ETIQUETTE, impact: ETIQUETTE + ETIQUETTE_IMPACT, soleil: SOLEIL };

// ——— caméras (la coupe est une demi-sphère : moins de 35° de lacet) ———
const rad = (d: number) => (d * Math.PI) / 180;
const cam = (cible: V3, lacet: number, hauteur: number, d: number): Cam => ({
  pos: [cible[0] + Math.cos(rad(hauteur)) * Math.sin(rad(lacet)) * d, cible[1] + Math.sin(rad(hauteur)) * d, cible[2] + Math.cos(rad(hauteur)) * Math.cos(rad(lacet)) * d],
  target: cible,
  fov: 18.5,
});
/** départ : la moitié haute de la coupe, gros (la sphère déborde du cadre), le tunnel au milieu */
const HAUT = cam([0.3, 2.2, 0], 16, 8, 80);
/** la graine à 36 % de la largeur, centrée vers y ≈ 800 px ; le cadre est plein de manteau et de noyau */
const CENTRE = cam([0.2, -1.63, 0], 7, 4, 60);
const CENTRE_FIN = cam([0.2, -1.6, 0], 4, 3, 57.5);

export function camS04(f: number): Cam {
  let c = camKeys(f, [[S.from, HAUT], [ARRIVEE, CENTRE, E.inOut], [S.to, CENTRE_FIN, E.linear]]);
  c = shake(c, f, ECLAT, 0.22, 9, 8);
  const d: V3 = [0.05 * noise('s04x', f / 23), 0.05 * noise('s04y', f / 29), 0];
  return { ...c, pos: [c.pos[0] + d[0], c.pos[1] + d[1], c.pos[2]] };
}

// ——— places (monde ; devant la tranche, z = 1,6) : calculées pour le cadre CENTRE ———
/** petit Soleil : en haut à droite de la graine, sans la toucher (centre vers x 800, y 470 px) */
const P_SOLEIL: V3 = [2.85, 3.35, 1.6];
const ECH_SOLEIL = 1.2;
/** thermomètre : à gauche (pied vers x 190, y 760 px ; 487 px de haut) */
const P_THERMO: V3 = [-3.36, 0.4, 1.6];
const ECH_THERMO = 1.5;

const LOOK: Look = { ...LOOK_COUPE, bloom: 0.5 };

/**
 * Contournement d'un défaut de la brique : la graine bat à sin(0,21 f), le petit Soleil à sin(0,26 f).
 * On lui donne une image ralentie pour qu'ils battent ENSEMBLE.
 */
const fSoleil = (f: number) => (f * 0.21) / 0.26;

export const PlanS04: React.FC<{ f: number }> = ({ f }) => {
  const c = camS04(f);
  const pulse = 0.55 + 0.45 * lisse(S.from + 8, ARRIVEE, f);
  const u = kf(f, [[THERMO, 0], [ECLAT, SEUIL_ECLAT, E.linear], [ECLAT + 20, 1, E.linear]]);
  const apparition = sat((f - SOLEIL) / 10);
  const bat = 0.5 + 0.5 * Math.sin(f * 0.21);
  // la chaleur monte : un voile chaud qui bat avec la graine, plus fort quand le Soleil est là
  const chaleur = lisse(S.from + 10, ARRIVEE, f) * (0.1 + 0.07 * bat + 0.08 * apparition * bat);
  return (
    <AbsoluteFill style={{ background: '#000' }}>
      <Stage width={W} height={H} cam={c} look={LOOK} shadowSize={14} frame={f}>
        <CielEtoile cam={c} axe={[0, 0, -1]} ouverture={34} n={5200} />
        <TerreCoupe f={f} trace={1} pulse={pulse} />
        <Halo at={[0, 0, 0.6]} taille={15 + 3 * bat} couleur="#ffb648" opacite={chaleur} />
        <Thermometre f={f} u={f < THERMO ? 0 : Math.max(0.001, u)} position={P_THERMO} echelle={ECH_THERMO} />
        <PetitSoleil f={fSoleil(f)} position={P_SOLEIL} echelle={ECH_SOLEIL} apparition={apparition} />
      </Stage>
      <EtiquetteTemperature f={f} x={540} y={1170} debut={ETIQUETTE} entree="chute" pointe={false} />
    </AbsoluteFill>
  );
};
