import React from 'react';
import { AbsoluteFill } from 'remotion';
import { Stage } from '../../../kit/Stage';
import type { Cam, V3 } from '../../../kit/camera';
import { mixCam } from '../../../kit/camera';
import { ETATS_MAISON, FenetreCuisine, InterieurMaison, LOOKS_MAISON, MaisonTerrain, REPERES_INTERIEUR as RI, orbiteMaison } from '../../decors/index';
import { H, SHOTS, W, motDe } from '../../timing';
import { lin, rampe, vers, vivante } from './commun';

// S14 — L14 « Alors tu installes une ventilation qui aspire l'air humide jour et nuit. C'est une VMC. »
// A (début → « jour ») : maison ouverte en contre-plongée (caméra `vmc`), la vapeur de S12 sous le plafond ; la VMC se
//   pose sur « ventilation » (bouches, conduits, caisson, rejet, grille) ; sur « aspire » la vapeur est aspirée par les
//   bouches et ressort en panache par le toit.
// B (« jour » → « C'est ») : retour sur la fenêtre de la cuisine : la grille d'entrée d'air se pose, l'air neuf entre,
//   la vitre se désembue du haut vers le bas, la tache noire recule dans l'angle.
// C (« C'est » → fin) : plus serré sur le caisson et son ventilateur qui tourne, au moment où l'habillage claque « VMC »
//   en haut de l'image (y < 560 laissé au toit).

const S = SHOTS.S14;
export const S14_VMC = motDe('L14', 'ventilation') - 3;
export const S14_ASPIRE = motDe('L14', 'aspire') - 3;
export const S14_COUPE_B = motDe('L14', 'jour') - 4;
export const S14_COUPE_C = motDe('L14', "C'est") - 3;
const DUREE_VMC = 36;

const CV = RI.cameras.vmc;
/**
 * A : maison ouverte de face, en légère contre-plongée, TOUT au-dessus des sous-titres : bouches au plafond vers
 * x ≈ 276 et 814 (y ≈ 745), caisson y ≈ 530, rejet y ≈ 400, habitant y ≈ 935-1150, sol y ≈ 1140.
 */
const CA0: Cam = orbiteMaison([2.4, 1.35, 0.1], 90, -6, 16, 40);
const CA1 = vers(CA0, 0.05);
const camA = (f: number): Cam => vivante(mixCam(CA0, CA1, rampe(f, S.from, S14_COUPE_B)), f, 0.02);
/** look intérieur resserré (comme C3 en S12) : le jour gris délavait les murs blancs et la vapeur */
const LOOK_S14 = { ...LOOKS_MAISON.interieur, exposure: 0.86, contrast: 0.16, saturation: 0.16, bloom: 0.3 };

/** B : la fenêtre (même caméra que S13), légère avancée */
const CF = RI.cameras.fenetre;
const CB1 = vers(CF, 0.08);
const camB = (f: number): Cam => vivante(mixCam(CF, CB1, rampe(f, S14_COUPE_B, S14_COUPE_C)), f, 0.006);

/** C : même axe que A, un peu plus près, relevé sur le caisson (le locataire de S12 sort par le bas de l'image) */
const CAISSON: V3 = RI.caisson as V3;
const CC0: Cam = { ...vers(CV, 0.12), target: [CAISSON[0], CAISSON[1] - 0.26, CAISSON[2] - 0.05] };
const CC1 = vers(CC0, 0.06);
const camC = (f: number): Cam => vivante(mixCam(CC0, CC1, rampe(f, S14_COUPE_C, S.to)), f, 0.015);

export const camS14 = (f: number): Cam => (f < S14_COUPE_B ? camA(f) : f < S14_COUPE_C ? camB(f) : camC(f));

/** la brique pose chaque pièce en rebond : une rampe linéaire suffit (bouches à 0,1 ≈ « ventilation ») */
const vmcS14 = (f: number) => lin(f, S14_VMC, S14_VMC + DUREE_VMC);
const aspirationS14 = (f: number) => rampe(f, S14_ASPIRE, S14_ASPIRE + 24);
/** vapeur de départ allégée (on voit la pièce dessous), puis aspirée */
const vapeurS14 = (f: number) => 0.42 - 0.3 * rampe(f, S14_ASPIRE + 6, S14_COUPE_B + 10);

export const PlanS14: React.FC<{ f: number }> = ({ f }) => {
  if (f >= S14_COUPE_B && f < S14_COUPE_C) {
    const d = rampe(f, S14_COUPE_B - 2, S14_COUPE_C + 2);
    return (
      <AbsoluteFill style={{ background: '#cdd4dc' }}>
        <Stage width={W} height={H} cam={camB(f)} look={LOOKS_MAISON.interieur} shadowSize={4} shadowCenter={[2.5, 1.6, 2.6]} frame={f}>
          <FenetreCuisine f={f} buee={1} gouttes={1 - 0.6 * d} moisissure={1 - 0.75 * d} desembue={d} />
        </Stage>
      </AbsoluteFill>
    );
  }
  const cam = camS14(f);
  return (
    <AbsoluteFill style={{ background: '#cdd4dc' }}>
      <Stage width={W} height={H} cam={cam} look={LOOK_S14} shadowSize={9} shadowCenter={[1.5, 2, 0]} frame={f}>
        <MaisonTerrain f={f} look="interieur" {...ETATS_MAISON.S14} />
        <InterieurMaison f={f} look="interieur" poele={1} vapeur={vapeurS14(f)} vmc={vmcS14(f)} aspiration={aspirationS14(f)} />
      </Stage>
    </AbsoluteFill>
  );
};
