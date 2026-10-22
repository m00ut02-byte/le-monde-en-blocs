import React, { useMemo } from 'react';
import { useCurrentFrame } from 'remotion';
import { Look } from '../../kit/Stage';
import { VoxelWorld } from '../../kit/World';
import { B, Grid } from '../../kit/voxel';
import { ETE, soleil } from '../../kit/saisons';
import { fbm, hash2 } from '../../kit/noise';
import { Boite, boites, Couronne, matiereBoites, matiereNue, Trou } from './commun';

// LA PRAIRIE (S01, S05) : plein jour d'été, herbe, fleurs, quelques arbres, collines douces tout autour, nuages en
// blocs ; au centre LE TROU carré 3 × 3 tout noir, sa margelle grise et un tas de déblais au sud-ouest.
// Monde : origine = centre du trou, sol à y = 0 dans un rayon de 15, +X = est, +Z = sud.

/** Été ensoleillé, ciel bleu franc ; soleil au nord-est (il éclaire le visage d'un personnage tourné vers le nord). */
export const LOOK_PRAIRIE: Look = {
  ...ETE,
  sunDir: soleil(138, 46),
  horizon: '#bfe4fb',
  zenith: '#2a7ce6',
  fog: '#cfe8f6',
  fogNear: 70,
  fogFar: 620,
  saturation: 0.24,
  bloom: 0.28,
};

const N = 121, C = 60, Y0 = 4, SY = 30;
const lisse = (a: number, b: number, x: number) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
/** pieds des arbres (x, z, hauteur du tronc) : aucun à moins de 8 du trou, ni sur les axes des caméras */
const ARBRES: [number, number, number][] = [
  [-9, 11, 5], [9, 13, 4], [-15, 3, 5], [13, 6, 4], [1, 20, 6], [-20, 16, 5], [19, 19, 5],
  [-11, -13, 5], [12, -15, 4], [-21, -6, 5], [22, -5, 5], [-3, -24, 6], [-25, 24, 5], [27, -20, 6],
];
/** centre du tas de déblais */
export const DEBLAIS = [-4.5, 0, 3.5] as [number, number, number];

let grille: Grid | null = null;
function prairie(): Grid {
  if (grille) return grille;
  const g = new Grid(N, SY, N);
  for (let z = 0; z < N; z++)
    for (let x = 0; x < N; x++) {
      const dx = x - C, dz = z - C, r = Math.hypot(dx, dz);
      if (Math.abs(dx) <= 1 && Math.abs(dz) <= 1) continue; // le trou
      const h = Math.round(lisse(16, 56, r) * (1 + 6.5 * fbm(x / 30, z / 30, 7, 3)));
      const top = Y0 - 1 + h;
      g.fill(x, 0, z, x, top - 3, z, B.stone);
      g.fill(x, Math.max(0, top - 2), z, x, top - 1, z, B.dirt);
      g.set(x, top, z, B.grass);
    }
  ARBRES.forEach(([ax, az, h], i) => {
    const x = C + ax, z = C + az, y0 = g.top(x, z) + 1;
    g.fill(x, y0, z, x, y0 + h - 1, z, i % 3 === 1 ? B.birch : B.log);
    for (let dy = -2; dy <= 1; dy++) {
      const ray = dy < 0 ? 2 : 1;
      for (let dz = -ray; dz <= ray; dz++)
        for (let dx = -ray; dx <= ray; dx++) {
          if (Math.abs(dx) === ray && Math.abs(dz) === ray && hash2(x + dx, z + dz, dy + 9) < 0.6) continue;
          if (dx === 0 && dz === 0 && dy < 0) continue;
          g.set(x + dx, y0 + h + dy, z + dz, B.aspen);
        }
    }
  });
  // tas de déblais : terre, gravier et pierre sortis du trou
  const tx = C + Math.round(DEBLAIS[0]), tz = C + Math.round(DEBLAIS[2]);
  for (let dz = -1; dz <= 1; dz++)
    for (let dx = -1; dx <= 1; dx++) {
      const coin = Math.abs(dx) + Math.abs(dz) === 2;
      if (coin && hash2(dx, dz, 3) < 0.5) continue;
      g.set(tx + dx, Y0, tz + dz, hash2(dx, dz, 4) < 0.35 ? B.coarse : B.dirt);
    }
  g.set(tx, Y0 + 1, tz, B.dirt);
  g.set(tx - 1, Y0 + 1, tz, B.stone);
  g.set(tx + 2, Y0, tz + 1, B.stone);
  g.set(tx - 1, Y0, tz - 2, B.coarse);
  grille = g;
  return g;
}

const FLEURS = ['#ffffff', '#ffd83a', '#ff5d7a', '#b06cf0', '#ff9a3c', '#ffffff', '#ffd83a'];
function semis(): Boite[] {
  const g = prairie();
  const l: Boite[] = [];
  for (let i = 0; i < 620; i++) {
    const a = hash2(i, 1, 11) * Math.PI * 2, r = 2.6 + 30 * Math.pow(hash2(i, 2, 11), 0.8);
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (Math.abs(x) < 2.3 && Math.abs(z) < 2.3) continue;
    const cx = Math.round(x) + C, cz = Math.round(z) + C;
    const top = g.top(cx, cz);
    if (g.get(cx, top, cz) !== B.grass) continue;
    const y = top + 1 - Y0;
    if (i % 5 < 2) {
      // fleur : tige et cœur
      const h = 0.16 + 0.16 * hash2(i, 3, 11), t = 0.09 + 0.04 * hash2(i, 5, 11);
      l.push({ a: [x - 0.03, y, z - 0.03], b: [x + 0.03, y + h, z + 0.03], c: '#3f9a35' });
      l.push({ a: [x - t, y + h, z - t], b: [x + t, y + h + 2 * t * 0.8, z + t], c: FLEURS[i % FLEURS.length], lum: 1.12 });
    } else {
      // touffe d'herbe
      const h = 0.12 + 0.24 * hash2(i, 4, 11);
      l.push({ a: [x - 0.06, y, z - 0.06], b: [x + 0.06, y + h, z + 0.06], c: hash2(i, 6, 11) < 0.5 ? '#58b23c' : '#7ccf4c' });
    }
  }
  return l;
}

function nuagesBlocs(): Boite[] {
  const l: Boite[] = [];
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2 + hash2(i, 0, 21) * 0.3, r = 210 + 150 * hash2(i, 1, 21);
    const x = Math.cos(a) * r, z = Math.sin(a) * r, y = 70 + 90 * hash2(i, 2, 21);
    const L = 26 + 26 * hash2(i, 3, 21);
    l.push({ a: [x - L, y, z - L * 0.6], b: [x + L, y + 9, z + L * 0.6], c: '#f6f9ff' });
    l.push({ a: [x - L * 0.55, y + 9, z - L * 0.4], b: [x + L * 0.35, y + 17, z + L * 0.4], c: '#ffffff' });
    l.push({ a: [x + L * 0.3, y - 5, z - L * 0.3], b: [x + L * 1.3, y + 4, z + L * 0.5], c: '#eef3fc' });
  }
  return l;
}

export type PropsPrairie = {
  /** image (dérive des nuages) ; défaut : image courante */
  f?: number;
  /** nuages en blocs (défaut true) */
  nuages?: boolean;
  /** fleurs et touffes d'herbe (défaut true) */
  semis?: boolean;
};

export const Prairie: React.FC<PropsPrairie> = ({ f, nuages = true, semis: avecSemis = true }) => {
  const courant = useCurrentFrame();
  const t = f ?? courant;
  const g = prairie();
  const geoSemis = useMemo(() => boites(semis()), []);
  const geoNuages = useMemo(() => boites(nuagesBlocs()), []);
  return (
    <group>
      <VoxelWorld grid={g} position={[-C - 0.5, -Y0, -C - 0.5]} />
      {/* sol lointain, sous le niveau de la grille */}
      <Couronne demi={C + 0.4} y={-0.6} couleur="#63a83c" />
      <Trou pierre="gris" />
      {avecSemis ? <mesh geometry={geoSemis} material={matiereBoites()} castShadow receiveShadow /> : null}
      {nuages ? <mesh geometry={geoNuages} material={matiereNue()} rotation={[0, t * 0.00035, 0]} /> : null}
    </group>
  );
};
