import React, { useMemo } from 'react';
import * as THREE from 'three';
import type { V3 } from '../../../kit/camera';
import { fbm, hash2, vnoise } from '../../../kit/noise';
import { Cube, clamp, fusionnerCubes, h3, lisse, matTerre, memo, nuageCubes, pointA, polyligne, Polyligne, tire } from './commun';

// Bloc-diagramme du sous-sol (ÉCHELLE PAYSAGE, 1 u = 1 m) : la terre est coupée net sur le plan z = Z_FACE
// (face tournée vers +Z, vers la caméra). Derrière : la surface de terre rousse (y = 0) jusqu'à l'horizon.
// Sur la face : strates, 3 buttes coupées en deux, réseau de galeries qui pousse (`reseau`) et boulettes qui circulent (`flux`).

export const Z_FACE = 12.5;
export const BUTTES_X = [-20, 0, 20];
export const R_BUTTE = 4.5;
export const H_BUTTE = 2.5;
export const Y_BAS = -9;
/** la face continue plus bas (roche, sans galerie) pour remplir le bas du cadre */
const Y_FOND = -24;
/** trous de la litière (sorties des galeries en surface), x sur la face */
export const TROUS_X = [-30, -10, 10, 30];

/** hauteur de la butte (dôme conique arrondi), r = distance au centre */
export const hButte = (r: number) => (r >= R_BUTTE ? 0 : r <= 0 ? H_BUTTE : H_BUTTE * Math.pow(1 - Math.pow(r / R_BUTTE, 1.6), 1.1));

// ——— Strates : terre rousse, argile rouille, argile ocre, sable beige, latérite à cailloux, roche ———
const PAL = {
  humus: [['#7c4126', 3], ['#8a4a2b', 3], ['#6e3a24', 2], ['#94532f', 1]] as [string, number][],
  rouille: [['#a85a2e', 3], ['#b4642f', 3], ['#9a5129', 2], ['#bf6f38', 1]] as [string, number][],
  ocre: [['#c98d45', 3], ['#d29a52', 3], ['#bd8240', 2], ['#dba862', 1]] as [string, number][],
  sable: [['#dcc08a', 3], ['#d2b47c', 3], ['#e4cc9a', 2], ['#c9a970', 1]] as [string, number][],
  laterite: [['#7a4630', 3], ['#6d3e2b', 3], ['#85503a', 2], ['#5f3626', 1]] as [string, number][],
  roche: [['#5a3f33', 3], ['#4f382e', 3], ['#665047', 1]] as [string, number][],
};
/** couleur de la strate au point (x, y) de la face (limites ondulées) */
export function couleurStrate(x: number, y: number, h: number): string {
  const o = (s: number, a: number) => (vnoise(x * 0.09, s, 700 + s) - 0.5) * a + (vnoise(x * 0.4, s, 720 + s) - 0.5) * a * 0.3;
  if (y > -0.55 + o(1, 0.3)) return tire(PAL.humus, h);
  if (y > -1.9 + o(2, 0.7)) return tire(PAL.rouille, h);
  if (y > -3.1 + o(3, 0.9)) return tire(PAL.ocre, h);
  if (y > -4.3 + o(4, 0.8)) return tire(PAL.sable, h);
  if (y > -6.6 + o(5, 1.0)) return tire(PAL.laterite, h);
  return tire(PAL.roche, h);
}

const FACE = memo(() => {
  const c: Cube[] = [];
  for (let x = -80; x < 80; ) {
    const s = Math.abs(x) < 46 ? 0.25 : 0.5;
    for (let y = Y_BAS; y < -1e-6; y += s) {
      const cx = x + s / 2, cy = y + s / 2;
      const h = h3(cx, cy, 11);
      // léger relief : chaque motte avance ou recule de quelques centimètres
      const avance = (h3(cx, cy, 12) - 0.5) * 0.08 + (fbm(cx * 0.3, cy * 0.3, 13, 2) - 0.5) * 0.08;
      c.push({ p: [cx, cy, Z_FACE - 0.3 + avance / 2], s: [s, s, 0.6 + avance], c: couleurStrate(cx, cy, h), pied: 1 });
    }
    for (let y = Y_FOND; y < Y_BAS - 1e-6; y += 0.5) {
      const cx = x + s / 2, cy = y + 0.25;
      const k = clamp((Y_BAS - cy) / (Y_BAS - Y_FOND));
      // strates profondes franches et claires (bandes de 2,5 m ondulées), qui s'assombrissent doucement
      const bd = Math.floor((cy + (vnoise(cx * 0.07, 9, 16) - 0.5) * 1.6) / 2.5);
      const palP = [PAL.ocre, PAL.laterite, PAL.sable, PAL.rouille][((bd % 4) + 4) % 4];
      const col = new THREE.Color(tire(palP, h3(cx, cy, 14))).multiplyScalar(1 - 0.18 * k);
      c.push({ p: [cx, cy, Z_FACE - 0.3], s: [s, 0.5, 0.6 + (h3(cx, cy, 15) - 0.5) * 0.06], c: col, pied: 1 });
    }
    x += s;
  }
  // cailloux dans la latérite et le sable (gris, saillants), racines fines sous l'humus
  // socle sombre au-delà (jamais de vide sous la coupe)
  c.push({ p: [0, Y_FOND - 60, Z_FACE - 0.35], s: [400, 120, 0.5], c: '#3e2a22', pied: 1 });
  for (let i = 0; i < 160; i++) {
    const x = -45 + hash2(i, 1, 31) * 90, y = -4.4 - hash2(i, 2, 31) * 4.2, t = 0.18 + hash2(i, 3, 31) * 0.28;
    c.push({ p: [x, y, Z_FACE + 0.02], s: [t * 1.3, t, 0.25], c: tire([['#a8957e', 2], ['#b9a68a', 2], ['#8f7f6c', 1]], hash2(i, 4, 31)), rot: [0, 0], pied: 0.8 });
  }
  for (let i = 0; i < 90; i++) {
    const x = -45 + hash2(i, 1, 33) * 90, l = 0.2 + hash2(i, 2, 33) * 0.5;
    c.push({ p: [x, -0.35 - l / 2 - hash2(i, 3, 33) * 0.3, Z_FACE + 0.01], s: [0.035, l, 0.03], c: '#5e4330', rot: [0, (hash2(i, 4, 33) - 0.5) * 0.6], pied: 1 });
  }
  return fusionnerCubes(c);
});

// ——— Surface : terre rousse et herbe paille en cellules de 0,5 m, touffes, feuilles mortes, cailloux ———
const couleurSol = (x: number, z: number, h: number) => {
  const p = fbm(x * 0.06, z * 0.06, 41, 3);
  if (p > 0.56) return tire([['#c8a868', 3], ['#b99858', 2], ['#d4b77a', 2]], h); // herbe sèche paille
  if (p > 0.47) return tire([['#b8824e', 2], ['#a87444', 2], ['#c08c58', 1]], h);
  return tire([['#ad6538', 3], ['#9c5a32', 2], ['#b9703f', 2], ['#8f522f', 1]], h); // terre rousse
};
const SURFACE = memo(() => {
  const c: Cube[] = [];
  for (let x = -80; x < 80; x += 0.5)
    for (let z = -13; z < Z_FACE - 1e-6; z += 0.5) {
      const cx = x + 0.25, cz = z + 0.25, h = h3(cx, cz, 42);
      if (BUTTES_X.some((bx) => Math.hypot(cx - bx, cz - Z_FACE) < R_BUTTE - 0.6)) continue;
      const j = (h3(cx, cz, 43) - 0.5) * 0.05;
      c.push({ p: [cx, -0.15 + j / 2, cz], s: [0.5, 0.3 + j, 0.5], c: couleurSol(cx, cz, h), pied: 0.9 });
    }
  // touffes d'herbe sèche (brins fins), feuilles mortes plates, cailloux
  for (let i = 0; i < 900; i++) {
    const x = -46 + hash2(i, 1, 44) * 92, z = -12.5 + hash2(i, 2, 44) * 24.6;
    if (BUTTES_X.some((bx) => Math.hypot(x - bx, z - Z_FACE) < R_BUTTE + 0.2)) continue;
    const touffe = fbm(x * 0.06, z * 0.06, 41, 3) > 0.5 || hash2(i, 3, 44) > 0.6;
    if (touffe) {
      const n = 3 + Math.floor(hash2(i, 4, 44) * 4);
      for (let k = 0; k < n; k++) {
        const hb = 0.25 + hash2(i, 10 + k, 44) * 0.35;
        c.push({ p: [x + (hash2(i, 20 + k, 44) - 0.5) * 0.3, hb / 2, z + (hash2(i, 30 + k, 44) - 0.5) * 0.3], s: [0.05, hb, 0.05], c: tire([['#d9c486', 2], ['#c4ab6a', 2], ['#e6d6a0', 1]], hash2(i, 40 + k, 44)), rot: [hash2(i, 50 + k, 44) * 3, (hash2(i, 60 + k, 44) - 0.5) * 0.5], pied: 0.7 });
      }
    } else {
      // feuille morte (exagérée : 30 cm) ou caillou
      const f = hash2(i, 5, 44) > 0.35;
      c.push({ p: [x, 0.02, z], s: f ? [0.32, 0.03, 0.18] : [0.2, 0.12, 0.16], c: f ? tire([['#9a6a3a', 2], ['#b5874c', 2], ['#7d5230', 1], ['#c49a5c', 1]], hash2(i, 6, 44)) : '#9a9187', rot: [hash2(i, 7, 44) * 3.14, f ? (hash2(i, 8, 44) - 0.5) * 0.3 : 0], pied: 0.8 });
    }
  }
  return fusionnerCubes(c);
});

// ——— Buttes coupées : colonnes de 0,25 m, terre tassée ———
const BUTTES = memo(() => {
  const c: Cube[] = [];
  const s = 0.25;
  for (const bx of BUTTES_X)
    for (let x = bx - R_BUTTE; x < bx + R_BUTTE; x += s)
      for (let z = Z_FACE - R_BUTTE; z < Z_FACE - 1e-6; z += s) {
        const cx = x + s / 2, cz = z + s / 2;
        const r = Math.hypot(cx - bx, cz - Z_FACE);
        const hb = Math.round(hButte(r) / s) * s;
        if (hb <= 0) continue;
        const k = h3(cx, cz, 51);
        // colonne en 2 morceaux : corps tassé + croûte du dessus (plus vive)
        const corps = Math.max(0, hb - s);
        if (corps > 0) c.push({ p: [cx, corps / 2, cz], s: [s, corps, s], c: tire([['#b0663a', 3], ['#a45e35', 2], ['#bb7042', 2], ['#985631', 1]], k), pied: 1 });
        c.push({ p: [cx, corps + s / 2, cz], s: [s, s, s], c: tire([['#c27a46', 3], ['#b56d3d', 2], ['#cd8650', 1], ['#9e5a33', 1]], h3(cx, cz, 52)), pied: 0.9 });
      }
  // fines couches de tassement visibles sur la coupe des buttes
  for (const bx of BUTTES_X)
    for (let y = 0.3; y < H_BUTTE - 0.2; y += 0.42) {
      const r = R_BUTTE * Math.pow(1 - Math.pow(y / H_BUTTE, 1 / 1.1), 1 / 1.6);
      c.push({ p: [bx, y, Z_FACE + 0.006], s: [2 * r - 0.3, 0.035, 0.012], c: '#8c4c2b', pied: 1 });
    }
  return fusionnerCubes(c);
});

// ——— Caatinga clairsemée : arbustes gris-argent tortueux, deux cactus colonnes ———
function arbuste(c: Cube[], x0: number, z0: number, taille: number, g: number) {
  const ecorce: [string, number][] = [['#9a978f', 3], ['#aaa79e', 2], ['#85827b', 2], ['#bdb9ae', 1]];
  let x = x0, y = 0, z = z0;
  const tronc = 0.9 * taille;
  for (let k = 0; k < 6; k++) {
    const dy = tronc / 6, nx = x + (hash2(g, k, 61) - 0.5) * 0.18, nz = z + (hash2(g, k, 62) - 0.5) * 0.18;
    c.push({ p: [(x + nx) / 2, y + dy / 2, (z + nz) / 2], s: [0.14, dy + 0.04, 0.14], c: tire(ecorce, hash2(g, k, 63)) });
    x = nx; z = nz; y += dy;
  }
  const nb = 5 + Math.floor(hash2(g, 1, 64) * 3);
  for (let b = 0; b < nb; b++) {
    const a = (b / nb) * Math.PI * 2 + hash2(g, b, 65);
    let bx = x, by = y - hash2(g, b, 66) * 0.4, bz = z;
    const n = 4 + Math.floor(hash2(g, b, 67) * 3);
    for (let k = 0; k < n; k++) {
      const pas = 0.28 * taille;
      const ax = a + (hash2(g, b * 10 + k, 68) - 0.5) * 1.2;
      const nx = bx + Math.cos(ax) * pas * 0.8, nz = bz + Math.sin(ax) * pas * 0.8, ny = by + pas * (0.35 + hash2(g, b * 10 + k, 69) * 0.5);
      c.push({ p: [(bx + nx) / 2, (by + ny) / 2, (bz + nz) / 2], s: [0.08, 0.08, 0.08 + pas], c: tire(ecorce, hash2(g, b * 10 + k, 70)), rot: [-ax + Math.PI / 2, -Math.atan2(ny - by, pas * 0.8)], pied: 1 });
      // épines et rares feuilles gris-vert
      if (hash2(g, b * 10 + k, 71) > 0.55) c.push({ p: [nx, ny + 0.06, nz], s: [0.2, 0.1, 0.2], c: tire([['#8f9a78', 2], ['#a3a98a', 2], ['#7b8566', 1]], hash2(g, b, 72)), pied: 1 });
      bx = nx; by = ny; bz = nz;
    }
  }
}
function cactus(c: Cube[], x0: number, z0: number, hc: number, g: number) {
  const vert: [string, number][] = [['#6f8a5c', 3], ['#7d9868', 2], ['#5f7a50', 2]];
  for (let y = 0; y < hc; y += 0.3) c.push({ p: [x0, y + 0.15, z0], s: [0.36, 0.3, 0.36], c: tire(vert, hash2(g, y * 10, 73)), pied: 1 });
  c.push({ p: [x0, hc + 0.05, z0], s: [0.28, 0.1, 0.28], c: '#9fb48a' });
  for (const [sg, ya, ha] of [[1, 1.4, 1.4], [-1, 2.1, 1.0]] as const) {
    c.push({ p: [x0 + sg * 0.4, ya, z0], s: [0.5, 0.26, 0.26], c: vert[0][0] });
    for (let y = 0; y < ha; y += 0.3) c.push({ p: [x0 + sg * 0.6, ya + y + 0.15, z0], s: [0.26, 0.3, 0.26], c: tire(vert, hash2(g, y * 10 + sg, 74)), pied: 1 });
  }
}
export const ARBUSTES: [number, number, number][] = [
  [-29, 4, 1.3], [-12.5, -3, 1.6], [-7, 6.5, 1.1], [6.5, -6, 1.5], [12, 5.5, 1.2], [27, -2, 1.5], [-24, -9, 1.4], [17, -10, 1.6], [-2, -11, 1.3], [33, 7, 1.1],
];
const CAATINGA = memo(() => {
  const c: Cube[] = [];
  ARBUSTES.forEach(([x, z, t], i) => arbuste(c, x, z, t * 1.6, i + 1));
  cactus(c, -15.5, 0.5, 3.6, 3);
  cactus(c, 23.5, 3.5, 4.4, 4);
  return fusionnerCubes(c);
});

// ——— Plaine lointaine : sol texturé, buttes instanciées (grille hexagonale ≈ 20 m), arbustes en touffes ———
const TEX_SOL = memo(() => {
  const cv = document.createElement('canvas');
  cv.width = cv.height = 256;
  const g = cv.getContext('2d')!;
  for (let y = 0; y < 256; y += 4)
    for (let x = 0; x < 256; x += 4) {
      const p = fbm(x / 60, y / 60, 81, 3);
      g.fillStyle = p > 0.55 ? (hash2(x, y, 82) > 0.5 ? '#c3a263' : '#b39456') : hash2(x, y, 83) > 0.5 ? '#a8653a' : '#9c5c35';
      g.fillRect(x, y, 4, 4);
    }
  const t = new THREE.CanvasTexture(cv);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(120, 120);
  t.magFilter = THREE.NearestFilter;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
});
const matPlaine = memo(() => new THREE.MeshStandardMaterial({ map: TEX_SOL(), roughness: 1, envMapIntensity: 0.1 }));
const geoPlaine = memo(() => {
  const g = new THREE.PlaneGeometry(3200, 1600);
  g.rotateX(-Math.PI / 2);
  g.translate(0, -0.02, -800 + Z_FACE - 0.6);
  return g;
});
const geoButteLoin = memo(() => {
  const pts: THREE.Vector2[] = [];
  for (let k = 0; k <= 6; k++) {
    const r = R_BUTTE * (1 - k / 6);
    pts.push(new THREE.Vector2(r + 0.001, hButte(R_BUTTE * (1 - (k + 0.5) / 6)) * (k === 6 ? 1 : 1)));
    if (k < 6) pts.push(new THREE.Vector2(r - R_BUTTE / 6 + 0.001, hButte(R_BUTTE * (1 - (k + 0.5) / 6))));
  }
  pts.unshift(new THREE.Vector2(R_BUTTE, 0));
  const g = new THREE.LatheGeometry(pts, 10);
  return g;
});
const BUTTES_LOIN = memo(() => {
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), cl = new THREE.Color();
  const pos: [number, number, number, number][] = [];
  const dx = 20, dz = 20 * 0.866;
  for (let j = -50; j < 2; j++)
    for (let i = -60; i <= 60; i++) {
      const x = i * dx + (j & 1 ? dx / 2 : 0) + (hash2(i, j, 91) - 0.5) * 6, z = j * dz + 6 + (hash2(i, j, 92) - 0.5) * 6;
      if (z > Z_FACE - R_BUTTE - 0.5) continue;
      if (z > -16 && Math.abs(x) < 46) continue;
      if (Math.hypot(x, z) > 950) continue;
      pos.push([x, z, 0.85 + hash2(i, j, 93) * 0.3, hash2(i, j, 94)]);
    }
  const im = new THREE.InstancedMesh(geoButteLoin(), new THREE.MeshStandardMaterial({ roughness: 1, flatShading: true, envMapIntensity: 0.1 }), pos.length);
  pos.forEach(([x, z, k, h], n) => {
    e.set(0, h * 6, 0);
    q.setFromEuler(e);
    m.compose(new THREE.Vector3(x, 0, z), q, new THREE.Vector3(k, k * (0.9 + h * 0.2), k));
    im.setMatrixAt(n, m);
    im.setColorAt(n, cl.set(h > 0.6 ? '#b8703f' : h > 0.3 ? '#ad6639' : '#c07a47'));
  });
  im.castShadow = true;
  im.receiveShadow = true;
  im.frustumCulled = false;
  return im;
});
const TOUFFES_LOIN = memo(() => {
  const c: Cube[] = [];
  for (let i = 0; i < 2600; i++) {
    const a = hash2(i, 1, 95) * Math.PI - Math.PI, d = 20 + Math.pow(hash2(i, 2, 95), 0.7) * 700;
    const x = Math.cos(a) * d * 1.3, z = Z_FACE - 14 + Math.sin(a) * d * 0.9;
    if (z > -14 && Math.abs(x) < 46) continue;
    if (z > Z_FACE - 2) continue;
    const t = 0.7 + hash2(i, 3, 95) * 1.2;
    c.push({ p: [x, t * 0.45, z], s: [t * 1.2, t * 0.9, t * 1.2], c: tire([['#9a9b90', 3], ['#aaa99c', 2], ['#8a917f', 2]], hash2(i, 4, 95)), rot: [hash2(i, 5, 95) * 3, 0] });
  }
  const im = nuageCubes(c);
  im.castShadow = false;
  return im;
});

// ——— Réseau de galeries : routes du fond vers le sommet d'une butte ———
type Route = { pl: Polyligne; butte: number };
/** trace d'une route : points de passage relatifs à la butte, ondulation déterministe en position absolue */
function trace(bx: number, rel: [number, number][]): V3[] {
  const pts: V3[] = [];
  const abs = rel.map(([x, y]) => [bx + x, y] as [number, number]);
  for (let i = 0; i < abs.length - 1; i++) {
    const [ax, ay] = abs[i], [bx2, by] = abs[i + 1];
    const L = Math.hypot(bx2 - ax, by - ay), n = Math.max(1, Math.ceil(L / 0.7));
    for (let k = 0; k < n; k++) {
      const t = k / n, x = ax + (bx2 - ax) * t, y = ay + (by - ay) * t;
      // ondulation perpendiculaire (nulle aux points de passage)
      const w = Math.sin(Math.PI * t) * (vnoise(x * 0.45, y * 0.45, 101) - 0.5) * 0.9;
      const nx = -(by - ay) / L, ny = (bx2 - ax) / L;
      pts.push([x + nx * w, y + ny * w, Z_FACE]);
    }
  }
  const last = abs[abs.length - 1];
  pts.push([last[0], last[1], Z_FACE]);
  return pts;
}
const CHEMINEE: [number, number][] = [[0, 2.3], [0, 0.6], [0.35, -0.9], [-0.2, -1.95]];
const ROUTES_REL: [number, number][][] = [
  // vers la gauche jusqu'au trou entre deux buttes (le tronc rejoint celui de la butte voisine)
  [...CHEMINEE, [-3, -2.35], [-6, -2.05], [-8.6, -2.3], [-10, -2.2], [-10.2, -1.1], [-10, 0.05]],
  [...CHEMINEE, [3, -2.15], [6, -2.45], [8.8, -2.1], [10, -2.2]],
  // racines profondes
  [...CHEMINEE, [-1.5, -2.9], [-2.4, -3.9], [-4, -4.6], [-5.2, -5.5]],
  [...CHEMINEE, [3, -2.15], [3.6, -3.4], [5.2, -4.3], [6.1, -5.1]],
  [...CHEMINEE, [-3, -2.35], [-6, -2.05], [-6.6, -3.1], [-7.7, -3.7], [-8.9, -4.0]],
  [...CHEMINEE, [3, -2.15], [6, -2.45], [6.9, -3.4], [8.1, -3.7], [8.4, -4.6]],
  [...CHEMINEE, [-1.5, -2.9], [-2.4, -3.9], [-1.4, -4.9], [-1.9, -6.0]],
];
const ROUTES = memo((): Route[] => {
  const r: Route[] = [];
  BUTTES_X.forEach((bx, b) => ROUTES_REL.forEach((rel) => r.push({ pl: polyligne(trace(bx, rel)), butte: b })));
  // bouts du réseau : à gauche de la 1re butte et à droite de la dernière
  r.push({ pl: polyligne(trace(BUTTES_X[2], [...CHEMINEE, [3, -2.15], [6, -2.45], [8.8, -2.1], [10, -2.2], [10.3, -1.1], [10, 0.05]])), butte: 2 });
  return r;
});
type Cellule = { x: number; y: number; t: number };
const CELLULES = memo(() => {
  const vues = new Map<string, Cellule>();
  const routes = ROUTES();
  let dMax = 0;
  for (const ro of routes) dMax = Math.max(dMax, ro.pl.L);
  for (const ro of routes)
    for (let s = 0; s <= ro.pl.L; s += 0.12) {
      const p = pointA(ro.pl, s);
      const qx = Math.round(p[0] / 0.125) * 0.125, qy = Math.round(p[1] / 0.125) * 0.125;
      const key = `${qx}|${qy}`;
      // le réseau pousse depuis le pied des buttes (y = 0) vers le fond et le long des troncs ; la cheminée de la butte d'abord
      const t = 0.97 * Math.max(0, s - 0.0) / dMax;
      const old = vues.get(key);
      if (!old || old.t > t) vues.set(key, { x: qx, y: qy, t });
    }
  return [...vues.values()];
});

const geoCube = memo(() => new THREE.BoxGeometry(1, 1, 1));
const matParoi = memo(() => new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.95, envMapIntensity: 0.1 }));
const matCreux = memo(() => new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 1, envMapIntensity: 0.05 }));
const matBoulette = memo(() => new THREE.MeshStandardMaterial({ color: '#ffd38a', emissive: '#ff9a3c', emissiveIntensity: 1.4, roughness: 0.6 }));

const Reseau: React.FC<{ reseau: number; tons: 'sousSol' | 'crepuscule' }> = ({ reseau, tons }) => {
  const cells = CELLULES();
  const [paroi, creux] = useMemo(() => {
    const a = new THREE.InstancedMesh(geoCube(), matParoi(), cells.length);
    const b = new THREE.InstancedMesh(geoCube(), matCreux(), cells.length);
    a.frustumCulled = b.frustumCulled = false;
    a.receiveShadow = b.receiveShadow = true;
    return [a, b];
  }, [cells.length]);
  const m = new THREE.Matrix4(), cl = new THREE.Color(), q = new THREE.Quaternion();
  let n = 0;
  const cParoi = new THREE.Color(tons === 'crepuscule' ? '#d9a06a' : '#e2b27a');
  const cCreux = new THREE.Color(tons === 'crepuscule' ? '#24130c' : '#2c180d');
  const cPointe = new THREE.Color('#f0c890');
  for (const c of cells) {
    const k = lisse(c.t, c.t + 0.025, reseau);
    if (k <= 0.001) continue;
    const pointe = 1 - lisse(c.t + 0.01, c.t + 0.06, reseau); // bout qui pousse : terre fraîche claire
    m.compose(new THREE.Vector3(c.x, c.y, Z_FACE + 0.03), q, new THREE.Vector3(0.66 * k, 0.66 * k, 0.06));
    paroi.setMatrixAt(n, m);
    paroi.setColorAt(n, cl.copy(cParoi).lerp(cPointe, pointe * 0.6));
    m.compose(new THREE.Vector3(c.x, c.y, Z_FACE + 0.07), q, new THREE.Vector3(0.42 * k, 0.42 * k, 0.04));
    creux.setMatrixAt(n, m);
    creux.setColorAt(n, cl.copy(cCreux).lerp(cPointe, pointe * 0.75));
    n++;
  }
  paroi.count = creux.count = n;
  paroi.instanceMatrix.needsUpdate = creux.instanceMatrix.needsUpdate = true;
  if (paroi.instanceColor) paroi.instanceColor.needsUpdate = true;
  if (creux.instanceColor) creux.instanceColor.needsUpdate = true;
  return (
    <>
      <primitive object={paroi} />
      <primitive object={creux} />
    </>
  );
};

/** Boulettes lumineuses : elles partent du bout des galeries et remontent jusqu'au sommet d'une butte. */
const PAR_ROUTE = 3;
const Boulettes: React.FC<{ f: number; flux: number; reseau: number }> = ({ f, flux, reseau }) => {
  const routes = ROUTES();
  const im = useMemo(() => {
    const x = new THREE.InstancedMesh(geoCube(), matBoulette(), routes.length * PAR_ROUTE + 8);
    x.frustumCulled = false;
    return x;
  }, [routes.length]);
  let dMax = 0;
  for (const ro of routes) dMax = Math.max(dMax, ro.pl.L);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion();
  let n = 0;
  routes.forEach((ro, r) => {
    for (let i = 0; i < PAR_ROUTE; i++) {
      const rang = (r * PAR_ROUTE + i) / (routes.length * PAR_ROUTE);
      if (rang >= flux) continue;
      const v = 1.7 + hash2(r, i, 111) * 0.6; // m/s dans le schéma
      const cycle = ro.pl.L + 1.2;
      const d = (((f / 30) * v + hash2(r, i, 112) * cycle * 7) % cycle + cycle) % cycle; // distance parcourue depuis le bout
      const s = ro.pl.L - d; // abscisse depuis le sommet
      // visible seulement là où la galerie existe déjà
      if (s > 0 && 0.97 * s / dMax > reseau - 0.03) continue;
      let p: V3;
      let k = 1;
      if (s > 0) p = pointA(ro.pl, s);
      else {
        // arrivée : la boulette sort au sommet et se pose (petit rebond), puis s'éteint
        const u = clamp(-s / 1.2);
        const bx = BUTTES_X[ro.butte] + (hash2(r, i, 113) - 0.5) * 0.6;
        p = [bx, 2.3 + 0.32 * Math.sin(Math.min(1, u * 2.2) * Math.PI * 0.5) - 0.05 * Math.abs(Math.sin(u * 9)) * (1 - u), Z_FACE - 0.2 * u];
        k = 1 - lisse(0.6, 1, u);
      }
      const t = 0.24 * k;
      m.compose(new THREE.Vector3(p[0], p[1], Z_FACE + 0.13), q, new THREE.Vector3(t, t, t));
      if (s <= 0) m.setPosition(p[0], p[1], p[2] + 0.13);
      im.setMatrixAt(n++, m);
    }
  });
  im.count = n;
  im.instanceMatrix.needsUpdate = true;
  return <primitive object={im} />;
};

// ——— Feuilles mortes qui tombent des arbustes (S06) ———
const matFeuilleTombe = memo(() => new THREE.MeshStandardMaterial({ color: '#b07a42', roughness: 0.9, side: THREE.DoubleSide }));
const FeuillesQuiTombent: React.FC<{ f: number }> = ({ f }) => {
  const N = 14;
  return (
    <>
      {Array.from({ length: N }, (_, i) => {
        const [ax, az, t] = ARBUSTES[i % ARBUSTES.length];
        const duree = 75 + hash2(i, 1, 121) * 40;
        const u = (((f + hash2(i, 2, 121) * duree) % duree) + duree) % duree / duree;
        const h0 = 1.4 * t * 1.6;
        const y = Math.max(0.03, h0 * (1 - u * 1.25));
        const pose = y <= 0.031;
        const x = ax + Math.sin(u * 9 + i) * 0.5 + u * 1.2, z = az + Math.cos(u * 7 + i) * 0.4;
        return (
          <mesh key={i} geometry={geoCube()} material={matFeuilleTombe()} position={[x, y, z]} rotation={pose ? [0, i, 0] : [Math.sin(u * 14 + i) * 0.9, u * 6 + i, Math.cos(u * 11) * 0.6]} scale={[0.3, 0.03, 0.18]} castShadow />
        );
      })}
    </>
  );
};

export type PropsCoupeSol = {
  /** image (globale de préférence) : boulettes, feuilles qui tombent */
  f: number;
  /** 0…1 : les galeries poussent comme des racines depuis le pied des buttes */
  reseau?: number;
  /** 0…1 : part des boulettes lumineuses qui circulent */
  flux?: number;
  look?: 'sousSol' | 'crepuscule';
  /** feuilles mortes qui tombent des arbustes (défaut true) */
  chute?: boolean;
  /** plaine lointaine (buttes jusqu'à l'horizon), défaut true */
  plaine?: boolean;
};

export const CoupeSolScene: React.FC<PropsCoupeSol> = ({ f, reseau = 1, flux = 1, look = 'sousSol', chute = true, plaine = true }) => (
  <group>
    <mesh geometry={FACE()} material={matTerre()} receiveShadow castShadow />
    <mesh geometry={SURFACE()} material={matTerre()} receiveShadow castShadow />
    <mesh geometry={BUTTES()} material={matTerre()} receiveShadow castShadow />
    <mesh geometry={CAATINGA()} material={matTerre()} receiveShadow castShadow />
    {plaine ? (
      <>
        <mesh geometry={geoPlaine()} material={matPlaine()} receiveShadow />
        <primitive object={BUTTES_LOIN()} />
        <primitive object={TOUFFES_LOIN()} />
      </>
    ) : null}
    <Reseau reseau={reseau} tons={look} />
    <Boulettes f={f} flux={flux} reseau={reseau} />
    {chute ? <FeuillesQuiTombent f={f} /> : null}
    {look === 'crepuscule' ? (
      // la coupe reste éclairée chaud (lampe de maquette) sous un ciel bleu-violet
      <>
        <directionalLight position={[-6, 4, 40]} intensity={1.5} color="#ffb578" />
        <pointLight position={[0, -2, 26]} intensity={60} distance={45} decay={1.4} color="#ffa860" />
      </>
    ) : (
      <directionalLight position={[4, 2, 40]} intensity={0.45} color="#ffe6c4" />
    )}
  </group>
);

// ——— Plongée S05 : peau de surface devant la coupe (avec la moitié avant de la butte), rideau de grains ———
const PEAU = memo(() => {
  const c: Cube[] = [];
  for (let x = -40; x < 10; x += 0.5)
    for (let z = Z_FACE; z < 30; z += 0.5) {
      const cx = x + 0.25, cz = z + 0.25, h = h3(cx, cz, 131);
      const j = (h3(cx, cz, 132) - 0.5) * 0.05;
      c.push({ p: [cx, -0.2 + j / 2, cz], s: [0.5, 0.4 + j, 0.5], c: couleurSol(cx, cz, h), pied: 0.9 });
    }
  for (let i = 0; i < 260; i++) {
    const x = -40 + hash2(i, 1, 133) * 50, z = Z_FACE + 0.2 + hash2(i, 2, 133) * 17;
    if (Math.hypot(x - BUTTES_X[0], z - Z_FACE) < R_BUTTE + 0.2) continue;
    const f = hash2(i, 5, 133) > 0.45;
    if (f) c.push({ p: [x, 0.02, z], s: [0.32, 0.03, 0.18], c: tire([['#9a6a3a', 2], ['#b5874c', 2], ['#7d5230', 1]], hash2(i, 6, 133)), rot: [hash2(i, 7, 133) * 3.14, 0], pied: 0.8 });
    else for (let k = 0; k < 4; k++) {
      const hb = 0.25 + hash2(i, 10 + k, 133) * 0.35;
      c.push({ p: [x + (hash2(i, 20 + k, 133) - 0.5) * 0.3, hb / 2, z + (hash2(i, 30 + k, 133) - 0.5) * 0.3], s: [0.05, hb, 0.05], c: tire([['#d9c486', 2], ['#c4ab6a', 2]], hash2(i, 40 + k, 133)), rot: [hash2(i, 50 + k, 133) * 3, 0.2], pied: 0.7 });
    }
  }
  // moitié avant de la première butte
  const s = 0.25, bx = BUTTES_X[0];
  for (let x = bx - R_BUTTE; x < bx + R_BUTTE; x += s)
    for (let z = Z_FACE; z < Z_FACE + R_BUTTE; z += s) {
      const cx = x + s / 2, cz = z + s / 2;
      const hb = Math.round(hButte(Math.hypot(cx - bx, cz - Z_FACE)) / s) * s;
      if (hb <= 0) continue;
      c.push({ p: [cx, (hb - s) / 2, cz], s: [s, Math.max(0.01, hb - s), s], c: tire([['#b0663a', 3], ['#a45e35', 2], ['#bb7042', 2]], h3(cx, cz, 134)), pied: 1 });
      c.push({ p: [cx, hb - s / 2, cz], s: [s, s, s], c: tire([['#c27a46', 3], ['#b56d3d', 2], ['#cd8650', 1], ['#9e5a33', 1]], h3(cx, cz, 135)), pied: 0.9 });
    }
  return fusionnerCubes(c);
});
const matPeau = memo(() => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.96, envMapIntensity: 0.12, transparent: true }));
const matGrainVol = memo(() => new THREE.MeshStandardMaterial({ roughness: 1, envMapIntensity: 0.1 }));
const RIDEAU = memo(() => {
  const im = new THREE.InstancedMesh(geoCube(), matGrainVol(), 320);
  const cl = new THREE.Color();
  for (let i = 0; i < 320; i++) im.setColorAt(i, cl.set(tire([['#7c4126', 3], ['#a85a2e', 3], ['#c98d45', 2], ['#5f3626', 2]], hash2(i, 9, 141))));
  im.frustumCulled = false;
  return im;
});

export const PlongeeScene: React.FC<{ f: number; t: number; cam: V3; reseau: number; flux: number }> = ({ f, t, cam, reseau, flux }) => {
  // la peau disparaît une fois la caméra passée dessous (t > 0,62)
  const op = 1 - lisse(0.66, 0.9, t);
  matPeau().opacity = op;
  matPeau().depthWrite = op > 0.98;
  const rideau = RIDEAU();
  const k = Math.pow(Math.sin(Math.PI * clamp((t - 0.34) / 0.3)), 0.6); // force du rideau de grains (traversée)
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  for (let i = 0; i < 320; i++) {
    const a = hash2(i, 1, 142) * Math.PI * 2, r = 0.45 + hash2(i, 2, 142) * 2.2;
    const vit = 3 + hash2(i, 3, 142) * 5;
    const yy = ((hash2(i, 4, 142) * 5 + (t - 0.34) * vit * 8) % 5) - 2.5;
    const s = (0.04 + hash2(i, 5, 142) * 0.1) * (k > 0.01 ? 1 : 0);
    e.set(i + t * 9, i * 0.7, 0);
    q.setFromEuler(e);
    m.compose(new THREE.Vector3(cam[0] + Math.cos(a) * r, cam[1] + yy, cam[2] - 0.6 - Math.abs(Math.sin(a)) * r), q, new THREE.Vector3(s, s * 1.6, s));
    rideau.setMatrixAt(i, m);
  }
  rideau.count = k > 0.01 ? Math.round(320 * k) : 0;
  rideau.instanceMatrix.needsUpdate = true;
  return (
    <>
      <CoupeSolScene f={f} reseau={reseau} flux={flux} look="sousSol" chute={false} />
      {op > 0.01 ? <mesh geometry={PEAU()} material={matPeau()} receiveShadow castShadow={op > 0.98} /> : null}
      <primitive object={rideau} />
    </>
  );
};
