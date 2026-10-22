import React from 'react';
import { AbsoluteFill, useCurrentFrame } from 'remotion';
import { Stage } from '../../kit/Stage';
import { Cam, V3, mixCam } from '../../kit/camera';
import { mat, cubeUnite } from '../../wombat/objets/outils';
import { Foire, Legiste, Cimetiere, LOOK_FOIRE, LOOK_ATELIER, LOOK_LEGISTE, LOOK_CIMETIERE, REPERES_FOIRE as RF } from '../decors/index';
import { Piece, Cruche, SacButin, Revolver, PinceauGeant, Pince, Truelle, Lanterne } from '../objets/index';

// Banc d'essai des décors « foire » de la vidéo 7 (300 images) :
// A 0-39 tente · B 40-79 musée · C 80-119 entrée du train fantôme · D 120-159 atelier (pinceau géant)
// E 160-199 légiste (dont gros plan de la pièce 190-199) · F 200-259 cimetière (descente, béton, truelle) · G 260-299 accessoires.
// Elmer est remplacé par un pavé de 1,9 (orange = fluo, brun = embaumé).

const W = 1080, H = 1920;
const clamp = (v: number) => Math.max(0, Math.min(1, v));

/** Pavé bouche-trou d'Elmer (pieds à `at`) ; `couche` = allongé le long de X, tête vers −X. */
const Pave: React.FC<{ at: V3; couleur: string; couche?: boolean; lacet?: number }> = ({ at, couleur, couche, lacet = 0 }) =>
  couche ? (
    <mesh geometry={cubeUnite()} material={mat(couleur, { lueur: 0.15 })} position={[at[0], at[1] + 0.13, at[2]]} scale={[1.9, 0.26, 0.45]} castShadow receiveShadow />
  ) : (
    <group position={at} rotation={[0, (lacet * Math.PI) / 180, 0]}>
      <mesh geometry={cubeUnite()} material={mat(couleur, { lueur: 0.15 })} position={[0, 0.95, 0]} scale={[0.5, 1.9, 0.3]} castShadow receiveShadow />
      <mesh geometry={cubeUnite()} material={mat('#222222')} position={[0, 1.62, 0.16]} scale={[0.3, 0.06, 0.02]} />
    </group>
  );

const derive = (c: Cam, u: number, dx = 0.25): Cam => ({ ...c, pos: [c.pos[0] + (u - 0.5) * dx, c.pos[1], c.pos[2] - u * 0.25] });

export const McCurdyTestFoire: React.FC = () => {
  const f = useCurrentFrame();
  let scene: React.ReactNode;
  if (f < 40) {
    const u = f / 40;
    scene = (
      <Stage width={W} height={H} cam={derive(RF.cameras.s09Tente, u)} look={LOOK_FOIRE} frame={f}>
        <Foire lieu="tente" f={f} />
        <Pave at={RF.tente.elmer} couleur="#6a4028" />
      </Stage>
    );
  } else if (f < 80) {
    const u = (f - 40) / 40;
    scene = (
      <Stage width={W} height={H} cam={derive(RF.cameras.s09Musee, u)} look={LOOK_FOIRE} frame={f}>
        <Foire lieu="musee" f={f} />
        <Pave at={RF.musee.elmer} couleur="#6a4028" />
      </Stage>
    );
  } else if (f < 120) {
    const u = (f - 80) / 40;
    scene = (
      <Stage width={W} height={H} cam={derive(RF.cameras.s09Entree, u)} look={LOOK_FOIRE} frame={f}>
        <Foire lieu="entree" f={f} />
        <Pave at={RF.entree.elmer} couleur="#6a4028" lacet={RF.entree.lacet} />
      </Stage>
    );
  } else if (f < 160) {
    const u = (f - 120) / 40;
    // le pinceau descend le long du corps, de haut en bas, à droite d'Elmer
    const y = 2.0 - 1.4 * u;
    scene = (
      <Stage width={W} height={H} cam={derive(RF.cameras.s10, u)} look={LOOK_ATELIER} frame={f}>
        <Foire lieu="atelier" f={f} />
        <Pave at={RF.atelier.elmer} couleur={u > 0.5 ? '#ff7a12' : '#6a4028'} />
        <PinceauGeant position={[0.75, y - 1.2, -0.85]} rotation={[0, 0, 40 + 10 * Math.sin(f * 0.6)]} peinture={1} f={f} flexion={0.3} />
        <Lanterne position={RF.atelier.mondo} f={f} />
      </Stage>
    );
  } else if (f < 200) {
    const l = f - 160;
    const gros = l >= 30;
    const cam = gros ? RF.cameras.s11Piece : mixCam(RF.cameras.s11, { ...RF.cameras.s11, pos: [-1.4, 1.7, 0.7] }, l / 30);
    const p = RF.legiste.piece;
    scene = (
      <Stage width={W} height={H} cam={cam} look={LOOK_LEGISTE} frame={f} shadowSize={gros ? 2 : undefined}>
        <Legiste f={f} pinceSurChariot={false} />
        <mesh geometry={cubeUnite()} material={mat('#ff7a12', { lueur: 0.15 })} position={[-0.75, 1.07, -0.6]} scale={[0.5, 0.3, 0.42]} castShadow />
        <mesh geometry={cubeUnite()} material={mat('#8fa6b8')} position={[RF.legiste.legiste[0], 0.95, RF.legiste.legiste[2]]} scale={[0.5, 1.9, 0.3]} castShadow />
        <Piece position={p} rotation={[0, 0, Math.sin(f * 0.2) * 6]} eclat={gros ? clamp((l - 32) / 8) : 0} />
        <Pince position={[p[0] + 0.012, p[1] - 0.012, p[2] - 0.2]} rotation={[0, 0, 0]} serre={1} />
      </Stage>
    );
  } else if (f < 260) {
    const l = f - 200;
    const descente = clamp(l / 20);
    const beton = clamp((l - 20) / 25);
    const truelle = clamp((l - 46) / 12);
    const cam = l < 44 ? RF.cameras.s12 : RF.cameras.s12Truelle;
    scene = (
      <Stage width={W} height={H} cam={cam} look={LOOK_CIMETIERE} frame={f}>
        <Cimetiere f={f} descente={descente} beton={beton} truelle={truelle} />
      </Stage>
    );
  } else {
    const l = f - 260;
    const a = l * 3;
    const cam: Cam = { pos: [0, 1.75, 1.9], target: [0, 1.05, 0], fov: 34, bokeh: 0.2 };
    scene = (
      <Stage width={W} height={H} cam={cam} look={LOOK_ATELIER} frame={f}>
        <mesh geometry={cubeUnite()} material={mat('#6a4a30')} position={[0, 0.45, 0]} scale={[1.6, 0.9, 1.0]} receiveShadow castShadow />
        <mesh geometry={cubeUnite()} material={mat('#3a2a40')} position={[0, 1.5, -1.0]} scale={[4, 3, 0.1]} receiveShadow />
        <Piece position={[0, 1.25, 0.55]} rotation={[0, a, 0]} diametre={0.12} eclat={clamp(l / 20) < 1 ? clamp(l / 20) : 0} />
        <Cruche position={[-0.55, 0.9, 0.05]} rotation={[0, a, 0]} />
        <SacButin position={[-0.2, 0.9, 0.2]} rotation={[0, a, 0]} f={f} />
        <Revolver position={[0.2, 0.95, 0.2]} rotation={[0, a, 0]} />
        <Pince position={[0.45, 0.93, 0.25]} rotation={[0, a, 0]} serre={(Math.sin(f * 0.3) + 1) / 2} />
        <Truelle position={[0.55, 1.05, -0.05]} rotation={[0, a, 0]} beton={0.6} />
        <Lanterne position={[-0.5, 1.75, 0.1]} f={f} />
        <PinceauGeant position={[0.75, 0.9, -0.4]} rotation={[0, 0, 15]} peinture={0.6} f={f} echelle={0.6} />
      </Stage>
    );
  }
  return <AbsoluteFill style={{ background: '#000' }}>{scene}</AbsoluteFill>;
};
