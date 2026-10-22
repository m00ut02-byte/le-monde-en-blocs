import React from 'react';
import { AbsoluteFill, getInputProps, useCurrentFrame } from 'remotion';
import { Stage } from '../../kit/Stage';
import { Cam, mixCam } from '../../kit/camera';
import { Canyon, PropsCanyon, REPERES_CANYON as RC } from '../decors/Canyon';
import { Benne } from '../decors/canyon/Benne';
import { Box } from '../../kit/rig';

// Banc d'essai du CANYON et du BARRAGE D'ENSEMBLE (vidéo 10), 300 images, 8 états clés de ≈ 37 images :
// S01 couchant fini + reflet, S02 canyon vide, S03 assèchement et tunnels, S05 benne, S07 monolithe qui rougeoie et se
// fissure, S08 damier, S12 transparence et tuyaux, S14 montée + lac. Des pavés orange de 1,8 m servent de mannequins.
// Mode exploration : --props='{"etat":"S04","u":0.5}' (états : S01 S02 S03 S04 S05 S07 S08 S12 S14 S16), ou "cam":{…}.

const W = 1080, H = 1920;
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const s = (a: number, b: number, u: number) => clamp((u - a) / (b - a), 0, 1);

type Etat = { cam: Cam; look: 'chaleur' | 'couchant'; canyon: PropsCanyon; benne?: { descente: number; vidage: number }; mannequins?: boolean };
const C = RC.cameras;

function etat(nom: string, u: number): Etat {
  switch (nom) {
    case 'S01':
      return { cam: mixCam(C.s01, C.s01Fin, u), look: 'couchant', canyon: { lac: 1, barrage: { lisse: 1, reflet: s(0.25, 0.95, u) } } };
    case 'S02':
      return { cam: C.s02, look: 'chaleur', canyon: {}, mannequins: true };
    case 'S03':
      return { cam: C.s03, look: 'chaleur', canyon: { assechement: s(0.05, 0.95, u) } };
    case 'S04':
      return { cam: C.s04, look: 'chaleur', canyon: { assechement: 1 }, mannequins: true };
    case 'S05':
      return { cam: mixCam(C.s05Haut, C.s05, s(0, 0.5, u)), look: 'chaleur', canyon: { assechement: 1 }, benne: { descente: s(0, 0.55, u), vidage: s(0.6, 1, u) } };
    case 'S07':
      return { cam: C.s07, look: 'chaleur', canyon: { assechement: 1, barrage: { monolithe: 1, chaleur: s(0, 0.4, u), fissures: s(0.35, 1, u) } } };
    case 'S08':
      return { cam: C.s08, look: 'chaleur', canyon: { assechement: 1, barrage: { monolithe: 1 - s(0.1, 0.9, u), progres: 0.55 } } };
    case 'S12':
      return { cam: C.s12, look: 'chaleur', canyon: { assechement: 1, barrage: { progres: 0.82, transparence: s(0, 0.35, u), tuyauxAllumes: s(0.3, 1, u) } } };
    case 'S14':
      return { cam: C.s14, look: 'couchant', canyon: { assechement: 1, lac: s(0.2, 1, u) * 0.95, barrage: { progres: 0.62 + 0.38 * s(0, 0.7, u), lisse: s(0.7, 1, u) } } };
    case 'S16':
    default:
      return { cam: mixCam(C.s16, C.s16Fin, u), look: 'couchant', canyon: { lac: 1, barrage: { lisse: 1, etincelles: 1 } } };
  }
}

const SUITE = ['S01', 'S02', 'S03', 'S05', 'S07', 'S08', 'S12', 'S14'];
const DUREE = 300 / SUITE.length;

export const HooverTestCanyon: React.FC = () => {
  const frame = useCurrentFrame();
  const ip = getInputProps() as { etat?: string; u?: number; cam?: Cam };
  const k = Math.min(SUITE.length - 1, Math.floor(frame / DUREE));
  const nom = ip.etat ?? SUITE[k];
  const u = ip.u ?? (frame - k * DUREE) / DUREE;
  const e = etat(nom, u);
  const cam = ip.cam ?? e.cam;
  const look = RC.look(e.look, cam);
  const o = RC.ombres(cam);
  return (
    <AbsoluteFill style={{ background: '#000' }}>
      <Stage width={W} height={H} cam={cam} look={look} frame={frame} shadowSize={o.shadowSize} shadowCenter={o.shadowCenter}>
        <Canyon f={frame} {...e.canyon} />
        {e.benne ? <Benne f={frame} descente={e.benne.descente} vidage={e.benne.vidage} /> : null}
        {e.mannequins ? (
          <>
            <Box at={[RC.ouvriers.s02.at[0], RC.ouvriers.s02.at[1] + 0.9, RC.ouvriers.s02.at[2]]} size={[0.6, 1.8, 0.4]} color="#ff7a20" />
            {RC.ouvriers.s04.acrobates.map((p, i) => (
              <Box key={i} at={[p[0] + 0.3, p[1] + 0.5, p[2]]} size={[0.6, 1.4, 0.5]} color="#ff7a20" />
            ))}
          </>
        ) : null}
      </Stage>
      <div style={{ position: 'absolute', left: 30, top: 30, color: '#fff', font: '700 44px sans-serif', textShadow: '0 2px 6px #000' }}>
        {nom} · u = {u.toFixed(2)}
      </div>
    </AbsoluteFill>
  );
};
