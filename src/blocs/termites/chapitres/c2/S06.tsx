import React from 'react';
import { AbsoluteFill } from 'remotion';
import { Stage } from '../../../kit/Stage';
import type { Cam } from '../../../kit/camera';
import { CHEMINS_MACRO, CoupeSol, FeuilleMorte, LOOK_MACRO_DORE, LOOK_SOUSSOL, MacroSol, REPERES_SOUSSOL as R } from '../../decors/index';
import { Termite, reperesTermite } from '../../persos/index';
import type { TermiteProps } from '../../persos/index';
import { SHOTS, motDe } from '../../timing';
import { H, W, RESEAU_DEBUT, derive, lerp, mixCam, ss } from './commun';

// S06 — « Sous la forêt, les termites creusent un immense réseau de tunnels, pour aller chercher les feuilles mortes à l'abri. »
// A : bloc-diagramme (CoupeSol) : la caméra recule depuis la fin de la plongée ; les galeries poussent comme des racines
//     de « creusent » à « tunnels » et relient les trois buttes ; cadrage final resserré (moins de strates en bas).
// B : coupe sur « feuilles » : macro litière, un termite tire une feuille morte claire vers le trou, vu de 3/4 avant.

export const S06_INSTANTS = {
  creusent: motDe('L06', 'creusent'),
  tunnels: motDe('L06', 'tunnels'),
  /** coupe vers la litière, calée sur « feuilles » */
  litiere: motDe('L06', 'feuilles') - 2,
};
const I = S06_INSTANTS;

/** fin du recul : plus près et plus haut que S06_LARGE (le bas du cadre ne tient plus 40 % de strates) */
const CAM_FIN: Cam = { pos: [-29, 6.4, 28.5], target: [1, -1.2, 9.5], fov: 44 };
const camReseau = (f: number): Cam => {
  // départ VIF (on quitte vite le mur de strates de la fin de la plongée), arrivée douce
  // commence DÉJÀ reculé (coupe franche depuis le noir de la plongée), arrivée douce
  const x = Math.max(0, Math.min(1, (f - RESEAU_DEBUT) / (I.litiere - 4 - RESEAU_DEBUT)));
  const u = 1 - Math.pow(1 - x, 2);
  return derive(mixCam(R.cameras.s06Reseau(0.7), CAM_FIN, u), f, 0.05);
};

// ——— litière : termite qui tire sa feuille ———
const FE = CHEMINS_MACRO.litiereFeuille;
const tpTire = (f: number): TermiteProps => ({ f: f - I.litiere + 14, action: 'tireFeuille', at: FE.termite, yaw: FE.yaw, graine: 'tire' });
const camLitiere = (f: number): Cam => {
  const tete = reperesTermite(tpTire(f)).tete;
  const u = ss(I.litiere, SHOTS.S06.to, f);
  // 3/4 avant (≈ 55° de son axe), en plongée douce : le visage se lit, la feuille entre par le bas du cadre
  return {
    pos: [lerp(0.2, 0.45, u), lerp(2.5, 2.2, u), lerp(-4.6, -4.1, u)],
    target: [tete[0], tete[1] - 0.15, tete[2]],
    fov: 30,
    bokeh: 6.5,
  };
};

export const PlanS06: React.FC<{ f: number }> = ({ f }) => {
  if (f < I.litiere) {
    const reseau = lerp(0.12, 1, ss(I.creusent - 6, I.tunnels + 22, f));
    const flux = lerp(0.25, 1, ss(RESEAU_DEBUT, I.litiere, f));
    return (
      <AbsoluteFill>
        <Stage width={W} height={H} cam={camReseau(f)} look={LOOK_SOUSSOL} frame={f} {...R.ombres.coupe}>
          <CoupeSol f={f} reseau={reseau} flux={flux} look="sousSol" />
        </Stage>
      </AbsoluteFill>
    );
  }
  const tp = tpTire(f);
  const rp = reperesTermite(tp);
  return (
    <AbsoluteFill>
      <Stage width={W} height={H} cam={camLitiere(f)} look={LOOK_MACRO_DORE} frame={f} {...R.ombres.macro}>
        <MacroSol vue="litiere" f={f} look="dore" />
        <Termite {...tp} />
        <FeuilleMorte position={rp.prise} lacet={(FE.yaw * Math.PI) / 180 - Math.PI / 2} traine={1} f={f} pli={0.15} clair />
      </Stage>
    </AbsoluteFill>
  );
};
