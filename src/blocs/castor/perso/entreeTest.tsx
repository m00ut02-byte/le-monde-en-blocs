import React from 'react';
import { Composition, registerRoot } from 'remotion';
import { BarrageTestCastor } from '../../barrage/tests/TestCastor';
import { BarrageCastor } from '../BarrageCastor';
import { DURATION as CASTOR_DURATION } from '../timing';

// Point d'entrée de contrôle de l'animateur du castor : ne regroupe QUE ses compositions,
// pour pouvoir rendre pendant que d'autres agents ont des fichiers en chantier dans src/Root.tsx.
// Usage : npx remotion still src/blocs/castor/perso/entreeTest.tsx BarrageTestCastor out.png --frame=30 --gl=angle
const Racine: React.FC = () => (
  <>
    <Composition id="BarrageTestCastor" component={BarrageTestCastor} durationInFrames={300} fps={30} width={1080} height={1920} />
    <Composition id="BarrageCastor" component={BarrageCastor} durationInFrames={CASTOR_DURATION} fps={30} width={1080} height={1920} />
  </>
);
registerRoot(Racine);
