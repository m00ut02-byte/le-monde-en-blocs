import React from 'react';
import { useCurrentFrame } from 'remotion';
import { CHAPITRES, ChapId } from '../timing';
import { C1 } from '../chapitres/C1';
import { C2 } from '../chapitres/C2';
import { C3 } from '../chapitres/C3';
import { C4 } from '../chapitres/C4';
import { C5 } from '../chapitres/C5';

// Rend un chapitre seul (pour le vérifier) : l'image locale 0 = début du chapitre.
const COMPOSANTS = { C1, C2, C3, C4, C5 };
export const ChapitreSeul: React.FC<{ chap: ChapId }> = ({ chap }) => {
  const f = useCurrentFrame() + CHAPITRES[chap].from;
  const C = COMPOSANTS[chap];
  return <C f={f} />;
};
