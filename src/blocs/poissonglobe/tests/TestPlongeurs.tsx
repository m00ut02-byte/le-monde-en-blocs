import React, { useMemo } from 'react';
import * as THREE from 'three';
import { AbsoluteFill, getInputProps, useCurrentFrame, useVideoConfig } from 'remotion';
import { Stage } from '../../kit/Stage';
import type { Look } from '../../kit/Stage';
import { SOUS_L_EAU } from '../../kit/saisons';
import { pixelTexture, rnd } from '../../kit/textures';
import { Box } from '../../kit/rig';
import type { Cam, V3 } from '../../kit/camera';
import { noise } from '../../../anim/motion';
import { Humain } from '../../persos/Humain';
import type { HumainProps } from '../../persos/Humain';
import { Soucoupe } from '../objets/Accessoires';

// Banc d'essai des PLONGEURS (300 images, 11 segments de 27) : chaque geste sous SOUS_L_EAU (brume reculée pour l'échelle
// ×10) sur un sable témoin (y = 0), puis la soucoupe. Monde : 1 unité = 10 cm ; le Humain est posé dans un groupe scale={10}.
// Un essai seul sur toute la durée : props {"essai":"<nom>"}.

type Seg = { nom: string; cam: (l: number) => Cam; scene: (l: number) => React.ReactNode };
const LOOK: Look = { ...SOUS_L_EAU, fogNear: 25, fogFar: 380 };
const vit = (l: number): V3 => [0.4 * noise('gx', l / 40), 0.3 * noise('gy', l / 50), 0.3 * noise('gz', l / 45)];
const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const cam = (pos: V3, cible: V3, fov: number, l: number): Cam => ({ pos: add(pos, vit(l)), target: add(cible, vit(l)), fov, bokeh: 1.2 });

/** Plongeur posé dans le monde ×10 : `at` en unités du MONDE. */
const P: React.FC<{ at: V3; yaw?: number } & Omit<HumainProps, 'at' | 'yaw'>> = ({ at, yaw = 0, ...h }) => (
  <group position={at} rotation={[0, (yaw * Math.PI) / 180, 0]} scale={10}>
    <Humain {...h} />
  </group>
);
const Rocher: React.FC<{ at: V3 }> = ({ at }) => (
  <group position={at}>
    <Box size={[16, 3, 6]} at={[0, 1.5, 0]} color="#6f7a78" />
    <Box size={[11, 1.6, 5]} at={[2, 3.8, 0.4]} color="#7d8986" />
    <Box size={[5, 1.4, 4]} at={[-4, 3.6, 0.8]} color="#5f6a68" />
  </group>
);

const SEGS: Seg[] = [
  { nom: 'tenues', cam: (l) => cam([0, 12, 62], [0, 9.5, 0], 40, l), scene: (l) => (
    <>
      <P at={[-11, 0, 0]} f={l + 20} action="decourage" tenue="plongeur" variante="0" cles={{ bee: 1000, soupir: 1000 }} graine="a" />
      <P at={[0, 0, 0]} f={l + 20} action="decourage" tenue="plongeur" variante="1" cles={{ bee: 1000, soupir: 1000 }} graine="b" />
      <P at={[11, 0, 0]} f={l + 20} action="decourage" tenue="photographe" cles={{ bee: 1000, soupir: 1000 }} graine="c" />
    </>
  ) },
  { nom: 'nage', cam: (l) => cam([40 + l * 0.28, 24, 100], [-3 + l * 0.28, 11, 0], 40, l), scene: (l) => <P at={[-6, 12, 0]} yaw={90} f={l} action="nage" tenue="plongeur" variante="0" graine="n" /> },
  { nom: 'nageLampe', cam: (l) => cam([55, 26, 80], [0, 9, 0], 40, l), scene: (l) => <P at={[-2, 12, -6]} yaw={60} f={l + 10} action="nage" lampe tenue="plongeur" variante="1" graine="nl" /> },
  { nom: 'descend', cam: (l) => cam([20, 26, 105], [1, 17, -3], 40, l), scene: (l) => (
    <>
      <P at={[-6, 22 - l * 0.12, 0]} yaw={20} f={l} action="descend" lampe tenue="plongeur" variante="0" graine="d1" />
      <P at={[8, 26 - l * 0.12, -6]} yaw={-15} f={l + 9} action="descend" lampe tenue="plongeur" variante="1" graine="d2" />
    </>
  ) },
  { nom: 'eclaire', cam: (l) => cam([60, 30, 70], [0, 7, 8], 40, l), scene: (l) => <P at={[0, 13, 0]} f={l + 8} action="eclaire" tenue="plongeur" variante="0" graine="e" /> },
  { nom: 'gratte', cam: (l) => cam([14, 14, 70], [0, 11, 0], 38, l), scene: (l) => <P at={[0, 11, 0]} yaw={20} f={l} action="gratteMasque" tenue="plongeur" variante="1" cles={{ leve: 2, gratte: 6, camera: 18, fin: 1000 }} graine="g" /> },
  { nom: 'rateau', cam: (l) => cam([6, 11, 50], [0, 9, 0], 38, l), scene: (l) => <P at={[0, 0, 0]} yaw={10} f={l} action="rateau" tenue="plongeur" variante="0" cles={{ fige: 12 }} graine="r" /> },
  { nom: 'embusque', cam: (l) => cam([14, 9, 46], [0, 3, -6], 38, l), scene: (l) => (
    <>
      <P at={[0, 0, -10]} f={l} action="embusque" tenue="photographe" cles={{ leve: 6, flash: 18 }} graine="em" />
      <Rocher at={[0, 0, 2]} />
    </>
  ) },
  { nom: 'photo', cam: (l) => cam([55, 18, 80], [0, 11, 0], 40, l), scene: (l) => <P at={[0, 11, 0]} yaw={-20} f={l} action="photographie" tenue="photographe" cles={{ flash: 14 }} graine="ph" /> },
  { nom: 'decourage', cam: (l) => cam([-10, 11, 48], [0, 9, 0], 38, l), scene: (l) => <P at={[0, 0, 0]} yaw={-10} f={l} action="decourage" tenue="plongeur" variante="0" cles={{ bee: 3, soupir: 14 }} graine="dc" /> },
  { nom: 'soucoupe2', cam: (l) => cam([0, 22, 40], [0, 12, 0], 40, l), scene: (l) => <Soucoupe f={l} at={[0, 12, 0]} yaw={20} taille={2} /> },
  { nom: 'soucoupe', cam: (l) => cam([0, 12, 30], [0, 10, 0], 44, l), scene: (l) => <Soucoupe f={l} trajet={{ de: [-8, 10, -4], a: [22, 12, 2], debut: 2, duree: 26 }} /> },
];
const DUREE = 27;

const sableTex = (() => {
  let t: THREE.CanvasTexture | null = null;
  return () => {
    if (!t) {
      const pal = ['#d9c79c', '#d2bf92', '#e0cfa6', '#cdb98a'];
      t = pixelTexture(16, 16, (x, y) => pal[Math.floor(rnd('sabp', x, y) * pal.length)]);
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.repeat.set(60, 60);
    }
    return t;
  };
})();
const Sable: React.FC = () => {
  const map = useMemo(() => sableTex(), []);
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
      <planeGeometry args={[600, 600]} />
      <meshStandardMaterial map={map} roughness={1} />
    </mesh>
  );
};

export const PoissonGlobeTestPlongeurs: React.FC = () => {
  const frame = useCurrentFrame();
  const { width, height } = useVideoConfig();
  const props = getInputProps() as { essai?: string };
  const seule = SEGS.find((s) => s.nom === props.essai);
  const i = seule ? SEGS.indexOf(seule) : Math.min(SEGS.length - 1, Math.floor(frame / DUREE));
  const seg = SEGS[i];
  const l = seule ? frame : frame - i * DUREE;
  return (
    <AbsoluteFill>
      <Stage width={width} height={height} cam={seg.cam(l)} look={LOOK} shadowSize={40} shadowCenter={[0, 0, 0]}>
        <Sable />
        {seg.scene(l)}
      </Stage>
    </AbsoluteFill>
  );
};
