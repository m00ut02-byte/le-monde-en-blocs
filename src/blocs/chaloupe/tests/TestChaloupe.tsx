import React, { useMemo } from 'react';
import * as THREE from 'three';
import { AbsoluteFill, useCurrentFrame } from 'remotion';
import { Stage } from '../../kit/Stage';
import type { Cam, V3 } from '../../kit/camera';
import { Chaloupe, Canot, PLACES_CHALOUPE, PLACES_VIDEES, PLACES_CANOT, Place, poseChaloupe, pointMonde, brancherMasqueChaloupe } from '../decors/Chaloupe';
import { Lanterne, Plouf, Ecope, Chale } from '../objets/Bord';
import { houle } from '../decors/houle';
import { LOOK_MER_NUIT, LOOK_MER_AUBE } from '../decors/mer/looks';

// Banc d'essai de la chaloupe (300 images) : vide, pleine à ras, vague, fuite + eau dedans, lanterne de nuit,
// plouf + écope + places vidées, canot qui rame, châle à l'aube. Mer provisoire (plan qui suit houle()).

const W = 1080, H = 1920;
const FORCE = 0.6;

/** Mer provisoire : plan transparent (comme l'eau du kit) soulevé par houle() sur le CPU. */
const MerTest: React.FC<{ f: number; couleur?: string }> = ({ f, couleur = '#1d4a78' }) => {
  const geo = useMemo(() => new THREE.PlaneGeometry(90, 90, 150, 150).rotateX(-Math.PI / 2), []);
  const mat = useMemo(() => {
    const m = new THREE.MeshStandardMaterial({ color: couleur, roughness: 0.18, metalness: 0.1, transparent: true, opacity: 0.93, depthWrite: false, envMapIntensity: 1 });
    brancherMasqueChaloupe(m);
    return m;
  }, [couleur]);
  const pos = geo.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) pos.setY(i, houle(pos.getX(i), pos.getZ(i), f / 30, FORCE));
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return <mesh geometry={geo} material={mat} receiveShadow renderOrder={1} />;
};

/** Silhouettes simples posées sur les places (pour juger la surcharge). */
const MANTEAUX = ['#3b3530', '#4a3f35', '#2f3640', '#5a4a3a', '#3a4434', '#5b3a34', '#44403c'];
const Silhouette: React.FC<{ p: Place; i: number; f: number }> = ({ p, i, f }) => {
  const debout = p.pose === 'debout';
  const assis = p.pose === 'assis';
  const corps = debout ? 1.05 : assis ? 0.62 : 0.55;
  const base = debout ? 0.75 : assis ? 0.02 : 0;
  const balance = 0.04 * Math.sin(f * 0.08 + i);
  return (
    <group position={[p.x, p.y, p.z]} rotation={[0, p.yaw, balance]}>
      {debout ? (
        <mesh position={[0, 0.38, 0]} castShadow><boxGeometry args={[0.36, 0.76, 0.26]} /><meshStandardMaterial color="#26262a" /></mesh>
      ) : null}
      {assis ? (
        <mesh position={[0, 0.06, 0.24]} castShadow><boxGeometry args={[0.44, 0.14, 0.42]} /><meshStandardMaterial color="#2a2622" /></mesh>
      ) : null}
      <mesh position={[0, base + corps / 2, 0]} castShadow><boxGeometry args={[0.52, corps, 0.3]} /><meshStandardMaterial color={MANTEAUX[i % 7]} /></mesh>
      <mesh position={[0, base + corps + 0.2, 0]} castShadow><boxGeometry args={[0.36, 0.36, 0.36]} /><meshStandardMaterial color="#d8a77e" /></mesh>
      <mesh position={[0, base + corps + 0.4, 0]}><boxGeometry args={[0.38, 0.08, 0.38]} /><meshStandardMaterial color="#2b2b30" /></mesh>
    </group>
  );
};

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const lerp3 = (a: V3, b: V3, t: number): V3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
const cl = (v: number) => Math.max(0, Math.min(1, v));

export const ChaloupeTestChaloupe: React.FC = () => {
  const f = useCurrentFrame();
  // sections : 0 vide | 40 pleine + vague | 90 fuite + eau | 140 lanterne | 190 plouf + vidées | 240 canot + châle (aube)
  const sec = f < 40 ? 0 : f < 90 ? 1 : f < 140 ? 2 : f < 190 ? 3 : f < 240 ? 4 : 5;
  const charge = sec === 0 ? 0 : sec === 4 || sec === 5 ? 0.6 : 1;
  const pose = poseChaloupe({ f, force: FORCE, charge });
  const centre = pointMonde([0, 0.8, 0], pose);
  let cam: Cam;
  if (sec === 0 || sec === 1) {
    const u = cl((f % 50) / 50);
    cam = { pos: lerp3([9, 9.5, 11], [7.6, 8.2, 9.3], u), target: [centre[0] - 0.3, centre[1] - 0.2, centre[2]], fov: 40 };
  } else if (sec === 2) {
    cam = { pos: [1.7, 2.3, 0.5], target: [0.65, 0.15, -0.85], fov: 45 };
    cam = { ...cam, pos: pointMonde(cam.pos, pose), target: pointMonde(cam.target, pose) };
  } else if (sec === 3) {
    cam = { pos: pointMonde([0.4, 2.3, 2.6], pose), target: pointMonde([-3.0, 1.2, 0], pose), fov: 46 };
  } else if (sec === 4) {
    cam = { pos: [3, 13, 9], target: [centre[0], centre[1] - 0.5, centre[2] + 0.6], fov: 42 };
  } else {
    cam = { pos: [5, 4.6, 11], target: [-1, 0.4, -2], fov: 46 };
  }
  const vides = sec === 4 || sec === 5 ? PLACES_VIDEES : [];
  const places = PLACES_CHALOUPE.map((p, i) => ({ p, i })).filter(({ i }) => sec !== 0 && sec !== 2 && !vides.includes(i));
  const look = sec === 5 ? LOOK_MER_AUBE : LOOK_MER_NUIT;
  const eau = sec === 2 ? lerp(0, 0.5, cl((f - 115) / 25)) : sec === 3 ? 0.3 : 0;
  return (
    <AbsoluteFill>
      <Stage width={W} height={H} cam={cam} look={look} frame={f} shadowSize={12} shadowCenter={centre}>
        <MerTest f={f} couleur={sec === 5 ? '#4a6f8e' : '#1d4a78'} />
        {sec !== 5 ? (
          <Chaloupe f={f} force={FORCE} charge={charge} vague={sec === 1 ? cl((f - 55) / 32) : 0} fuite={sec === 2 ? 1 : 0} eauDedans={eau} lisere={1}>
            {places.map(({ p, i }) => (sec === 3 && i === 0 ? null : <Silhouette key={i} p={p} i={i} f={f} />))}
            {sec === 3 ? (
              <>
                <Silhouette p={PLACES_CHALOUPE[0]} i={0} f={f} />
                <Lanterne f={f} position={[PLACES_CHALOUPE[0].x + 0.25, PLACES_CHALOUPE[0].y + 2.05, 0.3]} tremble={cl((f - 160) / 20)} />
              </>
            ) : null}
            {sec === 4 ? <Ecope t={((f - 190) % 22) / 22} position={[1.65, 1.05, -0.9]} direction={Math.PI} portee={1.1} /> : null}
          </Chaloupe>
        ) : (
          <>
            <Chaloupe f={f} force={0.25} charge={0.6} lisere={0.3}>
              {places.map(({ p, i }) => (i === 4 || i === 9 ? null : <Silhouette key={i} p={p} i={i} f={f} />))}
              <Chale position={[0, 0.45, 0.62]} yaw={0.2} f={f} />
            </Chaloupe>
            <Canot f={f} force={0.25} x={-3} z={-7} lacet={-20} rame={1}>
              {PLACES_CANOT.map((p, i) => <Silhouette key={i} p={p} i={i + 3} f={f} />)}
            </Canot>
          </>
        )}
        {sec === 4 ? <Plouf t={cl((f - 192) / 40)} position={[0.6, 0, 2.6]} f={f} force={FORCE} /> : null}
      </Stage>
      <div style={{ position: 'absolute', left: 30, bottom: 380, color: '#fff', font: '36px monospace', opacity: 0.7 }}>
        {['vide', 'pleine + vague', 'fuite + eau dedans', 'lanterne', 'plouf + écope + 14 vidées', 'canot + châle (aube)'][sec]}
      </div>
    </AbsoluteFill>
  );
};
