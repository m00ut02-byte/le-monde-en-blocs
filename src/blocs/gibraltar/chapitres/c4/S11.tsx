import React from 'react';
import { AbsoluteFill } from 'remotion';
import { Stage } from '../../../kit/Stage';
import type { Cam } from '../../../kit/camera';
import { FalaiseBassin, LOOK_GROSPLANS_ANCIEN, REPERES_GROSPLANS as R } from '../../decors/index';
import { H, SHOTS, W } from '../../timing';
import { clamp01, vivante } from './commun';

// S11 — L11 « La mer remontait de 10 mètres par jour. »
// Falaise du bassin vide (look ancien) : l'eau monte à vue d'œil sur toute la phrase (niveau 0 → 1), les strates sont
// englouties une à une ; la caméra conseillée monte avec l'eau (ligne d'eau dans le tiers bas). Aucun texte ici.

const S = SHOTS.S11;
/** avancement du plan 0 → 1 (l'eau monte dès la coupe, plein à la fin du plan) */
export const uS11 = (f: number) => clamp01((f - S.from) / (S.to - S.from));
export const camS11 = (f: number): Cam => vivante(R.cameras.s11(uS11(f)), f, 0.35);

export const PlanS11: React.FC<{ f: number }> = ({ f }) => (
  <AbsoluteFill style={{ background: '#c9783e' }}>
    <Stage width={W} height={H} cam={camS11(f)} look={LOOK_GROSPLANS_ANCIEN} frame={f} {...R.ombres.s11}>
      <FalaiseBassin f={f} niveau={R.pilotage.niveauS11(uS11(f))} />
    </Stage>
  </AbsoluteFill>
);
