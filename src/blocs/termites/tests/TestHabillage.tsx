import React from 'react';
import { AbsoluteFill, useCurrentFrame } from 'remotion';
import { Habillage } from '../Habillage';
import { FIN_MARQUE } from '../timing';
import { FinDeVideo } from '../../marque';

// Composition TermitesTestHabillage (durée de toute la vidéo) : le calque global (hook, pastille ANIMAUX,
// sous-titres, filigrane, TOUS les calques fixes) sur un fond de terre rousse, puis la vraie fin de marque.

const Fond: React.FC<{ f: number }> = ({ f }) => (
  <AbsoluteFill
    style={{
      background: `repeating-linear-gradient(170deg, rgba(240,190,140,0.06) 0px, rgba(240,190,140,0) ${60 + 10 * Math.sin(f / 20)}px, rgba(240,190,140,0.05) 120px), radial-gradient(circle at 70% 18%, #C98A55 0%, #8E5532 35%, #5E3520 70%, #3A2012 100%)`,
    }}
  />
);

export const TermitesTestHabillage: React.FC = () => {
  const f = useCurrentFrame();
  if (f >= FIN_MARQUE.from) return <FinDeVideo f={f - FIN_MARQUE.from} />;
  return (
    <AbsoluteFill>
      <Fond f={f} />
      <Habillage f={f} />
    </AbsoluteFill>
  );
};
