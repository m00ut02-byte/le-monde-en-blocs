import React from 'react';
import { AbsoluteFill, useCurrentFrame } from 'remotion';
import { CHAPITRES, ChapId } from '../timing';
import { Habillage } from '../Habillage';
import { C1, POSITION_DEFLECTEUR_C1 } from '../chapitres/C1';
import { C2, POSITION_MILLION_C2, POSITION_TOUR_C2 } from '../chapitres/C2';
import { C3, POSITION_PINCES_C3 } from '../chapitres/C3';
import { C4 } from '../chapitres/C4';

// Rend un chapitre seul (pour le vérifier) : l'image locale 0 = début du chapitre.
// `habillage` = true pose le calque global (hook, pastille, sous-titres) par-dessus, comme dans la vidéo finale.
// L'assemblage branche ici les positions d'étiquettes exportées par les chapitres.
const COMPOSANTS = { C1, C2, C3, C4 };
export const ChapitreSeul: React.FC<{ chap: ChapId; habillage?: boolean }> = ({ chap, habillage = false }) => {
  const f = useCurrentFrame() + CHAPITRES[chap].from;
  const C = COMPOSANTS[chap];
  return (
    <AbsoluteFill>
      <C f={f} />
      {habillage ? <Habillage f={f} positionDeflecteur={POSITION_DEFLECTEUR_C1} positionMillion={POSITION_MILLION_C2} positionTour={POSITION_TOUR_C2} positionPinces={POSITION_PINCES_C3} /> : null}
    </AbsoluteFill>
  );
};
