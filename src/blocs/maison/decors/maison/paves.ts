import * as THREE from 'three';
import { V3 } from '../../../kit/camera';

// Pavés fusionnés en UNE géométrie : matière par face (groupes), couleur par sommet, UV en coordonnées du monde
// (±x : (z, y) ; ±y : (x, z) ; ±z : (x, y)) pour que briques, planches et béton se raccordent d'un pavé à l'autre.
// Faces : 0 = +x, 1 = −x, 2 = +y, 3 = −y, 4 = +z, 5 = −z.

export type Pave = { a: V3; b: V3; m?: number | number[]; c?: string; fin?: boolean };

const ordonne = (p: Pave): Pave => ({
  ...p,
  a: [Math.min(p.a[0], p.b[0]), Math.min(p.a[1], p.b[1]), Math.min(p.a[2], p.b[2])],
  b: [Math.max(p.a[0], p.b[0]), Math.max(p.a[1], p.b[1]), Math.max(p.a[2], p.b[2])],
});

/** Sépare au plan x = xc : [partie x ≤ xc, partie x ≥ xc (ou marquée `fin`)]. */
export function couperX(paves: Pave[], xc: number): [Pave[], Pave[]] {
  const g: Pave[] = [], d: Pave[] = [];
  for (const brut of paves) {
    const p = ordonne(brut);
    if (p.fin || p.a[0] >= xc - 1e-6) d.push(p);
    else if (p.b[0] <= xc + 1e-6) g.push(p);
    else {
      g.push({ ...p, b: [xc, p.b[1], p.b[2]] });
      d.push({ ...p, a: [xc, p.a[1], p.a[2]] });
    }
  }
  return [g, d];
}

/** `uvLocal` : UV 0…1 sur chaque face (texture « collée » à la pièce) au lieu des coordonnées du monde. */
export function geoPaves(paves: Pave[], nMat = 1, uvLocal = false): THREE.BufferGeometry {
  const pos: number[] = [], nor: number[] = [], uv: number[] = [], col: number[] = [];
  const idx: number[][] = Array.from({ length: nMat }, () => []);
  const coul = new THREE.Color();
  let nv = 0;
  for (const brut of paves) {
    const { a, b, m, c } = ordonne(brut);
    coul.set(c ?? '#ffffff');
    for (let d = 0; d < 3; d++) {
      const u = d === 0 ? 2 : 0;
      const v = d === 1 ? 2 : 1;
      for (const s of [1, -1]) {
        const face = d * 2 + (s > 0 ? 0 : 1);
        const mi = Math.min(nMat - 1, Array.isArray(m) ? m[face] ?? 0 : m ?? 0);
        for (const [cu, cv] of [[0, 0], [1, 0], [1, 1], [0, 1]]) {
          const q: V3 = [0, 0, 0];
          q[d] = s > 0 ? b[d] : a[d];
          q[u] = cu ? b[u] : a[u];
          q[v] = cv ? b[v] : a[v];
          pos.push(q[0], q[1], q[2]);
          nor.push(d === 0 ? s : 0, d === 1 ? s : 0, d === 2 ? s : 0);
          uv.push(uvLocal ? cu : q[u], uvLocal ? cv : q[v]);
          col.push(coul.r, coul.g, coul.b);
        }
        const inv = d === 2 ? s < 0 : s > 0;
        if (inv) idx[mi].push(nv, nv + 2, nv + 1, nv, nv + 3, nv + 2);
        else idx[mi].push(nv, nv + 1, nv + 2, nv, nv + 2, nv + 3);
        nv += 4;
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  const tout: number[] = [];
  idx.forEach((l, i) => {
    geo.addGroup(tout.length, l.length, i);
    tout.push(...l);
  });
  geo.setIndex(tout);
  geo.computeBoundingSphere();
  return geo;
}

/** Plan vertical ou horizontal (quad) avec UV fournies par une fonction du point. */
export function quad(p0: V3, p1: V3, p2: V3, p3: V3, uvDe: (p: V3) => [number, number], c = '#ffffff'): THREE.BufferGeometry {
  const coul = new THREE.Color(c);
  const pts = [p0, p1, p2, p3];
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pts.flat(), 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(pts.flatMap(uvDe), 2));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(pts.flatMap(() => [coul.r, coul.g, coul.b]), 3));
  geo.setIndex([0, 1, 2, 0, 2, 3]);
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  return geo;
}
