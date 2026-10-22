import * as THREE from 'three';
import { TileName, tileUV } from '../../../kit/textures';
import type { V3 } from '../../../kit/camera';

// Pavés « hors grille » taillés dans les tuiles de l'atlas du kit et rendus avec LA matière des blocs
// (worldMaterials().solid) : saignées de 0,3 de large, encoches de levier, dalles de la piste, éclats,
// bac de sable de la maquette… tout ce qui est plus fin qu'un cube.
// La texture est ALIGNÉE SUR LE MONDE : 16 pixels par unité, les tuiles tombent sur les mêmes lignes
// entières que celles des cubes du décor (un pavé posé contre un cube prolonge son grain).

export type TuilesPave = TileName | { dessus: TileName; cote: TileName; dessous?: TileName };

export type Pave = {
  /** coin bas (x, y, z) et coin haut, en unités */
  min: V3;
  max: V3;
  tuile: TuilesPave;
  /** multiplicateur de luminosité (défaut 1 ; peut dépasser 1) */
  teinte?: number;
  /** assombrit le bas des côtés, comme l'ombrage des recoins des cubes (défaut 0,8 ; 1 = rien) */
  pied?: number;
  /** faces à ne pas construire (collées contre autre chose) : 'haut' | 'bas' | 'est' | 'ouest' | 'sud' | 'nord' */
  sans?: Cote[];
  /** décalage de la texture (pour un pavé mobile dont le grain ne doit pas dépendre de sa position) */
  ancre?: V3;
};
export type Cote = 'haut' | 'bas' | 'est' | 'ouest' | 'sud' | 'nord';

type Face = { cote: Cote; n: V3; u: V3; v: V3; kind: 'dessus' | 'cote' | 'dessous' };
// Même convention que kit/voxel.ts : u × v = normale. +X = est, +Z = sud.
const FACES: Face[] = [
  { cote: 'haut', n: [0, 1, 0], u: [0, 0, 1], v: [1, 0, 0], kind: 'dessus' },
  { cote: 'bas', n: [0, -1, 0], u: [1, 0, 0], v: [0, 0, 1], kind: 'dessous' },
  { cote: 'est', n: [1, 0, 0], u: [0, 0, -1], v: [0, 1, 0], kind: 'cote' },
  { cote: 'ouest', n: [-1, 0, 0], u: [0, 0, 1], v: [0, 1, 0], kind: 'cote' },
  { cote: 'sud', n: [0, 0, 1], u: [1, 0, 0], v: [0, 1, 0], kind: 'cote' },
  { cote: 'nord', n: [0, 0, -1], u: [-1, 0, 0], v: [0, 1, 0], kind: 'cote' },
];
const axe = (a: V3) => (a[0] !== 0 ? 0 : a[1] !== 0 ? 1 : 2);
const EPS = 1e-6;

/** Découpe [a, b] aux valeurs entières (coordonnées monde décalées de `ancre`). */
function coupes(a: number, b: number, ancre: number): number[] {
  const out = [a];
  for (let n = Math.ceil(a - ancre + EPS); n < b - ancre - EPS; n++) out.push(n + ancre);
  out.push(b);
  return out;
}

/**
 * Géométrie d'une liste de pavés, avec les attributs attendus par la matière des blocs
 * (position, normal, uv dans l'atlas, color, ciel). Une face plus longue qu'une unité est découpée
 * en cases d'une tuile.
 */
export function geometriePaves(paves: Pave[]): THREE.BufferGeometry {
  const pos: number[] = [], nor: number[] = [], uv: number[] = [], col: number[] = [], ciel: number[] = [], idx: number[] = [];
  let nv = 0;
  for (const p of paves) {
    const teinte = p.teinte ?? 1;
    const pied = p.pied ?? 0.8;
    const ancre = p.ancre ?? [0, 0, 0];
    for (const f of FACES) {
      if (p.sans?.includes(f.cote)) continue;
      const tuile = typeof p.tuile === 'string' ? p.tuile : f.kind === 'dessus' ? p.tuile.dessus : f.kind === 'dessous' ? (p.tuile.dessous ?? p.tuile.cote) : p.tuile.cote;
      const [u0, v0, u1, v1] = tileUV(tuile);
      const kn = axe(f.n), ku = axe(f.u), kv = axe(f.v);
      const plan = f.n[kn] > 0 ? p.max[kn] : p.min[kn];
      const cu = coupes(p.min[ku], p.max[ku], ancre[ku]);
      const cv = coupes(p.min[kv], p.max[kv], ancre[kv]);
      for (let i = 0; i + 1 < cu.length; i++) {
        for (let j = 0; j + 1 < cv.length; j++) {
          // rectangle [a0, a1] × [b0, b1] en coordonnées monde le long des axes de u et de v
          const a0 = cu[i], a1 = cu[i + 1], b0 = cv[j], b1 = cv[j + 1];
          if (a1 - a0 < EPS || b1 - b0 < EPS) continue;
          const ca = Math.floor(a0 - ancre[ku] + EPS) + ancre[ku];
          const cb = Math.floor(b0 - ancre[kv] + EPS) + ancre[kv];
          // 4 coins dans l'ordre o, o+u, o+u+v, o+v (u et v peuvent être négatifs)
          const ua = f.u[ku] > 0 ? [a0, a1] : [a1, a0];
          const vb = f.v[kv] > 0 ? [b0, b1] : [b1, b0];
          const coins: [number, number][] = [[ua[0], vb[0]], [ua[1], vb[0]], [ua[1], vb[1]], [ua[0], vb[1]]];
          for (const [a, b] of coins) {
            const q: V3 = [0, 0, 0];
            q[kn] = plan;
            q[ku] = a;
            q[kv] = b;
            pos.push(q[0], q[1], q[2]);
            nor.push(f.n[0], f.n[1], f.n[2]);
            const ta = a - ca, tb = b - cb;
            // côtés : le haut de la tuile en haut ; dessus : simple plaquage
            uv.push(u0 + (u1 - u0) * ta, v1 + (v0 - v1) * tb);
            const bas = f.kind === 'cote' && Math.abs(q[1] - p.min[1]) < EPS;
            const c = teinte * (f.kind === 'dessous' ? pied : bas ? pied : 1);
            col.push(c, c, c);
            ciel.push(0);
          }
          idx.push(nv, nv + 1, nv + 2, nv, nv + 2, nv + 3);
          nv += 4;
        }
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('ciel', new THREE.Float32BufferAttribute(ciel, 1));
  g.setIndex(nv > 65535 ? new THREE.Uint32BufferAttribute(idx, 1) : new THREE.Uint16BufferAttribute(idx, 1));
  g.computeBoundingSphere();
  return g;
}

/** Raccourci : un pavé donné par son coin bas et sa taille. */
export const pave = (min: V3, taille: V3, tuile: TuilesPave, extra: Partial<Pave> = {}): Pave => ({
  min,
  max: [min[0] + taille[0], min[1] + taille[1], min[2] + taille[2]],
  tuile,
  ...extra,
});
