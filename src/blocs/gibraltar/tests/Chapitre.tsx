import React from 'react';
import { AbsoluteFill, useCurrentFrame } from 'remotion';
import { CHAPITRES, ChapId } from '../timing';
import { Habillage } from '../Habillage';
import { C1 } from '../chapitres/C1';
import { C2 } from '../chapitres/C2';
import { C3 } from '../chapitres/C3';
import { C4 } from '../chapitres/C4';
import { LIGNE_SEL_C3 } from '../chapitres/C3';
import { LIGNE_14KM_C1 } from '../chapitres/C1';

// Rend un chapitre seul (pour le vérifier) : l'image locale 0 = début du chapitre.
// `habillage` = true pose le calque global (hook, pastille, sous-titres) par-dessus, comme dans la vidéo finale.
const COMPOSANTS = { C1, C2, C3, C4 };
export const ChapitreSeul: React.FC<{ chap: ChapId; habillage?: boolean }> = ({ chap, habillage = false }) => {
  const f = useCurrentFrame() + CHAPITRES[chap].from;
  const C = COMPOSANTS[chap];
  return (
    <AbsoluteFill>
      <C f={f} />
      {habillage ? <Habillage f={f} ligneSel={LIGNE_SEL_C3} ligne14Km={LIGNE_14KM_C1} /> : null}
    </AbsoluteFill>
  );
};
