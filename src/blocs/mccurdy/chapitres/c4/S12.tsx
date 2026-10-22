import React from 'react';
import { AbsoluteFill } from 'remotion';
import { Stage } from '../../../kit/Stage';
import type { Cam, V3 } from '../../../kit/camera';
import { camKeys, shake } from '../../../kit/camera';
import { cubeUnite, mat } from '../../../wombat/objets/outils';
import { E, kf } from '../../../../anim/motion';
import { Cimetiere, REPERES_FOIRE as RF } from '../../decors/index';
import { TEXTES, TamponAnnee } from '../../habillage/index';
import { H, SHOTS, W, motDe } from '../../timing';
import { LOOK_CIMETIERE_C4, cam } from './commun';

// S12 — L12 « En 1977, on l'enterre enfin, sous du béton, pour qu'il ne bouge plus jamais. »
// Cimetière de Guthrie sous un ciel couvert, brume au fond. Tampon 1977 ; le cercueil descend sur « l'enterre » ;
// on se rapproche de la bétonnière : tambour basculé, goulotte, le béton coule sur « béton » et remplit la fosse ;
// gros plan final : un coup de truelle bien lissé sur « jamais » (une main gantée tient la truelle).

const S = SHOTS.S12;
export const S12_TAMPON = motDe('L12', '1977') - 5;
export const S12_DESCENTE = [motDe('L12', "l'enterre") - 22, motDe('L12', "l'enterre") + 14] as const;
export const S12_BETON = [motDe('L12', 'béton') - 10, motDe('L12', 'béton') + 18] as const;
export const S12_COUPE_TRUELLE = S12_BETON[1] + 3;
export const S12_TRUELLE = [S12_COUPE_TRUELLE + 2, S12_COUPE_TRUELLE + 40] as const;

const CAM_LARGE_A = cam([1.6, 3.1, 5.0], [0.25, -0.1, -0.6], 50);
const CAM_LARGE_B = cam([1.25, 2.6, 4.1], [0.25, -0.2, -0.55], 48);
/** la bétonnière de trois quarts : tambour incliné, goulotte, ruban de béton qui tombe dans la fosse */
const CAM_BETON_A = cam([1.05, 1.35, 2.7], [0.75, 0.4, -0.45], 50);
const CAM_BETON_B = cam([0.95, 1.25, 2.35], [0.7, 0.3, -0.45], 48);
const CAM_TRUELLE_A = cam([0.55, 1.75, 3.1], [0, 0.2, -0.7], 44);
const CAM_TRUELLE_B = cam([0.45, 1.6, 2.75], [0, 0.22, -0.75], 42);

const camS12 = (f: number): Cam => {
  if (f >= S12_COUPE_TRUELLE) return camKeys(f, [[S12_COUPE_TRUELLE, CAM_TRUELLE_A], [S.to, CAM_TRUELLE_B, E.out]]);
  const coupeBeton = S12_BETON[0] - 8;
  if (f >= coupeBeton) return shake(camKeys(f, [[coupeBeton, CAM_BETON_A], [S12_COUPE_TRUELLE, CAM_BETON_B, E.linear]]), f, S12_BETON[0] + 2, 0.008);
  const c = camKeys(f, [[S.from, CAM_LARGE_A], [coupeBeton, CAM_LARGE_B, E.out]]);
  // petit tressaut quand le cercueil touche le fond
  return shake(c, f, S12_DESCENTE[1], 0.012);
};

/** goulotte de la bétonnière vers la fosse + béton qui y glisse (le décor n'a qu'un ruban vertical) */
const MOUTH: V3 = [0.98, 0.95, -0.45];
const BOUT: V3 = [0.45, 0.78, -0.45];
const Goulotte: React.FC<{ f: number; verse: number }> = ({ f, verse }) => {
  const dx = BOUT[0] - MOUTH[0], dy = BOUT[1] - MOUTH[1];
  const L = Math.hypot(dx, dy), a = Math.atan2(dy, dx);
  const c: V3 = [(MOUTH[0] + BOUT[0]) / 2, (MOUTH[1] + BOUT[1]) / 2, MOUTH[2]];
  const tole = mat('#9aa0a6', { metal: 0.6, rugosite: 0.4 });
  const beton = mat('#8f8f8a', { rugosite: 0.85 });
  return (
    <group position={c} rotation={[0, 0, a]}>
      <mesh geometry={cubeUnite()} material={tole} position={[0, -0.03, 0]} scale={[L, 0.025, 0.2]} castShadow receiveShadow />
      <mesh geometry={cubeUnite()} material={tole} position={[0, 0.02, 0.1]} scale={[L, 0.1, 0.02]} castShadow />
      <mesh geometry={cubeUnite()} material={tole} position={[0, 0.02, -0.1]} scale={[L, 0.1, 0.02]} castShadow />
      {verse > 0 ? (
        <>
          <mesh geometry={cubeUnite()} material={beton} position={[0, 0.0, 0]} scale={[L * Math.min(1, verse * 3), 0.04, 0.16]} castShadow />
          {/* paquets qui glissent */}
          {[0, 1, 2].map((k) => {
            const u = ((f * 0.09 + k / 3) % 1) - 0.5;
            return <mesh key={k} geometry={cubeUnite()} material={mat('#a2a29c', { rugosite: 0.9 })} position={[u * L, 0.035, (k - 1) * 0.04]} scale={[0.07, 0.05, 0.06]} castShadow />;
          })}
        </>
      ) : null}
    </group>
  );
};

/** une main gantée et une manche de bleu de travail qui sortent du cadre : la truelle ne flotte pas */
const Bras: React.FC<{ tr: number }> = ({ tr }) => {
  if (tr <= 0 || tr >= 1) return null;
  const FZ = RF.cimetiere.fosse.demiZ;
  const zTr = FZ - 0.1 + (-FZ + 0.1 - (FZ - 0.1)) * tr;
  const x = Math.sin(tr * Math.PI * 3) * 0.25;
  const y = -0.03 + 0.29 + Math.sin(tr * Math.PI) * 0.03;
  const yaw = Math.sin(tr * Math.PI * 3) * 25;
  return (
    <group position={[x, y, zTr + 0.37]} rotation={[0, (yaw * Math.PI) / 180, 0]}>
      <mesh geometry={cubeUnite()} material={mat('#c9a066', { rugosite: 0.9 })} position={[0, 0.02, 0.02]} scale={[0.13, 0.11, 0.16]} castShadow />
      <mesh geometry={cubeUnite()} material={mat('#3a5a8a', { rugosite: 0.85 })} position={[0, 0.1, 0.3]} rotation={[0.32, 0, 0]} scale={[0.15, 0.15, 0.48]} castShadow />
    </group>
  );
};

export const PlanS12: React.FC<{ f: number }> = ({ f }) => {
  const descente = kf(f, [[S12_DESCENTE[0], 0], [S12_DESCENTE[1], 1, E.linear]]);
  const beton = kf(f, [[S12_BETON[0], 0], [S12_BETON[1], 1, E.linear]]);
  const truelle = kf(f, [[S12_TRUELLE[0], 0], [S12_TRUELLE[1], 1, E.linear]]);
  const verse = beton > 0.001 && beton < 0.999 ? beton : 0;
  return (
    <AbsoluteFill style={{ background: '#6e7880' }}>
      <Stage width={W} height={H} cam={camS12(f)} look={LOOK_CIMETIERE_C4} frame={f}>
        <Cimetiere f={f} descente={descente} beton={beton} truelle={truelle} />
        <Goulotte f={f} verse={verse} />
        <Bras tr={truelle} />
      </Stage>
      <TamponAnnee f={f} debut={S12_TAMPON} fin={S12_DESCENTE[1] + 6} texte={TEXTES.annees.S12} x={760} y={330} />
    </AbsoluteFill>
  );
};
