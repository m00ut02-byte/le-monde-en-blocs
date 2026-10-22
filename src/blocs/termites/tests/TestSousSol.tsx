import React from 'react';
import { AbsoluteFill, useCurrentFrame } from 'remotion';
import { Cam } from '../../kit/camera';
import { Stage } from '../../kit/Stage';
import {
  CHEMINS_MACRO,
  CoupeSol,
  FeuilleMorte,
  LOOK_CREPUSCULE_SOUSSOL,
  LOOK_MACRO_DORE,
  LOOK_MACRO_SOUSSOL,
  LOOK_SOUSSOL,
  MacroSol,
  PlongeeSol,
  REPERES_SOUSSOL as R,
} from '../decors/SousSol';
import { FileTermites, Termite, reperesTermite, TermiteProps } from '../persos/index';

// Banc d'essai du sous-sol (300 images) : caméras conseillées des plans S05, S06 (réseau puis litière), S07 (galerie puis
// sommet), S12. Props de contrôle : `seg` + `u` (une image d'un segment), `cam` (caméra imposée), `bande` (bande des sous-titres).
type Seg = 's05' | 's06' | 's06l' | 's07g' | 's07s' | 's12';
const SEGS: [Seg, number, number][] = [
  ['s05', 0, 60], ['s06', 60, 120], ['s06l', 120, 170], ['s07g', 170, 220], ['s07s', 220, 260], ['s12', 260, 300],
];
const W = 1080, H = 1920;

export const TermitesTestSousSol: React.FC<{ seg?: Seg; u?: number; cam?: Cam; bande?: boolean }> = (p) => {
  const fr = useCurrentFrame();
  const courant = SEGS.find(([, a, b]) => fr >= a && fr < b) ?? SEGS[0];
  const seg = p.seg ?? courant[0];
  const [, a, b] = SEGS.find(([s]) => s === seg)!;
  const u = p.u ?? Math.min(1, (fr - a) / (b - a - 1));
  const f = Math.round(a + u * (b - a - 1)) + 400; // image « globale » factice
  const lf = u * (b - a - 1); // image locale
  let scene: React.ReactNode;
  if (seg === 's05')
    scene = (
      <Stage width={W} height={H} cam={p.cam ?? R.cameras.s05(u)} look={LOOK_SOUSSOL} frame={f} {...R.ombres.plongee}>
        <PlongeeSol f={f} t={u} />
      </Stage>
    );
  else if (seg === 's06' || seg === 's12')
    scene = (
      <Stage width={W} height={H} cam={p.cam ?? (seg === 's06' ? R.cameras.s06Reseau(u) : R.cameras.s12(u))} look={seg === 's06' ? LOOK_SOUSSOL : LOOK_CREPUSCULE_SOUSSOL} frame={f} {...R.ombres.coupe}>
        <CoupeSol f={f} reseau={seg === 's06' ? 0.12 + 0.88 * u : 0.8 + 0.2 * u} flux={seg === 's06' ? 0.25 + 0.75 * u : 1} look={seg === 's06' ? 'sousSol' : 'crepuscule'} />
      </Stage>
    );
  else if (seg === 's06l') {
    const fe = CHEMINS_MACRO.litiereFeuille;
    const at = fe.termite;
    const yaw = fe.yaw;
    const tp: TermiteProps = { f: lf + 10, action: 'tireFeuille', at, yaw, graine: 'tire' };
    const rp = reperesTermite(tp);
    scene = (
      <Stage width={W} height={H} cam={p.cam ?? R.cameras.s06Litiere(u)} look={LOOK_MACRO_DORE} frame={f} {...R.ombres.macro}>
        <MacroSol vue="litiere" f={f} look="dore" />
        <Termite {...tp} />
        <FeuilleMorte position={rp.prise} lacet={(yaw * Math.PI) / 180 - Math.PI / 2} traine={1} f={f} pli={0.15} clair />
      </Stage>
    );
  } else if (seg === 's07g')
    scene = (
      <Stage width={W} height={H} cam={p.cam ?? R.cameras.s07Galerie(u)} look={LOOK_MACRO_SOUSSOL} frame={f} {...R.ombres.galerie}>
        <MacroSol vue="galerie" f={f} />
        <FileTermites chemin={CHEMINS_MACRO.galerie} nombre={6} f={lf + 120} porte espacement={1.9} graine="gal" />
      </Stage>
    );
  else
    scene = (
      <Stage width={W} height={H} cam={p.cam ?? R.cameras.s07Sommet(u)} look={LOOK_MACRO_DORE} frame={f} {...R.ombres.macro}>
        <MacroSol vue="sommet" f={f} look="dore" />
        <FileTermites chemin={CHEMINS_MACRO.sommet} nombre={2} f={lf + 40} porte boucle={false} espacement={1.6} graine="som" />
        <Termite f={lf + 5} action="depose" at={CHEMINS_MACRO.sommet[4]} yaw={40} graine="dep" />
      </Stage>
    );
  return (
    <AbsoluteFill style={{ background: '#000' }}>
      {scene}
      {p.bande ? <div style={{ position: 'absolute', left: 0, right: 0, top: 1180, height: 240, background: 'rgba(255,0,0,0.18)' }} /> : null}
    </AbsoluteFill>
  );
};
