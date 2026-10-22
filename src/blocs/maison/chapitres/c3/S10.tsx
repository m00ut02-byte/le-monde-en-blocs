import React from 'react';
import { AbsoluteFill } from 'remotion';
import { Stage } from '../../../kit/Stage';
import { mixCam } from '../../../kit/camera';
import type { Cam, V3 } from '../../../kit/camera';
import { GESTES as G, LUMIERE_MONDO, MondoGuide } from '../../../marque';
import type { MondoGuideProps } from '../../../marque';
import { ETATS_MAISON, InterieurMaison, LOOKS_MAISON, MaisonTerrain, REPERES_INTERIEUR as RI, orbiteMaison } from '../../decors/index';
import { H, SHOTS, W, motDe } from '../../timing';
import { entre, vivre } from './commun';

// S10 — L10 « L'hiver, tu allumes un poêle, mais l'air chaud monte et près d'un tiers de la chaleur file par le toit. »
// Nuit d'hiver, maison ouverte. Deux cadres, coupe franche :
//   A (début → « tiers » − 10) : plan moyen-serré sur le poêle et Mondo (habitant). Il grelotte sur « L'hiver », le feu
//      s'allume sur « poêle » (petit sursaut), il se penche, lune tendue vers le feu, joues roses ; les cubes de chaleur
//      montent devant lui ; sur « chaud » il lève les yeux vers le plafond, inquiet ;
//   B (« tiers » − 10 → fin) : grenier et toit vus de 3/4 haut : les cubes traversent le plafond, le grenier vide et le
//      toit, filent dans la nuit ; la neige fond sur les tuiles sur « file … toit ». Le ciel en haut reçoit « ≈ 1/3 ».

const S = SHOTS.S10;
const HIVER = motDe('L10', 'hiver');
const POELE = motDe('L10', 'poêle');
const CHAUD = motDe('L10', 'chaud');
const MONTE = motDe('L10', 'monte');
const TIERS = motDe('L10', 'tiers');
const FILE = motDe('L10', 'file');
const TOIT = motDe('L10', 'toit');
/** coupe interne vers le grenier et le toit (l'étiquette « ≈ 1/3 » arrive à « tiers » − 5) */
const COUPE_TOIT = TIERS - 10;
export const T10 = { hiver: HIVER, poele: POELE, chaud: CHAUD, monte: MONTE, coupeToit: COUPE_TOIT, file: FILE, toit: TOIT };

// ——— caméras ———
const A0 = orbiteMaison([2.6, 0.8, 0.9], 90, 5, 8.6, 40);
const A1 = orbiteMaison([2.6, 0.84, 0.88], 88, 6, 7.7, 40);
const B0 = orbiteMaison([2.3, 4.05, 1.0], 74, 15, 10.6, 40);
const B1 = orbiteMaison([2.3, 4.35, 1.0], 71, 17, 10.0, 40);
const camA = (f: number): Cam => vivre(mixCam(A0, A1, entre(f, S.from, COUPE_TOIT)), f, 0.6);
const camB = (f: number): Cam => vivre(mixCam(B0, B1, entre(f, COUPE_TOIT, S.to)), f, 0.8);
export const camS10 = (f: number): Cam => (f < COUPE_TOIT ? camA(f) : camB(f));

// ——— états ———
export const poeleS10 = (f: number) => entre(f, POELE - 2, POELE + 8);
export const chaleurS10 = (f: number) => entre(f, POELE + 6, MONTE + 10);
export const fonteS10 = (f: number) => entre(f, FILE - 10, TOIT + 6);

// ——— Mondo, l'habitant qui se chauffe ———
const PORTE_POELE: V3 = RI.poele.porte;
const HAUT: V3 = [RI.poele.at[0] + 0.2, 4.6, RI.poele.at[2] - 0.2];
export function propsMondoS10(f: number): MondoGuideProps {
  return {
    f,
    cam: camA,
    depuis: S.from,
    monde: { at: RI.mondo.s10, taille: RI.mondo.taille },
    retard: 0.3,
    lumiere: LUMIERE_MONDO.soir,
    expression: 'inquiet',
    gestes: [
      // il grelotte avant le feu
      G.hocher({ a: HIVER + 2, fois: 5, periode: 3, amplitude: 6 }),
      // le feu prend : petit sursaut, puis il se penche vers le poêle, la lune tendue vers la chaleur, joues roses
      G.sursauter({ a: POELE + 2, force: 0.45, duree: 9, expression: null }),
      G.pencher({ debut: POELE + 8, fin: CHAUD - 2, vers: PORTE_POELE, angle: 20, avance: 0.1, expression: 'joie' }),
      G.pointer({ a: POELE + 12, fin: CHAUD - 4, cible: PORTE_POELE, grossit: 1.1 }),
      G.exprimer({ debut: POELE + 8, fin: CHAUD + 2, expression: 'joie', joues: true }),
      // l'air chaud monte : il lève les yeux vers le plafond, grands yeux (« inquiet » ferme trop les paupières en levant
      // le regard : on dirait qu'il dort), petit sursaut sur « monte »
      G.regarder({ debut: CHAUD + 2, fin: S.to, vers: HAUT, tete: 1 }),
      G.exprimer({ debut: CHAUD + 4, fin: S.to, expression: 'surpris', joues: true }),
      G.sursauter({ a: MONTE, force: 0.3, duree: 8, expression: null }),
    ],
  };
}

export const PlanS10: React.FC<{ f: number }> = ({ f }) => {
  const plan = f < COUPE_TOIT ? 'poele' : 'toit';
  return (
    <AbsoluteFill style={{ background: '#18213a' }}>
      <Stage
        width={W}
        height={H}
        cam={camS10(f)}
        look={LOOKS_MAISON.nuitHiver}
        shadowSize={plan === 'poele' ? 6 : 9}
        shadowCenter={plan === 'poele' ? [2.5, 1.2, 0.9] : [2.2, 3.6, 0.8]}
        frame={f}
      >
        <MaisonTerrain f={f} look="nuitHiver" {...ETATS_MAISON.S10} fonteToit={fonteS10(f)} />
        <InterieurMaison f={f} look="nuitHiver" poele={poeleS10(f)} chaleur={chaleurS10(f)} isolant={0} />
        {plan === 'poele' ? <MondoGuide {...propsMondoS10(f)} /> : null}
      </Stage>
    </AbsoluteFill>
  );
};
