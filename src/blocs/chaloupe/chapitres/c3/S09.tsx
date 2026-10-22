import React from 'react';
import { AbsoluteFill } from 'remotion';
import { Stage } from '../../../kit/Stage';
import type { Look } from '../../../kit/Stage';
import type { Cam } from '../../../kit/camera';
import { mixLook } from '../../../kit/saisons';
import { Chaloupe, LOOK_MER_AUBE, Mer, NavireLointain, PLACES_CHALOUPE, PLACES_VIDEES} from '../../decors/index';
import { FouleChaloupe, habitsFoule } from '../../objets/index';
import { Humain } from '../../../persos/Humain';
import type { ConsignePlace } from '../../objets/index';
import { H, SHOTS, W, motDe } from '../../timing';
import { ACCROUPIS, CHARGE_ALLEGEE, lerp3, lisse, placeVers, tangue } from './commun';

// S09 — L09 « Et au petit matin… un navire apparaît à l'horizon. Tous ceux qui restent sont sauvés. »
// L'aube rose et grise, mer calmée. La chaloupe (toujours à moitié vide) en bas à droite, vue un peu de haut pour
// lire les places vides ; une voile blanche au loin à gauche du soleil, qui grandit. Sur « navire », un rescapé se lève
// et agite son chapeau ; la lumière chaude revient (le soleil perce, l'exposition remonte).

const S = SHOTS.S09;
export const FORCE_AUBE = 0.12;
const NAVIRE = motDe('L09', 'navire');
/** le rescapé commence à se lever un peu avant « navire » (il est debout et agite sur « apparaît ») */
const AGITE = NAVIRE - 8;
export const T9 = { navire: NAVIRE, agite: AGITE, sauves: motDe('L09', 'sauvés') };

// 3/4 arrière tribord, ≈ 12° au-dessus du plat-bord, à ≈ 4 m de la poupe : les bancs à nu du bord proche, le rescapé
// sur le ciel orangé, la voile à côté de lui (le navire est placé dans l'axe du regard : azimut NAVIRE_AZ)
const CAM_A: Cam = { pos: [-2.75, 1.4, 4.76], target: [7.06, -2.48, -12.23], fov: 58 };
const CAM_B: Cam = { pos: [-2.55, 1.37, 4.4], target: [7.06, -2.46, -12.23], fov: 57 };
/** cap du navire sauveteur (0 = sud, 180 = nord) : 22° à l'est du nord, dans le cadre à gauche du rescapé */
const NAVIRE_AZ = 158;
/** cap de la chaloupe : de trois quarts, proue vers l'est-nord-est (les colonnes de têtes espacées se lisent) */
const LACET = 30;
function camS09(f: number): Cam {
  const t = lisse((f - S.from) / (S.to - S.from));
  return tangue({ ...CAM_A, pos: lerp3(CAM_A.pos, CAM_B.pos, t), target: lerp3(CAM_A.target, CAM_B.target, t) }, f, 0.35);
}

// l'aube encore grise au début, puis le soleil perce
const AUBE_GRISE: Look = { ...LOOK_MER_AUBE, exposure: 0.66, sunIntensity: 1.3, saturation: -0.05, bloom: 0.2 };
const AUBE_CHAUDE: Look = { ...LOOK_MER_AUBE, exposure: 0.86, sunIntensity: 2.6, saturation: 0.16, bloom: 0.38 };

/** le rescapé (dessiné à part : il se lève face au navire, de trois quarts pour nous) */
const RESCAPE = placeVers(1.1, 0.28);
const HABITS = habitsFoule();
const ACTIONS: Partial<Record<number, ConsignePlace>> = {
  1: { action: 'assis', expr: 'resigne' },
  [placeVers(-1.1, 0.28)]: { action: 'assis', expr: 'froid' },
};

export const PlanS09: React.FC<{ f: number }> = ({ f }) => {
  const cam = camS09(f);
  const qr = PLACES_CHALOUPE[RESCAPE];
  const hr = HABITS[RESCAPE] ?? { tenue: 'emigrant' as const, variante: '1', taille: 1 };
  const chaud = lisse((f - (NAVIRE - 20)) / 70);
  const look = mixLook(AUBE_GRISE, AUBE_CHAUDE, chaud);
  const approche = 0.2 + 0.8 * lisse((f - S.from) / (S.to - S.from + 20));
  return (
    <AbsoluteFill style={{ background: '#4c5f88' }}>
      <Stage width={W} height={H} cam={cam} look={look} frame={f} shadowSize={9} shadowCenter={[0, 0, 0]}>
        <Mer f={f} look="aube" force={FORCE_AUBE} centre={[0, -6]} />
        <Chaloupe f={f} force={FORCE_AUBE} charge={CHARGE_ALLEGEE} lacet={LACET} lisere={0.3}>
          <FouleChaloupe places={PLACES_CHALOUPE} f={f} vides={PLACES_VIDEES} masque={[...ACCROUPIS, RESCAPE, 0]} action={ACTIONS} humeur={0.25} roulis={1.5} />
          {/* le second, assis maintenant sur l'assise de poupe (debout, il bouchait la vue depuis la poupe) */}
          <Humain f={f} tenue="second" action="assisRoulis" posture="assis" at={[-3.9, 0.45, 0]} yaw={90} graine="c3sec" roulis={1.5} humeur={0.3} />
          {/* assis, la tête d'un passager est presque aussi haute que debout : il MONTE sur le banc pour être vu */}
          <group position={[0, 0.47 * lisse((f - AGITE - 4) / 16), 0]}>
            <Humain f={Math.max(0, f - AGITE)} tenue={hr.tenue} variante={hr.variante} taille={hr.taille} action="agiteChapeau" posture="assis" at={[qr.x, qr.y, qr.z]} yaw={100} graine="c3resc" roulis={1.5} humeur={0.1} />
          </group>
        </Chaloupe>
        {/* le jour qui revient éclaire les visages (la chaloupe est à contre-jour) */}
        <directionalLight position={[-6, 9, 22]} intensity={0.35 + 0.55 * chaud} color="#ffc6a0" />
        <NavireLointain f={f} approche={approche} azimut={NAVIRE_AZ} loin={600} pres={150} force={FORCE_AUBE} />
      </Stage>
    </AbsoluteFill>
  );
};
