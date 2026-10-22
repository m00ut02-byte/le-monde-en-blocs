import React from 'react';
import type { Cam } from '../../kit/camera';
import { E, kf, wobble, wobbleCos } from '../../../anim/motion';
import { Mascotte } from './Mascotte';
import { FOND_JOUR, LAMPE_JOUR, Studio } from './Studio';
import type { Cran, Expression, Parole } from './visage';

// Démonstration « narrateur » (3 s, 90 images) : Mondo ne reste jamais figée.
// Elle respire, flotte, cligne et regarde toute seule (vie), et chaque changement d'expression
// est porté par le corps : anticipation, étirement, rebond amorti, tête qui penche, lune qui sursaute.
//   0-29  neutre, elle parle (bouches de parole)   ·   30-54  curieuse (se penche vers ce qu'elle regarde)
//   55-71 surprise (sursaut)                        ·   72-89  clin d'œil (petit bond de joie)

const CAM: Cam = { pos: [0, 1.25, 9.7], target: [0, 1.08, 0], fov: 17 };
/** Bouches de parole, une toutes les 3 images (à remplacer par le minutage des mots de la voix). */
const SYLLABES: Parole[] = [0, 1, 2, 1, 3, 2, 1, 0, 2, 1];

export const DemoVie: React.FC<{ f: number; taille: number }> = ({ f, taille }) => {
  const expression: Expression = f < 30 ? 'neutre' : f < 55 ? 'curieux' : f < 72 ? 'surpris' : 'clin';
  const regard: [Cran, Cran] | undefined = f < 30 ? undefined : f < 55 ? [1, -1] : [0, 0];
  const parole = f < 30 ? SYLLABES[Math.floor(f / 3) % SYLLABES.length] : undefined;
  // écrasement / étirement : petit tassement d'anticipation avant chaque changement, puis rebond amorti
  const ecrase =
    1 +
    (parole ? 0.012 * parole : 0) +
    kf(f, [[25, 0], [29, -0.07], [30, 0]]) +
    wobbleCos(f, 30, 0.1, 3, 7) +
    kf(f, [[52, 0], [54, -0.12], [55, 0]]) +
    wobbleCos(f, 55, 0.24, 3.4, 6.5) +
    kf(f, [[68, 0], [71, -0.14], [72, 0]]) +
    wobbleCos(f, 72, 0.12, 3, 7);
  // elle se penche vers ce qui l'intrigue, sursaute, puis fait un petit bond
  const lacet = kf(f, [[30, 0], [37, 16, E.outBack], [54, 16], [57, 0]]);
  const roulis = kf(f, [[30, 0], [38, 9, E.outBack], [54, 9], [57, 0]]) + wobble(f, 72, -9, 2.4, 5);
  const tangage = kf(f, [[30, 0], [37, -6, E.out], [54, -6], [57, 0]]);
  const saut = kf(f, [[55, 0], [59, 0.22, E.out], [64, 0, E.in]]) + kf(f, [[72, 0], [77, 0.3, E.out], [83, 0, E.in]]);
  return (
    <Studio width={taille} height={taille} cam={CAM} fond={{ ...FOND_JOUR, rayon: 3.3 }} halo={[0, 0.95, -6]} lampe={LAMPE_JOUR} contreJour={7} ombre={{ at: [0, 0, 0], taille: [1.3 - saut, 0.9 - saut], couleur: '#b85a00', force: 0.3 - saut * 0.4 }}>
      <Mascotte
        f={f}
        expression={expression}
        regard={regard}
        parole={parole}
        paupiere={f >= 55 ? 0 : undefined}
        joues={f >= 72}
        ecrase={ecrase}
        hauteur={0.3 + saut}
        rot={[tangage, lacet, roulis]}
        luneDecal={[0, wobble(f, 55, 0.35, 2.6, 5) + wobble(f, 72, 0.25, 2.6, 5), 0]}
      />
    </Studio>
  );
};
