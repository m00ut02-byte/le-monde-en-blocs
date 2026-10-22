import React, { useMemo } from 'react';
import * as THREE from 'three';
import type { V3 } from '../../../kit/camera';
import { worldMaterials } from '../../../kit/World';
import { tileUV, tuileCouleur } from '../../../kit/textures';
import { B, Grid } from '../../../kit/voxel';
import { hash2, vnoise } from '../../../kit/noise';
import { fusionnerCubes, memo, clamp, lerp, lisse, tire } from '../../../termites/decors/soussol/commun';
import type { Cube } from '../../../termites/decors/soussol/commun';

// Outils communs des gros plans de la vidéo 13 (jetée, coupe du fond marin, falaise du bassin).
// Réutilise les cubes fusionnés du sous-sol des termites (vidéo 12) et l'eau du kit. Rien n'est reconstruit par image :
// les grilles et les lots de cubes sont faits une fois au niveau du module, ce qui bouge passe par des transformations.

export { fusionnerCubes, memo, clamp, lerp, lisse, tire, hash2, vnoise };
export type { Cube };

/** matière des cubes fusionnés (couleurs de sommets) */
export const matCubes = memo(() => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, metalness: 0, envMapIntensity: 0.35 }));
/** matière mouillée (algues, moules, coque sous l'eau) : un peu brillante */
export const matMouille = memo(() => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.38, metalness: 0, envMapIntensity: 0.7 }));

/** Lot fixe de cubes fusionnés (géométrie mémorisée par l'appelant). */
export const LotCubes: React.FC<{ geo: THREE.BufferGeometry; mat?: THREE.Material; position?: V3; ombre?: boolean }> = ({ geo, mat, position = [0, 0, 0], ombre = true }) => (
  <mesh geometry={geo} material={mat ?? matCubes()} position={position} castShadow={ombre} receiveShadow />
);

// ——— Grille « peinte » : blocs du kit dont la couleur est imposée cellule par cellule ———
const BASE_NEIGE = new THREE.Color(tuileCouleur('snow'));
const _c = new THREE.Color();
/**
 * Grille de blocs du kit dont chaque cellule porte une couleur (peinture). Le bloc de base garde sa texture (grain) ;
 * la couleur est obtenue par la nuance (rapport couleur voulue / couleur moyenne de la tuile). Pour une peinture franche,
 * utiliser `B.snow` (tuile presque blanche).
 */
export class GrillePeinte {
  readonly grid: Grid;
  private readonly col: Float32Array;
  constructor(sx: number, sy: number, sz: number) {
    this.grid = new Grid(sx, sy, sz);
    this.col = new Float32Array(sx * sy * sz * 3).fill(1);
  }
  private i(x: number, y: number, z: number) {
    return x + this.grid.sx * (z + this.grid.sz * y);
  }
  /** pose un bloc et sa couleur ; `base` = couleur moyenne de la tuile du bloc (défaut : neige) */
  pose(x: number, y: number, z: number, id: number, couleur?: string, base: THREE.Color = BASE_NEIGE) {
    if (!this.grid.inside(x, y, z)) return;
    this.grid.set(x, y, z, id);
    const k = this.i(x, y, z) * 3;
    if (couleur) {
      _c.set(couleur);
      this.col[k] = _c.r / Math.max(0.02, base.r);
      this.col[k + 1] = _c.g / Math.max(0.02, base.g);
      this.col[k + 2] = _c.b / Math.max(0.02, base.b);
    } else this.col[k] = this.col[k + 1] = this.col[k + 2] = 1;
  }
  boite(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, id: number, couleur?: string | ((x: number, y: number, z: number) => string | undefined), base?: THREE.Color) {
    for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) this.pose(x, y, z, id, typeof couleur === 'function' ? couleur(x, y, z) : couleur, base);
  }
  /** fonction de nuance à passer à VoxelWorld (référence stable) */
  readonly nuance = (x: number, y: number, z: number): readonly [number, number, number] => {
    const k = this.i(x, y, z) * 3;
    return [this.col[k], this.col[k + 1], this.col[k + 2]];
  };
}
/** couleur moyenne (linéaire) de la tuile d'un bloc, pour GrillePeinte.pose(…, base) */
export const baseTuile = (nom: Parameters<typeof tuileCouleur>[0]) => new THREE.Color(tuileCouleur(nom));
export const ID = B;

// ——— Nappe d'eau du kit (plan horizontal, attribut `eau` = profondeur, distance à la rive) ———
/**
 * Plan d'eau en carreaux de `pas` m, de [x0, z0] à [x1, z1], à y = 0 (le placer par `position`). `eau(x, z)` donne
 * [profondeur, distance à la rive] en blocs du kit (la rive fait l'écume, la profondeur la couleur).
 */
export function geoNappe(x0: number, z0: number, x1: number, z1: number, pas: number, eau: (x: number, z: number) => [number, number]): THREE.BufferGeometry {
  const pos: number[] = [], nor: number[] = [], uv: number[] = [], col: number[] = [], ea: number[] = [], idx: number[] = [];
  const r = tileUV('water');
  const um = (r[0] + r[2]) / 2, vm = (r[1] + r[3]) / 2;
  const nx = Math.max(1, Math.round((x1 - x0) / pas)), nz = Math.max(1, Math.round((z1 - z0) / pas));
  for (let j = 0; j <= nz; j++)
    for (let i = 0; i <= nx; i++) {
      const x = x0 + ((x1 - x0) * i) / nx, z = z0 + ((z1 - z0) * j) / nz;
      pos.push(x, 0, z);
      nor.push(0, 1, 0);
      uv.push(um, vm);
      col.push(1, 1, 1);
      ea.push(...eau(x, z));
    }
  for (let j = 0; j < nz; j++)
    for (let i = 0; i < nx; i++) {
      const a = j * (nx + 1) + i;
      idx.push(a, a + nx + 1, a + nx + 2, a, a + nx + 2, a + 1);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('eau', new THREE.Float32BufferAttribute(ea, 2));
  g.setIndex(idx);
  g.computeBoundingSphere();
  return g;
}
export const Nappe: React.FC<{ geo: THREE.BufferGeometry; y: number }> = ({ geo, y }) => (
  <mesh geometry={geo} material={worldMaterials().water} position={[0, y, 0]} receiveShadow renderOrder={1} />
);

// ——— Cubes vivants (instanciés, recalculés à chaque image : gouttes, écume, embruns, algues) ———
export type Boite = { p: V3; s: V3 | number; c: string; r?: V3 };
const geoBoite = new THREE.BoxGeometry(1, 1, 1);
const _o = new THREE.Object3D();
const _col = new THREE.Color();
export const Boites: React.FC<{ boites: Boite[]; max?: number; rugosite?: number; emissif?: number; ombres?: boolean; opacite?: number }> = ({
  boites,
  max = 512,
  rugosite = 0.6,
  emissif = 0,
  ombres = false,
  opacite = 1,
}) => {
  const mesh = useMemo(() => {
    const mat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: rugosite, metalness: 0, envMapIntensity: 0.6, transparent: opacite < 1, opacity: opacite, depthWrite: opacite >= 1 });
    if (emissif > 0) {
      mat.emissive = new THREE.Color('#ffffff');
      mat.emissiveIntensity = emissif;
    }
    const m = new THREE.InstancedMesh(geoBoite, mat, max);
    m.frustumCulled = false;
    m.receiveShadow = true;
    return m;
  }, [max, rugosite, emissif, opacite]);
  const n = Math.min(max, boites.length);
  for (let i = 0; i < n; i++) {
    const b = boites[i];
    _o.position.set(b.p[0], b.p[1], b.p[2]);
    if (typeof b.s === 'number') _o.scale.setScalar(Math.max(1e-4, b.s));
    else _o.scale.set(Math.max(1e-4, b.s[0]), Math.max(1e-4, b.s[1]), Math.max(1e-4, b.s[2]));
    _o.rotation.set(((b.r?.[0] ?? 0) * Math.PI) / 180, ((b.r?.[1] ?? 0) * Math.PI) / 180, ((b.r?.[2] ?? 0) * Math.PI) / 180, 'YXZ');
    _o.updateMatrix();
    mesh.setMatrixAt(i, _o.matrix);
    mesh.setColorAt(i, _col.set(b.c));
  }
  mesh.count = n;
  mesh.castShadow = ombres;
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  return <primitive object={mesh} />;
};

/** hasard déterministe 0…1 */
export const h = (i: number, s = 0) => hash2(i, 7 + s * 13, 911 + s);

/** Corde entre deux points (chaînette de cubes) : `mou` = flèche au milieu (m). */
export function corde(a: V3, b: V3, mou: number, n = 22, ep = 0.05, c = '#b89a64'): Boite[] {
  const out: Boite[] = [];
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n;
    const p: V3 = [lerp(a[0], b[0], t), lerp(a[1], b[1], t) - mou * 4 * t * (1 - t), lerp(a[2], b[2], t)];
    out.push({ p, s: ep * 1.4, c: i % 2 ? c : '#a3854f' });
  }
  return out;
}
