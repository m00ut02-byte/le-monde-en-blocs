import React from 'react';
import { AbsoluteFill } from 'remotion';
import { Stage } from '../../../kit/Stage';
import { mixCam } from '../../../kit/camera';
import type { Cam } from '../../../kit/camera';
import { Butte, CAMERAS_PAYSAGE, Caatinga, Plaine, REPERES_PAYSAGE as R, lookPaysage } from '../../decors/index';
import { H, SHOTS, W, motDe } from '../../timing';
import { borne, lisse } from './commun';

// S10 — L10 « Et ce chantier ne date pas d'hier : les plus vieilles buttes ont près de 4 000 ans. »
// Retour au sol, plein jour : la butte du premier plan, déjà ouverte en coupe (S04), finit de s'ouvrir à la coupe
// (« chantier »), puis ses 5 strates datées s'allument du cœur vers le sommet. Les ombres tournent en accéléré
// (4 journées sur le plan, départ en douceur) pendant que la caméra s'approche lentement. Le tampon ≈ 4 000 ANS
// est posé par le calque global (y ≈ 400, au-dessus de la butte).

const S = SHOTS.S10;
/** la coupe finit de s'ouvrir (colonnes qui s'enlèvent) */
const OUVRE = S.from + 2;
/** les couches datées s'allument (sur « date ») */
const COUCHES = motDe('L10', 'date') - 4;
export const T10 = { ouvre: OUVRE, couches: COUCHES };

const C0 = CAMERAS_PAYSAGE.S10;
// caméra de la brique rapprochée et plus plongeante : la coupe monte entre y ≈ 560 et 1160 (hors des sous-titres)
const C = {
  ...C0,
  debut: { ...C0.debut, pos: [10.6, 4.6, 12.3] as [number, number, number], target: [0, -0.4, 0] as [number, number, number] },
  fin: { ...C0.fin, pos: [9.9, 4.3, 11.4] as [number, number, number], target: [0, -0.4, 0] as [number, number, number] },
};
/** bosquet de premier plan, en bas à gauche (remplit le tiers bas sans cacher la coupe) */
const BOSQUET: [number, number, number] = [5.2, 0, 10.4];
function camS10(f: number): Cam {
  const u = borne((f - S.from) / (S.to - S.from));
  const c = mixCam(C.debut, C.fin, lisse(u));
  // la caméra vit : léger flottement d'épaule
  const t = (f - S.from) / 30;
  return { ...c, pos: [c.pos[0] + 0.05 * Math.sin(t * 0.9), c.pos[1] + 0.04 * Math.sin(t * 1.3 + 1), c.pos[2]], roll: 0.3 * Math.sin(t * 0.7) };
}

/** jours en accéléré : départ doux (0 → 1 sur le plan, les 4 journées défilent surtout après « hier ») */
export const accelS10 = (f: number) => {
  const u = borne((f - S.from) / (S.to - S.from));
  return u * u * 0.35 + u * 0.65;
};

export const PlanS10: React.FC<{ f: number }> = ({ f }) => {
  const cam = camS10(f);
  const accel = accelS10(f);
  const ecorche = 0.8 + 0.2 * lisse(borne((f - OUVRE) / 14));
  const couches = lisse(borne((f - COUCHES) / 16));
  return (
    <AbsoluteFill style={{ background: '#9cc3e4' }}>
      <Stage width={W} height={H} cam={cam} look={lookPaysage('jour', accel)} shadowSize={C.ombreTaille} frame={f}>
        <Plaine f={f} look="jour" ombresAccelerees={accel} densite={0.35} sauf={[R.buttePremierPlan]} degager={R.degager} />
        <Butte f={f} position={R.buttePremierPlan} look="jour" ombresAccelerees={accel} croissance={1} ecorche={ecorche} couches={couches} />
        <Caatinga f={f} position={BOSQUET} rayon={2.2} nombre={3} cactus={1} vent={0.5} look="jour" ombresAccelerees={accel} graine={12} />
      </Stage>
    </AbsoluteFill>
  );
};
