import React, { useMemo } from 'react';
import * as THREE from 'three';
import { pixelTexture, rnd } from '../../../kit/textures';
import type { V3 } from '../../../kit/camera';

// Outils communs aux dinosaures de la brique « croco-trice » : pavés à peau pixel (une texture par face,
// 16 pixels par mètre comme les blocs), matériaux en cache, petits utilitaires.

export type Face = 'px' | 'nx' | 'py' | 'ny' | 'pz' | 'nz';
const ORDRE: Face[] = ['px', 'nx', 'py', 'ny', 'pz', 'nz'];

/** Peintre d'une face : (face, x, y, largeur, hauteur) → couleur ; y = 0 en HAUT de la face. */
export type Peintre = (face: Face, x: number, y: number, w: number, h: number) => string | null;

const texCache = new Map<string, THREE.CanvasTexture>();
const matCache = new Map<THREE.Texture | string, THREE.MeshStandardMaterial>();

function materiau(t: THREE.Texture | null, couleur: string, emissif = 0, opacite = 1): THREE.MeshStandardMaterial {
  const cle = t ?? `${couleur}:${emissif}:${opacite}`;
  let m = matCache.get(cle);
  if (!m) {
    m = new THREE.MeshStandardMaterial({ map: t, color: t ? '#ffffff' : couleur, roughness: opacite < 1 ? 0.25 : 0.82, metalness: 0, envMapIntensity: opacite < 1 ? 0.8 : 0.35, transparent: opacite < 1, opacity: opacite, depthWrite: opacite >= 1 });
    if (emissif > 0) {
      m.emissive = new THREE.Color(couleur);
      m.emissiveIntensity = emissif;
    }
    matCache.set(cle, m);
  }
  return m;
}

/** Dimensions en pixels d'une face d'un pavé (x, y, z en mètres). */
function dimsFace(f: Face, s: V3, d: number): [number, number] {
  const px = (v: number) => Math.max(2, Math.round(v * d));
  if (f === 'px' || f === 'nx') return [px(s[2]), px(s[1])];
  if (f === 'py' || f === 'ny') return [px(s[0]), px(s[2])];
  return [px(s[0]), px(s[1])];
}

export function texturesPeau(cle: string, taille: V3, peintre: Peintre, densite = 16): THREE.MeshStandardMaterial[] {
  return ORDRE.map((f) => {
    const [w, h] = dimsFace(f, taille, densite);
    const k = `${cle}:${f}:${w}x${h}`;
    let t = texCache.get(k);
    if (!t) {
      t = pixelTexture(w, h, (x, y) => peintre(f, x, y, w, h) ?? '#ff00ff');
      texCache.set(k, t);
    }
    return materiau(t, '#ffffff');
  });
}

/** Pavé à peau pixel. `cle` doit être unique par peintre (cache des textures). */
export const Pave: React.FC<{ taille: V3; at?: V3; cle: string; peintre: Peintre; densite?: number; ombre?: boolean }> = ({
  taille,
  at = [0, 0, 0],
  cle,
  peintre,
  densite = 16,
  ombre = true,
}) => {
  const mats = useMemo(() => texturesPeau(cle, taille, peintre, densite), [cle, taille[0], taille[1], taille[2], densite]);
  return (
    <mesh position={at} material={mats} castShadow={ombre} receiveShadow>
      <boxGeometry args={taille} />
    </mesh>
  );
};

/** Pavé de couleur unie (dents, griffes, cornes, gouttes). */
export const Uni: React.FC<{ taille: V3; at?: V3; couleur: string; emissif?: number; rot?: V3; ombre?: boolean; opacite?: number }> = ({
  taille,
  at = [0, 0, 0],
  couleur,
  emissif = 0,
  rot,
  ombre = true,
  opacite = 1,
}) => (
  <mesh position={at} rotation={rot ? [rot[0], rot[1], rot[2], 'YXZ'] : undefined} material={materiau(null, couleur, emissif, opacite)} castShadow={ombre} receiveShadow renderOrder={opacite < 1 ? 4 : 0}>
    <boxGeometry args={taille} />
  </mesh>
);

export const pioche = (liste: string[], t: number) => liste[Math.min(liste.length - 1, Math.floor(t * liste.length))];
export { rnd };
export const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
export const lisse = (a: number, b: number, v: number) => {
  const t = clamp01((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
export const RAD = Math.PI / 180;
/** Hachage simple 0..1 d'un entier et d'une graine (déterministe). */
export function h1(i: number, s: number): number {
  const x = Math.sin(i * 127.1 + s * 311.7) * 43758.5453;
  return x - Math.floor(x);
}
export function graineNum(g: string): number {
  let h = 7;
  for (let i = 0; i < g.length; i++) h = (h * 31 + g.charCodeAt(i)) % 100003;
  return h;
}
