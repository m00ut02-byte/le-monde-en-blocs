import React from 'react';
import * as THREE from 'three';
import type { V3 } from '../../kit/camera';
import { pixelTexture } from '../../kit/textures';
import { mat, matPure, cubeUnite, memo } from '../../wombat/objets/outils';
import { rad } from '../../parachute/objets/outils';
import { boites, matiereBoites, Boite, h } from './foire/commun';
import { Pince } from '../objets/Accessoires';

// Salle du légiste (S11, 1976) : carrelage blanc-vert, lampe suspendue au-dessus d'une table métallique,
// drap blanc qui couvre Elmer jusqu'à la poitrine. Table le long de X, tête d'Elmer vers −X.
// Notice : src/blocs/notices/foire-mccurdy.md

export type PropsLegiste = {
  f?: number;
  /** drap blanc sur la table (du torse aux pieds) */
  drap?: boolean;
  /** lampe : 0 = éteinte, 1 = normal */
  lampe?: number;
  /** pince posée sur le chariot (la masquer quand le légiste la tient) */
  pinceSurChariot?: boolean;
};

const texCarreaux = memo(() =>
  pixelTexture(160, 96, (x, y) => {
    const joint = x % 8 === 7 || y % 8 === 7;
    const bas = y >= 56; // bandeau vert foncé en bas
    if (y >= 54 && y < 56) return '#1e3a2e';
    if (joint) return bas ? '#2e5a46' : '#a8bdb2';
    const k = h(x >> 3, y >> 3, 101);
    if (bas) return k > 0.8 ? '#4f8a70' : '#5f9a80';
    return k > 0.85 ? '#d6e8de' : k < 0.1 ? '#eef6f1' : '#e3efe8';
  }),
);

const geoSalle = memo(() => {
  const l: Boite[] = [];
  for (let x = -3; x < 3; x += 0.4)
    for (let z = -2.4; z < 3; z += 0.4) {
      const i = Math.round(x / 0.4), j = Math.round(z / 0.4);
      l.push({ a: [x, -0.1, z], b: [x + 0.4, 0, z + 0.4], c: (i + j) & 1 ? '#a9bdb3' : '#c4d4cb' });
    }
  // siphon au sol
  l.push({ a: [0.3, 0, -0.1], b: [0.5, 0.004, 0.1], c: '#5a6266' });
  // armoire vitrée (gauche, contre le mur) : bocaux
  l.push({ a: [-2.75, 0, -2.38], b: [-1.55, 2.05, -1.95], c: '#e8ece8' });
  l.push({ a: [-2.68, 0.95, -1.95], b: [-1.62, 1.95, -1.93], c: '#a8c4c0' });
  for (const y of [1.0, 1.48]) {
    l.push({ a: [-2.68, y - 0.02, -2.3], b: [-1.62, y, -1.96], c: '#cfd6d2' });
    for (let k = 0; k < 4; k++) {
      const c = ['#c8902a', '#6aa86a', '#c8902a', '#8ab0c8'][(k + (y > 1.2 ? 1 : 0)) % 4];
      l.push({ a: [-2.6 + k * 0.26, y, -2.2], b: [-2.44 + k * 0.26, y + 0.28, -2.04], c });
      l.push({ a: [-2.6 + k * 0.26, y + 0.28, -2.2], b: [-2.44 + k * 0.26, y + 0.32, -2.04], c: '#3a3a3a' });
    }
  }
  l.push({ a: [-2.18, 0.2, -1.95], b: [-2.12, 0.8, -1.92], c: '#9aa0a4' });
  // évier en émail (droite, contre le mur)
  l.push({ a: [1.6, 0, -2.4], b: [2.6, 0.82, -1.9], c: '#e8ece8' });
  l.push({ a: [1.65, 0.82, -2.35], b: [2.55, 0.9, -1.95], c: '#f2f4f2' });
  l.push({ a: [2.05, 0.9, -2.35], b: [2.13, 1.2, -2.27], c: '#b8c0c6' });
  l.push({ a: [2.05, 1.16, -2.3], b: [2.13, 1.2, -2.1], c: '#b8c0c6' });
  return boites(l);
});

/** Table métallique : dessus à y = 0,92, x de −1,05 à 1,05, z de −0,95 à −0,25. */
const geoTable = memo(() => {
  const l: Boite[] = [];
  const z0 = -0.95, z1 = -0.25;
  l.push({ a: [-1.05, 0.86, z0], b: [1.05, 0.92, z1], c: '#b8c0c6' });
  l.push({ a: [-1.07, 0.92, z0 - 0.02], b: [1.07, 0.96, z0 + 0.02], c: '#a8b0b6' });
  l.push({ a: [-1.07, 0.92, z1 - 0.02], b: [1.07, 0.96, z1 + 0.02], c: '#a8b0b6' });
  for (const [x, z] of [[-0.95, z0 + 0.08], [0.9, z0 + 0.08], [-0.95, z1 - 0.12], [0.9, z1 - 0.12]] as [number, number][]) l.push({ a: [x, 0.08, z], b: [x + 0.05, 0.86, z + 0.05], c: '#9aa2a8' });
  l.push({ a: [-0.95, 0.3, z0 + 0.08], b: [0.95, 0.34, z1 - 0.07], c: '#9aa2a8' });
  for (const [x, z] of [[-0.97, z0 + 0.06], [0.88, z0 + 0.06], [-0.97, z1 - 0.14], [0.88, z1 - 0.14]] as [number, number][]) l.push({ a: [x, 0, z], b: [x + 0.09, 0.08, z + 0.09], c: '#2a2a2a' });
  return boites(l);
});

/** Drap blanc : du torse (x = −0,5) aux pieds (x = 1,05), bosses des pieds, pans qui tombent. */
const geoDrap = memo(() => {
  const l: Boite[] = [];
  const z0 = -0.98, z1 = -0.22, c = '#f1f4f2';
  for (let i = 0; i < 8; i++) {
    const x = -0.5 + i * 0.195;
    const bosse = i < 2 ? 0.2 : i < 5 ? 0.16 : i < 7 ? 0.12 : 0.2;
    l.push({ a: [x, 0.96, z0 + 0.12], b: [x + 0.2, 0.96 + bosse, z1 - 0.12], c: i % 2 ? c : '#e8edeb' });
    l.push({ a: [x, 0.96, z0 + 0.04], b: [x + 0.2, 0.96 + bosse * 0.6, z0 + 0.12], c: '#e4eae7' });
    l.push({ a: [x, 0.96, z1 - 0.12], b: [x + 0.2, 0.96 + bosse * 0.6, z1 - 0.04], c: '#e4eae7' });
    l.push({ a: [x, 0.7, z0 - 0.02], b: [x + 0.2, 0.98, z0 + 0.04], c: '#dfe6e2' });
    l.push({ a: [x, 0.7, z1 - 0.04], b: [x + 0.2, 0.98, z1 + 0.02], c: '#dfe6e2' });
  }
  // pieds (deux bosses)
  l.push({ a: [0.92, 1.12, -0.72], b: [1.08, 1.3, -0.62], c });
  l.push({ a: [0.92, 1.12, -0.58], b: [1.08, 1.3, -0.48], c });
  // ourlet replié sur la poitrine
  l.push({ a: [-0.55, 0.96, z0 + 0.05], b: [-0.42, 1.2, z1 - 0.05], c: '#ffffff' });
  return boites(l);
});

const cible = memo(() => new THREE.Object3D());

export const Legiste: React.FC<PropsLegiste> = ({ f = 0, drap = true, lampe = 1, pinceSurChariot = true }) => {
  const t = texCarreaux();
  const mCarreaux = mat('#ffffff', { map: t, rugosite: 0.35, env: 0.5 });
  const bal = Math.sin(f * 0.05) * 1.2;
  const bourdon = 1 + 0.03 * Math.sin(f * 1.7) * Math.sin(f * 0.23);
  const L = lampe * bourdon;
  const c = cible();
  return (
    <group>
      <mesh geometry={geoSalle()} material={matiereBoites()} castShadow receiveShadow />
      {/* murs carrelés (fond et gauche) */}
      <mesh geometry={cubeUnite()} material={mCarreaux} position={[0, 1.8, -2.45]} scale={[6, 3.6, 0.1]} receiveShadow />
      <mesh geometry={cubeUnite()} material={mCarreaux} position={[-3.05, 1.8, 0.3]} scale={[0.1, 3.6, 5.5]} receiveShadow />
      <mesh geometry={geoTable()} material={matiereBoites()} castShadow receiveShadow />
      {drap ? <mesh geometry={geoDrap()} material={matiereBoites()} castShadow receiveShadow /> : null}
      {/* chariot d'instruments (droite) */}
      <group position={[1.55, 0, -0.35]}>
        <mesh geometry={cubeUnite()} material={mat('#c8ced4', { metal: 0.6, rugosite: 0.3 })} position={[0, 0.82, 0]} scale={[0.6, 0.03, 0.42]} castShadow receiveShadow />
        <mesh geometry={cubeUnite()} material={mat('#c8ced4', { metal: 0.6, rugosite: 0.3 })} position={[0, 0.3, 0]} scale={[0.6, 0.03, 0.42]} castShadow receiveShadow />
        {[[-0.27, -0.18], [0.27, -0.18], [-0.27, 0.18], [0.27, 0.18]].map(([x, z], i) => (
          <mesh key={i} geometry={cubeUnite()} material={mat('#9aa2a8', { metal: 0.6, rugosite: 0.4 })} position={[x, 0.42, z]} scale={[0.03, 0.82, 0.03]} castShadow />
        ))}
        <mesh geometry={cubeUnite()} material={mat('#e8ece8', { rugosite: 0.3 })} position={[-0.1, 0.85, 0.02]} scale={[0.36, 0.03, 0.24]} castShadow />
        {[0, 1, 2].map((k) => (
          <mesh key={k} geometry={cubeUnite()} material={mat('#dfe4ea', { metal: 0.8, rugosite: 0.2 })} position={[-0.2 + k * 0.08, 0.875, 0.02]} scale={[0.02, 0.01, 0.17]} castShadow />
        ))}
        {pinceSurChariot ? <Pince position={[0.17, 0.85, 0]} rotation={[20, 90, 0]} /> : null}
      </group>
      {/* lampe suspendue au-dessus de la tête */}
      <group position={[-0.45, 0, -0.6]} rotation={[rad(bal * 0.5), 0, rad(bal)]}>
        <mesh geometry={cubeUnite()} material={mat('#2a2a2a')} position={[0, 3.0, 0]} scale={[0.02, 1.2, 0.02]} />
        <mesh geometry={cubeUnite()} material={mat('#2f5a48', { metal: 0.3, rugosite: 0.35 })} position={[0, 2.38, 0]} scale={[0.16, 0.1, 0.16]} castShadow />
        <mesh geometry={cubeUnite()} material={mat('#2f5a48', { metal: 0.3, rugosite: 0.35 })} position={[0, 2.3, 0]} scale={[0.32, 0.07, 0.32]} castShadow />
        <mesh geometry={cubeUnite()} material={mat('#2f5a48', { metal: 0.3, rugosite: 0.35 })} position={[0, 2.24, 0]} scale={[0.5, 0.06, 0.5]} castShadow />
        <mesh geometry={cubeUnite()} material={matPure('#f4f8ff', 1.0 + 0.6 * L)} position={[0, 2.205, 0]} scale={[0.44, 0.012, 0.44]} />
        <mesh geometry={cubeUnite()} material={matPure('#ffffff', 3 * L + 0.2)} position={[0, 2.2, 0]} scale={[0.13, 0.08, 0.13]} />
      </group>
      <primitive object={c} position={[-0.3, 0.9, -0.6]} />
      <spotLight
        position={[-0.45, 2.15, -0.6]}
        target={c}
        color="#f4fbff"
        intensity={4 * L}
        distance={6}
        angle={0.8}
        penumbra={0.6}
        decay={1.5}
        castShadow
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
        shadow-bias={-0.0005}
      />
      <pointLight position={[0.8, 2.2, 1.2]} color="#cfeee0" intensity={1.0 * lampe} distance={6} decay={1.5} />
    </group>
  );
};

/** Texture du carrelage (réutilisable). */
export const texCarrelageLegiste = texCarreaux;
