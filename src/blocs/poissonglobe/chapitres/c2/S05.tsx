import React from 'react';
import { AbsoluteFill } from 'remotion';
import { Stage } from '../../../kit/Stage';
import type { Cam, V3 } from '../../../kit/camera';
import { E, kf, noise } from '../../../../anim/motion';
import { PoissonGlobe, reperesPoisson } from '../../../persos/PoissonGlobe';
import type { PoissonGlobeProps } from '../../../persos/PoissonGlobe';
import { FondMarin, LOOK_MER_JOUR } from '../../decors/index';
import { CadrePhoto, TamponAnnee } from '../../habillage/index';
import { H, SHOTS, W, motDe } from '../../timing';
import { LumiereChaude, Plongeur, Rocher, add } from './commun';

// S05 — L05 « En 2011, un photographe sous-marin surprend enfin l'artiste. »
// À hauteur de poisson : le petit poisson-globe laboure son sillon vers nous, sans se douter de rien ; derrière lui,
// le photographe à plat ventre derrière un rocher. Sur « photographe » il relève le buste et vise ; sur
// « surprend » : flash, la 3D se FIGE dans le cadre photo blanc ; tampon « 2011 » sur « l'artiste ».

const S = SHOTS.S05;
export const S05_INSTANTS = {
  leve: motDe('L05', 'photographe'),
  flash: motDe('L05', 'surprend'),
  tampon: motDe('L05', "l'artiste"),
};
const I = S05_INSTANTS;
const PHOTOGRAPHE: V3 = [4, 0, 72];
const ROCHER: V3 = [4, 0, 60];
const POS_POISSON: V3 = [3.6, 0.45, 9];
const POISSON = (l: number): PoissonGlobeProps => ({ f: l, at: POS_POISSON, yaw: 158, action: 'labourer', pas: 0.1, fatigue: 0.1, sol: 0, graine: 's05' });

export const camS05 = (f: number): Cam => {
  const u = kf(f, [[S.from, 0], [I.flash, 1, E.inOut]]);
  const vie: V3 = [0.15 * noise('s5x', f / 40), 0.12 * noise('s5y', f / 45), 0.15 * noise('s5z', f / 41)];
  // face au poisson, à sa hauteur : le poisson au premier plan, le rocher et le photographe qui dépasse derrière lui
  return { pos: add([3.6, 1.4, -2 + 1.2 * u], vie), target: [3.8, -2.7, 40], fov: 30, bokeh: 0.9, focus: 11 };
};

export const PlanS05: React.FC<{ f: number }> = ({ f }) => {
  // image figée au déclic (la photo)
  const g = Math.min(f, I.flash);
  const cam = camS05(g);
  const l = g - S.from;
  const pp = POISSON(l);
  const rep = reperesPoisson(pp);
  return (
    <AbsoluteFill>
      <Stage width={W} height={H} cam={cam} look={LOOK_MER_JOUR} shadowSize={80} shadowCenter={[4, 0, 40]} frame={g}>
        <FondMarin f={g} cercles={[{ progres: 1, deco: 0, efface: 0 }]} />
        <group scale={[0.62, 0.72, 1]} position={ROCHER}>
          <Rocher at={[0, 0, 0]} />
        </group>
        <Plongeur at={PHOTOGRAPHE} yaw={182} f={l} action="embusque" tenue="photographe" cles={{ leve: I.leve - S.from, flash: I.flash - S.from }} graine="photographe" />
        <PoissonGlobe {...pp} />
        <LumiereChaude pos={cam.pos} cible={rep.centre} intensite={0.7} />
      </Stage>
      {f >= I.flash ? <CadrePhoto f={f} debut={I.flash} y={720} hauteur={900} /> : null}
      <TamponAnnee f={f} debut={I.tampon} x={330} y={1010} />
    </AbsoluteFill>
  );
};
