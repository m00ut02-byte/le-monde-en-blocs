import React from 'react';
import { AbsoluteFill } from 'remotion';
import { Stage } from '../../../kit/Stage';
import type { Cam } from '../../../kit/camera';
import { ETATS_MAISON, InterieurMaison, LOOKS_MAISON, MaisonTerrain, REPERES_INTERIEUR as RI, orbiteMaison } from '../../decors/index';
import { GESTES as G, LUMIERE_MONDO, MondoGuide } from '../../../marque';
import type { MondoGuideProps } from '../../../marque';
import { SHOTS, motDe } from '../../timing';
import { H, W, derive, lerp, lin, mixCam, secousse, ss } from './commun';

// S06 — « Tu poses un toit plat. Mais l'eau y stagne, s'infiltre, et il pleut dans ton salon. »
// Plongée sur la maison sans toit sous la pluie (on voit le salon par le haut) : le toit plat apparaît et tombe et claque sur « plat », la flaque s'étale dessus
// sur « stagne ». Sur « s'infiltre », le pignon droit s'envole et la caméra plonge dans le salon : tache au plafond,
// gouttes qui tombent dans le seau. Mondo (moment 1, l'habitant) tient l'anse du seau avec sa lune, regarde la fuite ;
// une goutte lui tombe sur la tête juste après « pleut » (sursaut), puis il nous regarde, dépité.

const P = SHOTS.S06;
export const S06_INSTANTS = {
  plat: motDe('L06', 'plat'),
  stagne: motDe('L06', 'stagne'),
  infiltre: motDe('L06', 'infiltre'),
  pleut: motDe('L06', 'pleut'),
};
const I = S06_INSTANTS;
/** le toit plat touche (impact de `poseToit` à 0,45) pile sur « plat » */
const TOIT = [I.plat - 12, I.plat + 15] as const;
/** la maison s'ouvre (le pignon droit s'envole) sur « s'infiltre » */
const OUVRE = [I.infiltre, I.infiltre + 20] as const;
/** plongée de la caméra vers le salon */
const PLONGE = [I.infiltre - 10, I.infiltre + 14] as const;
/** la goutte tombe sur la tête de Mondo juste après « pleut » */
export const GOUTTE_TETE = I.pleut + 4;

// ——— caméras ———
/** plongée 3/4 depuis la face coupée : le toit plat remplit la largeur, la flaque se lit dessus */
const HAUT_A = orbiteMaison([0.8, 1.7, -0.1], 79, 31, 20, 40);
const HAUT_B = orbiteMaison([0.8, 1.7, -0.1], 77, 30, 18.5, 40);
/** le salon en coupe : plafond y ≈ 420, sol y ≈ 1150 (au-dessus des sous-titres), Mondo et le seau au milieu */
const SALON_A = orbiteMaison([1.6, 0.7, 1.3], 86, 8, 12.4, 36);
const SALON_B = orbiteMaison([1.6, 0.72, 1.28], 84, 8, 11.7, 36);

export const camS06 = (f: number): Cam => {
  if (f < PLONGE[0]) return derive(secousse(mixCam(HAUT_A, HAUT_B, ss(P.from, PLONGE[0], f)), f, I.plat + 1, 0.1), f, 0.06);
  if (f < PLONGE[1]) return derive(mixCam(HAUT_B, SALON_A, ss(PLONGE[0], PLONGE[1], f), true), f, 0.06 - 0.03 * lin(PLONGE[0], PLONGE[1], f));
  return derive(mixCam(SALON_A, SALON_B, lin(PLONGE[1], P.to, f)), f, 0.03);
};

// ——— Mondo, l'habitant ———
export const propsMondoS06 = (f: number): MondoGuideProps => ({
  f,
  cam: camS06,
  depuis: P.from,
  monde: { at: RI.mondo.s06, taille: RI.mondo.taille },
  lumiere: LUMIERE_MONDO.studio,
  expression: 'inquiet',
  gestes: [
    // sa lune tient l'anse du seau tout le plan
    G.tirer({ debut: P.from - 12, fin: P.to + 30, prise: RI.seau.anse, coups: [] }),
    // la maison s'ouvre : il lève les yeux vers la tache du plafond
    G.regarder({ debut: OUVRE[0] + 10, fin: GOUTTE_TETE - 3, vers: RI.fuite, tete: 1 }),
    G.sursauter({ a: GOUTTE_TETE, force: 1.1 }),
    // puis il nous regarde, dépité
    G.exprimer({ debut: GOUTTE_TETE + 11, fin: P.to + 20, expression: 'triste' }),
    G.regarder({ debut: GOUTTE_TETE + 11, fin: P.to + 20, vers: [0, 0], tete: 0.6 }),
  ],
});

/** niveau d'eau du seau (la fuite) : un fond d'eau dès le début (le seau doit être là quand la maison s'ouvre), puis il monte */
export const fuiteS06 = (f: number) => 0.06 + 0.3 * lin(I.infiltre, P.to, f);

export const PlanS06: React.FC<{ f: number }> = ({ f }) => {
  const poseToit = lin(TOIT[0], TOIT[1], f);
  const flaqueToit = lin(I.stagne - 2, I.stagne + 26, f);
  const coupe = lin(OUVRE[0], OUVRE[1], f);
  return (
    <AbsoluteFill>
      <Stage width={W} height={H} cam={camS06(f)} look={LOOKS_MAISON.pluie} frame={f} shadowSize={lerp(12, 7, ss(PLONGE[0], PLONGE[1], f))}>
        <MaisonTerrain f={f} look="pluie" {...ETATS_MAISON.S05} toit={f < TOIT[0] ? 'aucun' : 'plat'} poseToit={poseToit} pluie={1} flaqueToit={flaqueToit} coupe={coupe} />
        <InterieurMaison f={f} look="pluie" toit="plat" fuite={fuiteS06(f)} goutteTete={GOUTTE_TETE} />
        <MondoGuide {...propsMondoS06(f)} />
      </Stage>
    </AbsoluteFill>
  );
};
