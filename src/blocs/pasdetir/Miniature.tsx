import React from 'react';
import { AbsoluteFill } from 'remotion';
import { Filigrane } from '../marque';
import { C4 } from './chapitres/C4';
import { SHOTS } from './timing';
import { HookMaison, PastilleSerie, SERIE_CHANTIERS, hauteurHookMaison } from '../gratteciel/habillage/index';
import type { LigneHookMaison } from '../gratteciel/habillage/index';

// MINIATURE (couverture) de la vidéo 18 « Comment une dalle de béton devient un pas de tir » : image fixe 1080 × 1920.
// Fond = une image du décollage final de S12 (pas de tir complet au coucher, vapeur dorée, Mondo), titre au style du hook.
// Rendre : npx remotion still src/index.ts PasDeTirMiniature out/blocs/pasdetir/publication/miniature.png --gl=angle

/** Image de S12 utilisée comme fond (réglable). */
export const IMAGE_FOND = SHOTS.S12.to - 12;

export const TITRE_MINIATURE: LigneHookMaison[] = [
  { mots: [{ texte: 'UNE' }, { texte: 'DALLE' }, { texte: '→' }], px: 12, rot: -2 },
  { mots: [{ texte: 'UN', px: 10 }], px: 10, rot: 1 },
  { mots: [{ texte: 'PAS DE TIR', cle: true }], px: 14, rot: 1.5 },
];
const TITRE_HAUT = 230;
export const HAUTEUR_TITRE = hauteurHookMaison(TITRE_MINIATURE);

export const PasDeTirMiniature: React.FC = () => (
  <AbsoluteFill style={{ background: '#000' }}>
    <C4 f={IMAGE_FOND} />
    <AbsoluteFill style={{ pointerEvents: 'none' }}>
      <HookMaison f={40} lignes={TITRE_MINIATURE} sortie={100000} coupe={100000} haut={TITRE_HAUT} cx={540} />
      <PastilleSerie f={0} {...SERIE_CHANTIERS} range={100000} />
      <Filigrane f={60} visible={1} />
    </AbsoluteFill>
  </AbsoluteFill>
);
