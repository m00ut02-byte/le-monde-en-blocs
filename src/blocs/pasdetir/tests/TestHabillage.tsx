import React from 'react';
import { AbsoluteFill, useCurrentFrame } from 'remotion';
import { Habillage } from '../Habillage';
import { FIN_MARQUE } from '../timing';
import { FinDeVideo } from '../../marque';

// Composition PasDeTirTestHabillage (durée de toute la vidéo) : le calque global sur un fond neutre, puis la vraie fin de marque.
// En S03, « DÉFLECTEUR » est montré avec un point visé (pointillé), pour contrôler l'option `pointe`.
export const PasDeTirTestHabillage: React.FC = () => {
  const f = useCurrentFrame();
  if (f >= FIN_MARQUE.from) return <FinDeVideo f={f - FIN_MARQUE.from} />;
  return (
    <AbsoluteFill style={{ background: 'radial-gradient(circle at 55% 30%, #9fc7e8 0%, #6f9cc4 40%, #5d6b78 70%, #4a3a2c 100%)' }}>
      <Habillage f={f} positionDeflecteur={() => ({ x: 600, y: 380, pointe: { x: 420, y: 900 } })} />
    </AbsoluteFill>
  );
};
