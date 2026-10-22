import React from 'react';
import { AbsoluteFill } from 'remotion';
import { Stage } from '../../../kit/Stage';
import type { Look } from '../../../kit/Stage';
import type { Cam } from '../../../kit/camera';
import { repereHumain } from '../../../persos/Humain';
import type { V3 } from '../../../kit/camera';
import { Chaloupe, LOOK_MER_NUIT, Mer, PLACES_CHALOUPE, PLACES_VIDEES, pointMonde, poseChaloupe } from '../../decors/index';
import { FouleChaloupe, Lanterne, Plouf } from '../../objets/index';
import type { ConsignePlace } from '../../objets/index';
import { H, SHOTS, W, motDe } from '../../timing';
import { ACCROUPIS, CHARGE_ALLEGEE, lerp3, lisse, placeVers, tangue } from './commun';

// S08 — L08 « Au moins 14 passagers passent ainsi par-dessus bord. »
// Vue de haut, de nuit : la chaloupe à moitié vide (les 14 places extérieures vides le long du plat-bord), en diagonale
// au centre-bas du cadre (y ≈ 600-1150 : le « 14 » de l'habillage est en haut). Seulement les vagues ; les derniers
// remous s'effacent à tribord. La lanterne du second, posée basse, est la seule lumière chaude. Lente descente.

const S = SHOTS.S08;
export const FORCE_S08 = 0.42;
const LACET = 15;
/** le dernier remous (du plongeon de S07) finit de s'étaler au début du plan */
const REMOUS_DEBUT = S.from - 40;
export const T8 = { quatorze: motDe('L08', '14'), remous: REMOUS_DEBUT };

const CAM_A: Cam = { pos: [0.5, 22.5, 8.4], target: [0.1, 0, -0.2], fov: 40 };
const CAM_B: Cam = { pos: [0.4, 20.6, 7.6], target: [0.1, 0, -0.25], fov: 40 };
function camS08(f: number): Cam {
  const t = lisse((f - S.from) / (S.to - S.from));
  return tangue({ ...CAM_A, pos: lerp3(CAM_A.pos, CAM_B.pos, t), target: lerp3(CAM_A.target, CAM_B.target, t) }, f, 0.6);
}

// un peu plus de lune que la nuit de base : vue d'en haut, la mer reflète le zénith (sombre)
const LOOK: Look = { ...LOOK_MER_NUIT, exposure: 1.32, hemiIntensity: 1.45 };

const SECOND = PLACES_CHALOUPE[0];
const ACTIONS: Partial<Record<number, ConsignePlace>> = {
  0: { action: 'lanterne', balaye: 6, de: S.from - 60 },
  1: { action: 'assis', expr: 'determine' },
  [placeVers(-2.2, -0.28)]: 'cache',
  [placeVers(1.1, 0.28)]: 'detourne',
  [placeVers(-1.1, -0.28)]: 'grelotte',
  [placeVers(2.2, 0.28)]: 'grelotte',
};

export const PlanS08: React.FC<{ f: number }> = ({ f }) => {
  const cam = camS08(f);
  const reglage = { f, force: FORCE_S08, charge: CHARGE_ALLEGEE, lacet: LACET };
  const pose = poseChaloupe(reglage);
  const lf = f - (S.from - 60);
  const an: V3 =
    repereHumain('lanterne', { f: lf, action: 'leveLanterne', at: [SECOND.x, SECOND.y, SECOND.z], yaw: (SECOND.yaw * 180) / Math.PI, graine: 'c3s08', balaye: 6, taille: 1.02 }) ??
    [SECOND.x, 2.1, SECOND.z];
  const tRemous = Math.min(1, (f - REMOUS_DEBUT) / 75);
  return (
    <AbsoluteFill style={{ background: '#0b1626' }}>
      <Stage width={W} height={H} cam={cam} look={LOOK} frame={f} shadowSize={9} shadowCenter={[0, 0, 0]}>
        <Mer f={f} look="nuit" force={FORCE_S08} centre={[0, 0]} voile={0.45} />
        <Chaloupe {...reglage} lisere={1}>
          <FouleChaloupe places={PLACES_CHALOUPE} f={f} vides={PLACES_VIDEES} masque={ACCROUPIS} action={ACTIONS} humeur={0.75} roulis={3} />
          <Lanterne f={f} position={an} tremble={0.2} />
        </Chaloupe>
        {tRemous < 1 ? <Plouf t={0.45 + 0.55 * tRemous} position={pointMonde([0.4, 0, 2.6], pose)} f={f} force={FORCE_S08} /> : null}
      </Stage>
    </AbsoluteFill>
  );
};
