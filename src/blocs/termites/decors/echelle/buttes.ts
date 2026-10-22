import * as THREE from 'three';
import { hash2 } from '../../../kit/noise';
import { butteCase, ButteGrille, HAUTEUR_BUTTE, PAS_BUTTES, RANGEE_BUTTES, RAYON_BUTTE } from './sol';

// Buttes et arbustes en 3D, posés EXACTEMENT sur la grille du shader (sol.ts), en mètres.
// Deux géométries de butte (fine : blocs de 0,25 m ; grossière : blocs de 0,75 m) et un arbuste de caatinga.
// Un dôme de rayon RAYON_BUTTE et de hauteur HAUTEUR_BUTTE (profil parabolique, comme le shader), base à y = 0 :
// l'instance le met à l'échelle de sa butte.

const srgb = (h: number) => new THREE.Color(h);

class Faces {
  pos: number[] = [];
  nor: number[] = [];
  col: number[] = [];
  quad(p: number[][], n: number[], c: THREE.Color) {
    for (const k of [0, 1, 2, 0, 2, 3]) {
      this.pos.push(...p[k]);
      this.nor.push(...n);
      this.col.push(c.r, c.g, c.b);
    }
  }
  /** pavé x0..x1, y0..y1, z0..z1 (faces du bas omises) */
  pave(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, c: THREE.Color, cote = 0.82) {
    const cs = c.clone().multiplyScalar(cote);
    this.quad([[x0, y1, z0], [x0, y1, z1], [x1, y1, z1], [x1, y1, z0]], [0, 1, 0], c);
    this.quad([[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], [0, 0, 1], cs);
    this.quad([[x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]], [0, 0, -1], cs);
    this.quad([[x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]], [1, 0, 0], cs);
    this.quad([[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]], [-1, 0, 0], cs);
  }
  geometrie() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.computeBoundingSphere();
    return g;
  }
}

const cacheButte = new Map<number, THREE.BufferGeometry>();
/** Dôme en blocs de `pas` mètres (colonnes de hauteur quantifiée, seules les faces vues). */
export function geometrieButte(pas: number): THREE.BufferGeometry {
  const deja = cacheButte.get(pas);
  if (deja) return deja;
  const n = Math.ceil(RAYON_BUTTE / pas);
  const hauteurCol = (i: number, k: number) => {
    const x = (i + 0.5) * pas, z = (k + 0.5) * pas;
    const r2 = (x * x + z * z) / (RAYON_BUTTE * RAYON_BUTTE);
    if (r2 >= 1) return 0;
    return Math.max(1, Math.round((HAUTEUR_BUTTE * (1 - r2)) / pas));
  };
  const F = new Faces();
  const roux = [0xa8603a, 0xb86d40, 0x9a5532, 0xc27a4a, 0xae6a44];
  for (let i = -n; i < n; i++)
    for (let k = -n; k < n; k++) {
      const h = hauteurCol(i, k);
      if (!h) continue;
      const x0 = i * pas, x1 = x0 + pas, z0 = k * pas, z1 = z0 + pas, y1 = h * pas;
      const base = srgb(roux[Math.floor(hash2(i, k, 7) * roux.length)]);
      // sommet plus clair (terre fraîche séchée), pied plus sombre
      const haut = base.clone().lerp(srgb(0xd09060), 0.25 * (h * pas) / HAUTEUR_BUTTE).multiplyScalar(0.94 + hash2(i, k, 9) * 0.12);
      F.quad([[x0, y1, z0], [x0, y1, z1], [x1, y1, z1], [x1, y1, z0]], [0, 1, 0], haut);
      const voisins: [number, number, number[][], number[]][] = [
        [i, k + 1, [[x0, 0, z1], [x1, 0, z1], [x1, 0, z1], [x0, 0, z1]], [0, 0, 1]],
        [i, k - 1, [[x1, 0, z0], [x0, 0, z0], [x0, 0, z0], [x1, 0, z0]], [0, 0, -1]],
        [i + 1, k, [[x1, 0, z1], [x1, 0, z0], [x1, 0, z0], [x1, 0, z1]], [1, 0, 0]],
        [i - 1, k, [[x0, 0, z0], [x0, 0, z1], [x0, 0, z1], [x0, 0, z0]], [-1, 0, 0]],
      ];
      for (const [vi, vk, p, nrm] of voisins) {
        const hv = hauteurCol(vi, vk);
        if (hv >= h) continue;
        const ya = hv * pas;
        const q = [[p[0][0], ya, p[0][2]], [p[1][0], ya, p[1][2]], [p[2][0], y1, p[2][2]], [p[3][0], y1, p[3][2]]];
        F.quad(q, nrm, base.clone().multiplyScalar(0.8 * (0.85 + 0.15 * (hv / Math.max(1, h)))));
      }
    }
  const g = F.geometrie();
  cacheButte.set(pas, g);
  return g;
}

let geoArbuste: THREE.BufferGeometry | null = null;
/** Arbuste de caatinga (≈ 3 m) : tronc tordu gris, branches nues, quelques touffes gris-argent. */
export function geometrieArbuste(): THREE.BufferGeometry {
  if (geoArbuste) return geoArbuste;
  const F = new Faces();
  const bois = srgb(0x6e6658), argent = srgb(0x9a9c90), sombre = srgb(0x7d8074);
  F.pave(-0.12, 0.12, 0, 1.3, -0.12, 0.12, bois);
  F.pave(0.0, 0.24, 1.1, 1.9, -0.1, 0.14, bois);
  F.pave(-0.5, -0.1, 1.2, 1.4, -0.08, 0.12, bois);
  F.pave(-0.7, 0.1, 1.6, 2.3, -0.5, 0.3, argent);
  F.pave(-0.1, 0.8, 1.9, 2.8, -0.3, 0.5, sombre);
  F.pave(-0.4, 0.4, 2.5, 3.1, -0.4, 0.3, argent);
  F.pave(0.4, 1.0, 1.4, 1.9, 0.1, 0.6, sombre);
  geoArbuste = F.geometrie();
  return geoArbuste;
}

const mats = new Map<string, THREE.MeshStandardMaterial>();
export function matCouleurs(cle = 'buttes'): THREE.MeshStandardMaterial {
  let m = mats.get(cle);
  if (!m) {
    m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0, envMapIntensity: 0.35 });
    mats.set(cle, m);
  }
  return m;
}

export type Champ3D = { fines: ButteGrille[]; grosses: ButteGrille[]; arbustes: { x: number; z: number; s: number; rot: number }[] };
const cacheChamps = new Map<string, Champ3D>();
/**
 * Les buttes (et arbustes) de la grille dans un disque (centre cx, cz ; rayon r, en m) ; celles à moins de
 * `rFin` du centre « fin » (fx, fz) prennent la géométrie fine.
 */
export function champ3D(cx: number, cz: number, r: number, fx: number, fz: number, rFin: number, arbustes = true): Champ3D {
  const cle = [cx, cz, r, fx, fz, rFin, arbustes].join(',');
  const deja = cacheChamps.get(cle);
  if (deja) return deja;
  const c: Champ3D = { fines: [], grosses: [], arbustes: [] };
  const j0 = Math.floor((cz - r) / RANGEE_BUTTES) - 1, j1 = Math.ceil((cz + r) / RANGEE_BUTTES) + 1;
  const i0 = Math.floor((cx - r) / PAS_BUTTES) - 1, i1 = Math.ceil((cx + r) / PAS_BUTTES) + 1;
  for (let j = j0; j <= j1; j++)
    for (let i = i0; i <= i1; i++) {
      const b = butteCase(i, j);
      if (Math.hypot(b.x - cx, b.z - cz) > r) continue;
      (Math.hypot(b.x - fx, b.z - fz) < rFin ? c.fines : c.grosses).push(b);
      if (!arbustes) continue;
      // deux arbustes dans les creux, entre les buttes
      for (let a = 0; a < 2; a++) {
        const t = hash2(i, j, 40 + a) * Math.PI * 2;
        const d = 7.5 + hash2(i, j, 50 + a) * 2.5;
        c.arbustes.push({ x: b.x + Math.cos(t) * d, z: b.z + Math.sin(t) * d, s: 0.7 + hash2(i, j, 60 + a) * 0.6, rot: hash2(i, j, 70 + a) * 6.28 });
      }
    }
  cacheChamps.set(cle, c);
  return c;
}
