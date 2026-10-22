import React from 'react';
import { AbsoluteFill, Sequence, useCurrentFrame } from 'remotion';
import { CHAPITRES, ChapId, FIN_MARQUE } from './timing';
import { Habillage } from './Habillage';
import { FinDeVideo } from '../marque';
import { C1, POSITION_PIEUX_C1 } from './chapitres/C1';
import { C2, POSITION_OSSATURE_C2, POSITION_NOYAU_C2 } from './chapitres/C2';
import { C3, POSITION_660T_C3, POSITION_AMORTISSEUR_C3 } from './chapitres/C3';
import { C4, POSITION_SKYLOBBY_C4 } from './chapitres/C4';

// Vidéo complète « comment 100 étages deviennent un gratte-ciel » (série CHANTIERS).
//  1) Les chapitres C1…C4 : chacun est une <Sequence> calée sur CHAPITRES (donc sur la voix) et reçoit
//     l'image GLOBALE. Le dernier (C4) finit à SHOTS.S12.to.
//  2) La FIN DE MARQUE (module src/blocs/marque, identique à chaque vidéo) : coupe franche après S12,
//     de FIN_MARQUE.from à FIN_MARQUE.to (42 images), image LOCALE (0 = première image de la fin).
//  3) Le calque 2D global (hook, pastille CHANTIERS, sous-titres, filigrane de la chaîne) par-dessus
//     les chapitres ; il ne dessine plus rien à partir de FIN_MARQUE.from (la fin est seule à l'écran).
//  4) Le son : rendu MUET, le mixage (public/blocs/gratteciel/mix.wav) est ajouté ensuite par ffmpeg.

const ORDRE: ChapId[] = ['C1', 'C2', 'C3', 'C4'];
const COMPOSANTS: Record<ChapId, React.FC<{ f: number }>> = { C1, C2, C3, C4 };
const FIN_DUREE = FIN_MARQUE.to - FIN_MARQUE.from;

/** Rend le chapitre `id` avec l'image globale (l'image locale de la Sequence + son début). */
const Chapitre: React.FC<{ id: ChapId }> = ({ id }) => {
  const f = useCurrentFrame() + CHAPITRES[id].from;
  const C = COMPOSANTS[id];
  return <C f={f} />;
};

/** Fin de marque : `useCurrentFrame()` est déjà l'image locale de la Sequence. */
const FinMarque: React.FC = () => <FinDeVideo f={useCurrentFrame()} duree={FIN_DUREE} />;

export const GratteCielLong: React.FC = () => {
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
      <Habillage f={f} positionPieux={POSITION_PIEUX_C1} positionOssature={POSITION_OSSATURE_C2} positionNoyau={POSITION_NOYAU_C2} position660T={POSITION_660T_C3} positionAmortisseur={POSITION_AMORTISSEUR_C3} positionSkyLobby={POSITION_SKYLOBBY_C4} />
    </AbsoluteFill>
  );
};
