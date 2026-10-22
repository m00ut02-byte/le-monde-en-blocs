import React, { useMemo } from 'react';
import * as THREE from 'three';
import type { V3 } from '../../../kit/camera';
import { hauteurCrete } from '../../decors/fond/cercle';

// Outils communs du chapitre C3 (S08, S09, S10).

/** angle (rad) de l'axe du sillon k (milieu de la part angulaire) */
export const thSillon = (k: number) => ((k + 0.5) / 28) * Math.PI * 2;
/** angle (rad) de la crête k (limite entre les sillons k − 1 et k) */
export const thCrete = (k: number) => (k / 28) * Math.PI * 2;
/** direction radiale et vecteur de côté (+90°) pour un angle */
export const axes = (th: number) => ({ d: [Math.cos(th), 0, Math.sin(th)] as V3, s: [-Math.sin(th), 0, Math.cos(th)] as V3 });
/** yaw (degrés) d'un personnage qui regarde vers l'extérieur le long de l'angle th */
export const yawDe = (th: number) => (Math.atan2(Math.cos(th), Math.sin(th)) * 180) / Math.PI;
/** progres du cercle quand le sillon k est creusé jusqu'au rayon r (inverse de reperesCercle) */
export const progresSillon = (k: number, r: number) => {
  const u = Math.min(1, Math.max(0, (r - 4) / 6.6));
  return ((k + 0.08 + 0.84 * u) / 28) * 0.84;
};
export const add = (...vs: V3[]): V3 => vs.reduce((a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], [0, 0, 0] as V3);
export const mul = (v: V3, k: number): V3 => [v[0] * k, v[1] * k, v[2] * k];
export const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export { hauteurCrete };

/** lumière chaude d'appoint (notice du poisson) avec cible près du sujet ; `ombre` = ombres portées franches (lampe rasante) */
export const LumiereChaude: React.FC<{ pos: V3; cible: V3; intensite?: number; ombre?: boolean }> = ({ pos, cible, intensite = 0.9, ombre = false }) => {
  const t = useMemo(() => new THREE.Object3D(), []);
  t.position.set(...cible);
  t.updateMatrixWorld();
  return (
    <>
      <primitive object={t} />
      <directionalLight
        position={pos}
        color="#ffc98f"
        intensity={intensite}
        target={t}
        castShadow={ombre}
        shadow-mapSize={[2048, 2048]}
        shadow-bias={-0.0004}
        shadow-normalBias={0.02}
        shadow-camera-left={-3}
        shadow-camera-right={3}
        shadow-camera-top={3}
        shadow-camera-bottom={-3}
        shadow-camera-near={0.1}
        shadow-camera-far={20}
      />
    </>
  );
};

/** éclat de coquillage nacré (blanc rosé, reflets) poussé par le poisson ; `taille` = longueur */
export const Eclat: React.FC<{ at: V3; yaw?: number; taille?: number }> = ({ at, yaw = 0, taille = 0.14 }) => {
  const k = taille / 0.24;
  return (
    <group position={at} rotation={[0, (yaw * Math.PI) / 180, 0]} scale={k}>
      <mesh castShadow receiveShadow position={[0, 0.03, 0]} rotation={[0.12, 0, 0.08]}>
        <boxGeometry args={[0.24, 0.06, 0.17]} />
        <meshStandardMaterial color="#fffaf3" emissive="#fff4ec" emissiveIntensity={0.55} roughness={0.25} metalness={0.1} />
      </mesh>
      <mesh castShadow position={[0.05, 0.075, -0.02]}>
        <boxGeometry args={[0.13, 0.04, 0.11]} />
        <meshStandardMaterial color="#ffe6ec" emissive="#ffe8f2" emissiveIntensity={0.5} roughness={0.25} />
      </mesh>
      <mesh position={[-0.06, 0.068, 0.04]}>
        <boxGeometry args={[0.07, 0.03, 0.05]} />
        <meshStandardMaterial color="#e6f4ff" emissive="#eaf6ff" emissiveIntensity={0.6} roughness={0.2} />
      </mesh>
    </group>
  );
};

/** petit éclat de lumière en croix (t = images depuis la pose ; ~12 images) */
export const Scintille: React.FC<{ at: V3; t: number; taille?: number }> = ({ at, t, taille = 0.35 }) => {
  if (t < 0 || t > 12) return null;
  const s = taille * Math.sin((Math.PI * t) / 12);
  const m = <meshBasicMaterial color="#fffbe8" transparent opacity={0.9} toneMapped={false} depthWrite={false} />;
  return (
    <group position={at} rotation={[0, 0, (t * 4 * Math.PI) / 180]}>
      <mesh scale={[s, s * 0.12, s * 0.12]}><boxGeometry args={[1, 1, 1]} />{m}</mesh>
      <mesh scale={[s * 0.12, s, s * 0.12]}><boxGeometry args={[1, 1, 1]} />{m}</mesh>
      <pointLight color="#fff4dc" intensity={1.2 * Math.sin((Math.PI * t) / 12)} distance={1.2} />
    </group>
  );
};

/** hachage déterministe 0..1 */
const h = (i: number, j: number) => {
  const x = Math.sin(i * 127.1 + j * 311.7) * 43758.5453;
  return x - Math.floor(x);
};
/** gerbes de grains clairs projetées à chaque poussée, qui retombent sur le sable (y = 0) */
export const Gerbes: React.FC<{ f: number; poussees: { t: number; at: V3; d: V3; s: V3 }[]; n?: number }> = ({ f, poussees, n = 22 }) => {
  const cubes: { p: V3; c: string; e: number }[] = [];
  poussees.forEach((g, gi) => {
    const t = f - g.t;
    if (t < 0 || t > 26) return;
    for (let i = 0; i < n; i++) {
      const cote = i % 2 ? 1 : -1;
      const vx = (-0.035 - 0.03 * h(gi, i)), vs = cote * (0.02 + 0.035 * h(gi, i + 50)), vy = 0.05 + 0.05 * h(gi, i + 99);
      const tt = t - h(gi, i + 7) * 3;
      if (tt < 0) continue;
      const y = Math.max(0.02, 0.05 + vy * tt - 0.0045 * tt * tt);
      const p: V3 = [g.at[0] + g.d[0] * vx * tt + g.s[0] * (cote * 0.2 + vs * tt), y, g.at[2] + g.d[2] * vx * tt + g.s[2] * (cote * 0.2 + vs * tt)];
      cubes.push({ p, c: h(gi, i + 3) > 0.5 ? '#fff6dc' : '#f3e6c0', e: 0.035 + 0.025 * h(gi, i + 11) });
    }
  });
  return (
    <>
      {cubes.map((c, i) => (
        <mesh key={i} position={c.p} castShadow>
          <boxGeometry args={[c.e, c.e, c.e]} />
          <meshStandardMaterial color={c.c} emissive={c.c} emissiveIntensity={0.25} />
        </mesh>
      ))}
    </>
  );
};
