import React from 'react';
import { AbsoluteFill } from 'remotion';
import { Stage } from '../../../kit/Stage';
import type { Cam, V3 } from '../../../kit/camera';
import { Humain, repereHumain } from '../../../persos/Humain';
import { ForetCretace, REPERES_FORET as RF } from '../../decors/index';
import { Brochettes, Feu, Larve } from '../../objets/index';
import { H, SHOTS, W, motDe } from '../../timing';
import { FEU, LOOK_C4, SIEGE, lin, mixCam, rampe, vivante } from './commun';

// S11 — L11 « Tes meilleurs repas : des larves, du poisson et des pignons d'araucaria, bien cuits. »
// A : gros plan des brochettes au-dessus du feu ; la caméra glisse des larves (« larves ») au poisson (« poisson »)
//     puis aux pignons (« pignons »), elles dorent.
// B (pendant « d'araucaria ») : le voyageur assis au feu croque une larve, grimace « beurk », puis lève le pouce
//     PILE sur « cuits ».

const S = SHOTS.S11;
const m = (q: string) => motDe('L11', q);
export const S11_LARVES = m('larves');
export const S11_POISSON = m('poisson');
export const S11_PIGNONS = m('pignons');
export const S11_CUITS = m('cuits');
/** coupe vers le voyageur pendant « d'araucaria » */
export const S11_COUPE = S11_PIGNONS + 12;
/** geste « croque » resserré : pouce levé sur « cuits » */
const CLES = { porte: 5, croque: 10, grimace: 13, gout: 23, pouce: 30 };
const CROQUE = S11_CUITS + 1 - CLES.pouce;
export const S11_CROC = CROQUE + CLES.croque;
export const S11_GRIMACE = CROQUE + CLES.grimace;
export const S11_POUCE = CROQUE + CLES.pouce;

// ——— A : les brochettes (vivres entre 0,6 et 1,05 m, côté +Z du feu) ———
/** les vivres remplissent la moitié haute du cadre, les pierres du feu en bande en bas */
const camBroche = (dx: number): Cam => ({ pos: [FEU[0] + dx * 0.5, 0.92, FEU[2] + 1.85], target: [FEU[0] + dx, 0.6, FEU[2] + 0.1], fov: 52 });
const camA = (f: number): Cam => {
  const k1 = rampe(f, S11_LARVES - 6, S11_POISSON - 2), k2 = rampe(f, S11_POISSON + 6, S11_PIGNONS - 2);
  const dx = -0.14 + 0.14 * k1 + 0.14 * k2;
  const c = camBroche(dx);
  return vivante({ ...c, pos: [c.pos[0], c.pos[1], c.pos[2] - 0.08 * lin(f, S.from, S11_COUPE)] }, f, 0.01);
};

// ——— B : le voyageur assis au feu, de trois quarts face ———
const YAW_B = -18;
const CAM_B0: Cam = { pos: [SIEGE[0] - 1.0, 1.15, SIEGE[2] + 3.2], target: [SIEGE[0] + 0.1, 0.62, SIEGE[2]], fov: 40 };
const CAM_B1: Cam = { pos: [SIEGE[0] - 0.9, 1.1, SIEGE[2] + 2.85], target: [SIEGE[0] + 0.1, 0.64, SIEGE[2]], fov: 40 };
const camB = (f: number): Cam => vivante(mixCam(CAM_B0, CAM_B1, rampe(f, S11_COUPE, S.to + 6)), f, 0.008);

export const camS11 = (f: number): Cam => (f < S11_COUPE ? camA(f) : camB(f));

const qVoy = (f: number) => ({ f: Math.max(0, f - CROQUE), action: 'croque' as const, assis: true, cles: CLES, at: SIEGE, yaw: YAW_B, graine: 'zoe' });

export const PlanS11: React.FC<{ f: number }> = ({ f }) => {
  const cam = camS11(f);
  const cuisson = 0.45 + 0.55 * lin(f, S.from, S11_PIGNONS + 10);
  const B = f >= S11_COUPE;
  const q = qVoy(f);
  const main = B ? repereHumain('larve', q) : null;
  return (
    <AbsoluteFill>
      <Stage width={W} height={H} cam={cam} look={RF.look(LOOK_C4, cam)} {...RF.ombres(cam)} frame={f}>
        <ForetCretace look={LOOK_C4} f={f} />
        <Feu f={f} at={FEU} flammes={0.4} fumee={B ? 1 : 0.35} hauteurLumiere={B ? 0.8 : 1.15} />
        <Brochettes f={f} at={FEU} cuisson={cuisson} />
        {B ? <Humain {...q} tenue="voyageur" /> : null}
        {main ? <Larve f={f} at={main as V3} rotation={[0, YAW_B + 90, 0]} taille={f < S11_CROC ? 1 : 0.75} cuite={1} gigote={0} lueur={0.3} /> : null}
      </Stage>
    </AbsoluteFill>
  );
};
