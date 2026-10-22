import React, { useMemo } from 'react';
import * as THREE from 'three';
import type { Grid } from '../../../kit/voxel';
import { B } from '../../../kit/voxel';
import { vnoise } from '../../../kit/noise';

// Tache de soleil rasant sur la crête du barrage (plan à deux de S10, gros plan de S11).
//
// Pourquoi : la crête est faite de boue et de bâtons sombres ; vue en légère plongée elle remplissait le tiers
// bas de l'image d'une masse brun-noir. Une lumière d'appoint classique éclaire aussi les personnages (visages
// brûlés, chapeau blanc). Ici on n'éclaire QUE le sol : une nappe de petits quads posée à 4 mm au-dessus du
// dessus des blocs (et sur leurs faces côté lac), dessinée en fusion multiplicative
//     couleur finale = sol × (1 + teinte × v)
// donc le relief, la texture et les OMBRES portées des personnages restent (elles sont multipliées comme le reste),
// rien n'est aplati. v varie en bandes allongées le long de X (la direction du soleil : la lumière passe entre
// les troncs) et s'éteint en douceur aux bords de la zone : aucune limite visible.
// Aucun autre objet n'est touché (les personnages cachent la nappe par la profondeur, elle n'écrit pas de profondeur).

export type ZoneSoleil = { x0: number; x1: number; z0: number; z1: number; /** fondu des bords, en blocs */ bord: number };

const clamp01 = (t: number) => Math.min(1, Math.max(0, t));
const lisse = (t: number) => t * t * (3 - 2 * t);

/** Intensité 0 → 1 de la tache au point (x, z) du monde. */
export function tacheAt(x: number, z: number, zone: ZoneSoleil): number {
  const fx = lisse(clamp01((x - zone.x0) / zone.bord)) * lisse(clamp01((zone.x1 - x) / zone.bord));
  const fz = lisse(clamp01((z - zone.z0) / zone.bord)) * lisse(clamp01((zone.z1 - z) / zone.bord));
  // bandes de lumière : longues en X (9 blocs), fines en Z (1,2 bloc)
  const bandes = lisse(clamp01((vnoise(x / 9, z / 1.2, 97) - 0.22) / 0.5));
  return fx * fz * (0.6 + 0.4 * bandes);
}

const SOLS = new Set<number>([B.dam, B.mud, B.branches, B.log, B.dirt, B.coarse, B.gravel]);
const DECOLLE = 0.004;
/** Les faces verticales côté lac sont à l'ombre du soleil (il vient de +X, un peu de l'aval) : elles ne prennent qu'un reflet. */
const PAREMENT = 0.4;

const cache = new WeakMap<Grid, Map<string, THREE.BufferGeometry>>();
function geometrie(grid: Grid, zone: ZoneSoleil, yMin: number): THREE.BufferGeometry {
  const cle = `${zone.x0},${zone.x1},${zone.z0},${zone.z1},${zone.bord},${yMin}`;
  let parZone = cache.get(grid);
  if (!parZone) cache.set(grid, (parZone = new Map()));
  const deja = parZone.get(cle);
  if (deja) return deja;
  const pos: number[] = [], col: number[] = [], idx: number[] = [];
  const quad = (p: [number, number, number][], k = 1) => {
    const n = pos.length / 3;
    for (const [x, y, z] of p) {
      pos.push(x, y, z);
      const v = k * tacheAt(x, z, zone);
      col.push(v, v, v);
    }
    idx.push(n, n + 1, n + 2, n, n + 2, n + 3);
  };
  for (let z = Math.floor(zone.z0); z < Math.ceil(zone.z1); z++) {
    for (let x = Math.floor(zone.x0); x < Math.ceil(zone.x1); x++) {
      const t = grid.top(x, z);
      if (t < yMin || !SOLS.has(grid.get(x, t, z))) continue;
      const y = t + 1 + DECOLLE;
      // dessus du bloc
      quad([[x, y, z], [x, y, z + 1], [x + 1, y, z + 1], [x + 1, y, z]]);
      // face côté lac (+Z) quand le voisin est plus bas : la « marche » du parement amont
      const tv = Math.max(grid.top(x, z + 1), yMin - 1);
      if (tv < t) quad([[x, tv + 1, z + 1 + DECOLLE], [x + 1, tv + 1, z + 1 + DECOLLE], [x + 1, t + 1, z + 1 + DECOLLE], [x, t + 1, z + 1 + DECOLLE]], PAREMENT);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  parZone.set(cle, g);
  return g;
}

/**
 * La tache de soleil. `gain` = force (0 = rien ; 1 ≈ sol deux fois plus clair au cœur des bandes).
 * `yMin` : on ne couvre que les blocs dont le dessus est au moins à cette hauteur (pas le fond du lac).
 */
export const TacheSoleil: React.FC<{ grid: Grid; zone: ZoneSoleil; gain: number; couleur?: string; yMin?: number }> = ({ grid, zone, gain, couleur = '#ffcf8f', yMin = 0 }) => {
  const geo = useMemo(() => geometrie(grid, zone, yMin), [grid, zone, yMin]);
  const mat = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        transparent: true,
        depthWrite: false,
        fog: false,
        side: THREE.DoubleSide,
        blending: THREE.CustomBlending,
        blendEquation: THREE.AddEquation,
        blendSrc: THREE.DstColorFactor,
        blendDst: THREE.OneFactor,
        blendSrcAlpha: THREE.ZeroFactor,
        blendDstAlpha: THREE.OneFactor,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      }),
    [],
  );
  if (gain <= 0.001) return null;
  mat.color.set(couleur).multiplyScalar(gain);
  return <mesh geometry={geo} material={mat} renderOrder={4} />;
};
