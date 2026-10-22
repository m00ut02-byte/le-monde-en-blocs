import React from 'react';
import { AbsoluteFill, useCurrentFrame } from 'remotion';
import { Stage } from '../../kit/Stage';
import { Cam, V3 } from '../../kit/camera';
import { ETATS_MAISON, LOOKS_MAISON, LookMaison, MaisonTerrain, PropsMaisonTerrain, REPERES_MAISON } from '../decors/Maison';

// Banc d'essai de la brique « maison » : 300 images qui font défiler les états clés dans l'ordre de la vidéo,
// chacun avec sa caméra conseillée. Repères : bande des sous-titres (y 1180-1420) et bouts de la limite du gel.

type Num = Exclude<keyof PropsMaisonTerrain, 'f' | 'look' | 'toit'>;
type Etape = { nom: string; d: number; look: LookMaison; cam: keyof typeof REPERES_MAISON.cameras; base: Partial<PropsMaisonTerrain>; anim: Partial<Record<Num, [number, number, number, number]>> };

const E = ETATS_MAISON;
export const ETAPES_TEST: Etape[] = [
  { nom: 'S01 murs', d: 30, look: 'printemps', cam: 'vueA', base: {}, anim: { murs: [0, 1, 0.05, 0.92] } },
  { nom: 'S02 gel', d: 30, look: 'hiver', cam: 'coupeSol', base: { murs: 1, neige: 1 }, anim: { gel: [0, 1, 0, 0.5], soulevement: [0, 1, 0.3, 0.8], fissure: [0, 1, 0.5, 0.95] } },
  { nom: 'S03 fondations', d: 30, look: 'printemps', cam: 'coupeSol', base: { murs: 1, soulevement: 1, fissure: 1 }, anim: { tranchee: [0, 1, 0, 0.3], fondations: [0, 1, 0.3, 0.78], limiteGel: [0, 1, 0.78, 1] } },
  { nom: 'S04 humidité', d: 18, look: 'printemps', cam: 'basPignon', base: { ...E.S03, limiteGel: 0 }, anim: { humidite: [0, 1, 0, 0.7], moisissure: [0, 1, 0.45, 1] } },
  { nom: 'S05 bande', d: 18, look: 'printemps', cam: 'basPignon', base: E.S04, anim: { bande: [0, 1, 0, 0.5], sechage: [0, 1, 0.5, 1] } },
  { nom: 'S06 toit plat', d: 28, look: 'pluie', cam: 'coupe', base: { ...E.S05, toit: 'plat' }, anim: { poseToit: [0, 1, 0, 0.3], pluie: [0, 1, 0.2, 0.4], flaqueToit: [0, 1, 0.3, 0.7], coupe: [0, 1, 0.62, 0.95] } },
  { nom: 'S07 pente tuiles', d: 28, look: 'pluie', cam: 'vueA', base: { ...E.S05, toit: 'pente', pluie: 1 }, anim: { pente: [0, 1, 0, 0.3], tuiles: [0, 1, 0.32, 1] } },
  { nom: 'S08 rideau', d: 18, look: 'pluie', cam: 'bordToit', base: E.S07, anim: { rideau: [0, 1, 0, 0.35], piedMouille: [0, 1, 0.2, 1] } },
  { nom: 'S09 gouttière', d: 26, look: 'pluie', cam: 'gouttiere', base: { ...E.S07, piedMouille: 0.4 }, anim: { gouttiere: [0, 1, 0, 0.42], ecoulement: [0, 1, 0.42, 1], rideau: [1, 0, 0.25, 0.42], pluie: [1, 0.35, 0.5, 1] } },
  { nom: 'S10 nuit, fonte', d: 18, look: 'nuitHiver', cam: 'coupe', base: E.S10, anim: { fonteToit: [0, 1, 0.1, 1] } },
  { nom: 'S11 laine', d: 18, look: 'nuitHiver', cam: 'coupe', base: E.S10, anim: { isolant: [0, 1, 0, 0.7], fonteToit: [1, 0, 0.5, 1] } },
  { nom: 'S12 maison ouverte', d: 10, look: 'interieur', cam: 'coupe', base: E.S12, anim: {} },
  { nom: 'S15 porte volets', d: 28, look: 'printemps', cam: 'porte', base: { ...E.S15, porte: 0, volets: 0, paillasson: 0 }, anim: { porte: [0, 1, 0, 0.4], volets: [0, 1, 0.25, 0.78], paillasson: [0, 1, 0.62, 1] } },
];

export function etatTest(frame: number) {
  let t = frame;
  for (const e of ETAPES_TEST) {
    if (t < e.d || e === ETAPES_TEST[ETAPES_TEST.length - 1]) {
      const u = Math.min(1, t / (e.d - 1));
      const p: Partial<PropsMaisonTerrain> = { ...e.base };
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

export const MaisonTestMaison: React.FC = () => {
  const f = useCurrentFrame();
  const { e, u, p } = etatTest(f);
  const cam = rapproche(REPERES_MAISON.cameras[e.cam], 1 - 0.05 * u);
  const gel = p.limiteGel ? REPERES_MAISON.limiteGelEcran(cam) : null;
  return (
    <AbsoluteFill style={{ background: '#000' }}>
      <Stage width={1080} height={1920} cam={cam} look={LOOKS_MAISON[e.look]} frame={f} shadowSize={REPERES_MAISON.ombres[e.cam]}>
        <MaisonTerrain f={f} look={e.look} {...p} />
      </Stage>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 1180, height: 240, borderTop: '2px dashed rgba(255,255,255,0.35)', borderBottom: '2px dashed rgba(255,255,255,0.35)' }} />
      {gel?.debut ? <div style={{ position: 'absolute', left: gel.debut.x - 9, top: gel.debut.y - 9, width: 18, height: 18, borderRadius: 9, background: '#ff3b6b' }} /> : null}
      {gel?.fin ? <div style={{ position: 'absolute', left: gel.fin.x - 9, top: gel.fin.y - 9, width: 18, height: 18, borderRadius: 9, background: '#ffd23b' }} /> : null}
      <div style={{ position: 'absolute', left: 30, top: 30, color: '#fff', font: '700 34px sans-serif', textShadow: '0 2px 6px #000' }}>
        {e.nom} · {e.cam} · {e.look}
      </div>
    </AbsoluteFill>
  );
};
