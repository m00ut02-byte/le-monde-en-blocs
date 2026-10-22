import React from 'react';
import { AbsoluteFill, useCurrentFrame } from 'remotion';
import type { Cam, V3 } from '../../kit/camera';
import { Stage, Look } from '../../kit/Stage';
import { ETATS_MAISON, InterieurMaison, LOOKS_MAISON, MaisonTerrain } from '../../maison/decors/index';
import { PlomberieMaison, REPERES_PLOMBERIE, ReservoirCoupe } from '../decors/Plomberie';

// Banc d'essai de la brique « plomberie » (300 images, 7 plans de 43) dans la vraie maison ouverte de la vidéo 14 :
// S03 (cuvette + tuyaux), S04 (gros plan du réservoir), S05 (odeurs), S06 (siphon), S07 (chasse + lavabo aspiré),
// S08 (ventilation + air), S15 (rouleau, verrou). Cube bleu = place et taille de Mondo.
// Props : { plan?: 'S03' | … | 'S15', l?: image locale (0…42) } pour une image fixe.

const PLANS = ['S03', 'S04', 'S05', 'S06', 'S07', 'S08', 'S15'] as const;
const N = 43;
const R = REPERES_PLOMBERIE;
const lis = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

const MondoCube: React.FC<{ at: V3 }> = ({ at }) => (
  <mesh position={at}>
    <boxGeometry args={[0.55, 0.9, 0.55]} />
    <meshStandardMaterial color="#1f6cf0" roughness={0.6} transparent opacity={0.85} />
  </mesh>
);

export const ToilettesTestPlomberie: React.FC<{ plan?: (typeof PLANS)[number]; l?: number }> = ({ plan, l: lFixe }) => {
  const frame = useCurrentFrame();
  const k = plan ? PLANS.indexOf(plan) : Math.min(PLANS.length - 1, Math.floor(frame / N));
  const l = plan ? lFixe ?? 30 : frame - k * N;
  const f = k * N + l;
  const p = PLANS[k];
  let cam: Cam = R.cameras.salleDeBain;
  let look: Look = LOOKS_MAISON.printemps;
  let ombre = R.ombres.salleDeBain;
  let scene: React.ReactNode;
  const maison = (
    <>
      <MaisonTerrain f={f} look="printemps" {...ETATS_MAISON.S15} coupe={1} />
      <InterieurMaison f={f} look="printemps" />
    </>
  );
  if (p === 'S04') {
    cam = R.cameras.reservoir;
    look = LOOKS_MAISON.interieur;
    ombre = R.ombres.reservoir;
    scene = <ReservoirCoupe f={f} chasse={l / (N - 1)} />;
  } else {
    let props: React.ComponentProps<typeof PlomberieMaison> = { f, cuvette: 1 };
    let mondo: V3 | null = null;
    if (p === 'S03') props = { f, cuvette: lis(0, 34, l) };
    else if (p === 'S05') {
      cam = R.cameras.siphon;
      ombre = R.ombres.siphon;
      props = { f, cuvette: 1, odeurs: lis(0, 36, l) };
    } else if (p === 'S06') {
      cam = R.cameras.siphon;
      ombre = R.ombres.siphon;
      props = { f, cuvette: 1, odeurs: 1, siphon: lis(4, 30, l) };
    } else if (p === 'S07') {
      cam = R.cameras.lavabo;
      ombre = R.ombres.lavabo;
      props = { f, cuvette: 1, siphon: 1, chasse: lis(0, 30, l), devale: lis(2, 36, l), aspiration: lis(8, 40, l) };
      mondo = R.mondo.s07;
    } else if (p === 'S08') {
      cam = R.cameras.colonne;
      ombre = R.ombres.colonne;
      props = { f, cuvette: 1, siphon: 1, ventilation: lis(0, 26, l), air: lis(22, 42, l) };
    } else if (p === 'S15') {
      props = { f, cuvette: 1, siphon: 1, ventilation: 1, rouleau: lis(0, 14, l), verrou: lis(10, 26, l) };
      mondo = R.mondo.s15;
    }
    scene = (
      <>
        {maison}
        <PlomberieMaison {...props} />
        {mondo ? <MondoCube at={mondo} /> : null}
      </>
    );
  }
  return (
    <AbsoluteFill style={{ background: '#000' }}>
      <Stage width={1080} height={1920} cam={cam} look={look} shadowSize={ombre} shadowCenter={p === 'S04' ? [0, 0.1, 0] : R.centreOmbres} frame={f}>
        {scene}
      </Stage>
    </AbsoluteFill>
  );
};
