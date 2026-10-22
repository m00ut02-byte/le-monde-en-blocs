import React from 'react';
import { AbsoluteFill, useCurrentFrame } from 'remotion';
import { Habillage } from '../Habillage';
import { FIN_MARQUE } from '../timing';
import { FinDeVideo } from '../../marque';

// Composition DinosTestHabillage (durée de toute la vidéo) : le calque global sur un fond de forêt neutre, puis la vraie fin de marque.
export const DinosTestHabillage: React.FC = () => {
  const f = useCurrentFrame();
  if (f >= FIN_MARQUE.from) return <FinDeVideo f={f - FIN_MARQUE.from} />;
  return (
    <AbsoluteFill style={{ background: 'radial-gradient(circle at 55% 28%, #e8d9a0 0%, #9fb87a 30%, #4f7a3c 60%, #2f4a26 82%, #4a3420 100%)' }}>
      <Habillage f={f} />
    </AbsoluteFill>
  );
};
