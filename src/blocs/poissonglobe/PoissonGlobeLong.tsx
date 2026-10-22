import React from 'react';
import { AbsoluteFill, Sequence, useCurrentFrame } from 'remotion';
import { CHAPITRES, ChapId, FIN_MARQUE } from './timing';
import { Habillage } from './Habillage';
import { FinDeVideo } from '../marque';
import { C1 } from './chapitres/C1';
import { C2 } from './chapitres/C2';
import { C3 } from './chapitres/C3';
import { C4 } from './chapitres/C4';
import { C5 } from './chapitres/C5';

// Vidéo complète « le poisson-globe qui dessine des cercles » (série ANIMAUX).
//  1) Les chapitres C1…C5 : chacun est une <Sequence> calée sur CHAPITRES (donc sur la voix) et reçoit
//     l'image GLOBALE. Le dernier (C5) finit à SHOTS.S16.to.
//  2) La FIN DE MARQUE (module src/blocs/marque, identique à chaque vidéo) : coupe franche après S16,
//     de FIN_MARQUE.from à FIN_MARQUE.to (42 images), image LOCALE (0 = première image de la fin).
//  3) Le calque 2D global (hook, pastille « ANIMAUX », sous-titres, filigrane de la chaîne) par-dessus
//     les chapitres ; il ne dessine plus rien à partir de FIN_MARQUE.from (la fin est seule à l'écran).
//  4) Le son : rendu MUET, le mixage (public/blocs/poissonglobe/mix.wav) est ajouté ensuite par ffmpeg.

const ORDRE: ChapId[] = ['C1', 'C2', 'C3', 'C4', 'C5'];
const COMPOSANTS: Record<ChapId, React.FC<{ f: number }>> = { C1, C2, C3, C4, C5 };
const FIN_DUREE = FIN_MARQUE.to - FIN_MARQUE.from;

/** Rend le chapitre `id` avec l'image globale (l'image locale de la Sequence + son début). */
const Chapitre: React.FC<{ id: ChapId }> = ({ id }) => {
  const f = useCurrentFrame() + CHAPITRES[id].from;
  const C = COMPOSANTS[id];
  return <C f={f} />;
};

/** Fin de marque : `useCurrentFrame()` est déjà l'image locale de la Sequence. */
const FinMarque: React.FC = () => <FinDeVideo f={useCurrentFrame()} duree={FIN_DUREE} />;

export const PoissonGlobeLong: React.FC = () => {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill style={{ background: '#000' }}>
      {ORDRE.map((id) => (
        <Sequence key={id} from={CHAPITRES[id].from} durationInFrames={CHAPITRES[id].to - CHAPITRES[id].from} name={id}>
          <Chapitre id={id} />
        </Sequence>
      ))}
      <Sequence from={FIN_MARQUE.from} durationInFrames={FIN_DUREE} name="Fin de marque">
        <FinMarque />
      </Sequence>
      <Habillage f={f} />
    </AbsoluteFill>
  );
};
