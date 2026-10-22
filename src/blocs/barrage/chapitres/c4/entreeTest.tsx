import React from 'react';
import { AbsoluteFill, Composition, registerRoot, useCurrentFrame } from 'remotion';
import { CHAPITRES } from '../../timing';
import { Habillage } from '../../Habillage';
import { C4 } from '../C4';

// Point d'entrée de contrôle du réalisateur de C4 : ne déclare QUE ses compositions (rendu possible
// même si d'autres fichiers du projet sont en chantier).
//  - BarrageC4 : le chapitre seul (image locale 0 = début du chapitre), comme dans src/Root.tsx ;
//  - BarrageC4Habille : le chapitre + le calque global (hook, pastille, sous-titres) pour juger l'écran ;
//  - BarrageC4Cles : une image par numéro d'image GLOBAL donné dans les props (contrôle rapide : un seul
//    lancement pour toute une série d'images clés, habillées).
// Usage : npx remotion still src/blocs/barrage/chapitres/c4/entreeTest.tsx BarrageC4Habille out.png --frame=N --gl=angle
//         npx remotion render src/blocs/barrage/chapitres/c4/entreeTest.tsx BarrageC4Cles dossier --sequence
//             --image-format=jpeg --props='{"images":[600,660,700]}' --gl=angle --concurrency=2
const Seul: React.FC = () => <C4 f={useCurrentFrame() + CHAPITRES.C4.from} />;
const Habille: React.FC = () => {
  const f = useCurrentFrame() + CHAPITRES.C4.from;
  return (
    <AbsoluteFill>
      <C4 f={f} />
      <Habillage f={f} />
    </AbsoluteFill>
  );
};
type PropsCles = { images: number[]; nu?: boolean };
const Cles: React.FC<PropsCles> = ({ images, nu }) => {
  const f = images[Math.min(images.length - 1, useCurrentFrame())];
  return (
    <AbsoluteFill>
      <C4 f={f} />
      {nu ? null : <Habillage f={f} />}
    </AbsoluteFill>
  );
};
const duree = CHAPITRES.C4.to - CHAPITRES.C4.from;
const Racine: React.FC = () => (
  <>
    <Composition id="BarrageC4" component={Seul} durationInFrames={duree} fps={30} width={1080} height={1920} />
    <Composition id="BarrageC4Habille" component={Habille} durationInFrames={duree} fps={30} width={1080} height={1920} />
    <Composition
      id="BarrageC4Cles"
      component={Cles}
      defaultProps={{ images: [CHAPITRES.C4.from] }}
      calculateMetadata={({ props }) => ({ durationInFrames: Math.max(1, props.images.length) })}
      durationInFrames={1}
      fps={30}
      width={1080}
      height={1920}
    />
  </>
);
registerRoot(Racine);
