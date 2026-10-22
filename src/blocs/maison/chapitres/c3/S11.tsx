import React from 'react';
import { AbsoluteFill } from 'remotion';
import { Stage } from '../../../kit/Stage';
import { mixCam } from '../../../kit/camera';
import type { Cam } from '../../../kit/camera';
import { ETATS_MAISON, InterieurMaison, LOOKS_MAISON, MaisonTerrain, orbiteMaison } from '../../decors/index';
import { H, SHOTS, W, motDe } from '../../timing';
import { entre, lineaire, vivre } from './commun';

// S11 — L11 « Alors tu tapisses le grenier de laine. Sur un toit bien isolé, la neige ne fond presque plus. »
// Plan large de la maison ouverte (cadre différent de S10) : grenier, pièces et toit enneigé.
// La laine tombe vite dans le grenier de « tapisses » à « laine » + 6 ; les cubes de chaleur rebondissent dessous et
// restent en bas ; sur « neige », la neige revient et tient sur les tuiles. Caméra qui avance doucement vers le toit.

const S = SHOTS.S11;
const TAPISSES = motDe('L11', 'tapisses');
const LAINE = motDe('L11', 'laine');
const NEIGE = motDe('L11', 'neige');
export const LAINE_A = TAPISSES + 1;
export const LAINE_B = LAINE + 6;
export const T11 = { tapisses: TAPISSES, laine: LAINE, laineA: LAINE_A, laineB: LAINE_B, neige: NEIGE };

const C0 = orbiteMaison([2.0, 1.8, 0.3], 80, 11, 17.8, 40);
const C1 = orbiteMaison([2.0, 2.05, 0.3], 77, 13, 16.0, 40);
export const camS11 = (f: number): Cam => vivre(mixCam(C0, C1, entre(f, S.from, S.to + 10)), f, 1);

export const isolantS11 = (f: number) => lineaire(f, LAINE_A, LAINE_B);
export const fonteS11 = (f: number) => 1 - entre(f, NEIGE - 6, NEIGE + 14);

export const PlanS11: React.FC<{ f: number }> = ({ f }) => {
  const isolant = isolantS11(f);
  return (
    <AbsoluteFill style={{ background: '#18213a' }}>
      <Stage width={W} height={H} cam={camS11(f)} look={LOOKS_MAISON.nuitHiver} shadowSize={12} shadowCenter={[1.5, 2.4, 0]} frame={f}>
        <MaisonTerrain f={f} look="nuitHiver" {...ETATS_MAISON.S10} isolant={isolant} fonteToit={fonteS11(f)} />
        <InterieurMaison f={f} look="nuitHiver" poele={1} chaleur={1} isolant={isolant} />
      </Stage>
    </AbsoluteFill>
  );
};
