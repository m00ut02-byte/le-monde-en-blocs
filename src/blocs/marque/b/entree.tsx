import React from 'react';
import { Composition, registerRoot } from 'remotion';
import { MarqueBLogo, MarqueBPlanche } from './Planche';

// Piste B — entrée de rendu autonome : seulement les deux compositions de la piste, déclarées comme dans
// src/Root.tsx. Sert à rendre la piste B même quand un autre fichier du projet est en chantier :
//   npx remotion still src/blocs/marque/b/entree.tsx MarqueBLogo <sortie.png> --frame=0 --gl=angle --log=error
const Racine: React.FC = () => (
  <>
    <Composition id="MarqueBLogo" component={MarqueBLogo} durationInFrames={90} fps={30} width={1080} height={1080} />
    <Composition id="MarqueBPlanche" component={MarqueBPlanche} durationInFrames={90} fps={30} width={1600} height={2000} />
  </>
);

registerRoot(Racine);
