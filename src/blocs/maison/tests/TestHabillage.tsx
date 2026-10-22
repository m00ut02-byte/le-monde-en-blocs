import React from 'react';
import { AbsoluteFill, useCurrentFrame } from 'remotion';
import { Habillage } from '../Habillage';
import { FIN_MARQUE } from '../timing';
import { FinDeVideo } from '../../marque';
import { Lettres } from '../habillage/index';
import { traitPanneau } from '../../tunnel/habillage/index';

// Composition MaisonTestHabillage (durée de toute la vidéo) : le calque global sur un fond neutre (ciel, herbe, terre
// en coupe, comme la vue coupe), puis la vraie fin de marque. Prop `lettrage` : bande de contrôle des signes du lettrage.
export const MaisonTestHabillage: React.FC<{ lettrage?: boolean }> = ({ lettrage = false }) => {
  const f = useCurrentFrame();
  if (f >= FIN_MARQUE.from) return <FinDeVideo f={f - FIN_MARQUE.from} />;
  return (
    <AbsoluteFill style={{ background: 'linear-gradient(180deg, #9fc7e8 0%, #7fb0d8 38%, #4f8a3a 45%, #6b4a2c 47%, #5a3d26 70%, #3f2a1a 100%)' }}>
      <Habillage f={f} />
      {lettrage ? (
        <div style={{ position: 'absolute', left: 60, top: 860, display: 'flex', flexDirection: 'column', gap: 24 }}>
          <Lettres texte="→ É È Ê ≈ / ' :" {...traitPanneau(10, '#FFFFFF')} />
          <Lettres texte="L'HIVER : POÊLE GÈLE BÉTON" {...traitPanneau(7, '#FFD43B')} />
        </div>
      ) : null}
    </AbsoluteFill>
  );
};
