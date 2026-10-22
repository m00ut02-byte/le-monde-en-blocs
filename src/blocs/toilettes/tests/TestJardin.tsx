import React from 'react';
import { AbsoluteFill, useCurrentFrame } from 'remotion';
import { Stage } from '../../kit/Stage';
import { Cam, V3 } from '../../kit/camera';
import { ETATS_MAISON, LOOKS_MAISON, LookMaison, MaisonTerrain } from '../../maison/decors/index';
import { PropsSousJardin, REPERES_JARDIN, SousJardin } from '../decors/Jardin';

// Banc d'essai de la brique « jardin » : 300 images, S01, S02, S09 (trop plat puis trop penché), S10, S11, S12, S13,
// S14, S15, chacun avec sa caméra conseillée, sur la vraie MaisonTerrain (état S15). Cube bleu = place de Mondo en S02.

type Num = Exclude<keyof PropsSousJardin, 'f'>;
type Etape = { nom: string; d: number; look: LookMaison; cam: keyof typeof REPERES_JARDIN.cameras; base: Partial<PropsSousJardin>; anim: Partial<Record<Num, [number, number, number, number]>>; mondo?: boolean };

const CABANE = { trou: 1, cabane: 1 };
const TUYAU = { ...CABANE, tuyau: 1 };
const FOSSE = { tuyau: 1, fosse: 1, couches: 1, bacteries: 1 };
export const ETAPES_JARDIN: Etape[] = [
  { nom: 'S01 trou, cabane', d: 30, look: 'printemps', cam: 'jardin', base: {}, anim: { trou: [0, 1, 0, 0.5], cabane: [0, 1, 0.5, 1] } },
  { nom: 'S02 odeurs, hiver', d: 30, look: 'hiver', cam: 'jardin', base: { ...CABANE, neige: 1 }, anim: { odeursCabane: [0, 1, 0, 0.4], mouches: [0, 1, 0.1, 0.5] }, mondo: true },
  { nom: 'S09 trop plat', d: 30, look: 'printemps', cam: 'tuyauCoupe', base: { ...TUYAU, pente: -1 }, anim: { ecoulement: [0, 1, 0.05, 1] } },
  { nom: 'S09 trop penché', d: 30, look: 'printemps', cam: 'tuyauCoupe', base: TUYAU, anim: { pente: [-1, 1, 0, 0.15], ecoulement: [0, 1, 0.2, 0.75] } },
  { nom: 'S10 pente douce', d: 30, look: 'printemps', cam: 'tuyauCoupe', base: TUYAU, anim: { pente: [1, 0, 0, 0.2], ecoulement: [0, 1, 0.22, 1] } },
  { nom: 'S11 déborde, fosse', d: 36, look: 'printemps', cam: 'jardin', base: { ...TUYAU, ecoulement: 0 }, anim: { deborde: [0, 1, 0, 0.35], fosse: [0, 1, 0.38, 1] } },
  { nom: 'S12 couches, bactéries', d: 30, look: 'printemps', cam: 'fosse', base: { tuyau: 1, fosse: 1 }, anim: { couches: [0, 1, 0, 0.6], bacteries: [0, 1, 0.45, 1] } },
  { nom: 'S13 drains', d: 30, look: 'printemps', cam: 'drains', base: FOSSE, anim: { drains: [0, 1, 0, 0.75], suintement: [0, 1, 0.7, 1] } },
  { nom: 'S14 filtration', d: 30, look: 'printemps', cam: 'drains', base: { ...FOSSE, drains: 1, suintement: 1 }, anim: { filtration: [0, 1, 0, 1] } },
  { nom: 'S15 circuit', d: 24, look: 'printemps', cam: 'circuit', base: { ...FOSSE, drains: 1, suintement: 1, filtration: 1, ecoulement: 0.6 }, anim: {} },
];

export function etatJardin(frame: number) {
  let t = frame;
  for (const e of ETAPES_JARDIN) {
    if (t < e.d || e === ETAPES_JARDIN[ETAPES_JARDIN.length - 1]) {
      const u = Math.min(1, t / (e.d - 1));
      const p: Partial<PropsSousJardin> = { ...e.base };
      for (const [k, [a, b, u0, u1]] of Object.entries(e.anim) as [Num, [number, number, number, number]][]) {
        const s = Math.max(0, Math.min(1, (u - u0) / (u1 - u0)));
        p[k] = a + (b - a) * s;
      }
      return { e, u, p };
    }
    t -= e.d;
  }
  throw new Error('inatteignable');
}

const rapproche = (c: Cam, k: number): Cam => ({ ...c, pos: c.pos.map((v, i) => c.target[i] + (v - c.target[i]) * k) as V3 });

export const ToilettesTestJardin: React.FC = () => {
  const f = useCurrentFrame();
  const { e, u, p } = etatJardin(f);
  const cam = rapproche(REPERES_JARDIN.cameras[e.cam], 1 - 0.04 * u);
  const m = REPERES_JARDIN.mondo.s02;
  const etiquette = e.cam === 'tuyauCoupe' ? REPERES_JARDIN.ecranJardin(cam, REPERES_JARDIN.milieuTuyau(p.pente ?? 0)) : e.cam === 'fosse' ? REPERES_JARDIN.ecranJardin(cam, 'fosse') : null;
  return (
    <AbsoluteFill style={{ background: '#000' }}>
      <Stage width={1080} height={1920} cam={cam} look={LOOKS_MAISON[e.look]} frame={f} shadowSize={REPERES_JARDIN.ombres[e.cam]}>
        <MaisonTerrain f={f} look={e.look} {...ETATS_MAISON.S15} neige={e.look === 'hiver' ? 1 : 0} />
        <SousJardin f={f} {...p} />
        {e.mondo ? (
          <mesh position={[m[0], m[1] + 0.35, m[2]]} rotation={[0, REPERES_JARDIN.mondo.s02Rotation, 0]} castShadow>
            <boxGeometry args={[0.45, 0.7, 0.45]} />
            <meshStandardMaterial color="#2f7fe0" />
          </mesh>
        ) : null}
      </Stage>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 1180, height: 240, borderTop: '2px dashed rgba(255,255,255,0.35)', borderBottom: '2px dashed rgba(255,255,255,0.35)' }} />
      {etiquette ? <div style={{ position: 'absolute', left: etiquette.x - 9, top: etiquette.y - 9, width: 18, height: 18, borderRadius: 9, background: '#ff3b6b' }} /> : null}
      <div style={{ position: 'absolute', left: 30, top: 30, color: '#fff', font: '700 34px sans-serif', textShadow: '0 2px 6px #000' }}>
        {e.nom} · {e.cam} · {e.look}
      </div>
    </AbsoluteFill>
  );
};
