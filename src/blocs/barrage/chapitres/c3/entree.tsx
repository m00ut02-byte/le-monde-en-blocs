import React from 'react';
import { AbsoluteFill, Composition, registerRoot, useCurrentFrame } from 'remotion';
import { CHAPITRES } from '../../timing';
import { Habillage } from '../../Habillage';
import { C3 } from '../C3';

// Point d'entrée de contrôle du chapitre C3 (n'enregistre que ses compositions : on peut rendre même si
// un fichier d'un autre agent est en chantier ailleurs). Usage :
//   npx remotion render src/blocs/barrage/chapitres/c3/entree.tsx C3Controle out.mp4 --gl=angle --concurrency=2
// C3Controle = le chapitre + le calque global (pastille, sous-titres) pour juger l'écran complet.
const Seul: React.FC = () => <C3 f={useCurrentFrame() + CHAPITRES.C3.from} />;
const Controle: React.FC = () => {
  const f = useCurrentFrame() + CHAPITRES.C3.from;
  return (
    <AbsoluteFill>
      <C3 f={f} />
      <Habillage f={f} />
    </AbsoluteFill>
  );
};
const D = CHAPITRES.C3.to - CHAPITRES.C3.from;
const Racine: React.FC = () => (
  <>
    <Composition id="BarrageC3" component={Seul} durationInFrames={D} fps={30} width={1080} height={1920} />
    <Composition id="C3Controle" component={Controle} durationInFrames={D} fps={30} width={1080} height={1920} />
  </>
);
registerRoot(Racine);
