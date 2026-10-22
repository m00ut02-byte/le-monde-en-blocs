import * as THREE from 'three';
import type { Grid } from '../../../kit/voxel';
import { hash2 } from '../../../kit/noise';
import type { V3 } from '../../../kit/camera';
import { atlasForet, BLOCS, TUILE, uvTuile } from './textures';

// Mailleur de la forêt : la méthode du bush de la vidéo 4 (wombat/decors/bush/mailleur.ts : faces visibles, ombrage
// des recoins par sommet, cellules de taille libre, `texels` pixels de texture par cellule), recopiée ici pour l'atlas
// du Crétacé, avec deux ajouts : un attribut `souple` par sommet (ce qui ondule au vent : frondes, palmes, rameaux)
// et un filtre d'identifiants (pour sortir la boue luisante dans sa propre matière).

export type Teinte = (x: number, y: number, z: number, id: number, face: number) => number | readonly [number, number, number];

export type OptionsMaillage = {
  cellule: number;
  texels: 1 | 2 | 4 | 8 | 16;
  origine?: V3;
  teinte?: Teinte;
  /** souplesse au vent par cellule (0 = rigide ; ≈ 1 = bout de fronde) */
  souple?: (x: number, y: number, z: number, id: number) => number;
  /** ne mailler que ces identifiants */
  ids?: readonly number[];
  dessous?: boolean;
  graine?: number;
};

type Face = { n: V3; u: V3; v: V3; o: V3; genre: 0 | 1 | 2 };
const FACES: Face[] = [
  { n: [0, 1, 0], u: [0, 0, 1], v: [1, 0, 0], o: [0, 1, 0], genre: 0 },
  { n: [0, -1, 0], u: [1, 0, 0], v: [0, 0, 1], o: [0, 0, 0], genre: 1 },
  { n: [1, 0, 0], u: [0, 0, -1], v: [0, 1, 0], o: [1, 0, 1], genre: 2 },
  { n: [-1, 0, 0], u: [0, 0, 1], v: [0, 1, 0], o: [0, 0, 0], genre: 2 },
  { n: [0, 0, 1], u: [1, 0, 0], v: [0, 1, 0], o: [0, 0, 1], genre: 2 },
  { n: [0, 0, -1], u: [-1, 0, 0], v: [0, 1, 0], o: [1, 0, 0], genre: 2 },
];
const COINS: [number, number][] = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
const OMBRE = [0.42, 0.64, 0.83, 1.0];
const mod = (a: number, n: number) => ((a % n) + n) % n;

export function mailler(g: Grid, o: OptionsMaillage): THREE.BufferGeometry {
  const pos: number[] = [], nor: number[] = [], uv: number[] = [], col: number[] = [], sou: number[] = [], idx: number[] = [];
  let nv = 0;
  const c = o.cellule, [ox, oy, oz] = o.origine ?? [0, 0, 0];
  const n = TUILE / o.texels;
  const graine = o.graine ?? 0;
  const plein = (x: number, y: number, z: number) => g.get(x, y, z) !== 0;
  const uvs = new Map<string, [number, number, number, number]>();
  const garde = o.ids ? new Set(o.ids) : null;
  for (let y = 0; y < g.sy; y++)
    for (let z = 0; z < g.sz; z++)
      for (let x = 0; x < g.sx; x++) {
        const id = g.d[x + g.sx * (z + g.sz * y)];
        if (!id) continue;
        if (garde && !garde.has(id)) continue;
        const def = BLOCS[id];
        if (!def) continue;
        const s = o.souple ? o.souple(x, y, z, id) : 0;
        for (let fi = 0; fi < 6; fi++) {
          const f = FACES[fi];
          if (fi === 1 && y === 0 && !o.dessous) continue;
          const nx = x + f.n[0], ny = y + f.n[1], nz = z + f.n[2];
          if (plein(nx, ny, nz)) continue;
          const liste = f.genre === 0 ? def.haut : f.genre === 1 ? def.bas : def.cote;
          const a = x * f.u[0] + y * f.u[1] + z * f.u[2], b = x * f.v[0] + y * f.v[1] + z * f.v[2];
          const w = x * f.n[0] + y * f.n[1] + z * f.n[2];
          const ta = Math.floor(a / n), tb = Math.floor(b / n);
          const nom = liste.length > 1 ? liste[Math.floor(hash2(ta * 7 + tb * 131 + graine, Math.floor(w / n) * 11 - tb * 3 + fi, 501) * liste.length)] : liste[0];
          let r = uvs.get(nom);
          if (!r) uvs.set(nom, (r = uvTuile(nom)));
          const du = r[2] - r[0], dv = r[3] - r[1];
          const ia = mod(a, n), ib = mod(b, n);
          let rot = 0, miroir = false;
          if (n === 1) {
            const hh = hash2(x * 3 + y * 17 + graine, z * 5 + y * 29, 777 + (f.genre === 2 ? fi : 0));
            if (f.genre === 2) miroir = hh > 0.5;
            else rot = Math.floor(hh * 4);
          }
          const t = o.teinte ? o.teinte(x, y, z, id, fi) : 1;
          const tr = typeof t === 'number' ? t : t[0], tv = typeof t === 'number' ? t : t[1], tb2 = typeof t === 'number' ? t : t[2];
          const base = nv;
          const ao: number[] = [];
          for (let k = 0; k < 4; k++) {
            const [su, sv] = COINS[k];
            const cu = su > 0 ? 1 : 0, cv = sv > 0 ? 1 : 0;
            pos.push(ox + (x + f.o[0] + f.u[0] * cu + f.v[0] * cv) * c, oy + (y + f.o[1] + f.u[1] * cu + f.v[1] * cv) * c, oz + (z + f.o[2] + f.u[2] * cu + f.v[2] * cv) * c);
            nor.push(f.n[0], f.n[1], f.n[2]);
            const s1 = plein(nx + f.u[0] * su, ny + f.u[1] * su, nz + f.u[2] * su) ? 1 : 0;
            const s2 = plein(nx + f.v[0] * sv, ny + f.v[1] * sv, nz + f.v[2] * sv) ? 1 : 0;
            const cr = plein(nx + f.u[0] * su + f.v[0] * sv, ny + f.u[1] * su + f.v[1] * sv, nz + f.u[2] * su + f.v[2] * sv) ? 1 : 0;
            const occ = s1 && s2 ? 0 : 3 - (s1 + s2 + cr);
            ao.push(occ);
            let qa = cu, qb = cv;
            if (miroir) qa = 1 - qa;
            for (let q = 0; q < rot; q++) [qa, qb] = [qb, 1 - qa];
            uv.push(r[0] + (du * (ia + qa)) / n, r[3] - (dv * (ib + qb)) / n);
            const l = OMBRE[occ];
            col.push(l * tr, l * tv, l * tb2);
            sou.push(s);
          }
          if (ao[0] + ao[2] > ao[1] + ao[3]) idx.push(base, base + 1, base + 3, base + 1, base + 2, base + 3);
          else idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
          nv += 4;
        }
      }
  return versGeometrie(pos, nor, uv, col, sou, idx);
}

function versGeometrie(pos: ArrayLike<number>, nor: ArrayLike<number>, uv: ArrayLike<number>, col: ArrayLike<number>, sou: ArrayLike<number>, idx: ArrayLike<number>): THREE.BufferGeometry {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.setAttribute('souple', new THREE.Float32BufferAttribute(sou, 1));
  geo.setIndex(pos.length / 3 > 65535 ? new THREE.Uint32BufferAttribute(idx, 1) : new THREE.Uint16BufferAttribute(idx, 1));
  geo.computeBoundingSphere();
  return geo;
}

export type Pose = {
  geo: THREE.BufferGeometry;
  at: V3;
  /** lacet en radians (rotation libre autour de Y) */
  lacet?: number;
  ech?: number;
  /** échelle verticale en plus (défaut 1) */
  echY?: number;
  lum?: number;
};

/** Fond plusieurs géométries du mailleur en une seule (un seul appel de dessin). */
export function fusionner(poses: Pose[]): THREE.BufferGeometry {
  let nvTot = 0, niTot = 0;
  for (const p of poses) {
    nvTot += p.geo.getAttribute('position').count;
    niTot += p.geo.getIndex()!.count;
  }
  const pos = new Float32Array(nvTot * 3), nor = new Float32Array(nvTot * 3), uv = new Float32Array(nvTot * 2), col = new Float32Array(nvTot * 3), sou = new Float32Array(nvTot);
  const idx = new Uint32Array(niTot);
  let v0 = 0, i0 = 0;
  for (const p of poses) {
    const P = p.geo.getAttribute('position').array, N = p.geo.getAttribute('normal').array, U = p.geo.getAttribute('uv').array, C = p.geo.getAttribute('color').array;
    const S = p.geo.getAttribute('souple')?.array;
    const I = p.geo.getIndex()!.array;
    const nvp = P.length / 3;
    const e = p.ech ?? 1, ey = e * (p.echY ?? 1), lum = p.lum ?? 1;
    const cs = Math.cos(p.lacet ?? 0), sn = Math.sin(p.lacet ?? 0);
    for (let k = 0; k < nvp; k++) {
      const x = P[k * 3], y = P[k * 3 + 1], z = P[k * 3 + 2];
      pos[(v0 + k) * 3] = p.at[0] + (x * cs + z * sn) * e;
      pos[(v0 + k) * 3 + 1] = p.at[1] + y * ey;
      pos[(v0 + k) * 3 + 2] = p.at[2] + (-x * sn + z * cs) * e;
      const a = N[k * 3], b = N[k * 3 + 2];
      nor[(v0 + k) * 3] = a * cs + b * sn;
      nor[(v0 + k) * 3 + 1] = N[k * 3 + 1];
      nor[(v0 + k) * 3 + 2] = -a * sn + b * cs;
      uv[(v0 + k) * 2] = U[k * 2];
      uv[(v0 + k) * 2 + 1] = U[k * 2 + 1];
      col[(v0 + k) * 3] = C[k * 3] * lum;
      col[(v0 + k) * 3 + 1] = C[k * 3 + 1] * lum;
      col[(v0 + k) * 3 + 2] = C[k * 3 + 2] * lum;
      sou[v0 + k] = S ? S[k] * e : 0;
    }
    for (let k = 0; k < I.length; k++) idx[i0 + k] = I[k] + v0;
    v0 += nvp;
    i0 += I.length;
  }
  return versGeometrie(pos, nor, uv, col, sou, idx);
}

// ——— Matières ———
/** temps (secondes) partagé par les matières qui ondulent : mis à jour par chaque composant de la forêt */
export const TEMPS_VENT = { value: 0 };
/** force du vent (1 = brise moite ordinaire) */
export const FORCE_VENT = { value: 1 };

function brancherVent(mat: THREE.MeshStandardMaterial, cle: string) {
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uVentT = TEMPS_VENT;
    shader.uniforms.uVentF = FORCE_VENT;
    shader.vertexShader = shader.vertexShader
      .replace('void main() {', 'attribute float souple;\nuniform float uVentT;\nuniform float uVentF;\nvoid main() {')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
  {
    vec4 wq = modelMatrix * vec4(transformed, 1.0);
    float ph = wq.x * 0.31 + wq.z * 0.23;
    float s = souple * uVentF;
    transformed.x += s * (sin(uVentT * 1.7 + ph) * 0.045 + sin(uVentT * 3.3 + ph * 2.1) * 0.015);
    transformed.z += s * cos(uVentT * 1.3 + ph * 1.2) * 0.035;
    transformed.y += s * sin(uVentT * 2.1 + ph * 0.7) * 0.02;
  }`,
      );
  };
  mat.customProgramCacheKey = () => cle;
}

let matiere: THREE.MeshStandardMaterial | null = null;
/** Matière partagée des blocs de la forêt (atlas, couleur par sommet, ondulation au vent). */
export function matiereForet(): THREE.MeshStandardMaterial {
  if (!matiere) {
    matiere = new THREE.MeshStandardMaterial({ map: atlasForet(), vertexColors: true, roughness: 0.92, metalness: 0, envMapIntensity: 0.3 });
    brancherVent(matiere, 'foret-vent-v1');
  }
  return matiere;
}

let matBoue: THREE.MeshStandardMaterial | null = null;
/** Boue de la berge : même atlas, luisante. */
export function matiereBoue(): THREE.MeshStandardMaterial {
  matBoue ??= new THREE.MeshStandardMaterial({ map: atlasForet(), vertexColors: true, roughness: 0.66, metalness: 0, envMapIntensity: 0.2 });
  return matBoue;
}

let matCubesVent: THREE.MeshStandardMaterial | null = null;
/** Cubes à couleur par sommet (prêles, mousses en coussins, lointains), qui ondulent si `souple` est fourni. */
export function matiereCubesForet(): THREE.MeshStandardMaterial {
  if (!matCubesVent) {
    matCubesVent = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0, envMapIntensity: 0.25 });
    brancherVent(matCubesVent, 'foret-cubes-vent-v1');
  }
  return matCubesVent;
}
