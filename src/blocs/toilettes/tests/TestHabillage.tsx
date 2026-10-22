import React from 'react';
import { AbsoluteFill, useCurrentFrame } from 'remotion';
import { Habillage } from '../Habillage';
import { FIN_MARQUE } from '../timing';
import { FinDeVideo } from '../../marque';

// Composition ToilettesTestHabillage (durée de toute la vidéo) : le calque global sur un fond neutre, puis la vraie fin de marque.
export const ToilettesTestHabillage: React.FC = () => {
  const f = useCurrentFrame();
  if (f >= FIN_MARQUE.from) return <FinDeVideo f={f - FIN_MARQUE.from} />;
  return (
    <AbsoluteFill style={{ background: 'radial-gradient(circle at 60% 30%, #9fc7e8 0%, #5d8fb8 45%, #3b5f3a 70%, #5a3d26 100%)' }}>
      <Habillage f={f} />
    </AbsoluteFill>
  );
};
