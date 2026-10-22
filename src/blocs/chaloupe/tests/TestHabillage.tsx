import React from 'react';
import { AbsoluteFill, useCurrentFrame } from 'remotion';
import { Habillage } from '../Habillage';
import { FIN_MARQUE } from '../timing';
import { FinDeVideo } from '../../marque';

// Composition ChaloupeTestHabillage (durée de toute la vidéo) : le calque global (hook, pastille HISTOIRES VRAIES,
// sous-titres, filigrane, TOUS les calques fixes) sur un fond sombre de mer de nuit qui ondule, puis la vraie fin de marque.

const Fond: React.FC<{ f: number }> = ({ f }) => (
  <AbsoluteFill
    style={{
      background: `repeating-linear-gradient(170deg, rgba(160,190,230,0.06) 0px, rgba(160,190,230,0) ${60 + 10 * Math.sin(f / 20)}px, rgba(160,190,230,0.05) 120px), radial-gradient(circle at 70% 18%, #3A4E6E 0%, #16243A 35%, #0B1626 70%, #060C16 100%)`,
    }}
  />
);

export const ChaloupeTestHabillage: React.FC = () => {
  const f = useCurrentFrame();
  if (f >= FIN_MARQUE.from) return <FinDeVideo f={f - FIN_MARQUE.from} />;
  return (
    <AbsoluteFill>
      <Fond f={f} />
      <Habillage f={f} />
    </AbsoluteFill>
  );
};
