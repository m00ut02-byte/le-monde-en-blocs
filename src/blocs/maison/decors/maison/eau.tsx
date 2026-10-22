import React, { useMemo } from 'react';
import * as THREE from 'three';
import { V3 } from '../../../kit/camera';
import { hash2 } from '../../../kit/noise';
import { COTES, clamp01, yToitPente } from './cotes';
import { matEau, matGoutte, matNappe, matPluie, matPoussiere } from './matieres';

// L'EAU et les petits effets : pluie en traits avec impacts, rideau d'eau au bord du toit, filet lumineux qui suit
// gouttière → descente → tuyau enterré → rigole, flaque sur le toit plat, bouffées de poussière et éclaboussures.

const H = hash2;
const C = COTES;
const unite = new THREE.BoxGeometry(1, 1, 1);
const mT = new THREE.Matrix4(), vP = new THREE.Vector3(), vS = new THREE.Vector3(), qI = new THREE.Quaternion(), cT = new THREE.Color();

/** Bouffée : `n` grains partent de `p` (rayon `r`, taille `s`), âge v 0 → 1. */
export type Bouffee = { p: V3; v: number; n: number; r: number; c: string; s: number; graine: number; monte?: number };

const N_GRAINS = 700;
export const Bouffees: React.FC<{ liste: Bouffee[] }> = ({ liste }) => {
  const im = useMemo(() => new THREE.InstancedMesh(unite, matPoussiere(), N_GRAINS), []);
  let n = 0;
  for (const b of liste) {
    const age = clamp01(b.v);
    const e = 1 - Math.pow(1 - age, 2.2);
    for (let i = 0; i < b.n && n < N_GRAINS; i++) {
      const a = H(b.graine, i, 501) * Math.PI * 2;
      const d = b.r * (0.4 + 0.6 * H(b.graine, i, 502)) * e;
      const up = (b.monte ?? 0.5) * b.r * (0.6 + H(b.graine, i, 503)) * (e - 0.8 * age * age);
      const s = b.s * (0.6 + 0.8 * H(b.graine, i, 504)) * (1 - age) * (1 + 0.6 * e);
      if (s <= 0.002) continue;
      vP.set(b.p[0] + Math.cos(a) * d, b.p[1] + 0.03 + Math.max(-0.02, up), b.p[2] + Math.sin(a) * d);
      vS.set(s, s, s);
      mT.compose(vP, qI, vS);
      im.setMatrixAt(n, mT);
      im.setColorAt(n, cT.set(b.c).multiplyScalar(0.9 + 0.2 * H(b.graine, i, 505)));
      n++;
    }
  }
  im.count = n;
  im.instanceMatrix.needsUpdate = true;
  if (im.instanceColor) im.instanceColor.needsUpdate = true;
  return <primitive object={im} castShadow={false} />;
};

/** Hauteur où la pluie s'arrête en (x, z). */
export function solPluie(x: number, z: number, toit: 'aucun' | 'plat' | 'pente', neige: number, coupe: number) {
  const dansToit = Math.abs(x) < 4.25 && Math.abs(z) < (toit === 'pente' ? 3.55 : 3.25) && !(coupe > 0.5 && x > C.xCoupe);
  if (toit === 'plat' && dansToit) return C.toitPlat.haut + 0.01;
  if (toit === 'pente' && dansToit) return yToitPente(z);
  if (x < C.terrain.x1 && z < C.terrain.z1) return 0.01 + 0.07 * neige;
  return C.terrain.socle;
}

const N_PLUIE = 1300, HAUT = 10;
const geoTrait = new THREE.BoxGeometry(0.009, 0.42, 0.009);
export const Pluie: React.FC<{ f: number; pluie: number; toit: 'aucun' | 'plat' | 'pente'; neige: number; coupe: number }> = ({ f, pluie, toit, neige, coupe }) => {
  const im = useMemo(() => new THREE.InstancedMesh(geoTrait, matPluie(), N_PLUIE), []);
  const t = f / 30;
  const nb = Math.round(N_PLUIE * clamp01(pluie));
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, -0.12));
  let n = 0;
  for (let i = 0; i < nb; i++) {
    const x = -9 + H(i, 1, 601) * 14.5, z = -6 + H(i, 2, 601) * 14.5;
    const sol = solPluie(x, z, toit, neige, coupe);
    const span = HAUT - sol;
    const vit = 9 + H(i, 3, 601) * 4;
    const y = HAUT - ((t * vit + H(i, 4, 601) * span) % span);
    vP.set(x + (HAUT - y) * 0.12, y, z);
    vS.set(1, 0.6 + H(i, 5, 601) * 0.8, 1);
    mT.compose(vP, q, vS);
    im.setMatrixAt(n++, mT);
  }
  im.count = n;
  im.instanceMatrix.needsUpdate = true;
  matPluie().opacity = 0.42 * Math.min(1, pluie * 1.5);
  return <primitive object={im} />;
};

/** Impacts de la pluie : petites couronnes d'éclaboussures sur le sol et le toit. */
export function impactsPluie(f: number, pluie: number, toit: 'aucun' | 'plat' | 'pente', neige: number, coupe: number, ajoute: (b: Bouffee) => void) {
  const t = f / 30;
  const nI = Math.round(70 * clamp01(pluie));
  for (let i = 0; i < nI; i++) {
    const per = 0.35 + H(i, 6, 602) * 0.2;
    const cyc = Math.floor((t + H(i, 7, 602) * per) / per);
    const v = ((t + H(i, 7, 602) * per) % per) / per;
    const x = -8 + H(i, cyc, 603) * 13, z = -5 + H(i, cyc, 604) * 13.5;
    const sol = solPluie(x, z, toit, neige, coupe);
    if (sol < -1) continue;
    ajoute({ p: [x, sol, z], v, n: 3, r: 0.12, c: '#cfe6ff', s: 0.025, graine: 9000 + i * 7 + cyc, monte: 1.4 });
  }
}

/** Éclaboussures au pied du rideau d'eau. */
export function eclaboussuresRideau(f: number, rideau: number, ajoute: (b: Bouffee) => void) {
  const t = f / 30, z = C.toit.zEgout + 0.4;
  const cols = Math.round(52 * clamp01(rideau));
  for (let c = 0; c < cols; c += 2) {
    const x = -4.2 + (c + 0.5) * (8.4 / 52);
    const per = 0.3, v = ((t + H(c, 9, 703) * per) % per) / per;
    ajoute({ p: [x, 0.03, z], v, n: 3, r: 0.18, c: '#cfe6ff', s: 0.03, graine: 9500 + c + 60 * Math.floor((t + H(c, 9, 703) * per) / per), monte: 1.2 });
  }
}

/** Rideau d'eau qui tombe du bord avant du toit (sans gouttière). */
let geoNappe: THREE.BufferGeometry | null = null;
const Y_NAPPE = C.toit.yEgout - 0.02;
/** nappe courbée : elle part du bord du toit et s'écarte un peu en tombant */
function nappe() {
  if (geoNappe) return geoNappe;
  const g = new THREE.PlaneGeometry(8.5, Y_NAPPE, 1, 16);
  const p = g.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const u = (Y_NAPPE / 2 - p.getY(i)) / Y_NAPPE;
    p.setZ(i, 0.32 * u * u);
  }
  g.computeVertexNormals();
  return (geoNappe = g);
}
export const Rideau: React.FC<{ f: number; rideau: number }> = ({ f, rideau }) => {
  const mat = matNappe();
  mat.opacity = Math.min(1, rideau * 1.4);
  if (mat.map) mat.map.offset.y = f * 0.07;
  if (rideau <= 0) return null;
  return <mesh geometry={nappe()} material={mat} position={[0, Y_NAPPE / 2, C.toit.zEgout + 0.08]} renderOrder={3} />;
};

// chemin de l'eau : gouttière → descente → (sous terre, sur la face) → tuyau → remontée → rigole
const CHEMIN: V3[] = (() => {
  const g = C.gouttiere, tu = C.tuyau, xf = C.terrain.x1 + 0.02;
  return [
    [-4.2, g.y - 0.02, g.z], [g.xDescente, g.y - 0.02, g.z], [g.xDescente, 0.02, g.z], [xf, 0.0, tu.z0], [xf, tu.y, tu.z0], [xf, tu.y, tu.z1], [xf, 0.02, tu.z1],
    [3.7, 0.06, tu.z1], [C.rigole.x0, 0.05, tu.z1],
  ];
})();
const LONGS = CHEMIN.slice(1).map((p, i) => Math.hypot(p[0] - CHEMIN[i][0], p[1] - CHEMIN[i][1], p[2] - CHEMIN[i][2]));
const TOTAL = LONGS.reduce((a, b) => a + b, 0);
const SORTIE_S = LONGS.slice(0, 6).reduce((a, b) => a + b, 0);
function pointChemin(s: number): V3 {
  let r = s;
  for (let i = 0; i < LONGS.length; i++) {
    if (r <= LONGS[i] || i === LONGS.length - 1) {
      const t = clamp01(r / LONGS[i]);
      const a = CHEMIN[i], b = CHEMIN[i + 1];
      return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
    }
    r -= LONGS[i];
  }
  return CHEMIN[CHEMIN.length - 1];
}

/** L'eau suit gouttière, descente, tuyau enterré (visible dans la face coupée) et ressort dans la rigole. */
export const Ecoulement: React.FC<{ f: number; ecoulement: number }> = ({ f, ecoulement }) => {
  const im = useMemo(() => new THREE.InstancedMesh(unite, matGoutte(), 200), []);
  const front = clamp01(ecoulement * 1.35) * TOTAL;
  const t = f / 30;
  let n = 0;
  for (let i = 0; i < 200 && ecoulement > 0; i++) {
    const s = (t * 2.6 + H(i, 1, 801) * TOTAL) % TOTAL;
    if (s > front) continue;
    const p = pointChemin(s);
    const fin = s > TOTAL - 1.2 ? (TOTAL - s) / 1.2 : 1;
    const k = (0.06 + 0.03 * H(i, 2, 801)) * fin;
    vP.set(p[0] + (H(i, 3, 801) - 0.5) * 0.04, p[1] + (H(i, 4, 801) - 0.5) * 0.05, p[2] + (H(i, 5, 801) - 0.5) * 0.06);
    vS.set(k, k * 0.8, k * 1.3);
    mT.compose(vP, qI, vS);
    im.setMatrixAt(n++, mT);
  }
  im.count = n;
  im.instanceMatrix.needsUpdate = true;
  return <primitive object={im} />;
};

/** Gerbe à la sortie du tuyau, dès que l'eau y arrive. */
export function eclaboussuresSortie(f: number, ecoulement: number, ajoute: (b: Bouffee) => void) {
  const front = clamp01(ecoulement * 1.35) * TOTAL;
  const t = f / 30;
  if (front > SORTIE_S) {
    const per = 0.25;
    for (let j = 0; j < 2; j++) {
      const v = ((t + j * 0.12) % per) / per;
      ajoute({ p: [3.75, 0.06, C.tuyau.z1], v, n: 5, r: 0.3, c: '#9fd2ff', s: 0.04, graine: 9800 + j + Math.floor((t + j * 0.12) / per) * 3, monte: 1.6 });
    }
  }
}

/** Flaque qui grossit sur le toit plat (cases de 0,25 dans une ellipse autour de la future fuite). */
export const FlaqueToit: React.FC<{ flaque: number; coupe: number; dy: number }> = ({ flaque, coupe, dy }) => {
  const im = useMemo(() => new THREE.InstancedMesh(unite, matEau(), 34 * 26), []);
  let n = 0;
  if (flaque > 0)
    for (let i = 0; i < 32; i++)
      for (let j = 0; j < 24; j++) {
        const x = -3.95 + i * 0.25 + 0.125, z = -2.95 + j * 0.25 + 0.125;
        if (coupe > 0.05 && x > C.xCoupe) continue;
        const dx = (x - 1.7) / (0.35 + 3.4 * flaque), dz = (z - 0.7) / (0.3 + 2.3 * flaque);
        if (dx * dx + dz * dz > 1 - 0.3 * H(i, j, 901)) continue;
        vP.set(x, C.toitPlat.haut + 0.012 + dy, z);
        vS.set(0.25, 0.012, 0.25);
        mT.compose(vP, qI, vS);
        im.setMatrixAt(n++, mT);
      }
  im.count = n;
  im.instanceMatrix.needsUpdate = true;
  return <primitive object={im} receiveShadow />;
};
