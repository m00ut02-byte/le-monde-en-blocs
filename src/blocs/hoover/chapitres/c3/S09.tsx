import React from 'react';
import { AbsoluteFill } from 'remotion';
import { Stage } from '../../../kit/Stage';
import { soleil } from '../../../kit/saisons';
import type { Look } from '../../../kit/Stage';
import { project } from '../../../kit/camera';
import type { Cam, V3 } from '../../../kit/camera';
import { E, kf } from '../../../../anim/motion';
import { Humain } from '../../../persos/Humain';
import { Chantier, LOOK_CHANTIER_CHALEUR, REPERES_CHANTIER as RC, dessusCouche } from '../../decors/index';
import { LigneMetres } from '../../habillage/index';
import { H, SHOTS, W, ligne, motDe } from '../../timing';
import { lerp3, lisse, respire } from './commun';

// S09 — L09 « Plus de 200 colonnes, coulées par couches d'1,50 m. »
// Chantier rapproché, cadre serré et lumière rasante de matinée : la couche fraîche monte dans le coffrage pendant la
// phrase ; trois ouvriers piétinent le béton (décalés d'un temps), caméra basse et proche ; la benne passe au fond
// au bout de ses câbles. « 1,50 M » contre la paroi ouest, à côté de l'ouvrier de gauche, sur « d'1,50 ». « 200 COLONNES » = calque global.

const S = SHOTS.S09;
const L09 = ligne('L09');

// ——— minutage ———
const COULEE0 = L09.from + 2;
const COULEE1 = S.to - 4;
/** la ligne 1,50 M (après la sortie du compteur de colonnes, qui sort à « d'1,50 » − 10) */
export const S09_LIGNE = { debut: motDe('L09', "d'1,50") - 2, fin: motDe('L09', 'm.') + 3 };
export const S09_COULEE = COULEE0;

export const couleeS09 = (f: number) => kf(f, [[COULEE0, 0], [COULEE1, 1, E.inOut]]);

// ——— lumière : soleil plus bas qui rase les dessus et allonge les ombres ———
const LOOK_S09: Look = {
  ...LOOK_CHANTIER_CHALEUR,
  sunDir: soleil(22, 44), // plus bas que le look de la brique, sans passer derrière la falaise est
  sunColor: '#ffe6c4',
  sunIntensity: 4.6,
  hemiIntensity: 0.32,
  contrast: LOOK_CHANTIER_CHALEUR.contrast + 0.08,
  saturation: LOOK_CHANTIER_CHALEUR.saturation + 0.06,
};

// ——— caméra : plus basse et plus serrée que la caméra conseillée, lente poussée ———
const CAM_A: Cam = { pos: [-4.8, 3.6, 14.5], target: [0.0, 0.6, 3.6], fov: 40, bokeh: 0.6 };
const CAM_B: Cam = { pos: [-4.2, 3.45, 13.4], target: [0.1, 0.7, 3.4], fov: 40, bokeh: 0.6 };
export function camS09(f: number): Cam {
  const t = lisse((f - S.from) / (S.to - S.from));
  // la visée monte avec la couche : les ouvriers restent dans la moitié basse, au-dessus des sous-titres
  const leve = 0.8 + 0.8 * dessusCouche(couleeS09(f));
  const c: Cam = { ...CAM_A, pos: lerp3(CAM_A.pos, CAM_B.pos, t), target: lerp3(CAM_A.target, CAM_B.target, t) };
  c.target = [c.target[0], c.target[1] + leve, c.target[2]];
  return respire(c, f, 's09', 0.05);
}

/** La benne à béton qui passe au fond, pendue à deux câbles qui montent hors champ. */
const BenneQuiPasse: React.FC<{ f: number }> = ({ f }) => {
  const t = (f - S.from) / (S.to - S.from);
  const x = -22 + 32 * t;
  const bal = 4 * Math.sin((f - S.from) / 11) * (1 - 0.4 * t);
  const acier = <meshStandardMaterial color="#3c3a37" roughness={0.55} metalness={0.5} />;
  return (
    <group position={[x, 3.4, -3]} rotation={[0, 0, (bal * Math.PI) / 180]}>
      {/* cuve */}
      <mesh castShadow position={[0, 1.25, 0]}><boxGeometry args={[2.2, 2.5, 2.2]} />{acier}</mesh>
      <mesh castShadow position={[0, 2.55, 0]}><boxGeometry args={[2.5, 0.18, 2.5]} /><meshStandardMaterial color="#59544c" roughness={0.6} metalness={0.4} /></mesh>
      <mesh castShadow position={[0, 0.05, 0]}><boxGeometry args={[1.4, 0.3, 1.4]} /><meshStandardMaterial color="#2a2826" roughness={0.6} metalness={0.4} /></mesh>
      {/* béton qui déborde */}
      <mesh position={[0, 2.68, 0]}><boxGeometry args={[2.1, 0.12, 2.1]} /><meshStandardMaterial color="#6e6c66" roughness={0.35} /></mesh>
      {/* étrier et câbles */}
      <mesh castShadow position={[0, 3.6, 0]}><boxGeometry args={[0.18, 1.9, 0.18]} />{acier}</mesh>
      <mesh castShadow position={[-1.0, 3.3, 0]} rotation={[0, 0, -0.5]}><boxGeometry args={[0.08, 1.8, 0.08]} />{acier}</mesh>
      <mesh castShadow position={[1.0, 3.3, 0]} rotation={[0, 0, 0.5]}><boxGeometry args={[0.08, 1.8, 0.08]} />{acier}</mesh>
      <mesh castShadow position={[-0.12, 34, 0]}><boxGeometry args={[0.07, 60, 0.07]} /><meshStandardMaterial color="#26221f" roughness={0.7} metalness={0.4} /></mesh>
      <mesh castShadow position={[0.12, 34, 0]}><boxGeometry args={[0.07, 60, 0.07]} /><meshStandardMaterial color="#26221f" roughness={0.7} metalness={0.4} /></mesh>
    </group>
  );
};

export const PlanS09: React.FC<{ f: number }> = ({ f }) => {
  const cam = camS09(f);
  const c = couleeS09(f);
  const l = f - S.from;
  const yC = dessusCouche(c);
  const P = (p: V3) => project(cam, p, W, H);
  // la ligne mesure la dernière levée de la colonne nord-est (de 3 à 4,5 m), au-dessus des têtes : jamais sous y 1120
  const bas = P([8.0, 3.0, -7.6]);
  const haut = P([8.0, 4.5, -7.6]);
  return (
    <AbsoluteFill>
      <Stage width={W} height={H} cam={cam} look={LOOK_S09} frame={f} {...RC.ombres}>
        <Chantier f={f} coulee={c} fumee={0.55} />
        <BenneQuiPasse f={f} />
        {/* trois ouvriers piétinent la couche fraîche, chacun décalé d'un temps */}
        <Humain f={l} action="pietine" tenue="ouvrier1931" variante="1" at={[-3.6, yC, 1.6]} yaw={35} tourne={l > 66 ? 30 : undefined} graine="c3c" />
        <Humain f={l + 5} action="pietine" tenue="ouvrier1931" variante="0" at={[-0.2, yC, 3.0]} yaw={12} tourne={l > 40 && l < 58 ? 25 : undefined} graine="c3a" />
        <Humain f={l + 10} action="pietine" tenue="ouvrier1931" variante="2" at={[3.0, yC, 1.0]} yaw={-32} graine="c3b" />
      </Stage>
      <LigneMetres f={f} bas={bas} haut={haut} debut={S09_LIGNE.debut} fin={S09_LIGNE.fin} />
    </AbsoluteFill>
  );
};
