import React from 'react';
import * as THREE from 'three';
import { random } from 'remotion';
import type { V3 } from '../../../kit/camera';

// Outils partagés des prédateurs (vidéo 16) : pavé à géométrie et matières partagées, articulation en degrés,
// os tendu entre deux points (jambes en cinématique inverse), poussière et vapeur en cubes qui rétrécissent (pas de
// transparence : rien ne clignote).

export const CUBE = new THREE.BoxGeometry(1, 1, 1);
export type Faces = Partial<Record<'px' | 'nx' | 'py' | 'ny' | 'pz' | 'nz', THREE.Texture>>;
const ORDRE = ['px', 'nx', 'py', 'ny', 'pz', 'nz'] as const;
const mats = new Map<string, THREE.MeshStandardMaterial>();
export function mat(t: THREE.Texture | undefined, couleur: string, lueur = 0, rough = 0.8) {
  const k = `${t ? t.uuid : couleur}:${lueur}:${rough}`;
  let m = mats.get(k);
  if (!m) {
    m = new THREE.MeshStandardMaterial({ map: t ?? null, color: t ? '#ffffff' : couleur, roughness: rough, metalness: 0, envMapIntensity: 0.45 });
    if (lueur > 0) {
      m.emissive = new THREE.Color(couleur);
      m.emissiveIntensity = lueur;
    }
    mats.set(k, m);
  }
  return m;
}
const tableaux = new Map<string, THREE.MeshStandardMaterial[]>();
function matsFaces(f: Faces, defaut: THREE.Texture, rough: number) {
  const cle = ORDRE.map((o) => (f[o] ?? defaut).uuid).join('|') + rough;
  let a = tableaux.get(cle);
  if (!a) {
    a = ORDRE.map((o) => mat(f[o] ?? defaut, '#ffffff', 0, rough));
    tableaux.set(cle, a);
  }
  return a;
}
/** Matière unie imposée (silhouette lointaine) : remplace toutes les textures du sous-arbre. */
export const Unie = React.createContext<string | null>(null);

export const Pav: React.FC<{ t: V3; at?: V3; tex?: THREE.Texture; faces?: Faces; couleur?: string; ombre?: boolean; lueur?: number; rough?: number }> = ({ t, at = [0, 0, 0], tex, faces, couleur = '#ffffff', ombre = true, lueur = 0, rough = 0.8 }) => {
  const unie = React.useContext(Unie);
  const m = unie && lueur === 0 ? mat(undefined, unie, 0, 1) : faces && tex ? matsFaces(faces, tex, rough) : mat(tex, couleur, lueur, rough);
  return <mesh geometry={CUBE} scale={t} position={at} material={m} castShadow={ombre} receiveShadow={!unie} />;
};

export const J: React.FC<{ at?: V3; rot?: V3; scale?: V3 | number; children?: React.ReactNode }> = ({ at = [0, 0, 0], rot = [0, 0, 0], scale = 1, children }) => (
  <group position={at} rotation={[(rot[0] * Math.PI) / 180, (rot[1] * Math.PI) / 180, (rot[2] * Math.PI) / 180, 'YXZ']} scale={scale}>
    {children}
  </group>
);

/** Os du point p vers le point q (plan sagittal, même x) : pavé de section [l, e] couché le long du segment. */
export const Os: React.FC<{ p: V3; q: V3; l: number; e: number; tex?: THREE.Texture; faces?: Faces; couleur?: string; deborde?: number; children?: React.ReactNode }> = ({ p, q, l, e, tex, faces, couleur, deborde = 0.1, children }) => {
  const dy = q[1] - p[1], dz = q[2] - p[2];
  const long = Math.hypot(dy, dz);
  const a = Math.atan2(-dz, -dy);
  return (
    <group position={p} rotation={[a, 0, 0]}>
      <Pav t={[l, long + deborde * 2 * Math.min(l, e), e]} at={[0, -long / 2, 0]} tex={tex} faces={faces} couleur={couleur} />
      {children}
    </group>
  );
};

/** Cinématique inverse à deux os dans le plan (z, y) : genou en avant (+Z) si `avant`. */
export function ik2(h: V3, a: V3, l1: number, l2: number, avant = true): V3 {
  const dz = a[2] - h[2], dy = a[1] - h[1];
  const d = Math.min(l1 + l2 - 1e-3, Math.max(Math.abs(l1 - l2) + 1e-3, Math.hypot(dz, dy)));
  const base = Math.atan2(dy, dz);
  const c = (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d);
  const off = Math.acos(Math.max(-1, Math.min(1, c)));
  // le genou est du côté +Z du segment hanche → cheville quand on tourne dans le bon sens
  const ang = base + (avant ? off : -off);
  return [h[0], h[1] + l1 * Math.sin(ang), h[2] + l1 * Math.cos(ang)];
}

export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const lisse = (x: number) => {
  const t = clamp01(x);
  return t * t * (3 - 2 * t);
};

/** Bouffées de cubes (poussière, vapeur) : chaque bouffée part de `p` à l'image `t0`, s'étale, monte et rétrécit. */
export type Bouffee = { t0: number; p: V3; force: number; dir?: V3 };
export const Bouffees: React.FC<{ f: number; liste: Bouffee[]; couleurs: string[]; n?: number; duree?: number; taille?: number; monte?: number; ombre?: boolean; graine?: string }> = ({ f, liste, couleurs, n = 7, duree = 22, taille = 0.25, monte = 0.4, ombre = false, graine = 'pf' }) => (
  <>
    {liste.map((b, i) => {
      const age = f - b.t0;
      if (age < 0 || age > duree) return null;
      const u = age / duree;
      return (
        <group key={i}>
          {Array.from({ length: n }, (_, k) => {
            const r = (s: string) => random(`${graine}:${b.t0}:${i}:${k}:${s}`);
            const ang = r('a') * Math.PI * 2;
            const rad = b.force * (0.4 + 0.9 * r('r')) * (1 - (1 - u) ** 2);
            const d = b.dir ?? [0, 0, 0];
            const s = taille * b.force * (0.6 + 0.7 * r('s')) * Math.sin(Math.PI * Math.min(1, u * 1.15 + 0.08)) * (1 - u * 0.4);
            if (s <= 0.002) return null;
            const p: V3 = [b.p[0] + Math.cos(ang) * rad + d[0] * u, b.p[1] + s * 0.5 + monte * b.force * u * (0.5 + r('m')) + d[1] * u, b.p[2] + Math.sin(ang) * rad + d[2] * u];
            return <Pav key={k} t={[s, s, s]} at={p} couleur={couleurs[Math.floor(r('c') * couleurs.length)]} ombre={ombre} rough={1} />;
          })}
        </group>
      );
    })}
  </>
);

export const POUSSIERE = ['#9c8a6c', '#8a7a5e', '#a99878', '#7e6e54'];
export const VAPEUR = ['#c8c4b8', '#bdb9ad', '#b4b0a6'];
