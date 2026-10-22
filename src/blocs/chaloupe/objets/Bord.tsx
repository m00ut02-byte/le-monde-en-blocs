import React, { useMemo } from 'react';
import * as THREE from 'three';
import type { V3 } from '../../kit/camera';
import { pixelTexture } from '../../kit/textures';
import { houle } from '../decors/houle';
import { Cube, Cubes, h1 } from '../decors/chaloupe/cubes';

// Objets de bord de la vidéo 11 : lanterne de marine (vraie lumière chaude), plouf (gerbe + remous, sans
// personnage), châle abandonné, écope (giclée d'eau jetée par-dessus bord). Fonctions pures de l'image.

// ——— LANTERNE ———
/** Cotes : origine = haut de l'anneau (point de prise de la main) ; la lanterne pend dessous. */
export const LANTERNE = { hauteur: 0.42, flamme: [0, -0.27, 0] as V3 };

const matFer = new THREE.MeshStandardMaterial({ color: '#2b2a2c', roughness: 0.55, metalness: 0.6 });
const matLaiton = new THREE.MeshStandardMaterial({ color: '#8a6a3a', roughness: 0.45, metalness: 0.7 });
const matVerre = new THREE.MeshStandardMaterial({ color: '#ffcf8a', emissive: '#ffb050', emissiveIntensity: 1.4, roughness: 0.2 });
const matFlamme = new THREE.MeshBasicMaterial({ color: '#fff3c4' });
const matFlamme2 = new THREE.MeshBasicMaterial({ color: '#ffb347' });

let texHalo: THREE.CanvasTexture | null = null;
function halo() {
  if (texHalo) return texHalo;
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const x = c.getContext('2d')!;
  const g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(255,200,120,0.9)');
  g.addColorStop(0.25, 'rgba(255,160,70,0.35)');
  g.addColorStop(1, 'rgba(255,120,40,0)');
  x.fillStyle = g;
  x.fillRect(0, 0, 128, 128);
  texHalo = new THREE.CanvasTexture(c);
  return texHalo;
}

/** Vacillement de la flamme (≈ 0,75 … 1,2), pur. */
export const vacille = (f: number, tremble = 0) =>
  1 + 0.09 * Math.sin(f * 0.83) + 0.06 * Math.sin(f * 2.31 + 1.3) + 0.04 * Math.sin(f * 5.7) + tremble * (0.14 * Math.sin(f * 3.9 + 0.4) + 0.1 * Math.sin(f * 7.3));

export const Lanterne: React.FC<{
  f: number;
  position?: V3;
  /** 0…1 : la main tremble (balancement nerveux, flamme agitée) */
  tremble?: number;
  /** 0…1 : la flamme s'éteint */
  eteinte?: number;
  /** puissance de la lumière (défaut 1) */
  intensite?: number;
  /** portée de la lumière en mètres (défaut 7) */
  portee?: number;
  /** balancement de pendule (défaut 1 ; 0 = immobile) */
  balance?: number;
  /** ombres portées par la lanterne (coûteux : 6 rendus) */
  ombres?: boolean;
}> = ({ f, position = [0, 0, 0], tremble = 0, eteinte = 0, intensite = 1, portee = 7, balance = 1, ombres = false }) => {
  const k = Math.max(0, vacille(f, tremble)) * (1 - eteinte);
  const bx = balance * ((0.07 + 0.12 * tremble) * Math.sin(f * 0.19) + tremble * 0.05 * Math.sin(f * 1.7));
  const bz = balance * ((0.05 + 0.1 * tremble) * Math.sin(f * 0.15 + 1.1) + tremble * 0.04 * Math.sin(f * 2.1));
  const sf = 0.6 + 0.4 * k;
  const haloMat = useMemo(() => new THREE.SpriteMaterial({ map: halo(), color: '#ffffff', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }), []);
  haloMat.opacity = 0.75 * Math.min(1.2, k);
  matVerre.emissiveIntensity = 0.25 + 1.3 * k;
  const fy = LANTERNE.flamme[1];
  return (
    <group position={position}>
      <group rotation={[bz, 0, bx]}>
        {/* anneau de prise */}
        <mesh position={[0, -0.015, 0]} material={matFer}><boxGeometry args={[0.1, 0.02, 0.02]} /></mesh>
        <mesh position={[-0.045, -0.045, 0]} material={matFer}><boxGeometry args={[0.02, 0.06, 0.02]} /></mesh>
        <mesh position={[0.045, -0.045, 0]} material={matFer}><boxGeometry args={[0.02, 0.06, 0.02]} /></mesh>
        {/* chapeau en gradins + cheminée */}
        <mesh position={[0, -0.09, 0]} material={matLaiton} castShadow><boxGeometry args={[0.07, 0.04, 0.07]} /></mesh>
        <mesh position={[0, -0.125, 0]} material={matLaiton} castShadow><boxGeometry args={[0.15, 0.035, 0.15]} /></mesh>
        <mesh position={[0, -0.155, 0]} material={matFer} castShadow><boxGeometry args={[0.2, 0.025, 0.2]} /></mesh>
        {/* cage : 4 montants, 4 vitres qui luisent */}
        {[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b], i) => (
          <mesh key={i} position={[a * 0.085, -0.27, b * 0.085]} material={matFer}><boxGeometry args={[0.025, 0.21, 0.025]} /></mesh>
        ))}
        <mesh position={[0, -0.27, 0]} material={matVerre}><boxGeometry args={[0.155, 0.19, 0.155]} /></mesh>
        {/* grille horizontale */}
        <mesh position={[0, -0.27, 0]} material={matFer}><boxGeometry args={[0.18, 0.015, 0.18]} /></mesh>
        {/* socle */}
        <mesh position={[0, -0.385, 0]} material={matFer} castShadow><boxGeometry args={[0.2, 0.035, 0.2]} /></mesh>
        <mesh position={[0, -0.41, 0]} material={matLaiton}><boxGeometry args={[0.14, 0.02, 0.14]} /></mesh>
        {/* flamme : deux cubes qui s'étirent, visibles par-dessus la vitre */}
        <group position={[0, fy - 0.05, 0]} scale={[sf * 0.9, sf * (0.85 + 0.35 * k), sf * 0.9]} rotation={[0, f * 0.05, 0.08 * Math.sin(f * 0.7) * (1 + 2 * tremble)]}>
          <mesh position={[0, 0.035, 0]} material={matFlamme2}><boxGeometry args={[0.05, 0.07, 0.05]} /></mesh>
          <mesh position={[0, 0.07, 0]} material={matFlamme}><boxGeometry args={[0.028, 0.06, 0.028]} /></mesh>
        </group>
        {k > 0.01 ? (
          <>
            <pointLight position={[0, fy, 0]} color="#ffa654" intensity={3.2 * intensite * k} distance={portee} decay={1.6} castShadow={ombres} shadow-mapSize={[512, 512]} shadow-bias={-0.004} />
            <sprite position={[0, fy, 0]} scale={[0.95 * sf, 0.95 * sf, 1]} material={haloMat} renderOrder={120} />
          </>
        ) : null}
      </group>
    </group>
  );
};

// ——— PLOUF : gerbe d'eau + cercles de remous en cubes d'écume (AUCUN personnage) ———
export const Plouf: React.FC<{
  /** progression 0…1 (0 = le contact, ≈ 1,5 s conseillé) */
  t: number;
  /** point d'impact (y = surface de l'eau au repos, ou décalage si `f` est donné) */
  position: V3;
  /** si donné : l'impact suit la houle (y = houle + position[1]) */
  f?: number;
  force?: number;
  taille?: number;
}> = ({ t, position, f, force = 0.6, taille = 1 }) => {
  if (t <= 0 || t >= 1) return null;
  const y0 = f === undefined ? position[1] : position[1] + houle(position[0], position[2], f / 30, force);
  const gerbe: Cube[] = [];
  const ecume: Cube[] = [];
  for (let i = 0; i < 90; i++) {
    const a = h1(i, 41) * Math.PI * 2;
    const v = 0.4 + 0.9 * h1(i, 42);
    const vy = 2.2 + 2.6 * h1(i, 43) * (1 - v * 0.4);
    const tt = t * 1.6 - h1(i, 44) * 0.12;
    if (tt <= 0) continue;
    const y = vy * tt - 4.9 * tt * tt;
    if (y < -0.05) continue;
    const r = v * tt * 0.9;
    (i % 3 === 0 ? ecume : gerbe).push({ p: [Math.cos(a) * r * taille, Math.max(0, y) * taille, Math.sin(a) * r * taille], s: (0.05 + 0.07 * h1(i, 45)) * taille * (1 - 0.5 * t), c: 0.85 + 0.3 * h1(i, 46) });
  }
  // écume qui reste à plat et s'étale
  for (let i = 0; i < 46; i++) {
    const a = h1(i, 47) * Math.PI * 2;
    const r = (0.15 + 0.5 * h1(i, 48)) * (0.4 + t) * taille;
    const s = 0.09 * taille * (1 - t) * (0.6 + 0.6 * h1(i, 49));
    if (s > 0.004) ecume.push({ p: [Math.cos(a) * r, 0.03, Math.sin(a) * r], s, c: 1 });
  }
  // trois cercles de remous qui s'étalent : anneaux de cubes d'écume qui maigrissent
  for (let k = 0; k < 3; k++) {
    const u = t * 1.15 - k * 0.2;
    if (u <= 0 || u >= 1) continue;
    const r = (0.3 + 1.6 * Math.sqrt(u)) * taille;
    const n = Math.round(18 + 26 * Math.sqrt(u));
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + k + h1(i + k * 50, 61) * 0.12;
      const s = 0.085 * taille * (1 - u) * (0.55 + 0.7 * h1(i + k * 50, 62));
      if (s > 0.004) ecume.push({ p: [Math.cos(a) * r, 0.03, Math.sin(a) * r], s, c: 1 });
    }
  }
  // colonne centrale (le gros de la gerbe)
  for (let i = 0; i < 14; i++) {
    const tt = t * 1.6 - i * 0.02;
    const y = (3.4 - i * 0.12) * tt - 4.9 * tt * tt;
    if (y > 0) gerbe.push({ p: [(h1(i, 63) - 0.5) * 0.15, y * taille, (h1(i, 64) - 0.5) * 0.15], s: (0.13 - i * 0.004) * taille, c: 1.1 });
  }
  return (
    <group position={[position[0], y0, position[2]]}>
      <Cubes cubes={gerbe} couleur="#8fb2cc" emissif="#45698a" emissifForce={0.6} max={128} rugosite={0.2} />
      <Cubes cubes={ecume} couleur="#f0f5f8" emissif="#90a8c0" emissifForce={0.5} max={260} />
    </group>
  );
};

// ——— ÉCOPE : giclée d'eau jetée par-dessus bord ———
export const Ecope: React.FC<{
  /** progression 0…1 (≈ 0,7 s conseillé) */
  t: number;
  /** départ (mains ou chapeau), dans le repère du parent */
  position: V3;
  /** direction horizontale du jet (radians autour de Y ; 0 = vers +Z) */
  direction?: number;
  /** portée (défaut 1) */
  portee?: number;
  quantite?: number;
}> = ({ t, position, direction = 0, portee = 1, quantite = 1 }) => {
  if (t <= 0 || t >= 1) return null;
  const cubes: Cube[] = [];
  const n = Math.round(34 * quantite);
  for (let i = 0; i < n; i++) {
    const tt = t - h1(i, 51) * 0.25;
    if (tt <= 0) continue;
    const v = (1.2 + 0.8 * h1(i, 52)) * portee;
    const d = v * tt;
    const y = 1.6 * tt - 3.2 * tt * tt;
    const lat = (h1(i, 53) - 0.5) * 0.5 * tt;
    cubes.push({ p: [lat, y, d], s: (0.035 + 0.045 * h1(i, 54)) * (1 - 0.5 * tt), c: 0.85 + 0.3 * h1(i, 55) });
  }
  return (
    <group position={position} rotation={[0, direction, 0]}>
      <Cubes cubes={cubes} couleur="#a9c8de" emissif="#557c9e" emissifForce={0.6} max={64} rugosite={0.15} />
    </group>
  );
};

// ——— CHÂLE abandonné, plié sur un banc ———
const texChales = new Map<string, THREE.CanvasTexture>();
function texChale(couleur: string) {
  let t = texChales.get(couleur);
  if (t) return t;
  const base = new THREE.Color(couleur);
  const fonce = '#' + base.clone().multiplyScalar(0.62).getHexString();
  const clair = '#' + base.clone().lerp(new THREE.Color('#e8dcc4'), 0.35).getHexString();
  t = pixelTexture(16, 16, (x, y) => {
    // tartan de laine : bandes croisées, grain tricoté
    if (x % 8 === 3 || y % 8 === 3) return clair;
    if (x % 8 === 6 || y % 8 === 6) return fonce;
    return (x + y) % 2 === 0 ? couleur : '#' + base.clone().multiplyScalar(0.88).getHexString();
  });
  texChales.set(couleur, t);
  return t;
}

export const Chale: React.FC<{
  /** posé sur le dessus d'un banc (repère du parent) */
  position: V3;
  /** rotation autour de Y (radians) */
  yaw?: number;
  /** couleur de la laine (défaut bleu, comme le châle d'une des sœurs) */
  couleur?: string;
  /** frange qui bouge au vent (image) */
  f?: number;
}> = ({ position, yaw = 0, couleur = '#3f5f8f', f = 0 }) => {
  const map = texChale(couleur);
  const mat = useMemo(() => new THREE.MeshStandardMaterial({ map, roughness: 1, envMapIntensity: 0.2 }), [map]);
  const vent = 0.12 * Math.sin(f * 0.13) + 0.05 * Math.sin(f * 0.41);
  return (
    <group position={position} rotation={[0, yaw, 0]}>
      <mesh position={[0, 0.025, 0]} material={mat} castShadow receiveShadow><boxGeometry args={[0.24, 0.05, 0.4]} /></mesh>
      <mesh position={[0.015, 0.06, -0.02]} material={mat} castShadow><boxGeometry args={[0.2, 0.03, 0.34]} /></mesh>
      {/* pan qui pend par-dessus le bord du banc, avec sa frange */}
      <group position={[0.12, 0.04, 0.08]} rotation={[0, 0, -1.25 - vent]}>
        <mesh position={[0.11, 0, 0]} material={mat} castShadow><boxGeometry args={[0.22, 0.025, 0.2]} /></mesh>
        {[-0.08, -0.04, 0, 0.04, 0.08].map((z, i) => (
          <mesh key={i} position={[0.25, 0, z]} rotation={[0, 0, 0.2 * Math.sin(f * 0.2 + i)]} material={mat}><boxGeometry args={[0.06, 0.012, 0.015]} /></mesh>
        ))}
      </group>
    </group>
  );
};
