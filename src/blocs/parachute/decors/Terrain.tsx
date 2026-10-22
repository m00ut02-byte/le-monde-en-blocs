import React from 'react';
import * as THREE from 'three';
import { Look } from '../../kit/Stage';
import { ETE, soleil } from '../../kit/saisons';
import { VoxelWorld } from '../../kit/World';
import { B, Grid } from '../../kit/voxel';
import { fbm, hash2, vnoise } from '../../kit/noise';
import { Joint } from '../../kit/rig';
import type { Cam, V3 } from '../../kit/camera';
import { Boite, Boites, caisse, clamp, construireBoites, cube, fut, lisse, memo } from './interieurs/outils';

// LE TERRAIN D'AVIATION (S08, S09), été 1948 : une prairie d'herbe rase, la croix blanche du point de chute, une manche
// à air qui flotte, un hangar de planches rouge et une clôture au fond, la forêt, puis les montagnes de l'Idaho dans la
// brume bleue, et des nuages en blocs à plusieurs profondeurs.
// Contenu de scène, à poser dans un <Stage look={LOOK_TERRAIN}> :
//   <Stage cam={REPERES_TERRAIN.cameras.s08Large} look={LOOK_TERRAIN} {...REPERES_TERRAIN.ombres(cam)}>
//     <TerrainAviation f={f} />
//     <CaisseParachute position={REPERES_TERRAIN.chute} … />
//   </Stage>
// Repère : le POINT DE CHUTE est à l'origine, l'herbe est à y = 0 partout sur le terrain (plat). La caméra est au sud
// (+Z) et regarde vers le nord (−Z) : hangar, clôture, forêt et montagnes sont au fond. Un personnage à lacet 0 regarde
// +Z, donc la caméra.

/**
 * Look du terrain : après-midi d'été, soleil de trois quarts à gauche (une face au soleil, une face à l'ombre, des
 * ombres portées qui partent vers la droite), ciel bleu franc, lointains bleutés.
 */
export const LOOK_TERRAIN: Look = {
  ...ETE,
  sunDir: soleil(-62, 34),
  sunColor: '#fff0d4',
  sunIntensity: 3.1,
  skyLight: '#a8cdfc',
  groundLight: '#5c6a3a',
  hemiIntensity: 0.58,
  horizon: '#cfe6f6',
  zenith: '#3d83dc',
  fog: '#c9dff0',
  fogNear: 55,
  fogFar: 760,
  exposure: 0.9,
  bloom: 0.32,
  vignette: 0.38,
  saturation: 0.16,
  contrast: 0.1,
};

// ——— terrain proche (cubes de 1) ———
const SX = 180, SY = 46, SZ = 170;
/** origine de la grille dans le monde (le dessus de l'herbe du terrain est à y = 0) */
const OX = -90, OZ = -128, H0 = 5;
const OY = -(H0 + 1);

const hauteur = (x: number, z: number) => {
  // x, z en coordonnées MONDE ; le terrain est plat jusqu'à la clôture, puis les collines boisées montent
  const u = lisse(-58, -126, z);
  const bosse = fbm(x / 26 + 3, z / 26, 201, 3);
  return H0 + Math.round(u * (1 + bosse * 8) + lisse(-50, -66, z) * vnoise(x / 9, z / 9, 202) * 1.4);
};

function sapin(g: Grid, x: number, y: number, z: number, h: number) {
  for (let k = 0; k < h; k++) g.set(x, y + k, z, B.log);
  // étages de branches : larges en bas, pointe en haut
  for (let k = 2; k <= h + 1; k++) {
    const r = k > h ? 0 : k === h ? 1 : (h - k) % 2 === 0 ? 2 : 1;
    for (let dx = -r; dx <= r; dx++)
      for (let dz = -r; dz <= r; dz++) {
        if (Math.abs(dx) + Math.abs(dz) > r + (r > 1 ? 1 : 0)) continue;
        if (dx === 0 && dz === 0 && k < h) continue;
        g.set(x + dx, y + k, z + dz, B.spruce);
      }
  }
  g.set(x, y + h + 1, z, B.spruce);
}

const grilleTerrain = memo(() => {
  const g = new Grid(SX, SY, SZ);
  for (let iz = 0; iz < SZ; iz++)
    for (let ix = 0; ix < SX; ix++) {
      const x = ix + OX, z = iz + OZ;
      const h = hauteur(x, z);
      for (let y = 0; y < h; y++) g.set(ix, y, iz, y < h - 3 ? B.stone : B.dirt);
      // herbe partout ; deux ornières de terre le long de la piste (elle file vers l'est, derrière le point de chute),
      // des plaques usées, un chemin vers le hangar
      let id: number = B.grass;
      const piste = z >= -19 && z <= -11;
      if (piste && (z === -17 || z === -13) && hash2(ix, iz, 203) > 0.25) id = B.dirt;
      else if (piste && vnoise(x / 6, z / 3, 204) > 0.74) id = B.coarse;
      else if (Math.abs(x - 13) < 2 && z < -19 && z > -31 && hash2(ix, iz, 205) > 0.3) id = B.dirt;
      else if (z > -44 && vnoise(x / 5 + 7, z / 5, 206) > 0.83 && hash2(ix, iz, 207) > 0.4) id = B.coarse;
      else if (z < -70 && h > H0 + 10 && vnoise(x / 4, z / 4, 208) > 0.6) id = B.stone;
      g.set(ix, h, iz, id);
    }
  // forêt : lisière derrière la clôture, puis collines couvertes de sapins
  for (let iz = 4; iz < SZ - 4; iz += 2)
    for (let ix = 4; ix < SX - 4; ix += 2) {
      const x = ix + OX, z = iz + OZ;
      if (z > -56) continue;
      const dens = lisse(-56, -72, z) * 0.34 * (0.5 + vnoise(x / 14, z / 14, 213));
      if (hash2(ix, iz, 209) > dens) continue;
      const jx = ix + Math.floor(hash2(ix, iz, 210) * 2), jz = iz + Math.floor(hash2(ix, iz, 211) * 2);
      const top = g.top(jx, jz);
      if (g.get(jx, top, jz) !== B.grass) continue;
      sapin(g, jx, top + 1, jz, 4 + Math.floor(hash2(ix, iz, 212) * 4));
    }
  return g;
});

/** Teinte du terrain : bandes de tonte (larges de 6, dans le sens de la piste), grandes plages plus sèches. */
const teinteTerrain = (x: number, y: number, z: number, id: number): number => {
  const wz = z + OZ;
  if (id === B.grass) {
    const tonte = wz > -46 ? (Math.floor((wz + 200) / 6) % 2 ? 0.045 : -0.045) : 0;
    return 0.86 + tonte + 0.16 * vnoise(x / 11, z / 11, 221) + 0.08 * vnoise(x / 37, z / 37, 222);
  }
  if (id === B.spruce) return 0.72 + 0.3 * vnoise(x / 5, z / 5, 223);
  return 0.9 + 0.14 * vnoise(x / 7, z / 7, 3);
};

// ——— montagnes lointaines (cubes de 3) ———
const MX = 150, MY = 34, MZ = 44, ECH_M = 3;
const grilleMontagnes = memo(() => {
  const g = new Grid(MX, MY, MZ);
  for (let iz = 0; iz < MZ; iz++)
    for (let ix = 0; ix < MX; ix++) {
      // chaîne : crêtes plus hautes au fond, cols, deux grands sommets
      const fond = 1 - iz / MZ;
      const crete = fbm(ix / 17, iz / 13, 231, 4);
      const pic = Math.max(0, 1 - Math.abs(ix - 58) / 18) * 13 + Math.max(0, 1 - Math.abs(ix - 96) / 14) * 9 + Math.max(0, 1 - Math.abs(ix - 30) / 12) * 7 + Math.max(0, 1 - Math.abs(ix - 76) / 7) * 5;
      const bord = Math.min(1, iz / 6) * Math.min(1, (MZ - 1 - iz) / 3);
      const h = Math.max(1, Math.round((4 + crete * 9 + pic * (0.45 + 0.6 * crete)) * (0.5 + 0.5 * fond) * bord));
      for (let y = 0; y < Math.min(MY, h); y++) {
        const haut = y === h - 1;
        let id: number = B.stone;
        if (y < 5 + crete * 3) id = haut ? B.spruce : B.dirt;
        else if (haut && h >= 18 && hash2(ix, iz, 232) > 0.45) id = B.snow;
        else if (haut && vnoise(ix / 3, iz / 3, 233) > 0.6) id = B.gravel;
        g.set(ix, y, iz, id);
      }
    }
  return g;
});
const teinteMontagnes = (x: number, y: number, z: number, id: number): number => (id === B.stone || id === B.gravel ? 0.88 + 0.16 * vnoise(x / 6, y / 3 + z / 7, 241) + y * 0.012 : id === B.spruce ? 0.8 + 0.2 * vnoise(x / 3, z / 3, 242) : 1);

// ——— constructions : hangar rouge, clôture, mât de la manche à air, balises, croix du point de chute ———
const HANGAR = { x: 13, z: -40, l: 13, p: 9, h: 4.6, faite: 7.2 };
const MAT: V3 = [-6.2, 0, -8.5];
const H_MAT = 5.4;
const Z_CLOTURE = -46;

const lotConstructions = memo(() => {
  const L: Boite[] = [];
  const { x, z, l, p, h, faite } = HANGAR;
  const ROUGES = ['#8f3d2c', '#853727', '#9a4632', '#7c3324'];
  // façade (vers la caméra) et pignons en planches verticales, soubassement de pierre
  for (let k = 0; k < l * 2; k++) {
    const px = x - l / 2 + k * 0.5 + 0.25;
    const dansPorte = Math.abs(px - x) < 2.6;
    const c = ROUGES[Math.floor(hash2(k, 1, 251) * ROUGES.length)];
    if (dansPorte) L.push({ at: [px, (3.5 + h) / 2, z + p / 2], size: [0.48, h - 3.5, 0.12], c, fil: 1, ecart: 0.12 });
    else L.push({ at: [px, h / 2, z + p / 2], size: [0.48, h, 0.12], c, fil: 1, ecart: 0.12, pied: 0.7 });
  }
  for (const sx of [-1, 1])
    for (let k = 0; k < p * 2; k++) {
      const pz = z - p / 2 + k * 0.5 + 0.25;
      L.push({ at: [x + (sx * l) / 2, h / 2, pz], size: [0.12, h, 0.48], c: ROUGES[Math.floor(hash2(k, sx + 3, 252) * ROUGES.length)], fil: 1, ecart: 0.12, pied: 0.7 });
    }
  L.push({ at: [x, h / 2, z - p / 2], size: [l, h, 0.12], c: '#6f2e21', fil: 0 });
  // intérieur sombre derrière la porte entrouverte, battants coulissants blancs, encadrements blancs
  L.push({ at: [x, 1.75, z + p / 2 - 0.5], size: [5.2, 3.5, 0.1], c: '#1d1712', grain: 'uni', ecart: 0 });
  for (const [bx, bl] of [[x - 2.3, 2.3], [x + 2.6, 1.9]] as const) {
    L.push({ at: [bx, 1.75, z + p / 2 + 0.1], size: [bl, 3.5, 0.1], c: '#e6dcc6', fil: 1, ecart: 0.04 });
    L.push({ at: [bx, 1.75, z + p / 2 + 0.17], size: [bl * 1.3, 0.16, 0.05], c: '#b9ad94', fil: 0, rot: [0, 0, 52] });
  }
  L.push({ at: [x, 3.6, z + p / 2 + 0.12], size: [7.2, 0.2, 0.14], c: '#e6dcc6', fil: 0 });
  for (const sx of [-1, 1]) L.push({ at: [x + sx * (l / 2 - 0.1), h / 2, z + p / 2 + 0.08], size: [0.24, h, 0.14], c: '#e6dcc6', fil: 1 });
  // fenêtres à croisillons de part et d'autre
  for (const fx of [x - 4.8, x + 4.9]) {
    L.push({ at: [fx, 2.4, z + p / 2 + 0.09], size: [1.3, 1.3, 0.06], c: '#27323c', grain: 'uni', ecart: 0 });
    L.push({ at: [fx, 2.4, z + p / 2 + 0.13], size: [1.5, 0.1, 0.06], c: '#e6dcc6', fil: 0 });
    L.push({ at: [fx, 2.4, z + p / 2 + 0.13], size: [0.1, 1.5, 0.06], c: '#e6dcc6', fil: 1 });
    for (const dy of [-0.72, 0.72]) L.push({ at: [fx, 2.4 + dy, z + p / 2 + 0.13], size: [1.56, 0.12, 0.08], c: '#e6dcc6', fil: 0 });
    for (const dx of [-0.72, 0.72]) L.push({ at: [fx + dx, 2.4, z + p / 2 + 0.13], size: [0.12, 1.56, 0.08], c: '#e6dcc6', fil: 1 });
  }
  // pignon de façade (triangle en gradins) et toit de tôle à deux pans
  for (let k = 0; k < 7; k++) {
    const y = h + ((faite - h) * (k + 0.5)) / 7, w = l * (1 - (k + 0.5) / 7);
    L.push({ at: [x, y, z + p / 2 - 0.02], size: [w, (faite - h) / 7 + 0.02, 0.12], c: ROUGES[k % ROUGES.length], fil: 0, ecart: 0.1 });
    L.push({ at: [x, y, z - p / 2 + 0.02], size: [w, (faite - h) / 7 + 0.02, 0.12], c: '#6f2e21', fil: 0 });
  }
  const pente = (Math.atan2(faite - h, l / 2) * 180) / Math.PI, rampant = Math.hypot(l / 2, faite - h) + 0.7;
  for (const sx of [-1, 1]) {
    L.push({ at: [x + (sx * l) / 4, (h + faite) / 2 + 0.22, z], size: [rampant, 0.14, p + 1.2], c: sx < 0 ? '#9aa3a6' : '#7d868a', grain: 'uni', rot: [0, 0, -sx * pente], ecart: 0 });
    // nervures de la tôle
    for (let k = 0; k < 9; k++) L.push({ at: [x + (sx * l) / 4, (h + faite) / 2 + 0.3, z - p / 2 - 0.3 + k * 1.2], size: [rampant, 0.06, 0.09], c: '#6d7579', grain: 'uni', rot: [0, 0, -sx * pente], pivot: [x + (sx * l) / 4, (h + faite) / 2 + 0.22, z] });
  }
  // bidons et caisses devant le hangar
  fut(L, [x - 7.6, 0, z + p / 2 + 0.9], '#59603a', 1);
  fut(L, [x - 8.5, 0, z + p / 2 + 1.5], '#7a3f2a', 2);
  caisse(L, [x + 8, 0, z + p / 2 + 1.2], 1.6, 1.1, 1.3, 1);
  caisse(L, [x + 8.2, 1.1, z + p / 2 + 1.1], 1.1, 0.8, 1.0, 2);

  // ——— clôture : poteaux tous les 3, deux lisses, sur toute la largeur (ouverte devant le hangar) ———
  for (let cx = -84; cx <= 84; cx += 3) {
    const ouvert = cx > 2 && cx < 24;
    if (!ouvert || cx === 3 || cx === 24) L.push({ at: [cx, 0.7, Z_CLOTURE + 0.2 * hash2(cx, 1, 253)], size: [0.22, 1.4 + 0.2 * hash2(cx, 2, 253), 0.22], c: '#8a7558', fil: 1, pied: 0.7 });
    if (!ouvert && cx < 84 && !(cx + 3 > 2 && cx + 3 < 24))
      for (const y of [0.55, 1.1]) L.push({ at: [cx + 1.5, y + 0.06 * (hash2(cx, y * 10, 254) - 0.5), Z_CLOTURE + 0.1], size: [3.1, 0.14, 0.09], c: y > 1 ? '#9c8664' : '#8a7558', fil: 0, rot: [0, 0, (hash2(cx, 3, 254) - 0.5) * 2.5] });
  }

  // ——— mât de la manche à air (haubané), balises blanches de la piste, croix de toile du point de chute ———
  L.push({ at: [MAT[0], H_MAT / 2, MAT[2]], size: [0.16, H_MAT, 0.16], c: '#d9d2c0', fil: 1, pied: 0.7 });
  for (let k = 0; k < 5; k++) L.push({ at: [MAT[0], 0.5 + k, MAT[2] + 0.002], size: [0.17, 0.5, 0.17], c: '#c2402c', grain: 'uni', ecart: 0 });
  L.push({ at: [MAT[0], 0.1, MAT[2]], size: [0.6, 0.2, 0.6], c: '#8d8a80', grain: 'uni' });
  for (let k = -4; k <= 4; k++)
    for (const bz of [-20.5, -9.5]) {
      L.push({ at: [k * 14 + 3, 0.22, bz], size: [0.5, 0.44, 0.5], c: '#efe9d8', grain: 'uni', pied: 0.75 });
      L.push({ at: [k * 14 + 3, 0.47, bz], size: [0.3, 0.1, 0.3], c: '#c2402c', grain: 'uni' });
    }
  return construireBoites(L);
});

/** Croix blanche du point de chute (toile clouée dans l'herbe) : deux bandes, à peine au-dessus de l'herbe. */
const lotCroix = memo(() => {
  const L: Boite[] = [];
  for (let k = -3; k <= 3; k++) {
    if (k === 0) continue;
    L.push({ at: [k * 0.9, 0.02, 0], size: [0.84, 0.04, 0.7], c: '#ece6d4', grain: 'uni', rot: [0, 45, 0], pivot: [0, 0, 0], ecart: 0.06, pied: 1 });
    L.push({ at: [0, 0.02, k * 0.9], size: [0.7, 0.04, 0.84], c: '#ece6d4', grain: 'uni', rot: [0, 45, 0], pivot: [0, 0, 0], ecart: 0.06, pied: 1 });
  }
  return construireBoites(L);
});

// ——— brins d'herbe (instances) ———
const VERTS = ['#568d31', '#609a36', '#4c7f2c', '#6aa63d', '#477628', '#74ad42'];
const matBrin = memo(() => new THREE.MeshStandardMaterial({ roughness: 0.95, metalness: 0, envMapIntensity: 0.2 }));
const brins = memo(() => {
  type Brin = { x: number; z: number; h: number; l: number; c: string; rz: number; ry: number };
  const liste: Brin[] = [];
  // nappe autour du point de chute, plus dense devant (vers la caméra), clairsemée sur la croix
  for (let k = 0; k < 30000; k++) {
    const x = (hash2(k, 1, 261) - 0.5) * 34, z = -13 + hash2(k, 2, 261) * 25.5;
    // la croix de toile reste dégagée, ainsi que le couloir de la caméra du gros plan (rien de flou collé à l'objectif)
    const a = Math.abs(x - z) * 0.707, b = Math.abs(x + z) * 0.707;
    if ((a < 0.42 && b < 3.2) || (b < 0.42 && a < 3.2)) continue;
    // par touffes serrées : l'herbe est rase, les brins sont courts et fins
    const touffe = vnoise(x * 1.7, z * 1.7, 262) * 0.6 + vnoise(x * 0.35, z * 0.35, 265) * 0.4;
    if (touffe < 0.4 + 0.25 * hash2(k, 3, 261)) continue;
    liste.push({ x, z, h: 0.07 + 0.2 * hash2(k, 4, 261) * touffe + 0.05 * lisse(0.55, 0.8, touffe), l: 0.028 + 0.022 * hash2(k, 5, 261), c: VERTS[Math.floor(hash2(k, 6, 261) * VERTS.length)], rz: (hash2(k, 7, 261) - 0.5) * 0.6, ry: hash2(k, 8, 261) * 3 });
  }
  // fleurs : pissenlits jaunes et trèfle blanc, par semis
  const fleurs: { x: number; z: number; h: number; c: string }[] = [];
  for (let k = 0; k < 150; k++) {
    const x = (hash2(k, 1, 263) - 0.5) * 28, z = -11 + hash2(k, 2, 263) * 21;
    if (Math.hypot(x, z) < 2.2 || vnoise(x / 3, z / 3, 264) < 0.5 || (z > 2.6 && Math.abs(x - 1.1) < 1.8)) continue;
    fleurs.push({ x, z, h: 0.12 + 0.12 * hash2(k, 3, 263), c: hash2(k, 4, 263) > 0.45 ? '#f4d23c' : '#f3f0e2' });
  }
  const n = liste.length + fleurs.length * 2;
  const im = new THREE.InstancedMesh(cube(), matBrin(), n);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), col = new THREE.Color();
  let i = 0;
  for (const b of liste) {
    e.set(b.rz * 0.6, b.ry, b.rz);
    q.setFromEuler(e);
    m.compose(new THREE.Vector3(b.x, b.h / 2 - 0.01, b.z), q, new THREE.Vector3(b.l, b.h, b.l));
    im.setMatrixAt(i, m);
    im.setColorAt(i, col.set(b.c).multiplyScalar(0.8 + 0.3 * hash2(i, 9, 261)));
    i++;
  }
  q.identity();
  for (const fl of fleurs) {
    m.compose(new THREE.Vector3(fl.x, fl.h / 2, fl.z), q, new THREE.Vector3(0.028, fl.h, 0.028));
    im.setMatrixAt(i, m);
    im.setColorAt(i++, col.set('#5f9a36'));
    m.compose(new THREE.Vector3(fl.x, fl.h + 0.03, fl.z), q, new THREE.Vector3(0.09, 0.07, 0.09));
    im.setMatrixAt(i, m);
    im.setColorAt(i++, col.set(fl.c));
  }
  im.count = i;
  im.instanceMatrix.needsUpdate = true;
  if (im.instanceColor) im.instanceColor.needsUpdate = true;
  im.receiveShadow = true;
  im.castShadow = false;
  im.frustumCulled = false;
  return im;
});

/** Touffes du tout premier plan (gros plan de S09) : [x, z, hauteur, phase, couleur]. Elles ondulent au vent. */
const TOUFFES: [number, number, number, number, number][] = Array.from({ length: 70 }, (_, k) => [
  -0.9 + hash2(k, 1, 271) * 3.8, 1.75 + hash2(k, 2, 271) * 1.25, 0.15 + 0.2 * hash2(k, 3, 271), hash2(k, 4, 271) * 6.28, Math.floor(hash2(k, 5, 271) * VERTS.length),
]);
const matte = (c: string) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.95, metalness: 0, envMapIntensity: 0.2 });
const matsVerts = memo(() => VERTS.map(matte));
const matsDivers = memo(() => ({ orange: matte('#e2562c'), blanc: matte('#f1ead8'), prairie: matte('#5d8f37'), cercle: matte('#3a3a38') }));

// ——— nuages en blocs ———
/** [x, y, z, échelle, vitesse, graine] : trois profondeurs (proches et hauts, moyens, lointains au ras des montagnes). */
const NUAGES: [number, number, number, number, number, number][] = [
  [-52, 78, -150, 0.9, 1.0, 1], [44, 104, -170, 1.1, 0.8, 2], [-6, 150, -130, 0.9, 1.2, 3],
  [-130, 150, -330, 1.8, 0.5, 4], [100, 178, -360, 2.0, 0.45, 5], [-20, 236, -300, 1.6, 0.55, 6],
  [-230, 190, -560, 2.8, 0.25, 7], [70, 250, -600, 3.0, 0.22, 8], [260, 200, -540, 2.6, 0.25, 9], [-70, 330, -520, 2.6, 0.3, 10],
  [-30, 120, -60, 0.6, 1.5, 11], [38, 190, -40, 0.7, 1.4, 12],
];
const matNuage = memo(() => new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 1, metalness: 0, envMapIntensity: 0.4, emissive: '#b9c8de', emissiveIntensity: 0.45 }));
const nuageBlocs = (graine: number): [number, number, number, number, number, number][] => {
  const n = 4 + Math.floor(hash2(graine, 1, 281) * 4);
  return Array.from({ length: n }, (_, k) => {
    const l = 14 + hash2(graine, k * 3 + 2, 281) * 22, h = 4 + hash2(graine, k * 3 + 3, 281) * 5, p = 10 + hash2(graine, k * 3 + 4, 281) * 10;
    return [(k - (n - 1) / 2) * 11 + (hash2(graine, k, 282) - 0.5) * 6, k % 2 ? h * 0.45 : 0, (hash2(graine, k, 283) - 0.5) * 8, l, h, p];
  });
};

export type PropsTerrain = {
  /** image courante (manche à air, herbe du premier plan, dérive des nuages) ; défaut 0 */
  f?: number;
  /** force du vent sur la manche à air, 0 (elle pend) → 1 (tendue, défaut 0,7) */
  vent?: number;
  /** croix de toile blanche du point de chute (défaut true) */
  croix?: boolean;
  /** brins d'herbe en blocs autour du point de chute et touffes du premier plan (défaut true) */
  herbe?: boolean;
  /** nuages (défaut true) */
  nuages?: boolean;
  /** montagnes lointaines (défaut true) */
  montagnes?: boolean;
};

export const TerrainAviation: React.FC<PropsTerrain> = ({ f = 0, vent = 0.7, croix = true, herbe = true, nuages = true, montagnes = true }) => {
  const v = clamp(vent);
  const verts = matsVerts();
  const divers = matsDivers();
  // manche à air : six tronçons qui se relèvent avec le vent et fouettent en bout
  const troncons = 6;
  const manche = (k: number): React.ReactNode => {
    if (k >= troncons) return null;
    const leve = k === 0 ? -78 + 70 * v : 2.5 + 6 * (1 - v);
    const fouet = (1.5 + k * 1.6) * (0.4 + v) * Math.sin(f * 0.21 - k * 0.9) + (k === 0 ? 3 * Math.sin(f * 0.043) : 0);
    const lacet = k === 0 ? 8 * Math.sin(f * 0.031) + 4 * Math.sin(f * 0.077) : 2.2 * Math.sin(f * 0.17 - k * 0.8);
    const d = 0.52 - k * 0.055;
    return (
      <Joint at={[k === 0 ? 0 : 0.5, 0, 0]} rot={[0, lacet, leve + fouet]}>
        <mesh geometry={cube()} position={[0.25, 0, 0]} scale={[0.5, d, d]} material={k % 2 ? divers.blanc : divers.orange} castShadow />
        {manche(k + 1)}
      </Joint>
    );
  };
  return (
    <group>
      <VoxelWorld grid={grilleTerrain()} position={[OX, OY, OZ]} tint={teinteTerrain} />
      {/* prairie lointaine autour de la grille (juste sous son niveau) */}
      <mesh geometry={cube()} material={divers.prairie} position={[0, -1.6, -40]} scale={[2400, 1, 1700]} receiveShadow />
      {montagnes ? (
        <group position={[-(MX * ECH_M) / 2 + 10, -4, -168 - MZ * ECH_M]} scale={ECH_M}>
          <VoxelWorld grid={grilleMontagnes()} tint={teinteMontagnes} />
        </group>
      ) : null}
      <Boites lot={lotConstructions()} />
      {croix ? <Boites lot={lotCroix()} ombre={false} /> : null}
      {herbe ? <primitive object={brins()} /> : null}
      {herbe
        ? TOUFFES.map(([x, z, h, ph, c], k) => (
            <Joint key={k} at={[x, 0, z]} rot={[4 * Math.sin(f * 0.07 + ph), ph * 57, 9 * Math.sin(f * 0.09 + ph) + 5 * Math.sin(f * 0.23 + ph * 2)]}>
              <mesh geometry={cube()} position={[0, h / 2, 0]} scale={[0.045, h, 0.045]} material={verts[c]} />
              <mesh geometry={cube()} position={[0.05, h * 0.36, 0.03]} rotation={[0, 0, -0.35]} scale={[0.04, h * 0.72, 0.04]} material={verts[(c + 2) % VERTS.length]} />
              <mesh geometry={cube()} position={[-0.045, h * 0.3, -0.04]} rotation={[0, 0, 0.4]} scale={[0.04, h * 0.6, 0.04]} material={verts[(c + 4) % VERTS.length]} />
            </Joint>
          ))
        : null}

      {/* manche à air en haut du mât */}
      <group position={[MAT[0] + 0.1, H_MAT - 0.3, MAT[2]]}>
        <mesh geometry={cube()} scale={[0.1, 0.62, 0.62]} material={divers.cercle} />
        {manche(0)}
      </group>

      {nuages
        ? NUAGES.map(([x, y, z, ech, vit, graine]) => (
            <group key={graine} position={[x + f * 0.012 * vit * ech * 3, y, z]} scale={ech}>
              {nuageBlocs(graine).map(([bx, by, bz, l, h, p], k) => (
                <mesh key={k} geometry={cube()} material={matNuage()} position={[bx, by, bz]} scale={[l, h, p]} />
              ))}
            </group>
          ))
        : null}
    </group>
  );
};

export const REPERES_TERRAIN = {
  /** le point de chute des caisses (centre de la croix), au niveau de l'herbe */
  chute: [0, 0, 0] as V3,
  /** y de l'herbe sur tout le terrain (plat) */
  ySol: 0,
  /** hauteur d'où lâcher une caisse pour qu'elle entre par le haut du cadre de `s08Large` */
  yLacher: 9,
  /** rayon dégagé autour du point de chute (croix de 2,7 de demi-longueur ; peu de brins d'herbe dans un rayon de 2,6) */
  rayonLibre: 2.6,
  /** place du garde (S08 : à droite, en retrait, il regarde tomber les caisses ; S09 : il s'approche de la caisse) */
  garde: { s08: [3.1, 0, -1.3] as V3, s09Depart: [3.4, 0, -0.6] as V3, s09Fin: [1.75, 0, 0.1] as V3, lacet: -35 },
  /** où Geronimo sort de la caisse (un pas devant le point de chute, vers la caméra) et où il s'arrête */
  castor: { sortie: [-0.3, 0, 0.9] as V3, arret: [-1.3, 0, 1.5] as V3 },
  /** manche à air : pied du mât et haut du mât */
  manche: { pied: MAT, haut: [MAT[0], H_MAT, MAT[2]] as V3 },
  /** hangar rouge du fond (centre au sol, façade tournée vers la caméra), clôture, piste */
  hangar: { centre: [HANGAR.x, 0, HANGAR.z] as V3, largeur: HANGAR.l, faite: HANGAR.faite },
  cloture: { z: Z_CLOTURE },
  piste: { z0: -19, z1: -11 },
  /** zone plate utilisable par les personnages : x de −40 à 40, z de −44 à 30 */
  zone: { x0: -40, x1: 40, z0: -44, z1: 30 },
  cameras: {
    /** S08, plan large des trois largages : la croix vers y ≈ 1080, l'horizon vers y ≈ 800, la caisse entre par le haut */
    s08Large: { pos: [0.9, 1.25, 11.8], target: [0.15, 0.6, 0], fov: 52 } as Cam,
    /** S08, variante plus serrée pour le 3e essai (Geronimo blasé) */
    s08Serre: { pos: [0.6, 1.25, 7.6], target: [-0.1, 0.85, 0], fov: 44, bokeh: 1.2 } as Cam,
    /** S09, gros plan au ras de l'herbe : touffes floues au premier plan, la caisse au point de chute, fond flou */
    s09Ras: { pos: [1.2, 0.8, 5.0], target: [0.05, 0.55, 0], fov: 30, bokeh: 4.5 } as Cam,
    /** S09, fin : on resserre sur la caisse (Geronimo bras croisés) */
    s09Fin: { pos: [0.9, 0.78, 4.4], target: [0, 0.6, 0], fov: 27, bokeh: 5 } as Cam,
  },
  /** ombres du Stage adaptées à la caméra (fines en gros plan) */
  ombres: (cam: Cam): { shadowSize: number; shadowCenter: V3 } => {
    const d = Math.hypot(cam.pos[0] - cam.target[0], cam.pos[1] - cam.target[1], cam.pos[2] - cam.target[2]);
    return { shadowSize: Math.max(7, Math.min(60, d * 1.6)), shadowCenter: [cam.target[0], 0, cam.target[2] - d * 0.25] };
  },
};
