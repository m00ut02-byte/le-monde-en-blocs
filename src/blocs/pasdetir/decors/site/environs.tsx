import React, { useMemo } from 'react';
import * as THREE from 'three';
import { COTES_SITE as C, H } from './cotes';
import { MER_U, NB_MASQUES, materiauOcean } from '../../../chaloupe/decors/mer/ocean';
import type { V3 } from '../../../kit/camera';

// Autour du pas de tir : l'OCÉAN à l'est (matériau de la mer de la vidéo 11 réutilisé TEL QUEL — houle partagée, écume,
// chemin de reflets — sur un maillage propre à cette brique : un rectangle x ≥ 56, non coupé, qui longe la plage),
// broussailles et palmiers nains de Floride, quelques palmiers lointains, clôture lointaine, nuages en blocs.

export type LookSite = 'jour' | 'orage' | 'coucher';

// ——— océan ———
const gradue = (a: number, b: number, c: number, pasMin: number, k: number) => {
  // de c vers a et vers b, pas croissant avec la distance à c
  const l: number[] = [c];
  for (let v = c; v > a; ) l.unshift((v = Math.max(a, v - Math.max(pasMin, (c - v) * k))));
  for (let v = c; v < b; ) l.push((v = Math.min(b, v + Math.max(pasMin, (v - c) * k))));
  return l;
};
let geoMer: THREE.BufferGeometry | null = null;
function geometrieMer() {
  if (geoMer) return geoMer;
  const xs = gradue(56, 3200, 56, 0.7, 0.05);
  const zs = gradue(-3200, 900, -20, 0.7, 0.05);
  const rivage = C.plage.x0 + ((C.plage.mer - 0) / C.plage.bas) * (C.plage.x1 - C.plage.x0);
  const pos: number[] = [], col: number[] = [], eau: number[] = [], nor: number[] = [], idx: number[] = [];
  for (const z of zs)
    for (const x of xs) {
      pos.push(x, 0, z);
      nor.push(0, 1, 0);
      col.push(1, 1, 1);
      const d = Math.max(0, x - rivage);
      eau.push(Math.max(0.25, Math.min(30, d * 0.45)), Math.min(16, d));
    }
  const nx = xs.length;
  for (let j = 0; j < zs.length - 1; j++)
    for (let i = 0; i < nx - 1; i++) {
      const a = j * nx + i, b = a + 1, c = a + nx, d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('eau', new THREE.Float32BufferAttribute(eau, 2));
  g.setIndex(idx);
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(1600, 0, -1000), 4000);
  geoMer = g;
  return g;
}

export const Ocean: React.FC<{ f: number; soleil: V3; couleurSoleil: string; reflet: number; force: number }> = ({ f, soleil, couleurSoleil, reflet, force }) => {
  const U = MER_U;
  U.uMerT.value = f / 30;
  U.uMerForce.value = force;
  U.uMerCentre.value.set(110, -30);
  U.uMerAstre.value.set(soleil[0], soleil[1], soleil[2]).normalize();
  U.uMerAstreCol.value.set(couleurSoleil);
  U.uMerAstreForce.value = reflet;
  U.uMerEcume.value = 1;
  for (let i = 0; i < NB_MASQUES; i++) U.uMerMasqueB.value[i].set(1, 1, 0, 0);
  return <mesh geometry={geometrieMer()} material={materiauOcean()} position={[0, C.plage.mer, 0]} receiveShadow renderOrder={1} frustumCulled={false} />;
};

// ——— végétation ———
const libre = (x: number, z: number, m: number) => {
  if (z > -1.5 - m) return false; // rien ne dépasse au-dessus de la coupe
  if (x > 57 - m) return false;
  if (x > -32 - m && x < 32 + m && z > -42 - m) return false; // dalle + bord
  if (x > -88 - m && x < 10 + m && z > -20 - m) return false; // fossé, tranchée
  for (const [px, pz] of C.libres.paratonnerres) if (Math.hypot(x - px, z - pz) < 7 + m) return false;
  return true;
};

const boite = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
const m4 = new THREE.Matrix4();
const qq = new THREE.Quaternion();
const eul = new THREE.Euler();
const v3 = new THREE.Vector3();
const s3 = new THREE.Vector3();
const place = (im: THREE.InstancedMesh, i: number, x: number, y: number, z: number, sx: number, sy: number, sz: number, ry = 0, rx = 0, rz = 0) => {
  qq.setFromEuler(eul.set(rx, ry, rz, 'YXZ'));
  im.setMatrixAt(i, m4.compose(v3.set(x, y, z), qq, s3.set(sx, sy, sz)));
};
const instance = (n: number, mat: THREE.Material, ombre = true) => {
  const im = new THREE.InstancedMesh(boite, mat, n);
  im.castShadow = ombre;
  im.receiveShadow = true;
  im.frustumCulled = false;
  return im;
};
const mats: Record<string, THREE.MeshStandardMaterial> = {};
const mat = (k: string, o: THREE.MeshStandardMaterialParameters) => (mats[k] ??= new THREE.MeshStandardMaterial(o));

type Pt = { x: number; z: number; s: number; r: number };
const semis = (n: number, graine: number, m: number, xmin: number, xmax: number, zmin: number, zmax: number) => {
  const l: Pt[] = [];
  for (let k = 0; l.length < n && k < n * 6; k++) {
    // plus dense près du pas de tir
    const u = H(k, graine, 1), w = H(k, graine, 2);
    const x = xmin + (xmax - xmin) * Math.pow(u, 1.0);
    const z = zmax - (zmax - zmin) * Math.pow(w, 1.8);
    if (!libre(x, z, m)) continue;
    l.push({ x, z, s: 0.7 + 0.7 * H(k, graine, 3), r: H(k, graine, 4) });
  }
  return l;
};
const BROUSSAILLES = semis(1400, 1, 1.5, -420, 56, -520, -2);
const PALMETTOS = semis(700, 2, 1.5, -420, 56, -520, -2);
const PALMIERS = semis(26, 3, 4, -300, 50, -420, -95).filter((p) => p.z < -95 || p.x < -110);
const N_FEUILLES = 7;

export const Environs: React.FC<{ f: number; look: LookSite }> = ({ f, look }) => {
  const veg = useMemo(() => {
    const c = new THREE.Color();
    const verts = ['#5f7a3a', '#6e8a42', '#4f6a33', '#7a8448', '#66803c'];
    const brou = instance(BROUSSAILLES.length * 2, mat('brou', { color: '#ffffff', roughness: 0.9 }));
    BROUSSAILLES.forEach((p, i) => {
      const w = 1.4 + 1.6 * p.s, h = 0.5 + 0.8 * p.s;
      place(brou, 2 * i, p.x, -0.05, p.z, w, h, w * (0.7 + 0.5 * p.r), p.r * 3);
      place(brou, 2 * i + 1, p.x + 0.4 * (p.r - 0.5) * w, h - 0.1, p.z + 0.3, w * 0.6, h * 0.5, w * 0.55, p.r * 5);
      brou.setColorAt(2 * i, c.set(verts[Math.floor(p.r * 5)]));
      brou.setColorAt(2 * i + 1, c.set(verts[(Math.floor(p.r * 5) + 2) % 5]).multiplyScalar(1.08));
    });
    // palmiers nains (saw palmetto) : éventail de 7 feuilles plates inclinées autour d'un pied court
    const palm = instance(PALMETTOS.length * N_FEUILLES, mat('palm', { color: '#ffffff', roughness: 0.75 }));
    const vp = ['#5d7f45', '#6b8c4a', '#55753f', '#7d9450'];
    PALMETTOS.forEach((p, i) => {
      for (let k = 0; k < N_FEUILLES; k++) {
        const a = (k / N_FEUILLES) * Math.PI * 2 + p.r * 6;
        const L = (1.3 + 0.6 * H(i, k, 1)) * p.s;
        const pt = 0.75 + 0.35 * H(k, i, 2);
        const dx = Math.sin(a) * Math.cos(pt), dy = Math.sin(pt), dz = Math.cos(a) * Math.cos(pt);
        place(palm, i * N_FEUILLES + k, p.x + dx * L * 0.5, 0.02 + dy * L * 0.5 - 0.03, p.z + dz * L * 0.5, 0.55 * p.s, 0.06, L, a, -pt);
        palm.setColorAt(i * N_FEUILLES + k, c.set(vp[(k + Math.floor(p.r * 4)) % 4]));
      }
    });
    // quelques palmiers (sabal) au loin
    const tronc = instance(PALMIERS.length, mat('tronc', { color: '#7a6a55', roughness: 0.9 }));
    const pal = instance(PALMIERS.length * 8, mat('palme', { color: '#ffffff', roughness: 0.8 }));
    PALMIERS.forEach((p, i) => {
      const h = 6 + 4 * p.r;
      place(tronc, i, p.x, -0.1, p.z, 0.55, h, 0.55);
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * Math.PI * 2 + p.r * 3;
        const L = 3.2 + 0.8 * H(i, k, 3), pt = -0.15 + 0.5 * H(k, i, 4);
        place(pal, i * 8 + k, p.x + Math.sin(a) * Math.cos(pt) * L * 0.5, h - 0.3 + Math.sin(pt) * L * 0.5, p.z + Math.cos(a) * Math.cos(pt) * L * 0.5, 0.8, 0.08, L, a, -pt);
        pal.setColorAt(i * 8 + k, c.set(k % 2 ? '#56763c' : '#4c6b36'));
      }
    });
    // clôture lointaine (z = −115) : poteaux tous les 3 m et deux lisses
    const n = Math.floor((52 + 90) / 3);
    const clo = instance(n + 2, mat('cloture', { color: '#7f8180', roughness: 0.6, metalness: 0.3 }), false);
    for (let k = 0; k < n; k++) place(clo, k, -90 + k * 3, -0.1, -115, 0.12, 2.2, 0.12);
    place(clo, n, -90 + (n * 3) / 2, 1.9, -115.06, n * 3, 0.07, 0.05);
    place(clo, n + 1, -90 + (n * 3) / 2, 1.0, -115.06, n * 3, 0.07, 0.05);
    return { brou, palm, tronc, pal, clo };
  }, []);

  // ——— nuages en blocs (jamais blancs purs) ———
  const ciel = useMemo(() => {
    const fab = (orage: boolean) => {
      const l: number[][] = [];
      const nb = orage ? 46 : 24;
      for (let k = 0; k < nb; k++) {
        const cx = -1200 + 2600 * H(k, 1, orage ? 21 : 20), cz = -250 - 900 * H(k, 2, 20), cy = orage ? 150 + 110 * H(k, 3, 20) : 260 + 200 * H(k, 3, 20);
        const nbb = 4 + Math.floor(5 * H(k, 4, 20));
        for (let b = 0; b < nbb; b++)
          l.push([cx + (H(k, b, 5) - 0.5) * 100, cy + (H(k, b, 6) - 0.3) * 16, cz + (H(k, b, 7) - 0.5) * 60, 34 + 56 * H(k, b, 8), 10 + 14 * H(k, b, 9), 26 + 34 * H(b, k, 9)]);
      }
      const im = instance(l.length, mat(`nuage-${orage ? 'o' : 'j'}`, { color: '#ffffff', roughness: 1 }), false);
      im.receiveShadow = false;
      l.forEach((n, i) => place(im, i, n[0], n[1], n[2], n[3], n[4], n[5]));
      return im;
    };
    return { jour: fab(false), orage: fab(true) };
  }, []);
  mat('nuage-j', {}).color.set(look === 'coucher' ? '#e2b9a0' : '#d6dade');
  mat('nuage-o', {}).color.set('#4d4a5a');

  return (
    <group>
      <primitive object={veg.brou} />
      <primitive object={veg.palm} />
      <primitive object={veg.tronc} />
      <primitive object={veg.pal} />
      <primitive object={veg.clo} />
      <group position={[(f * 0.05) % 300, 0, 0]}>
        <primitive object={look === 'orage' ? ciel.orage : ciel.jour} />
      </group>
    </group>
  );
};
