import React from 'react';
import * as THREE from 'three';
import { AbsoluteFill } from 'remotion';
import { Stage } from '../../../kit/Stage';
import type { Cam, V3 } from '../../../kit/camera';
import { mixCam } from '../../../kit/camera';
import { Joint } from '../../../kit/rig';
import { E, kf, noise } from '../../../../anim/motion';
import { Humain, priseHumain, repereHumain } from '../../../persos/Humain';
import type { QuiQuand } from '../../../persos/Humain';
import { Legiste, REPERES_FOIRE as RF } from '../../decors/index';
import { Eclat, Piece, Pince } from '../../objets/index';
import { H, SHOTS, W, motDe } from '../../timing';
import { LOOK_LEGISTE_C4, cam } from './commun';

// S11 — L11 « Dans sa bouche, le légiste retrouve une pièce de 1924. »
// Plan A (large) : salle carrelée dans la pénombre, lampe chaude et dure ; Elmer fluo couché sous le drap, seul le visage
// dépasse ; le légiste se penche, plisse les yeux, pince la pièce dans la bouche (sur « bouche »), la lève devant ses
// lunettes (sur « légiste »), sourcils levés (sur « retrouve »). Plan B (gros plan, coupe sur « une ») : la pièce
// tenue par la pince monte dans la lumière, « 1924 » lisible, petit éclat bref sur « 1924 ».

const S = SHOTS.S11;
/** départ du geste du légiste : la pince saisit sur « bouche » + 5 images */
const T0 = S.from;
export const S11_SAISIT = T0 + 22;
export const S11_LEVE = T0 + 34;
/** coupe vers le gros plan */
export const S11_GROS = motDe('L11', 'une');
/** éclat de la pièce, sur « 1924 » */
export const S11_ECLAT = motDe('L11', '1924');

const ELMER_AT: V3 = [RF.legiste.elmer.corps[0], RF.legiste.table.centre[1], RF.legiste.table.centre[2]];
const ELMER_YAW = 90; // tête vers −X
const LEG = RF.legiste.legiste;
const qElmer: QuiQuand = { f: 0, action: 'porte', at: ELMER_AT, yaw: ELMER_YAW } as QuiQuand;
const BOUCHE: V3 = (repereHumain('bouche', qElmer) as V3 | null) ?? RF.legiste.elmer.bouche;
/** la cible de examinePiece est LOCALE au légiste (face +Z, lacet 0) */
const CIBLE_LOCALE: V3 = [BOUCHE[0] - LEG[0], BOUCHE[1] - LEG[1], BOUCHE[2] - LEG[2]];

/** lampe chaude et dure accrochée à la suspension du décor */
const LAMPE: V3 = [-0.45, 2.12, -0.6];
const CIBLE_LAMPE = new THREE.Object3D();
const CIBLE_VISAGE = new THREE.Object3D();
const LampeChaude: React.FC<{ f: number; force?: number }> = ({ f, force = 1 }) => {
  const b = force * (1 + 0.04 * noise('lampeC4', f * 0.6));
  return (
    <>
      {/* la lampe éclaire surtout la pièce et les mains (cône serré au-dessus du légiste, pas sur le visage d'Elmer) */}
      <primitive object={CIBLE_LAMPE} position={[-0.55, 1.35, -1.05]} />
      <spotLight position={[-0.5, 2.15, -0.95]} target={CIBLE_LAMPE} color="#ffc27a" intensity={9 * b} distance={5} decay={1.6} angle={0.32} penumbra={0.35} castShadow shadow-mapSize-width={2048} shadow-mapSize-height={2048} shadow-bias={-0.0004} />
      {/* douche douce et chaude sur le visage du légiste, depuis la caméra (lunettes et sourcils lisibles) */}
      <primitive object={CIBLE_VISAGE} position={[-0.55, 1.6, -1.25]} />
      <spotLight position={[1.6, 2.2, 1.5]} target={CIBLE_VISAGE} color="#ffd8a8" intensity={6} distance={6} decay={1.4} angle={0.14} penumbra={0.6} />
      {/* contre-jour froid sur le carrelage du fond, pour décoller le légiste */}
      <pointLight position={[-1.6, 2.4, -2.1]} color="#6fd0b0" intensity={2.2} distance={4} decay={1.6} />
    </>
  );
};

const camLarge = (f: number): Cam => {
  const u = kf(f, [[S.from, 0], [S11_GROS, 1, E.linear]]);
  const a = cam([2.25, 2.25, 2.15], [-0.6, 1.38, -1.1], 34, 0.25);
  const b = cam([1.95, 2.15, 1.85], [-0.6, 1.42, -1.1], 32, 0.3);
  const c = mixCam(a, b, E.out(u));
  // le cadre suit un peu la pièce qui monte
  const lv = kf(f, [[S11_LEVE, 0], [S11_LEVE + 12, 1]]);
  return { ...c, target: [c.target[0], c.target[1] + 0.08 * lv, c.target[2]] };
};

const P = RF.legiste.piece;
const camGros = (f: number): Cam => {
  const u = kf(f, [[S11_GROS, 0], [S.to, 1, E.out]]);
  return cam([P[0] + 0.012 - 0.008 * u, P[1] - 0.006, P[2] + 0.21 - 0.03 * u], [P[0], P[1] - 0.012, P[2]], 24, 2.6);
};

export const PlanS11: React.FC<{ f: number }> = ({ f }) => {
  const gros = f >= S11_GROS;
  const l = f - T0;
  const q: QuiQuand = { f: l, action: 'examinePiece', at: LEG, yaw: 0, cible: CIBLE_LOCALE, graine: 'legiste' } as QuiQuand;
  const pince = gros ? null : priseHumain('pince', q);
  const piece = gros ? null : priseHumain('piece', q);
  // gros plan : la pièce monte dans la lumière, oscille un peu, s'immobilise pour qu'on lise
  const g = f - S11_GROS;
  const monte = kf(f, [[S11_GROS, 1], [S11_GROS + 10, 0, E.out]]);
  const pp: V3 = [P[0], P[1] - 0.025 * monte + 0.0008 * Math.sin(g / 5), P[2]];
  const tilt = 14 * monte + 2.5 * Math.sin(g / 7);
  const e = (f - S11_ECLAT + 1) / 7;
  return (
    <AbsoluteFill style={{ background: '#12100c' }}>
      <Stage width={W} height={H} cam={gros ? camGros(f) : camLarge(f)} look={LOOK_LEGISTE_C4} frame={f} shadowSize={gros ? 2 : 4}>
        <Legiste f={f} pinceSurChariot={false} lampe={0.15} />
        <LampeChaude f={f} />
        {gros ? null : <Humain f={f} tenue="elmer" etat="fluo" action="porte" at={ELMER_AT} yaw={ELMER_YAW} lueur={0} graine="elmer" />}
        {gros ? null : <Humain {...q} tenue="legiste" />}
        {pince ? (
          <Joint at={pince.at} rot={pince.rot}>
            <Pince rotation={[-90, 0, 0]} serre={l >= S11_SAISIT - T0 ? 1 : 0.2} />
          </Joint>
        ) : null}
        {piece && l >= S11_SAISIT - T0 - 2 ? <Piece position={piece.at} rotation={[-20, 0, 0]} /> : piece ? <Piece position={BOUCHE} rotation={[-80, 0, 0]} /> : null}
        {gros ? (
          <>
            <Piece position={pp} rotation={[0, tilt, 3 * Math.sin(g / 9)]} />
            <Pince position={[pp[0] + 0.012, pp[1] - 0.013, pp[2] - 0.2]} rotation={[0, 0, 0]} serre={1} />
            <Eclat at={[pp[0] + 0.009, pp[1] + 0.008, pp[2] + 0.004]} u={e} taille={0.006} />
          </>
        ) : null}
      </Stage>
    </AbsoluteFill>
  );
};
