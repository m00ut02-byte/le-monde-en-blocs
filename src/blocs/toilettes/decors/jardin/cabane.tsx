import React from 'react';
import * as THREE from 'three';
import { Pave, geoPaves } from '../../../maison/decors/maison/paves';
import { CJ, H } from './outils';

// La cabane de fond de jardin (planches verticales, toit à une pente, porte à croissant de lune) et le trou peint.

const C = CJ.cabane;
const BOIS = ['#a8774a', '#9a6b40', '#b58552', '#8e6239', '#a06f45'];
const bois = (i: number, j: number) => BOIS[Math.floor(H(i, j, 61) * BOIS.length)];
const hauteur = (z: number) => C.hArriere + ((C.hAvant - C.hArriere) * (z + C.l / 2)) / C.l;

let geos: ReturnType<typeof construire> | null = null;
function construire() {
  const d = C.l / 2, ep = 0.05, pl = 0.18, jeu = 0.025;
  const corps: Pave[] = [
    { a: [-d - 0.06, 0, -d - 0.06], b: [d + 0.06, 0.08, d + 0.06], c: '#8f8a80' },
    { a: [-d + 0.04, 0.08, -d + 0.04], b: [d - 0.04, C.hArriere - 0.05, d - 0.04], c: '#22170e' },
  ];
  // planches des côtés (x = ±d) et du fond (z = −d)
  for (let k = 0; k * (pl + jeu) < C.l; k++) {
    const z0 = -d + k * (pl + jeu), z1 = Math.min(d, z0 + pl), h = hauteur((z0 + z1) / 2);
    corps.push({ a: [d - ep, 0.08, z0], b: [d, h, z1], c: bois(k, 1) });
    corps.push({ a: [-d, 0.08, z0], b: [-d + ep, h, z1], c: bois(k, 2) });
    const x0 = -d + k * (pl + jeu), x1 = Math.min(d, x0 + pl);
    corps.push({ a: [x0, 0.08, -d], b: [x1, C.hArriere, -d + ep], c: bois(k, 3) });
  }
  // façade (z = +d) avec l'ouverture de la porte, linteau
  const xp = 0.33, hp = 1.85;
  for (const [x0, x1, i] of [[-d, -xp, 4], [xp, d, 5]] as [number, number, number][]) {
    for (let x = x0, k = 0; x < x1 - 0.01; x += pl + jeu, k++) corps.push({ a: [x, 0.08, d - ep], b: [Math.min(x1, x + pl), C.hAvant, d], c: bois(k, i) });
  }
  corps.push({ a: [-xp - 0.02, hp, d - ep], b: [xp + 0.02, C.hAvant, d], c: '#94653d' });
  // poteaux d'angle
  for (const [x, z] of [[-d, -d], [d, -d], [-d, d], [d, d]] as [number, number][])
    corps.push({ a: [x - 0.045, 0.08, z - 0.045], b: [x + 0.045, hauteur(z) - 0.02, z + 0.045], c: '#6e4a2c' });
  // porte (origine à la charnière x = −xp, z = d)
  const porte: Pave[] = [];
  const lp = 2 * xp;
  for (let k = 0; k < 3; k++) porte.push({ a: [k * (lp / 3) + 0.006, 0.1, -0.045], b: [(k + 1) * (lp / 3) - 0.006, hp - 0.02, 0], c: bois(k, 9) });
  porte.push({ a: [0.03, 0.32, 0], b: [lp - 0.03, 0.42, 0.03], c: '#7f5733' }, { a: [0.03, 1.42, 0], b: [lp - 0.03, 1.52, 0.03], c: '#7f5733' });
  // diagonale du Z (petits pavés en escalier)
  for (let i = 0; i < 12; i++) {
    const t = i / 11, x = 0.06 + t * (lp - 0.12), y = 0.42 + t * 1.0;
    porte.push({ a: [x - 0.04, y - 0.045, 0], b: [x + 0.04, y + 0.045, 0.028], c: '#7f5733' });
  }
  // croissant de lune découpé (cases sombres)
  const cx = lp / 2, cy = 1.66, R = 0.11, r = 0.092, g = 0.018;
  for (let a = -R; a <= R; a += g)
    for (let b = -R; b <= R; b += g) {
      const dans = Math.hypot(a, b) < R && Math.hypot(a - 0.055, b - 0.03) > r;
      if (dans) porte.push({ a: [cx + a, cy + b, -0.05], b: [cx + a + g, cy + b + g, 0.004], c: '#120c07' });
    }
  porte.push({ a: [lp - 0.1, 0.92, 0.004], b: [lp - 0.06, 1.0, 0.05], c: '#3b3b3b' });
  // toit (pivote autour de son centre)
  const toit: Pave[] = [];
  for (let k = 0; k < 8; k++) {
    const x0 = -d - 0.12 + k * ((C.l + 0.24) / 8);
    toit.push({ a: [x0, 0, -d - 0.14], b: [x0 + (C.l + 0.24) / 8 - 0.01, 0.06, d + 0.16], c: k % 2 ? '#6d4a2f' : '#7b5536' });
  }
  const neige = geoPaves([{ a: [-d - 0.1, 0.06, -d - 0.12], b: [d + 0.1, 0.16, d + 0.14], c: '#f4f8ff' }]);
  return { corps: geoPaves(corps), porte: geoPaves(porte), toit: geoPaves(toit), neige };
}
const geosCabane = () => (geos ??= construire());

let matC: THREE.MeshStandardMaterial | null = null;
const matCabane = () => (matC ??= new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, envMapIntensity: 0.25 }));

export type PropsCabane = { h: number; sq: number; echelle: number; porte: number; neige: number };

/** Cabane posée en (C.x, C.z) ; h = hauteur de chute, sq = écrasement vertical, echelle = disparition. */
export const Cabane: React.FC<PropsCabane> = ({ h, sq, echelle, porte, neige }) => {
  const g = geosCabane();
  if (echelle <= 0.001) return null;
  const pente = Math.atan2(C.hAvant - C.hArriere, C.l);
  const lx = 1 / Math.sqrt(sq);
  return (
    <group position={[C.x, h, C.z]} scale={[echelle * lx, echelle * sq, echelle * lx]}>
      <mesh geometry={g.corps} material={matCabane()} castShadow receiveShadow />
      <group position={[-0.33, 0, C.l / 2]} rotation={[0, -porte * 1.1, 0]}>
        <mesh geometry={g.porte} material={matCabane()} castShadow receiveShadow />
      </group>
      <group position={[0, (C.hAvant + C.hArriere) / 2, 0]} rotation={[-pente, 0, 0]}>
        <mesh geometry={g.toit} material={matCabane()} castShadow receiveShadow />
        {neige > 0.01 ? <mesh geometry={g.neige} material={matCabane()} scale={[1, neige, 1]} receiveShadow /> : null}
      </group>
    </group>
  );
};

// ————————————————— trou peint (vu d'en haut) —————————————————
let texT: THREE.DataTexture | null = null;
function texTrou() {
  if (texT) return texT;
  const n = 32, data = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const bord = Math.min(x, y, n - 1 - x, n - 1 - y);
      // paroi du fond (y haut de l'image) éclairée, parois latérales plus sombres, fond très sombre
      let c: [number, number, number];
      if (bord < 2) c = [120, 84, 52];
      else if (bord < 9) {
        const k = 1 - (bord - 2) / 9;
        const cote = y > n - 10 ? 1.15 : x < 10 ? 0.75 : 0.9;
        c = [(70 + 40 * k) * cote, (46 + 28 * k) * cote, (28 + 16 * k) * cote];
      } else c = [26, 17, 11];
      const v = 0.85 + 0.3 * H(x, y, 71);
      data.set([Math.min(255, c[0] * v), Math.min(255, c[1] * v), Math.min(255, c[2] * v), 255], (y * n + x) * 4);
    }
  texT = new THREE.DataTexture(data, n, n, THREE.RGBAFormat);
  texT.magFilter = THREE.NearestFilter;
  texT.colorSpace = THREE.SRGBColorSpace;
  texT.needsUpdate = true;
  return texT;
}
let matT: THREE.MeshStandardMaterial | null = null;
const matTrou = () => (matT ??= new THREE.MeshStandardMaterial({ map: texTrou(), roughness: 1, envMapIntensity: 0 }));
const planY = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);

export const TrouPeint: React.FC<{ ouverture: number }> = ({ ouverture }) =>
  ouverture > 0.001 ? (
    <mesh geometry={planY} material={matTrou()} position={[CJ.trou.x, 0.007, CJ.trou.z]} scale={[CJ.trou.l * ouverture, 1, CJ.trou.l * ouverture]} receiveShadow />
  ) : null;
