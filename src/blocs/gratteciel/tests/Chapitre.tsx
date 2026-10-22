import React from 'react';
import { AbsoluteFill, useCurrentFrame } from 'remotion';
import { CHAPITRES, ChapId } from '../timing';
import { Habillage } from '../Habillage';
import { C1, POSITION_PIEUX_C1 } from '../chapitres/C1';
import { C2, POSITION_OSSATURE_C2, POSITION_NOYAU_C2 } from '../chapitres/C2';
import { C3, POSITION_660T_C3, POSITION_AMORTISSEUR_C3 } from '../chapitres/C3';
import { C4, POSITION_SKYLOBBY_C4 } from '../chapitres/C4';

// Rend un chapitre seul (pour le vérifier) : l'image locale 0 = début du chapitre.
// `habillage` = true pose le calque global (hook, pastille, sous-titres) par-dessus, comme dans la vidéo finale.
const COMPOSANTS = { C1, C2, C3, C4 };
export const ChapitreSeul: React.FC<{ chap: ChapId; habillage?: boolean }> = ({ chap, habillage = false }) => {
  const f = useCurrentFrame() + CHAPITRES[chap].from;
  const C = COMPOSANTS[chap];
  return (
    <AbsoluteFill>
      <C f={f} />
      {habillage ? <Habillage f={f} positionPieux={POSITION_PIEUX_C1} positionOssature={POSITION_OSSATURE_C2} positionNoyau={POSITION_NOYAU_C2} position660T={POSITION_660T_C3} positionAmortisseur={POSITION_AMORTISSEUR_C3} positionSkyLobby={POSITION_SKYLOBBY_C4} /> : null}
    </AbsoluteFill>
  );
};
