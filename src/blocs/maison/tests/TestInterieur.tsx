import React from 'react';
import { AbsoluteFill, useCurrentFrame } from 'remotion';
import type { Cam, V3 } from '../../kit/camera';
import { Stage, Look } from '../../kit/Stage';
import { FenetreCuisine, InterieurMaison, REPERES_INTERIEUR } from '../decors/Interieur';
import { ETATS_MAISON, LOOKS_MAISON, MaisonTerrain } from '../decors/Maison';

// Banc d'essai de la brique « intérieur » (300 images, 6 plans de 50) : S06 fuite et seau (caméra salon), S10 poêle et
// chaleur qui file (poele), S11 chaleur sous la laine, S12 vapeur (coupeInterieure), S13 fenêtre embuée et moisissure
// (fenetre), S14 VMC et désembuage (vmc, puis retour sur la fenêtre). Cube bleu = place et taille conseillées de Mondo.
// La maison est la vraie brique (`MaisonTerrain`, `coupe` = 1, états `ETATS_MAISON` du plan).
// Props : { plan?: 'S06' | 'S10' | 'S11' | 'S12' | 'S13' | 'S14', l?: image locale (0…49) } pour une image fixe.

const PLANS = ['S06', 'S10', 'S11', 'S12', 'S13', 'S14'] as const;
const R = REPERES_INTERIEUR;
const lis = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

const L = LOOKS_MAISON;
const E = ETATS_MAISON;

const MondoCube: React.FC<{ at: V3 }> = ({ at }) => (
  <mesh position={at}>
    <boxGeometry args={[0.9, 0.9, 0.9]} />
    <meshStandardMaterial color="#1f6cf0" roughness={0.6} transparent opacity={0.85} />
  </mesh>
);

export const MaisonTestInterieur: React.FC<{ plan?: (typeof PLANS)[number]; l?: number }> = ({ plan, l: lFixe }) => {
  const frame = useCurrentFrame();
  const k = plan ? PLANS.indexOf(plan) : Math.min(5, Math.floor(frame / 50));
  const l = plan ? lFixe ?? 25 : frame - k * 50;
  const f = plan ? k * 50 + l : frame;
  let cam: Cam = R.cameras.salon;
  let look: Look = L.pluie;
  let scene: React.ReactNode = null;
  if (k === 0) {
    scene = (
      <>
        <MaisonTerrain f={f} look="pluie" {...E.S06} />
        <InterieurMaison f={f} look="pluie" toit="plat" fuite={0.25 + (l / 49) * 0.75} goutteTete={30} />
        <MondoCube at={R.mondo.s06} />
      </>
    );
  } else if (k === 1 || k === 2) {
    cam = R.cameras.poele;
    look = L.nuitHiver;
    const laine = k === 2 ? lis(0, 15, l) : 0;
    scene = (
      <>
        <MaisonTerrain f={f} look="nuitHiver" {...E.S10} fonteToit={k === 1 ? lis(10, 49, l) : 0} isolant={laine} />
        <InterieurMaison f={f} look="nuitHiver" poele={k === 1 ? lis(0, 8, l) : 1} chaleur={k === 1 ? lis(4, 26, l) : 1} isolant={laine} />
        {k === 1 ? <MondoCube at={R.mondo.s10} /> : null}
      </>
    );
  } else if (k === 3) {
    cam = R.cameras.coupeInterieure;
    look = L.interieur;
    scene = (
      <>
        <MaisonTerrain f={f} look="interieur" {...E.S12} />
        <InterieurMaison f={f} look="interieur" poele={1} vapeur={lis(0, 35, l)} />
      </>
    );
  } else if (k === 4 || (k === 5 && l >= 35)) {
    cam = R.cameras.fenetre;
    look = L.interieur;
    scene =
      k === 4 ? (
        <FenetreCuisine f={f} buee={lis(0, 25, l)} gouttes={lis(14, 40, l)} moisissure={lis(8, 49, l)} />
      ) : (
        <FenetreCuisine f={f} buee={1} gouttes={1} moisissure={1} desembue={lis(35, 49, l)} />
      );
  } else {
    cam = R.cameras.vmc;
    look = L.interieur;
    scene = (
      <>
        <MaisonTerrain f={f} look="interieur" {...E.S12} />
        <InterieurMaison f={f} look="interieur" poele={1} vapeur={1} vmc={lis(0, 14, l)} aspiration={lis(10, 34, l)} />
      </>
    );
  }
  return (
    <AbsoluteFill style={{ background: '#000' }}>
      <Stage width={1080} height={1920} cam={cam} look={look} shadowSize={9} shadowCenter={[1.5, 2, 0]} frame={f}>
        {scene}
      </Stage>
    </AbsoluteFill>
  );
};
