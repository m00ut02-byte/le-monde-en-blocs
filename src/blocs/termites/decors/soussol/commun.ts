import * as THREE from 'three';
import type { V3 } from '../../../kit/camera';
import { hash2 } from '../../../kit/noise';

// Outils communs du sous-sol (vidéo 12) : lots de cubes fusionnés (décor fixe) et nuages de cubes instanciés
// (grains, galeries, boulettes). Tout est construit UNE fois au niveau du module (memo) : rien n'est refait par image.

export function memo<T>(fabrique: () => T): () => T {
  let v: T | undefined;
  return () => (v === undefined ? (v = fabrique()) : v);
}
export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const lisse = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
/** hasard déterministe à partir de coordonnées réelles */
export const h3 = (x: number, y: number, s: number) => hash2(Math.round(x * 97.3), Math.round(y * 61.7), s);

/** un cube : centre, taille, couleur, rotation (lacet, tangage) facultative, ombre de pied (1 = aucune) */
export type Cube = { p: V3; s: V3; c: string | THREE.Color; rot?: [number, number]; pied?: number };

const col = new THREE.Color();
const FACES: { n: V3; a: number; b: number }[] = [
  { n: [1, 0, 0], a: 2, b: 1 },
  { n: [-1, 0, 0], a: 2, b: 1 },
  { n: [0, 1, 0], a: 0, b: 2 },
  { n: [0, -1, 0], a: 0, b: 2 },
  { n: [0, 0, 1], a: 0, b: 1 },
  { n: [0, 0, -1], a: 0, b: 1 },
];

/** Fusionne des cubes en UNE géométrie à couleurs de sommets (ombre de contact en bas des côtés). */
export function fusionnerCubes(cubes: Cube[]): THREE.BufferGeometry {
  const n = cubes.length;
  const pos = new Float32Array(n * 72), nor = new Float32Array(n * 72), cl = new Float32Array(n * 72);
  const idx = new Uint32Array(n * 36);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), nv = new THREE.Vector3();
  let k = 0, ii = 0;
  for (const cu of cubes) {
    col.set(cu.c as THREE.ColorRepresentation);
    const pied = cu.pied ?? 0.82;
    e.set(cu.rot?.[1] ?? 0, cu.rot?.[0] ?? 0, 0, 'YXZ');
    q.setFromEuler(e);
    m.compose(new THREE.Vector3(...cu.p), q, new THREE.Vector3(1, 1, 1));
    for (const F of FACES) {
      const base = k / 3;
      for (let c = 0; c < 4; c++) {
        const su = c === 1 || c === 2 ? 1 : -1, sv = c >= 2 ? 1 : -1;
        const l: number[] = [0, 0, 0];
        l[F.a] = su * 0.5;
        l[F.b] = sv * 0.5;
        const ax = F.n.findIndex((x) => x !== 0);
        l[ax] = F.n[ax] * 0.5;
        v.set(l[0] * cu.s[0], l[1] * cu.s[1], l[2] * cu.s[2]).applyMatrix4(m);
        nv.set(...F.n).applyQuaternion(q);
        pos[k] = v.x; pos[k + 1] = v.y; pos[k + 2] = v.z;
        nor[k] = nv.x; nor[k + 1] = nv.y; nor[k + 2] = nv.z;
        // assombrir le bas des faces latérales (contact) et le dessous
        const bas = F.n[1] === -1 ? 0.55 : F.n[1] === 0 && l[1] < 0 ? pied : 1;
        cl[k] = col.r * bas; cl[k + 1] = col.g * bas; cl[k + 2] = col.b * bas;
        k += 3;
      }
      // sens direct vu de l'extérieur : (axe a × axe b) doit pointer comme la normale
      const ea = [0, 0, 0], eb = [0, 0, 0];
      ea[F.a] = 1;
      eb[F.b] = 1;
      const cr = [ea[1] * eb[2] - ea[2] * eb[1], ea[2] * eb[0] - ea[0] * eb[2], ea[0] * eb[1] - ea[1] * eb[0]];
      const direct = cr[0] * F.n[0] + cr[1] * F.n[1] + cr[2] * F.n[2] > 0;
      if (direct) idx.set([base, base + 1, base + 2, base, base + 2, base + 3], ii);
      else idx.set([base, base + 2, base + 1, base, base + 3, base + 2], ii);
      ii += 6;
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.BufferAttribute(cl, 3));
  g.setIndex(new THREE.BufferAttribute(idx, 1));
  g.computeBoundingSphere();
  return g;
}

/** matière commune des décors de terre : couleurs de sommets, très mate, peu de reflets du ciel */
export const matTerre = memo(() => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.96, metalness: 0, envMapIntensity: 0.12 }));

/** InstancedMesh de cubes fixes (positions, tailles, couleurs données une fois) */
export function nuageCubes(cubes: Cube[], mat?: THREE.Material): THREE.InstancedMesh {
  const geo = new THREE.BoxGeometry(1, 1, 1);
  const im = new THREE.InstancedMesh(geo, mat ?? matInst(), Math.max(1, cubes.length));
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  cubes.forEach((cu, i) => {
    e.set(cu.rot?.[1] ?? 0, cu.rot?.[0] ?? 0, 0, 'YXZ');
    q.setFromEuler(e);
    m.compose(new THREE.Vector3(...cu.p), q, new THREE.Vector3(...cu.s));
    im.setMatrixAt(i, m);
    im.setColorAt(i, col.set(cu.c as THREE.ColorRepresentation));
  });
  im.count = cubes.length;
  im.castShadow = true;
  im.receiveShadow = true;
  im.frustumCulled = false;
  im.instanceMatrix.needsUpdate = true;
  if (im.instanceColor) im.instanceColor.needsUpdate = true;
  return im;
}
export const matInst = memo(() => new THREE.MeshStandardMaterial({ roughness: 0.95, metalness: 0, envMapIntensity: 0.12 }));

/** palette pondérée : tire une couleur selon h ∈ [0, 1[ */
export const tire = (pal: [string, number][], h: number) => {
  let tot = 0;
  for (const [, w] of pal) tot += w;
  let x = h * tot;
  for (const [c, w] of pal) {
    if (x < w) return c;
    x -= w;
  }
  return pal[pal.length - 1][0];
};

/** polyligne : longueur cumulée et point à une abscisse donnée */
export type Polyligne = { pts: V3[]; cum: number[]; L: number };
export function polyligne(pts: V3[]): Polyligne {
  const cum = [0];
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1], pts[i][2] - pts[i - 1][2]));
  return { pts, cum, L: cum[cum.length - 1] };
}
export function pointA(pl: Polyligne, s: number): V3 {
  const d = clamp(s, 0, pl.L);
  let i = 1;
  while (i < pl.cum.length - 1 && pl.cum[i] < d) i++;
  const a = pl.pts[i - 1], b = pl.pts[i];
  const t = (d - pl.cum[i - 1]) / Math.max(1e-6, pl.cum[i] - pl.cum[i - 1]);
  return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
}
