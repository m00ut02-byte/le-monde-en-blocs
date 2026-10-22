import React from 'react';
import { AbsoluteFill, useCurrentFrame } from 'remotion';
import * as THREE from 'three';
import { Stage } from '../../kit/Stage';
import type { Cam } from '../../kit/camera';
import { E, kf } from '../../../anim/motion';
import { Humain } from '../../persos/Humain';
import { HotelTremont, REPERES_HOTEL as RH, LOOK_MATIN_DORE } from '../decors/Hotel';
import { IlotLakeStreet, REPERES_ILOT as RI } from '../decors/Ilot';
import { Calage, Poutre, RangeeVerins, Verin, hautVerin } from '../objets/Verin';
import { mat, texPlanches } from '../decors/immeubles/outils';

// Banc d'essai des IMMEUBLES (300 images) : l'hôtel qui monte (large), la fenêtre du client, le perron où
// l'escalier se raidit, gros plan de vérins (barre qui tourne, vis qui sort, cale qui monte), l'îlot qui monte.
// Le sol est un TÉMOIN aux cotes du contrat (boue y = 0, trottoir de planches à 0,25 de z = 0 à 2) : la vraie
// rue est faite par l'agent « rue ». Humain témoin de 1,9 pour l'échelle.

const W = 1080, H = 1920;
let mTrottoir: THREE.MeshStandardMaterial | null = null;
const matTrottoir = () => {
  if (!mTrottoir) {
    const t = texPlanches().clone();
    t.repeat.set(60, 2);
    t.needsUpdate = true;
    mTrottoir = mat('#8a6a4a', { map: t, rugosite: 0.95 });
  }
  return mTrottoir;
};

const SolTemoin: React.FC = () => (
  <group>
    <mesh position={[0, -0.6, 30]} receiveShadow>
      <boxGeometry args={[200, 1.2, 56]} />
      <meshStandardMaterial color="#5a4632" roughness={0.75} />
    </mesh>
    <mesh position={[0, -0.64, -40]} receiveShadow>
      <boxGeometry args={[200, 1.2, 80]} />
      <meshStandardMaterial color="#6a5640" roughness={1} />
    </mesh>
    <mesh position={[0, 0.125, 1]} material={matTrottoir()} receiveShadow castShadow>
      <boxGeometry args={[60, 0.25, 2]} />
    </mesh>
  </group>
);

export const ChicagoTestImmeubles: React.FC = () => {
  const f = useCurrentFrame();
  let cam: Cam;
  let scene: React.ReactNode;
  let ombres = RH.ombres;
  if (f < 90) {
    const L = kf(f, [[5, 0], [85, 1.8, E.inOut]]);
    cam = RH.cameras.s01Large(L);
    scene = (
      <>
        <HotelTremont f={f} levee={L} fenetreAllumee={1} />
        <Humain f={f} action="idle" tenue="gentleman" at={[3.2, 0.25, 1.1]} yaw={-25} graine="t1" />
      </>
    );
  } else if (f < 150) {
    const L = kf(f, [[90, 0.4], [149, 1.0]]);
    cam = RH.cameras.s01Fenetre(L);
    const c = RH.client(L);
    scene = (
      <>
        <HotelTremont f={f} levee={L} fenetreAllumee={1} />
        <Humain f={f} action="idle" tenue="gentleman" at={[c.sol[0] + 0.62, c.sol[1], c.sol[2] - 0.75]} yaw={0} graine="cl" />
      </>
    );
  } else if (f < 210) {
    const L = kf(f, [[152, 0], [205, 1.8, E.inOut]]);
    cam = RH.cameras.s10Perron(L);
    scene = (
      <>
        <HotelTremont f={f} levee={L} fenetreAllumee={0.4} porte={1} />
        <Humain f={f} action="idle" tenue="gentleman" at={RH.perron(L)} yaw={0} graine="cl2" />
        <Humain f={f} action="idle" tenue="acheteur" at={[-2.3, 0.25, 1.3]} yaw={40} graine="t2" />
      </>
    );
  } else if (f < 250) {
    const s = kf(f, [[212, 0.1], [248, 0.9]]);
    const tour = kf(f, [[212, 0], [248, 5.5]]);
    cam = { pos: [1.7, 1.15, 2.7], target: [-0.1, 0.62, -0.1], fov: 38, bokeh: 2 };
    ombres = { shadowSize: 6, shadowCenter: [0, 0.5, 0] };
    const yP = 0.45 + hautVerin(s);
    scene = (
      <>
        <mesh position={[0, -0.05, 0]} receiveShadow>
          <boxGeometry args={[30, 0.1, 30]} />
          <meshStandardMaterial color="#5e4834" roughness={1} />
        </mesh>
        <Calage position={[-0.95, 0, 0]} hauteur={0.45} largeur={0.62} pieces={2} />
        <Calage position={[0, 0, 0]} hauteur={0.45} largeur={0.62} pieces={2} />
        <Calage position={[0.95, 0, 0]} hauteur={0.45} largeur={0.62} pieces={2} />
        <RangeeVerins n={3} pas={0.95} position={[-0.95, 0.45, 0]} tour={(i) => tour + i * 0.15} sortie={s} />
        <Poutre position={[0, yP, 0]} longueur={4} />
        <Calage position={[0.3, 0, -1.4]} hauteur={yP + 0.3} largeur={1.0} pieces={3} lacet={12} max={14} />
        <Verin position={[-2.2, 0, 0.6]} tour={tour * 0.3} sortie={0} />
      </>
    );
  } else {
    const L = kf(f, [[252, 0], [296, 1.42, E.inOut]]);
    cam = RI.cameras.s09;
    ombres = RI.ombres;
    const esc = RI.escaliers(L);
    scene = (
      <>
        <IlotLakeStreet f={f} levee={L} />
        <Humain f={f} action="idle" tenue="acheteur" at={esc[3].pied} yaw={-90} graine="t3" />
      </>
    );
  }
  return (
    <AbsoluteFill style={{ background: '#000' }}>
      <Stage width={W} height={H} cam={cam} look={LOOK_MATIN_DORE} shadowSize={ombres.shadowSize} shadowCenter={ombres.shadowCenter}>
        <SolTemoin />
        {scene}
      </Stage>
    </AbsoluteFill>
  );
};
