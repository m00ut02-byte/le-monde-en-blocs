import * as THREE from 'three';

// Petit mailleur de blocs de la brique « fusee » : grille de cellules cubiques (taille s), seules les faces
// exposées sont émises, avec couleurs par sommet et une texture de joint (bord de bloc plus sombre).

export type V3 = [number, number, number];

export const hash = (a: number, b = 0, c = 0, d = 0) => {
  const x = Math.sin(a * 127.1 + b * 311.7 + c * 74.7 + d * 19.3) * 43758.5453;
  return x - Math.floor(x);
};

export class Grille {
  data: Uint8Array;
  constructor(public nx: number, public ny: number, public nz: number, public s: number, public o: V3) {
    this.data = new Uint8Array(nx * ny * nz);
  }
  get(i: number, j: number, k: number) {
    if (i < 0 || j < 0 || k < 0 || i >= this.nx || j >= this.ny || k >= this.nz) return 0;
    return this.data[i + this.nx * (j + this.ny * k)];
  }
  set(i: number, j: number, k: number, c: number) {
    this.data[i + this.nx * (j + this.ny * k)] = c;
  }
  centre(i: number, j: number, k: number): V3 {
    return [this.o[0] + (i + 0.5) * this.s, this.o[1] + (j + 0.5) * this.s, this.o[2] + (k + 0.5) * this.s];
  }
}

// directions : normale, axes u et v (u × v = n)
export const DIRS: { n: V3; u: V3; v: V3 }[] = [
  { n: [1, 0, 0], u: [0, 1, 0], v: [0, 0, 1] },
  { n: [-1, 0, 0], u: [0, 0, 1], v: [0, 1, 0] },
  { n: [0, 1, 0], u: [0, 0, 1], v: [1, 0, 0] },
  { n: [0, -1, 0], u: [1, 0, 0], v: [0, 0, 1] },
  { n: [0, 0, 1], u: [1, 0, 0], v: [0, 1, 0] },
  { n: [0, 0, -1], u: [0, 1, 0], v: [1, 0, 0] },
];

const tmp = new THREE.Color();

export class Maillage {
  pos: number[] = [];
  nor: number[] = [];
  col: number[] = [];
  uv: number[] = [];
  /** face d'une boîte de centre c et de demi-tailles h, direction d (0…5) */
  face(c: V3, h: V3, d: number, couleur: THREE.Color, k = 1) {
    const { n, u, v } = DIRS[d];
    const a = (w: V3, i: number) => w[0] * h[0] * (i === 0 ? 1 : 0) + w[1] * h[1] * (i === 1 ? 1 : 0) + w[2] * h[2] * (i === 2 ? 1 : 0);
    const fc: V3 = [c[0] + n[0] * h[0], c[1] + n[1] * h[1], c[2] + n[2] * h[2]];
    const U: V3 = [a(u, 0), a(u, 1), a(u, 2)];
    const W: V3 = [a(v, 0), a(v, 1), a(v, 2)];
    const coins: [number, number, number, number][] = [[-1, -1, 0, 0], [1, -1, 1, 0], [1, 1, 1, 1], [-1, 1, 0, 1]];
    const q = coins.map(([su, sv, tu, tv]) => ({ p: [fc[0] + su * U[0] + sv * W[0], fc[1] + su * U[1] + sv * W[1], fc[2] + su * U[2] + sv * W[2]], t: [tu, tv] }));
    for (const idx of [0, 1, 2, 0, 2, 3]) {
      this.pos.push(...q[idx].p);
      this.nor.push(...n);
      this.uv.push(...q[idx].t);
      this.col.push(couleur.r * k, couleur.g * k, couleur.b * k);
    }
  }
  boite(c: V3, t: V3, couleur: string | THREE.Color, k = 1) {
    const col = typeof couleur === 'string' ? new THREE.Color(couleur) : couleur;
    const h: V3 = [t[0] / 2, t[1] / 2, t[2] / 2];
    for (let d = 0; d < 6; d++) this.face(c, h, d, col, k * (d === 3 ? 0.8 : 1));
  }
  /** cellules de la grille qui passent le filtre ; les voisines hors filtre sont traitées comme vides */
  grille(g: Grille, couleurs: string[], filtre: (i: number, j: number, k: number) => boolean, axe: [number, number] = [0, 0]) {
    const pal = couleurs.map((c) => new THREE.Color(c));
    const plein = (i: number, j: number, k: number) => g.get(i, j, k) > 0 && filtre(i, j, k);
    const h: V3 = [g.s / 2, g.s / 2, g.s / 2];
    for (let k = 0; k < g.nz; k++)
      for (let j = 0; j < g.ny; j++)
        for (let i = 0; i < g.nx; i++) {
          if (!plein(i, j, k)) continue;
          const c = g.centre(i, j, k);
          const col = pal[g.get(i, j, k)];
          const ti = 0.95 + 0.08 * hash(i, j, k);
          for (let d = 0; d < 6; d++) {
            const n = DIRS[d].n;
            if (plein(i + n[0], j + n[1], k + n[2])) continue;
            // faces tournées vers l'axe (intérieur de la coque) un peu plus sombres : on lit la profondeur dans la coupe
            const dedans = n[1] === 0 && n[0] * (c[0] - axe[0]) + n[2] * (c[2] - axe[1]) < 0;
            tmp.copy(col);
            this.face(c, h, d, tmp, ti * (dedans ? 0.68 : 1) * (d === 3 ? 0.85 : 1));
          }
        }
  }
  geometrie() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.computeBoundingSphere();
    return g;
  }
}

let tex: THREE.DataTexture | null = null;
/** texture 16 × 16 : joint d'un pixel sur le pourtour, léger grain */
export function textureJoint() {
  if (tex) return tex;
  const d = new Uint8Array(16 * 16 * 4);
  for (let y = 0; y < 16; y++)
    for (let x = 0; x < 16; x++) {
      const bord = x === 0 || y === 0 || x === 15 || y === 15;
      const v = bord ? 212 : 236 + Math.floor(hash(x, y, 7) * 19);
      const o = (y * 16 + x) * 4;
      d[o] = d[o + 1] = d[o + 2] = v;
      d[o + 3] = 255;
    }
  tex = new THREE.DataTexture(d, 16, 16, THREE.RGBAFormat);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.LinearMipMapLinearFilter;
  tex.generateMipmaps = true;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}
