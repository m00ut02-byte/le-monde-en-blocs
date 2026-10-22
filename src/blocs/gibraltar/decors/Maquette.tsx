import React, { useLayoutEffect, useMemo } from 'react';
import * as THREE from 'three';
import {
  FOND, KX, NX, NZ, X0, Z0, caseDe, centreCase, coupeZ, h01, hauteurEn, niveauMer, terrainMaquette, versX, versZ,
} from './maquette/geo';
import { MQ_U, materiauEauMaquette, materiauOmbreRelief, materiauRelief } from './maquette/materiaux';
import type { NomLookMaquette } from './maquette/looks';

// MAQUETTE DE LA MÉDITERRANÉE en blocs (vidéo 13) : relief de tout le bassin et de ses côtes en colonnes
// de 10 km (≈ 79 000 colonnes instanciées, maillage construit UNE fois), posé sur un socle de musée.
// Tout ce qui bouge passe par des uniforms (niveau de l'eau, sel, coupe, teinte) ou de petits maillages
// instanciés réécrits à l'image (vapeur, fleuves, bateaux, mur, parois d'eau, chute du goulet).

export { LOOK_MAQUETTE_SOLEIL, LOOK_MAQUETTE_CHALEUR, LOOK_MAQUETTE_ANCIEN, LOOKS_MAQUETTE } from './maquette/looks';
export type { NomLookMaquette } from './maquette/looks';
export { REPERES_MAQUETTE, CAMERAS_MAQUETTE } from './maquette/reperes';
export { niveauMer, hauteurEn, coupeZ } from './maquette/geo';

export type MaquetteProps = {
  /** image (globale de préférence : la vapeur et les fleuves ne sautent pas d'un plan à l'autre) */
  f: number;
  /** 0 = pleine aujourd'hui, 1 = presque vide (quelques lacs salés au plus profond) ; niveau = niveauMer(vide) */
  vide?: number;
  /** 0…1 : croûte blanche de sel sur le fond découvert (le plus profond d'abord) */
  sel?: number;
  /** 0…1 : petits cubes de vapeur qui montent de la mer */
  vapeur?: number;
  /** 0…1 : filets du Nil et du Rhône qui coulent vers la mer (1 = entiers) */
  fleuves?: number;
  /** 0…1 : la moitié sud de la maquette (Afrique) s'efface jusqu'à la ligne de coupe en long z = coupeZ(x) */
  coupe?: number;
  /** teinte du relief (le Look du Stage se choisit à part : LOOK_MAQUETTE_*) */
  look?: NomLookMaquette;
  /** 0…1 : force de la teinte ancienne (prioritaire sur `look`, pour un virage progressif) */
  ancien?: number;
  /** petits repères de villes côtières et port de Marseille détaillé (cachés en teinte ancienne) */
  villes?: boolean;
  /** 0…1 : petit mur de 12 blocs posé dans le goulet de Gibraltar */
  mur?: number;
  /** sol du musée sous le socle (défaut true) */
  sol?: boolean;
};

const ss = (a: number, b: number, t: number) => {
  const u = Math.max(0, Math.min(1, (t - a) / (b - a)));
  return u * u * (3 - 2 * u);
};
const cl = (v: number) => Math.max(0, Math.min(1, v));
const tmp = new THREE.Object3D();
const coulTmp = new THREE.Color();

// ——— relief ———
let relief: THREE.InstancedMesh | null = null;
function maillageRelief(): THREE.InstancedMesh {
  if (relief) return relief;
  const t = terrainMaquette();
  const geo = new THREE.BoxGeometry(1, 1, 1);
  geo.translate(0, 0.5, 0);
  const N = NX * NZ;
  const aCol = new Float32Array(N * 3), aH = new Float32Array(N);
  const m = new THREE.InstancedMesh(geo, materiauRelief(), N);
  for (let k = 0; k < NZ; k++)
    for (let i = 0; i < NX; i++) {
      const n = k * NX + i;
      const [x, z] = centreCase(i, k);
      tmp.position.set(x, FOND, z);
      tmp.scale.set(1, t.h[n] - FOND, 1);
      tmp.rotation.set(0, 0, 0);
      tmp.updateMatrix();
      m.setMatrixAt(n, tmp.matrix);
      aH[n] = t.h[n];
      aCol[n * 3] = t.col[n * 3]; aCol[n * 3 + 1] = t.col[n * 3 + 1]; aCol[n * 3 + 2] = t.col[n * 3 + 2];
    }
  geo.setAttribute('aCol', new THREE.InstancedBufferAttribute(aCol, 3));
  geo.setAttribute('aH', new THREE.InstancedBufferAttribute(aH, 1));
  m.instanceMatrix.needsUpdate = true;
  m.customDepthMaterial = materiauOmbreRelief();
  m.castShadow = true;
  m.receiveShadow = true;
  m.frustumCulled = false;
  relief = m;
  return relief;
}

// ——— eau : deux nappes (Atlantique à y = 0, Méditerranée au niveau courant) ———
function nappe(x0: number, x1: number): THREE.BufferGeometry {
  const g = new THREE.PlaneGeometry(x1 - x0, NZ, 1, 1);
  g.rotateX(-Math.PI / 2);
  g.translate((x0 + x1) / 2, 0, Z0 + NZ / 2);
  const n = g.attributes.position.count;
  g.setAttribute('eau', new THREE.BufferAttribute(new Float32Array(n * 2), 2));
  g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3).fill(1), 3));
  return g;
}
let nappes: { atl: THREE.BufferGeometry; med: THREE.BufferGeometry } | null = null;
const geoNappes = () => (nappes ??= { atl: nappe(X0, 0), med: nappe(0, X0 + NX) });

// ——— sol du musée : dégradé sombre et chaud (plus clair sous la maquette), sans brume ———
let matSol: THREE.MeshBasicMaterial | null = null;
function materiauSolMusee(): THREE.MeshBasicMaterial {
  if (matSol) return matSol;
  const cv = document.createElement('canvas');
  cv.width = cv.height = 512;
  const g = cv.getContext('2d')!;
  const d = g.createRadialGradient(256, 256, 0, 256, 256, 256);
  d.addColorStop(0, '#6a4c38');
  d.addColorStop(0.06, '#563d2d');
  d.addColorStop(0.18, '#3a2920');
  d.addColorStop(1, '#140e0b');
  g.fillStyle = d;
  g.fillRect(0, 0, 512, 512);
  const tx = new THREE.CanvasTexture(cv);
  tx.colorSpace = THREE.SRGBColorSpace;
  matSol = new THREE.MeshBasicMaterial({ map: tx, fog: false });
  return matSol;
}

// ——— petits maillages instanciés réutilisés ———
const BOITE = new THREE.BoxGeometry(1, 1, 1);
const matParoi = new THREE.MeshStandardMaterial({ color: '#1d6a95', transparent: true, opacity: 0.74, roughness: 0.2, depthWrite: false });
const matVapeur = new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: '#ffffff', emissiveIntensity: 0.18, roughness: 1, transparent: true, opacity: 0.86, depthWrite: false });
const matFleuve = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.25, emissive: '#1b5f9a', emissiveIntensity: 0.35 });
const matVille = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.85 });
const matMur = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.8 });
const matChute = new THREE.MeshStandardMaterial({ color: '#eaf6f8', emissive: '#bfe6f0', emissiveIntensity: 0.25, roughness: 0.6, transparent: true, opacity: 0.92, depthWrite: false });
const matRampe = new THREE.MeshStandardMaterial({ color: '#4aa8c8', roughness: 0.15, transparent: true, opacity: 0.85, depthWrite: false, side: THREE.DoubleSide });

function useInstancie(nMax: number, mat: THREE.Material, ombre: boolean, couleurs: boolean) {
  return useMemo(() => {
    const m = new THREE.InstancedMesh(BOITE, mat, nMax);
    m.frustumCulled = false;
    m.castShadow = ombre;
    m.receiveShadow = true;
    m.count = 0;
    if (couleurs) m.setColorAt(0, coulTmp.set('#ffffff'));
    return m;
  }, [nMax, mat, ombre, couleurs]);
}

type Pose = { p: [number, number, number]; s: [number, number, number]; r?: [number, number, number]; c?: string | THREE.Color };
function ecrire(m: THREE.InstancedMesh, poses: Pose[]) {
  const n = Math.min(poses.length, m.instanceMatrix.count);
  for (let i = 0; i < n; i++) {
    const q = poses[i];
    tmp.position.set(...q.p);
    tmp.scale.set(...q.s);
    tmp.rotation.set(...(q.r ?? [0, 0, 0]));
    tmp.updateMatrix();
    m.setMatrixAt(i, tmp.matrix);
    if (q.c !== undefined && m.instanceColor) m.setColorAt(i, typeof q.c === 'string' ? coulTmp.set(q.c) : q.c);
  }
  m.count = n;
  m.instanceMatrix.needsUpdate = true;
  if (m.instanceColor) m.instanceColor.needsUpdate = true;
}

// ——— villes (données fixes) ———
const VILLES: [number, number, number][] = [
  [2.17, 41.39, 1.0], [-0.37, 39.47, 0.7], [3.06, 36.75, 0.9], [10.18, 36.8, 0.7], [14.25, 40.85, 0.9], [12.3, 41.75, 0.8], [8.93, 44.41, 0.7],
  [7.26, 43.7, 0.6], [13.36, 38.12, 0.7], [23.7, 37.95, 1.0], [29.92, 31.2, 1.0], [35.5, 33.89, 0.7], [34.78, 32.08, 0.7], [12.33, 45.44, 0.6],
  [27.14, 38.42, 0.8], [13.18, 32.89, 0.7], [-4.42, 36.72, 0.6], [-0.65, 35.7, 0.6], [16.87, 41.12, 0.5], [22.95, 40.62, 0.7],
];
const MURS_VILLE = ['#eadfc8', '#dccbac', '#f0e8d6', '#d9c7a4', '#e6d6bb'];
const TOITS = ['#c4683f', '#b85a35', '#cf7a4b', '#a9553a'];

let villesFixes: Pose[] | null = null;
function posesVilles(): Pose[] {
  if (villesFixes) return villesFixes;
  const out: Pose[] = [];
  const maison = (x: number, z: number, y0: number, l: number, p: number, h: number, s: number) => {
    out.push({ p: [x, y0 + h / 2, z], s: [l, h, p], c: MURS_VILLE[Math.floor(h01(s, 1) * MURS_VILLE.length)] });
    out.push({ p: [x, y0 + h + 0.012, z], s: [l * 1.08, 0.024, p * 1.08], c: TOITS[Math.floor(h01(s, 2) * TOITS.length)] });
  };
  VILLES.forEach(([lon, lat, t], v) => {
    const cx = versX(lon), cz = versZ(lat);
    const n = Math.round(46 * t);
    for (let j = 0; j < n; j++) {
      const a = h01(v, j, 3) * Math.PI * 2, r = Math.sqrt(h01(v, j, 4)) * 1.4 * t;
      const x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r;
      const y0 = hauteurEn(x, z);
      if (y0 <= 0) continue;
      const big = h01(v, j, 5) > 0.9;
      maison(x, z, y0, 0.14 + 0.16 * h01(v, j, 6), 0.14 + 0.16 * h01(v, j, 7), big ? 0.3 + 0.2 * h01(v, j, 8) : 0.07 + 0.12 * h01(v, j, 8), v * 997 + j);
    }
  });
  // —— Marseille détaillé (cotes écrites avec z vers le nord, retournées à la pose : le kit a +Z = sud) ——
  const pm = (q: Pose) => out.push({ ...q, p: [q.p[0], q.p[1], -q.p[2]] });
  const pierre = '#cbbd9c', dalle = '#d9cfb3';
  pm({ p: [96, 0, 62 - 0.025], s: [2.0, 0.54, 0.05], c: pierre }); // quai nord
  pm({ p: [96, 0.125, 61 + 0.025], s: [2.0, 0.79, 0.05], c: pierre }); // quai sud
  pm({ p: [97 - 0.025, 0, 61.5], s: [0.05, 0.54, 1.0], c: pierre }); // quai du fond
  pm({ p: [96.1, 0.262, 62.12], s: [2.2, 0.025, 0.24], c: dalle });
  pm({ p: [97.12, 0.262, 61.5], s: [0.24, 0.025, 1.02], c: dalle });
  // bollards le long du quai du fond
  for (let j = 0; j < 7; j++) pm({ p: [97.03, 0.29, 61.1 + j * 0.13], s: [0.018, 0.035, 0.018], c: '#3b3b3e' });
  // fort Saint-Jean (entrée nord) et fort Saint-Nicolas (entrée sud)
  pm({ p: [95.22, 0.34, 62.2], s: [0.34, 0.18, 0.3], c: '#c9b48e' });
  pm({ p: [95.1, 0.5, 62.14], s: [0.1, 0.16, 0.1], c: '#d4c09a' });
  for (let j = 0; j < 4; j++) pm({ p: [95.08 + j * 0.09, 0.45, 62.06], s: [0.04, 0.04, 0.04], c: '#c9b48e' });
  pm({ p: [95.32, 0.58, 60.82], s: [0.34, 0.16, 0.3], c: '#c3ad86' });
  // Notre-Dame-de-la-Garde sur sa colline (case h = 0,75)
  pm({ p: [96.48, 0.83, 60.5], s: [0.3, 0.16, 0.14], c: '#e6dfcf' });
  pm({ p: [96.48, 0.83, 60.5], s: [0.31, 0.03, 0.15], c: '#9a8f80' });
  pm({ p: [96.63, 0.99, 60.5], s: [0.09, 0.32, 0.09], c: '#ebe5d6' });
  pm({ p: [96.63, 1.18, 60.5], s: [0.045, 0.07, 0.045], c: '#e2b13c' });
  // la cathédrale de la Major (bandes)
  pm({ p: [95.55, 0.33, 62.45], s: [0.3, 0.14, 0.12], c: '#d8c9a8' });
  pm({ p: [95.5, 0.44, 62.45], s: [0.08, 0.1, 0.08], c: '#7f8a6c' });
  // la ville : maisons serrées autour du port
  const cases: [number, number][] = [];
  for (let x = 95.5; x <= 100.5; x += 1) for (let z = 62.5; z <= 64.5; z += 1) cases.push([x, z]);
  cases.push([97.5, 61.5], [98.5, 61.5], [99.5, 61.5], [100.5, 61.5], [97.5, 60.5], [95.5, 60.5]);
  cases.forEach(([x, z], ci) => {
    const y0 = hauteurEn(x, -z);
    if (y0 <= 0 || y0 > 0.6) return;
    for (let j = 0; j < 22; j++) {
      const s = ci * 131 + j;
      const hx = x - 0.45 + 0.9 * h01(s, 11), hz = z - 0.45 + 0.9 * h01(s, 12);
      if (hz < 62.3 && hz > 60.95 && hx < 97.3) continue; // le port et ses quais restent libres
      if (Math.abs(hx - 95.25) < 0.25 && Math.abs(hz - 62.2) < 0.25) continue;
      maison(hx, -hz, y0, 0.06 + 0.05 * h01(s, 13), 0.06 + 0.05 * h01(s, 14), 0.04 + 0.06 * h01(s, 15) + (h01(s, 16) > 0.94 ? 0.12 : 0), s + 5000);
    }
  });
  villesFixes = out;
  return out;
}

// bateaux du Vieux-Port : [x, z, cap]
const BATEAUX: [number, number, number][] = [];
for (let j = 0; j < 7; j++) BATEAUX.push([95.35 + j * 0.24, 61.83, 1.57]);
for (let j = 0; j < 6; j++) BATEAUX.push([95.4 + j * 0.27, 61.17, 1.57]);
BATEAUX.push([96.75, 61.5, 0], [96.2, 61.5, 0.3]);

// ——— fleuves : polylignes (lon, lat) ———
const FLEUVES: [number, number][][] = [
  [[4.85, 45.95], [4.82, 45.4], [4.76, 44.8], [4.7, 44.1], [4.65, 43.6], [4.6, 43.36]], // Rhône
  [[31.25, 29.35], [31.2, 30.1], [30.95, 30.6], [30.6, 31.15], [30.38, 31.48]], // Nil, branche de Rosette
  [[31.2, 30.1], [31.45, 30.75], [31.8, 31.5]], // Nil, branche de Damiette
];
type PtFleuve = { x: number; z: number; y: number; s: number; r: number };
let ptsFleuves: PtFleuve[] | null = null;
function pointsFleuves(): PtFleuve[] {
  if (ptsFleuves) return ptsFleuves;
  const out: PtFleuve[] = [];
  FLEUVES.forEach((pl, r) => {
    const pts = pl.map(([lo, la]) => [versX(lo), versZ(la)] as const);
    let L = 0;
    const seg: number[] = [];
    for (let i = 0; i + 1 < pts.length; i++) seg.push(Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]));
    const tot = seg.reduce((a, b) => a + b, 0);
    const d0 = r === 2 ? 0.55 : 0; // la branche de Damiette part au milieu du Nil
    for (let i = 0; i < seg.length; i++) {
      const nb = Math.ceil(seg[i] / 0.35);
      for (let j = 0; j < nb; j++) {
        const u = j / nb;
        const x = pts[i][0] + (pts[i + 1][0] - pts[i][0]) * u, z = pts[i][1] + (pts[i + 1][1] - pts[i][1]) * u;
        const s = d0 + (1 - d0) * ((L + seg[i] * u) / tot);
        out.push({ x, z, y: Math.max(0.25, hauteurEn(x, z)), s, r });
      }
      L += seg[i];
    }
  });
  ptsFleuves = out;
  return out;
}

// cases de mer d'où part la vapeur
let casesVapeur: [number, number, number][] | null = null;
function sourcesVapeur(): [number, number, number][] {
  if (casesVapeur) return casesVapeur;
  const t = terrainMaquette();
  const out: [number, number, number][] = [];
  for (let k = 0; k < NZ; k += 2)
    for (let i = 0; i < NX; i += 2) {
      const n = k * NX + i;
      const [x, z] = centreCase(i, k);
      if (t.mer[n] && x > 2 && t.h[n] < -0.5) out.push([x, z, t.h[n]]);
    }
  casesVapeur = out;
  return out;
}

export const MaquetteMediterranee: React.FC<MaquetteProps> = ({
  f, vide = 0, sel = 0, vapeur = 0, fleuves = 0, coupe = 0, look = 'soleil', ancien, villes = true, mur = 0, sol = true,
}) => {
  const t = terrainMaquette();
  const niveau = niveauMer(vide);
  const fAncien = ancien ?? (look === 'ancien' ? 1 : 0);
  const voirVilles = villes && fAncien < 0.5;
  // uniforms partagés (réglés à chaque rendu : fonction pure des props)
  MQ_U.uMqNiveau.value = niveau;
  MQ_U.uMqSel.value = sel;
  MQ_U.uMqAncien.value = fAncien;
  MQ_U.uMqChaleur.value = look === 'chaleur' ? 1 : 0;
  MQ_U.uMqCoupe.value = cl(coupe);
  MQ_U.uMqSaumure.value = ss(0.72, 1, vide);

  const mRelief = maillageRelief();
  const matEau = materiauEauMaquette();
  const g = geoNappes();

  const mParois = useInstancie(2 * NX + 2 * NZ + NX + 8, matParoi, false, false);
  const mVapeur = useInstancie(520, matVapeur, false, false);
  const mFleuve = useInstancie(1200, matFleuve, false, true);
  const mVille = useInstancie(4000, matVille, true, true);
  const mBateau = useInstancie(60, matVille, true, true);
  const mMur = useInstancie(12, matMur, true, true);
  const mChute = useInstancie(260, matChute, false, false);

  useLayoutEffect(() => {
    // —— parois d'eau : bords de la maquette et ligne de coupe ——
    const parois: Pose[] = [];
    const lv = (x: number) => (x < 0 ? 0 : niveau);
    const cachee = (x: number, z: number) => coupe > 0.001 && z > coupeZ(x) + (1 - cl(coupe)) * 220;
    for (let k = 0; k < NZ; k++)
      for (const i of [0, NX - 1]) {
        const n = k * NX + i;
        const [x, z] = centreCase(i, k);
        const top = lv(x), h = t.h[n];
        if (h < top - 0.02 && !cachee(x, z)) parois.push({ p: [i === 0 ? X0 - 0.02 : X0 + NX + 0.02, (h + top) / 2, z], s: [0.04, top - h, 1] });
      }
    for (let i = 0; i < NX; i++)
      for (const k of [0, NZ - 1]) {
        const n = k * NX + i;
        const [x, z] = centreCase(i, k);
        const top = lv(x), h = t.h[n];
        if (h < top - 0.02 && !cachee(x, z)) parois.push({ p: [x, (h + top) / 2, k === 0 ? Z0 - 0.02 : Z0 + NZ + 0.02], s: [1, top - h, 0.04] });
      }
    if (coupe > 0.001)
      for (let i = 0; i < NX; i++) {
        const x = X0 + i + 0.5;
        const zb = coupeZ(x) + (1 - cl(coupe)) * 220;
        const kk = Math.floor(zb - Z0 - 0.5);
        if (kk < 0 || kk >= NZ) continue;
        const h = t.h[kk * NX + i], top = lv(x);
        if (h < top - 0.02) parois.push({ p: [x, (h + top) / 2, Z0 + kk + 1.02], s: [1, top - h, 0.04] });
      }
    ecrire(mParois, parois);

    // —— vapeur : petits cubes blancs qui montent de l'eau et se défont ——
    const vap: Pose[] = [];
    if (vapeur > 0.001) {
      const src = sourcesVapeur();
      const nb = Math.round(520 * cl(vapeur));
      for (let j = 0; j < nb; j++) {
        const [x0, z0, hc] = src[Math.floor(h01(j, 1, 21) * src.length)];
        if (hc > niveau - 0.1 && x0 > 0) continue; // case à sec : plus de vapeur
        if (cachee(x0, z0)) continue;
        const P = 70 + 50 * h01(j, 2, 21);
        const ph = (f / P + h01(j, 3, 21)) % 1;
        const mont = 1 + 9 * ph * (0.7 + 0.6 * h01(j, 4, 21));
        const taille = (0.45 + 0.85 * h01(j, 5, 21)) * Math.sin(Math.PI * Math.min(1, ph * 1.15)) ** 0.6;
        if (taille < 0.03) continue;
        vap.push({ p: [x0 + ph * 3.5 + (h01(j, 6, 21) - 0.5), Math.max(niveau, 0 * hc) + mont, z0 + (h01(j, 7, 21) - 0.5)], s: [taille, taille, taille], r: [ph * 1.4, ph * 2.1 + j, 0] });
      }
    }
    ecrire(mVapeur, vap);

    // —— fleuves : filet bleu qui avance de la source à la mer, pulsations qui descendent ——
    const fl: Pose[] = [];
    if (fleuves > 0.001) {
      for (const q of pointsFleuves()) {
        const front = fleuves * 1.08;
        if (q.s > front) continue;
        const tete = ss(front, front - 0.06, q.s);
        const puls = 0.5 + 0.5 * Math.sin((q.s * 26 - f * 0.22) * 2.0);
        coulTmp.setRGB(0.12 + 0.25 * puls, 0.42 + 0.3 * puls, 0.78 + 0.15 * puls);
        const l = q.r === 0 ? 0.45 : 0.55;
        fl.push({ p: [q.x, q.y + 0.03, q.z], s: [l * tete, 0.06, l * tete], c: coulTmp.clone() });
      }
    }
    ecrire(mFleuve, fl);

    // —— villes et bateaux ——
    ecrire(mVille, voirVilles ? posesVilles() : []);
    const bat: Pose[] = [];
    if (voirVilles) {
      const fondPort = -0.25;
      const echoue = niveau < fondPort + 0.03;
      BATEAUX.forEach(([x, z, cap], j) => {
        const y = Math.max(niveau, fondPort) + 0.02 + (echoue ? 0 : 0.006 * Math.sin(f * 0.12 + j));
        const gite = echoue ? (h01(j, 9) - 0.5) * 0.9 : 0.04 * Math.sin(f * 0.1 + j * 1.7);
        bat.push({ p: [x, y, -z], s: [0.15, 0.04, 0.055], r: [gite, cap, 0], c: j % 3 === 0 ? '#2f5d8a' : '#f2efe8' });
        bat.push({ p: [x, y + 0.08, -z], s: [0.008, 0.13, 0.008], r: [gite, cap, 0], c: '#e9e4d8' });
      });
    }
    ecrire(mBateau, bat);

    // —— mur du goulet : 12 blocs qui tombent un à un avec rebond ——
    const mu: Pose[] = [];
    if (mur > 0.001) {
      for (let j = 0; j < 12; j++) {
        const p = cl(mur * 12 - j);
        if (p <= 0) continue;
        const col = j % 4, rang = Math.floor(j / 4);
        const yt = -0.75 + 0.25 + rang * 0.5;
        let y = yt, sq = 1;
        if (p < 0.65) y = yt + 2.4 * (1 - (p / 0.65) ** 2);
        else {
          const u = (p - 0.65) / 0.35;
          y = yt + 0.18 * Math.sin(Math.PI * u) * (1 - u);
          sq = 1 - 0.18 * Math.sin(Math.PI * Math.min(1, u * 3)) * (1 - u);
        }
        const v = 0.85 + 0.25 * h01(j, 31);
        coulTmp.setRGB(0.42 * v, 0.43 * v, 0.45 * v);
        mu.push({ p: [0, y - (1 - sq) * 0.24, 19.25 + col * 0.5], s: [0.48 * (2 - sq), 0.48 * sq, 0.48 * (2 - sq)], c: coulTmp.clone() });
      }
    }
    ecrire(mMur, mu);

    // —— chute du goulet quand l'Atlantique entre dans le bassin vidé (mur ouvert) ——
    const ch: Pose[] = [];
    const chute = (1 - cl(mur * 2)) * ss(-0.15, -0.9, niveau);
    if (chute > 0.001) {
      const yb = Math.max(niveau, -2.6);
      for (let j = 0; j < 260; j++) {
        const ph = (f / (26 + 14 * h01(j, 41)) + h01(j, 42)) % 1;
        const x = 0.5 + ph * 13;
        const y = (yb + 0.1) * Math.pow(ph, 0.8) + 0.1 + h01(j, 43) * 0.25;
        const larg = 2 + ph * 3;
        const z = 20 + (h01(j, 44) - 0.5) * larg;
        const s = (0.18 + 0.32 * h01(j, 45)) * chute * (0.6 + 0.8 * ph);
        ch.push({ p: [x, y, z], s: [s, s, s], r: [ph * 3, j, 0] });
      }
    }
    ecrire(mChute, ch);
  });

  // rampe d'eau de la chute (une seule boîte inclinée)
  const chute = (1 - cl(mur * 2)) * ss(-0.15, -0.9, niveau);
  const yb = Math.max(niveau, -2.6);
  const rampe = useMemo(() => {
    const L = Math.hypot(13, yb);
    return { L, ang: Math.atan2(-yb, 13) };
  }, [yb]);

  return (
    <group>
      <primitive object={mRelief} />
      {/* socle de musée : bois sombre, filet de laiton */}
      <mesh position={[X0 + NX / 2, FOND - 0.75, Z0 + NZ / 2]} receiveShadow castShadow>
        <boxGeometry args={[NX + 3, 1.5, NZ + 3]} />
        <meshStandardMaterial color="#4a3526" roughness={0.55} />
      </mesh>
      <mesh position={[X0 + NX / 2, FOND - 0.12, Z0 + NZ / 2]} receiveShadow>
        <boxGeometry args={[NX + 3.4, 0.2, NZ + 3.4]} />
        <meshStandardMaterial color="#b38f4a" metalness={0.7} roughness={0.35} />
      </mesh>
      {sol ? (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[X0 + NX / 2, FOND - 1.5, Z0 + NZ / 2]} material={materiauSolMusee()}>
          <planeGeometry args={[7000, 7000]} />
        </mesh>
      ) : null}
      {/* eau */}
      <mesh geometry={g.atl} material={matEau} receiveShadow renderOrder={2} />
      <mesh geometry={g.med} material={matEau} position={[0, niveau, 0]} receiveShadow renderOrder={2} />
      <primitive object={mParois} renderOrder={3} />
      <primitive object={mVapeur} renderOrder={4} />
      <primitive object={mFleuve} />
      <primitive object={mVille} />
      <primitive object={mBateau} />
      <primitive object={mMur} />
      {chute > 0.001 ? (
        <>
          <mesh material={matRampe} position={[0.5 + 6.5, yb / 2 + 0.05, 20]} rotation={[0, 0, -rampe.ang]} renderOrder={3}>
            <boxGeometry args={[rampe.L, 0.06, 2.6]} />
          </mesh>
          <primitive object={mChute} renderOrder={4} />
        </>
      ) : null}
    </group>
  );
};

/** Pour l'habillage : point du monde de la maquette d'une longitude / latitude (au niveau de la mer). */
export const pointMaquette = (lon: number, lat: number, y = 0): [number, number, number] => [versX(lon), y, versZ(lat)];
export const ECHELLE_MAQUETTE = { horizontale_km: 10, verticale_m: 500, kmParDegreLon: KX * 10 };
export { caseDe };
