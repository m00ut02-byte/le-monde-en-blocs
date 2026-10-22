import React from 'react';
import { AbsoluteFill } from 'remotion';
import { Stage } from '../../../kit/Stage';
import type { Cam, V3 } from '../../../kit/camera';
import { Humain } from '../../../persos/Humain';
import { ForetCretace, REPERES_FORET as RF } from '../../decors/index';
import { Feu, Moustiques, Plateforme } from '../../objets/index';
import { Raptor } from '../../persos/index';
import { SHOTS, motDe } from '../../timing';
import { H, W, derive, lin, mixCam, ss } from './commun';

// S08 — « Garde ton feu allumé la nuit : il éloigne les petits prédateurs… et les moustiques, qui existent déjà. »
// Nuit au camp : le voyageur assis devant le feu (bras autour des genoux), visage éclairé par les flammes, vu par-dessus
// le feu. Derrière lui, dans les fougères sombres, trois paires d'yeux ; sur « prédateurs » elles reculent et s'éteignent.
// Un petit essaim tourne autour de sa tête ; sur « moustiques » la fumée le chasse. La caméra avance lentement vers lui.

export const S08_INSTANTS = {
  nuit: motDe('L08', 'nuit'),
  predateurs: motDe('L08', 'prédateurs'),
  moustiques: motDe('L08', 'moustiques'),
};
const I = S08_INSTANTS;
const P = SHOTS.S08;
const FEU = RF.feu as V3;
/** le voyageur, le feu devant lui (+Z) à ≈ 1,5 m (à 1 m la lumière brûle son visage) */
export const VOYAGEUR_NUIT: V3 = [FEU[0], 0.02, FEU[2] - 1.5];
const V = VOYAGEUR_NUIT;
const TETE: V3 = [V[0] + 0.12, 1.3, V[2] + 0.3];

const C0: Cam = { pos: [FEU[0] + 1.0, 1.25, FEU[2] + 4.4], target: [V[0], 0.55, V[2] - 1], fov: 44 };
const C1: Cam = { pos: [FEU[0] + 0.85, 1.2, FEU[2] + 3.6], target: [V[0], 0.55, V[2] - 1], fov: 42 };
export const camS08 = (f: number): Cam => derive(mixCam(C0, C1, ss(P.from, P.to + 8, f)), f, 0.025);

/** yeux de raptors dans les fougères derrière lui (de part et d'autre de sa tête vue de la caméra) */
const YEUX: { at: V3; graine: string; retard: number }[] = [
  // (posés en hauteur : sur la butte des fougères, les yeux tombent dans le tiers haut de l'image, de part et d'autre)
  { at: [V[0] - 1.7, 1.05, V[2] - 4.0], graine: 'r1', retard: 0 },
  { at: [V[0] + 1.75, 0.9, V[2] - 3.7], graine: 'r2', retard: 5 },
  { at: [V[0] + 0.35, 1.65, V[2] - 5.0], graine: 'r3', retard: 10 },
];

export const PlanNuit: React.FC<{ f: number }> = ({ f }) => {
  const cam = camS08(f);
  const l = f - P.from;
  return (
    <AbsoluteFill>
      <Stage width={W} height={H} cam={cam} look={RF.look('nuit', cam)} {...RF.ombres(C1)} frame={f}>
        <ForetCretace look="nuit" f={f} />
        <Plateforme f={f} />
        <Feu f={f} allume={1} lumiere={0.85} />
        <Humain f={l} tenue="voyageur" action="assisFeu" at={V} yaw={0} graine="zoe" />
        {YEUX.map((y, i) => {
          const r = lin(I.predateurs + y.retard - 4, I.predateurs + y.retard + 26, f);
          if (r >= 1) return null;
          // ils reculent (s'éloignent du feu) et s'éteignent
          const dx = y.at[0] - FEU[0], dz = y.at[2] - FEU[2];
          const n = Math.hypot(dx, dz);
          const recul = 2.4 * r * r;
          const at: V3 = [y.at[0] + (dx / n) * recul, y.at[1], y.at[2] + (dz / n) * recul];
          return <Raptor key={i} f={f + i * 17} action="yeuxNuit" at={at} graine={y.graine} taille={1.6} eclat={1 * (1 - r) * lin(P.from - 2, P.from + 8 + i * 6, f)} />;
        })}
        <Moustiques f={f} at={TETE} source={FEU} taille={4} rayon={0.32} nombre={7} chasse={lin(I.moustiques - 2, I.moustiques + 34, f)} />
      </Stage>
    </AbsoluteFill>
  );
};
