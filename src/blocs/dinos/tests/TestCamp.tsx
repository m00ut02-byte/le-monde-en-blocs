import React from 'react';
import { AbsoluteFill, useCurrentFrame } from 'remotion';
import type { Cam, V3 } from '../../kit/camera';
import { Stage, Look } from '../../kit/Stage';
import { ETE, NUIT } from '../../kit/saisons';
import { Humain } from '../../persos/Humain';
import { Archet, Brochettes, CAMP, Feu, Gamelle, Larve, Moustiques, Plateforme, reperesArchet, reperesPlateforme } from '../objets/Camp';

// Banc d'essai de la brique « camp » (300 images, 6 plans de 50) sur un sol neutre, avec un voyageur bouche-trou
// (1,9 m) pour l'échelle et un tronc bouche-trou (Ø 1,2 m en (5 ; 0 ; −3)) à la place de l'araucaria.
// 0 allumage du feu à l'archet (jour) · 1 gamelle qui bout et microbes · 2 plateforme et échelle (jour)
// 3 nuit : le feu éclaire la scène, moustiques chassés · 4 brochettes qui dorent (soir) · 5 larve et moustiques en gros plan
// Props : { plan?: 0…5, l?: image locale 0…49 } pour une image fixe.

const lis = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const JOUR: Look = { ...ETE, sunIntensity: 2.6, exposure: 0.85 };
const SOIR: Look = { ...NUIT, sunIntensity: 0.35, hemiIntensity: 0.3, exposure: 1.05 };
const FX = CAMP.feu;
const P = reperesPlateforme();

const Sol: React.FC = () => (
  <mesh position={[0, -0.5, 0]} receiveShadow>
    <boxGeometry args={[80, 1, 80]} />
    <meshStandardMaterial color="#5b5744" roughness={1} />
  </mesh>
);
const Tronc: React.FC = () => (
  <mesh position={[CAMP.tronc[0], 12.5, CAMP.tronc[2]]} castShadow receiveShadow>
    <cylinderGeometry args={[0.55, 0.62, 25, 10]} />
    <meshStandardMaterial color="#6b4a33" roughness={1} flatShading />
  </mesh>
);

export const DinosTestCamp: React.FC<{ plan?: number; l?: number }> = ({ plan, l: lFixe }) => {
  const frame = useCurrentFrame();
  const k = plan ?? Math.min(5, Math.floor(frame / 50));
  const l = plan !== undefined ? lFixe ?? 25 : frame - k * 50;
  const f = k * 50 + l;
  let cam: Cam;
  let look: Look = JOUR;
  let scene: React.ReactNode;
  if (k === 0) {
    const allume = lis(5, 49, l);
    const tA = f / 9;
    const aAt: V3 = [FX[0] + 0.55, 0, FX[2] + 0.35];
    scene = (
      <>
        <Feu f={f} allume={allume} />
        <Archet t={tA} f={f} at={aAt} yaw={-30} fumee={1 - lis(30, 45, l)} braise={lis(5, 25, l) * (1 - lis(35, 45, l))} />
        <Humain f={f} tenue="voyageur" action="idle" at={[FX[0] + 1.55, 0, FX[2] - 0.2]} yaw={-110} />
        <mesh position={reperesArchet(tA, aAt, -30).poignee}>
          <boxGeometry args={[0.03, 0.03, 0.03]} />
          <meshBasicMaterial color="#2f7fff" />
        </mesh>
      </>
    );
    cam = { pos: [FX[0] + 0.9, 1.6, FX[2] + 4.2], target: [FX[0] + 0.9, 0.8, FX[2]], fov: 42 };
  } else if (k === 1) {
    scene = (
      <>
        <Feu f={f} allume={1} flammes={0.25} hauteurLumiere={1.2} />
        <Gamelle f={f} bout={lis(0, 30, l)} microbes={lis(2, 49, l)} />
      </>
    );
    cam = { pos: [FX[0], 1.12, FX[2] + 0.95], target: [FX[0], 0.4, FX[2] - 0.02], fov: 34 };
  } else if (k === 2) {
    scene = (
      <>
        <Tronc />
        <Plateforme f={f} />
        <Feu f={f} allume={1} lumiere={0.4} />
        <Humain f={f} tenue="voyageur" action="assisTape" at={P.assisBord} yaw={P.yawVoyageur} />
        <Humain f={f} tenue="voyageur" action="idle" at={[P.echelleBas[0] - 0.9, 0, P.echelleBas[2] + 0.4]} yaw={-40} graine="b" />
      </>
    );
    cam = { pos: [-3.2, 2.6, 6.5], target: [3.4, 2.7, -1.2], fov: 52 };
  } else if (k === 3) {
    look = SOIR;
    const tete: V3 = [FX[0] - 1.5, 1.35, FX[2] + 0.1];
    scene = (
      <>
        <Tronc />
        <Plateforme f={f} />
        <Feu f={f} allume={1} />
        <Humain f={f} tenue="voyageur" action="assisTape" at={[FX[0] - 1.5, 0, FX[2]]} yaw={80} />
        <Moustiques f={f} at={tete} chasse={lis(12, 45, l)} source={FX} taille={3} rayon={0.4} />
      </>
    );
    cam = { pos: [FX[0] + 0.4, 1.3, FX[2] + 3.6], target: [FX[0] - 0.8, 0.85, FX[2]], fov: 44 };
  } else if (k === 4) {
    look = SOIR;
    scene = (
      <>
        <Feu f={f} allume={1} flammes={0.4} fumee={0.4} />
        <Brochettes f={f} cuisson={lis(0, 49, l)} />
      </>
    );
    cam = { pos: [FX[0] + 0.2, 1.2, FX[2] + 2.3], target: [FX[0], 0.68, FX[2]], fov: 40 };
  } else {
    const c: V3 = [0, 1.25, 0];
    scene = (
      <>
        <Larve f={f} at={c} rotation={[0, 20, 0]} />
        <Larve f={f} at={[0.16, 1.22, 0.02]} rotation={[0, -30, 0]} cuite={1} gigote={0} graine={3} />
        <Moustiques f={f} at={[-0.05, 1.33, -0.05]} rayon={0.12} chasse={lis(25, 49, l)} source={[0.5, 0.5, 0]} nombre={4} />
        <Feu f={f} allume={0.3} at={[0.8, 0, -1.2]} />
      </>
    );
    cam = { pos: [0.05, 1.32, 0.42], target: [0.04, 1.25, 0], fov: 38 };
  }
  return (
    <AbsoluteFill style={{ background: '#000' }}>
      <Stage width={1080} height={1920} cam={cam} look={look} shadowSize={8} shadowCenter={[2, 1, 0]} frame={f}>
        <Sol />
        {scene}
      </Stage>
    </AbsoluteFill>
  );
};
