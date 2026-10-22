import React, { useMemo } from 'react';
import * as THREE from 'three';

// Outils de la brique crawler : hachage, textures pixel en cache, boîtes à UV « au mètre », instances.

export type V3 = [number, number, number];

/** Hachage déterministe 0…1. */
export const h1 = (i: number, s = 0) => {
  const v = Math.sin(i * 127.1 + s * 311.7) * 43758.5453;
  return v - Math.floor(v);
};
export const clamp01 = (t: number) => Math.max(0, Math.min(1, t));
export const seg = (t: number, a: number, b: number) => clamp01((t - a) / (b - a));
export const lisse = (t: number) => t * t * (3 - 2 * t);

// ——— Textures pixel 16 × 16 (filtre au plus proche, en cache) ———
type Dessin = (x: number, y: number) => [number, number, number];
const cacheTex = new Map<string, THREE.Texture>();
const hex = (c: string): [number, number, number] => {
  const n = parseInt(c.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
const mul = (c: [number, number, number], k: number): [number, number, number] => [c[0] * k, c[1] * k, c[2] * k];

function fabrique(nom: string, dessin: Dessin, n = 16): THREE.Texture {
  const deja = cacheTex.get(nom);
  if (deja) return deja;
  const cv = document.createElement('canvas');
  cv.width = n;
  cv.height = n;
  const ctx = cv.getContext('2d')!;
  const img = ctx.createImageData(n, n);
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const c = dessin(x, y);
      const i = (y * n + x) * 4;
      img.data[i] = Math.max(0, Math.min(255, c[0]));
      img.data[i + 1] = Math.max(0, Math.min(255, c[1]));
      img.data[i + 2] = Math.max(0, Math.min(255, c[2]));
      img.data[i + 3] = 255;
    }
  ctx.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(cv);
  t.magFilter = THREE.NearestFilter;
  t.minFilter = THREE.NearestMipmapLinearFilter;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  cacheTex.set(nom, t);
  return t;
}

/** Grain simple : couleur de base, bruit ±var, lignes de joint (tous les `pas` pixels, horizontales/verticales). */
export function texGrain(base: string, varia = 0.08, graine = 1, joints?: { h?: number; v?: number; k?: number }) {
  const c = hex(base);
  return fabrique(`g${base}${varia}${graine}${joints?.h}${joints?.v}${joints?.k}`, (x, y) => {
    let k = 1 + (h1(x * 17 + y * 131, graine) - 0.5) * 2 * varia;
    if (joints?.h && y % joints.h === 0) k *= joints.k ?? 0.82;
    if (joints?.v && x % joints.v === 0) k *= joints.k ?? 0.82;
    return mul(c, k);
  });
}

/** Galets ronds de rivière vus en surface : taches claires arrondies sur joints sombres. */
export function texGalets(base = '#b2aa98') {
  const c = hex(base);
  return fabrique(`galets${base}`, (x, y) => {
    // 4 × 4 galets de 4 pixels, un peu décalés une ligne sur deux
    const gx = (x + (Math.floor(y / 4) % 2) * 2) % 4;
    const gy = y % 4;
    const id = Math.floor((x + (Math.floor(y / 4) % 2) * 2) / 4) * 7 + Math.floor(y / 4) * 13;
    const coin = (gx === 0 || gx === 3) && (gy === 0 || gy === 3);
    if (coin) return mul(c, 0.55);
    const teinte = 0.86 + h1(id, 3) * 0.26;
    const reflet = gy === 1 && gx === 1 ? 1.08 : 1;
    const t = mul(c, teinte * reflet);
    return [t[0] + (h1(id, 5) - 0.5) * 18, t[1], t[2] - (h1(id, 5) - 0.5) * 12];
  });
}

// ——— Boîtes à UV au mètre ———
const cacheGeo = new Map<string, THREE.BoxGeometry>();
/** Boîte w × h × d dont la texture se répète toutes les `t` unités (1 tuile = t m). */
export function geoBoite(w: number, h: number, d: number, t = 2): THREE.BoxGeometry {
  const cle = `${w}|${h}|${d}|${t}`;
  const deja = cacheGeo.get(cle);
  if (deja) return deja;
  const g = new THREE.BoxGeometry(w, h, d);
  const uv = g.attributes.uv as THREE.BufferAttribute;
  const spans: [number, number][] = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let f = 0; f < 6; f++)
    for (let v = 0; v < 4; v++) {
      const i = f * 4 + v;
      uv.setXY(i, (uv.getX(i) * spans[f][0]) / t, (uv.getY(i) * spans[f][1]) / t);
    }
  uv.needsUpdate = true;
  cacheGeo.set(cle, g);
  return g;
}

const cacheMat = new Map<string, THREE.MeshStandardMaterial>();
/** Matière standard en cache (texture facultative). */
export function mat(nom: string, couleur: string, opts: { tex?: THREE.Texture; rugo?: number; metal?: number; emissif?: string; emissifForce?: number } = {}) {
  const deja = cacheMat.get(nom);
  if (deja) return deja;
  const m = new THREE.MeshStandardMaterial({
    color: opts.tex ? '#ffffff' : couleur,
    map: opts.tex ?? null,
    roughness: opts.rugo ?? 0.85,
    metalness: opts.metal ?? 0,
    emissive: opts.emissif ?? '#000000',
    emissiveIntensity: opts.emissifForce ?? 0,
  });
  cacheMat.set(nom, m);
  return m;
}

/** Boîte par ses bornes (min, max), texture au mètre. */
export const Boite: React.FC<{ min: V3; max: V3; m: THREE.Material; t?: number; ombre?: boolean; recoit?: boolean }> = ({ min, max, m, t = 2, ombre = true, recoit = true }) => {
  const w = max[0] - min[0], h = max[1] - min[1], d = max[2] - min[2];
  return (
    <mesh
      geometry={geoBoite(+w.toFixed(3), +h.toFixed(3), +d.toFixed(3), t)}
      material={m}
      position={[(min[0] + max[0]) / 2, (min[1] + max[1]) / 2, (min[2] + max[2]) / 2]}
      castShadow={ombre}
      receiveShadow={recoit}
    />
  );
};

// ——— Instances ———
export type Inst = { p: V3; r?: V3; s?: V3; c?: number };
const tmp = new THREE.Object3D();
const col = new THREE.Color();

/** Maillage instancié recalculé à chaque image (liste = fonction pure de f). */
export const Instances: React.FC<{ geo: THREE.BufferGeometry; m: THREE.Material; items: Inst[]; max: number; ombre?: boolean }> = ({ geo, m, items, max, ombre = true }) => {
  const mesh = useMemo(() => {
    const im = new THREE.InstancedMesh(geo, m, max);
    im.frustumCulled = false;
    return im;
  }, [geo, m, max]);
  const n = Math.min(max, items.length);
  for (let i = 0; i < n; i++) {
    const it = items[i];
    tmp.position.set(it.p[0], it.p[1], it.p[2]);
    tmp.rotation.set(it.r?.[0] ?? 0, it.r?.[1] ?? 0, it.r?.[2] ?? 0);
    tmp.scale.set(it.s?.[0] ?? 1, it.s?.[1] ?? 1, it.s?.[2] ?? 1);
    tmp.updateMatrix();
    mesh.setMatrixAt(i, tmp.matrix);
    mesh.setColorAt(i, col.setScalar(it.c ?? 1));
  }
  mesh.count = n;
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  mesh.castShadow = ombre;
  mesh.receiveShadow = true;
  return <primitive object={mesh} />;
};
