import React from 'react';
import { AbsoluteFill } from 'remotion';
import { Stage } from '../../../kit/Stage';
import type { Cam, V3 } from '../../../kit/camera';
import { camKeys } from '../../../kit/camera';
import { E, kf } from '../../../../anim/motion';
import { PoissonGlobe, Y_NAGE } from '../../../persos/PoissonGlobe';
import { MondoGuide, poseMondoGuide, GESTES as G, LUMIERE_MONDO } from '../../../marque';
import type { MondoGuideProps } from '../../../marque';
import { FondMarin, LOOK_MER_JOUR } from '../../decors/index';
import { H, SHOTS, W, motDe } from '../../timing';
import { Coeurs, LumiereChaude, clamp01, lisse } from './commun';

// S11 — L11 « Tout ça… pour une femelle. » (2 s)
// Plan serré à deux au centre du cercle fini et décoré (les crêtes perlées de blanc en fond, floues). Le mâle admire
// son œuvre ; la femelle (sable doré) entre par la droite juste avant « femelle » et s'arrête près de lui : il se fige,
// ému, les joues qui gonflent et rougissent. Mondo (moment 3) surgit en haut à gauche, attendri, et lâche des cœurs.

const S = SHOTS.S11;
/** la femelle entre dans le cadre (un peu avant « pour ») et s'arrête près de lui (sur « femelle ») */
export const S11_ENTREE = motDe('L11', 'pour') - 6;
export const S11_ARRET = motDe('L11', 'femelle') + 2;
/** le mâle se fige, ému */
export const S11_EMU = motDe('L11', 'pour') + 2;
/** Mondo surgit, puis les cœurs */
export const S11_MONDO = motDe('L11', 'une') - 2;
export const S11_COEURS = [0, 5, 10].map((d) => motDe('L11', 'femelle') + d);

const CAM_A: Cam = { pos: [0.2, 0.82, 4.75], target: [-0.02, 0.36, 0.6], fov: 50, bokeh: 2 };
const CAM_B: Cam = { pos: [0.05, 0.74, 4.05], target: [-0.02, 0.36, 0.6], fov: 50, bokeh: 2.2 };
export const camS11 = (f: number): Cam => camKeys(f, [[S.from, CAM_A], [S.to, CAM_B, E.inOut]]);

const MALE: V3 = [-0.55, Y_NAGE, 0.75];
const FEMELLE_FIN: V3 = [0.5, Y_NAGE, 0.5];

const propsMondo = (f: number): MondoGuideProps => ({
  f,
  cam: camS11,
  depuis: S.from,
  ecran: { x: 200, y: 430, largeur: 200, tailleMax: 0.9 },
  lumiere: { ...LUMIERE_MONDO.desert, propre: 1.35 },
  expression: 'joie',
  regard: [1, 1],
  gestes: [
    G.surgir({ a: S11_MONDO, expression: 'joie' }),
    G.exprimer({ debut: S11_COEURS[0] - 2, fin: S.to + 4, expression: 'joie', joues: true, regard: [1, 1] }),
    G.balancer({ debut: S11_COEURS[0], milieu: S11_COEURS[0] + 9, fin: S.to }),
  ],
});

export const PlanS11: React.FC<{ f: number }> = ({ f }) => {
  const c = camS11(f);
  const l = f - S.from;
  // femelle : glisse de la droite (hors champ) vers lui, ralentit en arrivant
  const xF = kf(f, [[S11_ENTREE, 3.2], [S11_ARRET, FEMELLE_FIN[0], E.out]]);
  const zF = kf(f, [[S11_ENTREE, 0.15], [S11_ARRET, FEMELLE_FIN[2], E.out]]);
  const yawF = kf(f, [[S11_ENTREE, -96], [S11_ARRET, -62, E.out]]);
  const tF = f - S11_ENTREE;
  const joues = lisse(S11_EMU, S11_EMU + 18, f);
  const mondo = poseMondoGuide(propsMondo(f));
  return (
    <AbsoluteFill style={{ background: '#1d5a64' }}>
      <Stage width={W} height={H} cam={c} look={LOOK_MER_JOUR} frame={f} shadowSize={6} shadowCenter={[0, 0, 0.6]}>
        <FondMarin f={f} cercles={[{ deco: 1 }]} />
        <LumiereChaude depuis={c.pos} vers={[0, 0.45, 0.6]} intensite={0.95} />
        <PoissonGlobe
          f={l}
          at={MALE}
          yaw={22}
          variante="male"
          suite={[[0, 'stationnaire'], [S11_EMU - S.from, 'emu']]}
          regard={f < S11_EMU ? [-0.3 + 1.1 * lisse(S11_ENTREE + 2, S11_ENTREE + 6, f), 0.2] : undefined}
          joues={joues}
          graine="male"
        />
        {f >= S11_ENTREE - 1 ? (
          <PoissonGlobe
            f={Math.max(0, tF)}
            at={[xF, Y_NAGE + 0.04 * Math.sin(tF * 0.2), zF]}
            yaw={yawF}
            variante="femelle"
            suite={[[0, 'nager', { vitesse: 0 }], [S11_ARRET - S11_ENTREE - 4, 'stationnaire']]}
            regard={f > S11_ARRET - 4 ? [0.7, 0.15] : undefined}
            graine="femelle"
          />
        ) : null}
        <MondoGuide {...propsMondo(f)} />
      </Stage>
      {mondo.visible ? <Coeurs f={f} x={mondo.ecran.x + 30} y={mondo.ecran.y - mondo.ecran.largeur * 0.35} departs={S11_COEURS} px={10} /> : null}
      {/* petit voile chaud qui monte avec l'émotion (le doré de S12 s'annonce) */}
      <AbsoluteFill style={{ background: 'radial-gradient(ellipse 60% 30% at 50% 52%, rgba(255,190,120,0.9), rgba(255,190,120,0) 70%)', opacity: 0.16 * clamp01(joues), mixBlendMode: 'screen', pointerEvents: 'none' }} />
    </AbsoluteFill>
  );
};
