import React, { useMemo } from 'react';
import * as THREE from 'three';
import { project, V3 } from '../../../kit/camera';
import { hash2, vnoise } from '../../../kit/noise';
import { H, SHOTS, W } from '../../timing';
import { camC1 } from './camera';

// Nuages « blocs » (plats, façon Minecraft) que la caméra dépasse pendant le grand recul (S02) :
// ils donnent l'échelle et la vitesse de la montée (parallaxe), éclairés à contre-jour par le soleil bas.
// Aucun nuage ne doit gêner la vue satellite : on ne garde que ceux qui sont HORS CADRE pendant tout S03
// (vérifié par projection au montage). Ils sont donc aussi hors cadre au départ de C2.

/** Taille d'une cellule de nuage (unités monde) et épaisseur. */
const CELL = 6;
const EPAIS = 3.2;
/** Dérive des nuages (unités par image, vers +Z). */
const DERIVE = 0.05;
/** Distance minimale caméra → centre d'un nuage pendant S02 (unités monde). */
const DISTANCE_MIN = 160;

type Nuage = { cx: number; cz: number; y: number; cells: [number, number][] };

/** Cellules d'un nuage : tache de bruit dans une ellipse (bords en escalier). */
function formeNuage(i: number, rx: number, rz: number): [number, number][] {
  const out: [number, number][] = [];
  for (let a = -rx; a <= rx; a++)
    for (let b = -rz; b <= rz; b++) {
      const e = (a / (rx + 0.5)) ** 2 + (b / (rz + 0.5)) ** 2;
      const n = vnoise(a / 1.7 + i * 13.1, b / 1.7 - i * 7.3, 401);
      if (e < 1 && n > 0.25 + e * 0.45) out.push([a, b]);
    }
  return out;
}

/** Coins (monde) de la boîte englobante d'un nuage à l'image f. */
function coins(n: Nuage, f: number): V3[] {
  const xs = n.cells.map((c) => n.cx + c[0] * CELL), zs = n.cells.map((c) => n.cz + c[1] * CELL + DERIVE * f);
  const x0 = Math.min(...xs) - CELL / 2, x1 = Math.max(...xs) + CELL / 2;
  const z0 = Math.min(...zs) - CELL / 2, z1 = Math.max(...zs) + CELL / 2;
  const out: V3[] = [];
  for (const x of [x0, (x0 + x1) / 2, x1]) for (const z of [z0, (z0 + z1) / 2, z1]) for (const y of [n.y, n.y + EPAIS]) out.push([x, y, z]);
  return out;
}

/** Le nuage est-il (même un peu) dans le cadre à l'image f ? (marge en px) */
function dansCadre(n: Nuage, f: number, marge = 60): boolean {
  const cam = camC1(f);
  const pts = coins(n, f).map((p) => project(cam, p, W, H));
  // boîte écran des coins visibles (approximation suffisante pour des nuages plats)
  const vis = pts.filter((p) => p.visible);
  if (vis.length === 0) return false;
  const x0 = Math.min(...vis.map((p) => p.x)), x1 = Math.max(...vis.map((p) => p.x));
  const y0 = Math.min(...vis.map((p) => p.y)), y1 = Math.max(...vis.map((p) => p.y));
  return x1 > -marge && x0 < W + marge && y1 > -marge && y0 < H + marge;
}

let nuagesCache: Nuage[] | null = null;
/** Nuages retenus (déterministes), mémorisés. */
export function nuagesC1(): Nuage[] {
  if (nuagesCache) return nuagesCache;
  const cand: Nuage[] = [];
  let i = 0;
  for (let gz = -2; gz <= 8; gz++)
    for (let gx = -2; gx <= 8; gx++) {
      i++;
      if (hash2(gx, gz, 402) > 0.55) continue;
      const cx = gx * 60 + (hash2(gx, gz, 403) - 0.5) * 40;
      const cz = gz * 60 + (hash2(gx, gz, 404) - 0.5) * 40;
      const y = 120 + Math.floor(hash2(gx, gz, 405) * 3) * 22;
      const cells = formeNuage(i, 2 + Math.floor(hash2(gx, gz, 406) * 4), 2 + Math.floor(hash2(gx, gz, 407) * 3));
      if (cells.length >= 4) cand.push({ cx, cz, y, cells });
    }
  // hors cadre pendant toute la vue satellite (S03), images échantillonnées
  const tests: number[] = [];
  for (let f = SHOTS.S03.from; f <= SHOTS.S03.to; f += 4) tests.push(f);
  tests.push(SHOTS.S03.to);
  // et jamais trop près de la caméra pendant le recul (de près, un nuage plat se lit comme une dalle blanche)
  const loinDuRecul = (n: Nuage) => {
    for (let f = SHOTS.S02.from; f < SHOTS.S03.from; f += 2) {
      const c = camC1(f).pos;
      const zc = n.cz + DERIVE * f;
      if (Math.hypot(c[0] - n.cx, c[1] - n.y, c[2] - zc) < DISTANCE_MIN) return false;
    }
    return true;
  };
  nuagesCache = cand.filter((n) => loinDuRecul(n) && !tests.some((f) => dansCadre(n, f)));
  return nuagesCache;
}

let matNuage: THREE.MeshStandardMaterial | null = null;
const getMat = () =>
  (matNuage ??= new THREE.MeshStandardMaterial({
    color: '#fffaf2',
    emissive: '#fff1e2',
    emissiveIntensity: 0.32,
    roughness: 1,
    metalness: 0,
    transparent: true,
    opacity: 0.78,
  }));

/** Nuages de C1 (seulement pendant S01-S02 ; hors cadre en S03 par construction). */
export const NuagesC1: React.FC<{ f: number }> = ({ f }) => {
  const nuages = nuagesC1();
  const geo = useMemo(() => new THREE.BoxGeometry(CELL, EPAIS, CELL), []);
  const mesh = useMemo(() => {
    const n = nuages.reduce((s, c) => s + c.cells.length, 0);
    const m = new THREE.InstancedMesh(geo, getMat(), Math.max(1, n));
    m.frustumCulled = false;
    m.renderOrder = 1;
    return m;
  }, [geo, nuages]);
  const mat = new THREE.Matrix4();
  let k = 0;
  for (const n of nuages)
    for (const [a, b] of n.cells) {
      mat.makeTranslation(n.cx + a * CELL, n.y + EPAIS / 2, n.cz + b * CELL + DERIVE * f);
      mesh.setMatrixAt(k++, mat);
    }
  mesh.count = k;
  mesh.instanceMatrix.needsUpdate = true;
  if (f >= SHOTS.S03.from || k === 0) return null;
  return <primitive object={mesh} />;
};
