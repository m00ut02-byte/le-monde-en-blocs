import React, { useMemo } from 'react';
import * as THREE from 'three';
import type { V3 } from '../../../kit/camera';
import { deformePoint, EtatDeformation, HAUTEUR_ETAGE, penteFlexion } from '../deformation';

// Pavés instanciés qui SUIVENT LA TOUR : chaque pavé est modélisé au repos et transformé comme par
// <SuitTour y={a}> (même calcul que decors/deformation.ts : deformePoint + penteFlexion + penche).
// Les pavés plus hauts qu'un étage sont découpés étage par étage pour épouser la flexion.

export type Piece = {
  /** centre au repos */
  p: V3;
  /** taille */
  s: V3;
  c: string;
  /** 'eau' : matière lumineuse de l'eau ; 'lum' : voyant (sans éclairage, fait briller le bloom) */
  k?: 'eau' | 'lum';
  /** rotation propre (radians, XYZ) */
  r?: V3;
  /** hauteur d'ancrage (défaut : centre du pavé) — un même ancrage pour tout un objet le garde rigide */
  a?: number;
};

/** Pavé par ses bornes. */
export const pave = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, c: string, k?: Piece['k'], a?: number): Piece => ({
  p: [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2],
  s: [Math.abs(x1 - x0), Math.abs(y1 - y0), Math.abs(z1 - z0)],
  c,
  k,
  a,
});

export const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
export const lisse = (a: number, b: number, x: number) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
export const lin = (a: number, b: number, x: number) => clamp01((x - a) / (b - a));
/** dépassement puis retour (pose « clac ») */
export const rebond = (t: number) => {
  const u = clamp01(t);
  const c1 = 1.9;
  return 1 + (c1 + 1) * Math.pow(u - 1, 3) + c1 * Math.pow(u - 1, 2);
};
export const hh = (i: number, s = 0) => {
  const v = Math.sin(i * 127.1 + s * 311.7) * 43758.5453;
  return v - Math.floor(v);
};

/** Découpe étage par étage les pavés verticaux hauts (sans rotation propre, sans ancrage imposé). */
function decoupe(list: Piece[]): Piece[] {
  const out: Piece[] = [];
  for (const q of list) {
    if (q.s[1] <= HAUTEUR_ETAGE * 1.1 || q.r || q.a !== undefined) {
      out.push(q);
      continue;
    }
    const y0 = q.p[1] - q.s[1] / 2;
    const y1 = q.p[1] + q.s[1] / 2;
    let a = y0;
    while (a < y1 - 1e-6) {
      const b = Math.min(y1, (Math.floor(a / HAUTEUR_ETAGE + 1e-6) + 1) * HAUTEUR_ETAGE);
      out.push({ ...q, p: [q.p[0], (a + b) / 2, q.p[2]], s: [q.s[0], b - a, q.s[2]] });
      a = b;
    }
  }
  return out;
}

const geo = new THREE.BoxGeometry(1, 1, 1);
const tmp = new THREE.Object3D();
const qa = new THREE.Quaternion();
const qr = new THREE.Quaternion();
const eul = new THREE.Euler();
const AXE_Z = new THREE.Vector3(0, 0, 1);
const couleurs = new Map<string, THREE.Color>();
const couleur = (c: string) => {
  let v = couleurs.get(c);
  if (!v) {
    v = new THREE.Color(c);
    couleurs.set(c, v);
  }
  return v;
};

function useMaillage(kind: 'mat' | 'eau' | 'lum', n: number) {
  const cap = Math.max(64, Math.ceil(n / 256) * 256);
  return useMemo(() => {
    const mat =
      kind === 'lum'
        ? new THREE.MeshBasicMaterial({ color: '#ffffff' })
        : new THREE.MeshStandardMaterial({
            color: '#ffffff',
            roughness: kind === 'eau' ? 0.25 : 0.72,
            metalness: 0,
            emissive: kind === 'eau' ? '#0d58c4' : '#000000',
            emissiveIntensity: kind === 'eau' ? 0.55 : 0,
            envMapIntensity: 0.6,
          });
    const m = new THREE.InstancedMesh(geo, mat, cap);
    m.frustumCulled = false;
    m.castShadow = kind === 'mat';
    m.receiveShadow = kind !== 'lum';
    return m;
  }, [kind, cap]);
}

function remplir(m: THREE.InstancedMesh, list: Piece[], etat: EtatDeformation) {
  const cache = new Map<number, [number, number, number]>();
  const pen = -((etat.penche ?? 0) * Math.PI) / 180;
  for (let i = 0; i < list.length; i++) {
    const q = list[i];
    const a = q.a ?? q.p[1];
    let t = cache.get(a);
    if (!t) {
      const [ox, oy] = deformePoint([0, a, 0], etat);
      t = [ox, oy, pen - penteFlexion(a, etat)];
      cache.set(a, t);
    }
    const [ox, oy, ang] = t;
    const c = Math.cos(ang);
    const s = Math.sin(ang);
    const lx = q.p[0];
    const ly = q.p[1] - a;
    tmp.position.set(ox + lx * c - ly * s, oy + lx * s + ly * c, q.p[2]);
    qa.setFromAxisAngle(AXE_Z, ang);
    if (q.r) {
      eul.set(q.r[0], q.r[1], q.r[2]);
      qr.setFromEuler(eul);
      qa.multiply(qr);
    }
    tmp.quaternion.copy(qa);
    tmp.scale.set(Math.max(1e-4, q.s[0]), Math.max(1e-4, q.s[1]), Math.max(1e-4, q.s[2]));
    tmp.updateMatrix();
    m.setMatrixAt(i, tmp.matrix);
    m.setColorAt(i, couleur(q.c));
  }
  m.count = list.length;
  m.instanceMatrix.needsUpdate = true;
  if (m.instanceColor) m.instanceColor.needsUpdate = true;
}

/** Dessine une liste de pavés (recalculée à chaque image) qui suit la déformation de la tour. */
export const Pieces: React.FC<{ pieces: Piece[]; etat: EtatDeformation }> = ({ pieces, etat }) => {
  const tous = decoupe(pieces);
  const mats = tous.filter((q) => !q.k);
  const eaux = tous.filter((q) => q.k === 'eau');
  const lums = tous.filter((q) => q.k === 'lum');
  const mM = useMaillage('mat', mats.length);
  const mE = useMaillage('eau', eaux.length);
  const mL = useMaillage('lum', lums.length);
  remplir(mM, mats, etat);
  remplir(mE, eaux, etat);
  remplir(mL, lums, etat);
  return (
    <>
      <primitive object={mM} />
      <primitive object={mE} />
      <primitive object={mL} />
    </>
  );
};
