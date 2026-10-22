import * as THREE from 'three';
import { fbm, hash2, vnoise } from '../../../kit/noise';
import { tileUV } from '../../../kit/textures';
import { champ, Matiere, Tampon } from '../../../pont/decors/arizona/mailleur';
import { atlasArizona } from '../../../pont/decors/arizona/textures';
import type { Boite } from './commun';
import { DEMI_PLACE, Z_PLACE, Z_SUD } from './facades';

// LA BOUE : champ de hauteurs en colonnes de 0,25 (mailleur de l'Arizona réutilisé tel quel), relief quantifié au
// seizième : ornières qui serpentent, bourrelets, traces de sabots, creux des flaques, bourrelets autour de ce qui est
// embourbé. Rue de z = 2 à 14 (y ≈ 0) ; la place au sud (|x| < 22) de z = 14 à 48.

export type Flaque = { x: number; z: number; rx: number; rz: number };
/** creux bordé de boue repoussée autour d'une chose embourbée (mule, roue) : centre, demi-axes, lacet (degrés) */
export type Bourrelet = { x: number; z: number; rx: number; rz: number; yaw: number };

/** les deux ornières de la rue (une paire de roues, écartement 1,6), axes moyens */
export const ORNIERES = [7.2, 8.8];
const zOrniere = (zt: number, x: number) => zt + 0.35 * Math.sin(x / 11 + 1.3);

function flaquesRue(): Flaque[] {
  const l: Flaque[] = [];
  for (let i = 0; i < 40; i++) {
    const h = (k: number) => hash2(i, k, 921);
    const x = -100 + 200 * h(1);
    if (h(5) < 0.45) {
      const zt = ORNIERES[Math.floor(h(6) * ORNIERES.length) % ORNIERES.length];
      l.push({ x, z: zOrniere(zt, x), rx: 1.1 + 2.2 * h(3), rz: 0.32 + 0.15 * h(4) });
    } else l.push({ x, z: 3.2 + 9.6 * h(2), rx: 0.6 + 1.5 * h(3), rz: 0.45 + 0.85 * h(4) });
  }
  for (let i = 0; i < 16; i++) {
    const h = (k: number) => hash2(i, k, 927);
    l.push({ x: -19 + 38 * h(1), z: 16 + 30 * h(2), rx: 0.7 + 1.7 * h(3), rz: 0.5 + 1.2 * h(4) });
  }
  // flaques posées pour les plans (premier plan de S04, de la place pour S01 / S06 / S09 / S10)
  l.push({ x: 41.5, z: 11.6, rx: 2.4, rz: 1.05 }, { x: 47.5, z: 4.4, rx: 1.4, rz: 0.6 }, { x: 52, z: 9.3, rx: 2.2, rz: 0.7 });
  l.push({ x: -3.2, z: 19.5, rx: 2.1, rz: 1.0 }, { x: 4.4, z: 15.2, rx: 1.6, rz: 0.75 }, { x: 1.5, z: 24.5, rx: 2.6, rz: 1.1 });
  return l;
}
export const FLAQUES = flaquesRue();

/** hauteur brute (non quantifiée) de la boue en (x, z) : bosses larges et douces, deux ornières longues */
function brute(x: number, z: number, bourrelets: Bourrelet[]): number {
  let h = 0.1 * (fbm(x / 3.2, z / 2.4, 901, 3) - 0.5) + 0.04 * (vnoise(x / 1.1, z / 1.1, 903) - 0.5);
  const place = Math.abs(x) < DEMI_PLACE + 0.01 && z > 13.5;
  if (z < 2.9) h += 0.07 * (1 - (z - 2) / 0.9);
  if (!place && z > 13.1) h += 0.07 * ((z - 13.1) / 0.9);
  const orniere = (d: number) => {
    // creux de 0,32 de demi-largeur, fond à −0,13, bourrelet de +0,06 sur chaque bord
    if (d < 0.32) h = Math.min(h, -0.13 + 0.13 * (d / 0.32) ** 2);
    else if (d < 0.62) h = Math.max(h, h + 0.06 * Math.sin(((d - 0.32) / 0.3) * Math.PI));
  };
  if (!place || z < 15) for (const zt of ORNIERES) orniere(Math.abs(z - zOrniere(zt, x)));
  if (place && z > 14.5) for (const xt of [-1.8, -0.2]) orniere(Math.abs(x - (xt + 0.4 * Math.sin(z / 7 + 1))));
  for (const f of FLAQUES) {
    const e = ((x - f.x) / f.rx) ** 2 + ((z - f.z) / f.rz) ** 2;
    if (e < 1) h = Math.min(h, -0.16 + 0.06 * e);
    else if (e < 1.7) h = Math.max(h, 0.045);
  }
  for (const b of bourrelets) {
    const a = (b.yaw * Math.PI) / 180, dx = x - b.x, dz = z - b.z;
    const u = dx * Math.cos(a) - dz * Math.sin(a), v = dx * Math.sin(a) + dz * Math.cos(a);
    const e = Math.sqrt((u / b.rx) ** 2 + (v / b.rz) ** 2);
    if (e < 1) h = Math.min(h, -0.02);
    else if (e < 1.9) h = Math.max(h, 0.05 + 0.13 * Math.sin(((e - 1) / 0.9) * Math.PI));
  }
  return h;
}

const Q = 32;
/** hauteur quantifiée de la boue (celle du maillage) */
export const hauteurBoue = (x: number, z: number, bourrelets: Bourrelet[] = []) => Math.round(brute(x, z, bourrelets) * Q) / Q;

const M_BOUE: Matiere = { haut: ['fond'], cote: ['fond'] };
const M_TRACE: Matiere = { haut: ['fondTraces'], cote: ['fond'], rot: 1 };

const teinte = (x: number, y: number, z: number, face: 0 | 1): [number, number, number] => {
  // multiplicateurs LINÉAIRES de la tuile orangée de l'Arizona → brun chaud et sombre, continu (pas de saut par colonne)
  const k = (0.7 + 0.25 * fbm(x / 7, z / 7, 911, 2)) * (0.86 + 1.1 * Math.max(-0.12, Math.min(0.12, y))) * (face === 1 ? 0.94 : 1);
  return [k * 0.3, k * 0.36, k * 0.4];
};

/** Maillage de la boue (une géométrie) pour une liste de bourrelets. */
export function maillageBoue(bourrelets: Bourrelet[]): THREE.BufferGeometry {
  const t = new Tampon();
  const H = (x: number, z: number) => hauteurBoue(x, z, bourrelets);
  const zone = (x0: number, z0: number, nx: number, nz: number, c: number, graine: number) =>
    champ(t, {
      x0, z0, nx, nz, c, graine,
      h: (i, j) => H(x0 + (i + 0.5) * c, z0 + (j + 0.5) * c),
      mat: (i, j, h) => {
        const z = z0 + (j + 0.5) * c, x = x0 + (i + 0.5) * c;
        const surOrn = z < 14.5 && ORNIERES.some((zt) => Math.abs(z - zOrniere(zt, x)) < 0.2);
        return surOrn && h < -0.05 ? M_TRACE : M_BOUE;
      },
      teinte,
    });
  zone(-64, 2, 544, 48, 0.25, 1); // rue détaillée (x −64…72)
  zone(-112, 2, 96, 24, 0.5, 2); // rue lointaine ouest
  zone(72, 2, 80, 24, 0.5, 3); // rue lointaine est
  zone(-DEMI_PLACE, 14, 176, 64, 0.25, 4); // place, partie proche (z 14…30)
  zone(-DEMI_PLACE, 30, 88, (Z_PLACE - 30) * 2, 0.5, 5); // place, fond
  return t.geometrie();
}

let matBoue: THREE.MeshStandardMaterial | null = null;
/** Boue luisante : la rugosité suit le vert de l'atlas (plus mouillée dans les creux sombres). */
export function matiereBoue(): THREE.MeshStandardMaterial {
  matBoue ??= new THREE.MeshStandardMaterial({ map: atlasArizona(), roughnessMap: atlasArizona(), vertexColors: true, roughness: 3.4, metalness: 0, envMapIntensity: 0.55 });
  return matBoue;
}

/** Disques d'eau des flaques (eau du kit) : bord posé sur le bourrelet de la flaque. */
export function geoFlaques(liste: Flaque[], echelle = 1.28, avecEau = true): THREE.BufferGeometry {
  const pos: number[] = [], nor: number[] = [], uv: number[] = [], col: number[] = [], eau: number[] = [], idx: number[] = [];
  const r = tileUV('water');
  const um = (r[0] + r[2]) / 2, vm = (r[1] + r[3]) / 2;
  const N = 22;
  let b = 0;
  for (const f of liste) {
    const pts: [number, number][] = [[f.x, f.z]];
    for (let k = 0; k < N; k++) {
      const a = (k / N) * Math.PI * 2;
      const w = 1 + 0.08 * Math.sin(a * 3 + f.x);
      pts.push([f.x + Math.cos(a) * f.rx * echelle * w, f.z + Math.sin(a) * f.rz * echelle * w]);
    }
    for (const [x, z] of pts) {
      pos.push(x, 0, z);
      nor.push(0, 1, 0);
      if (avecEau) uv.push(um, vm);
      else uv.push(x * 0.5, z * 0.5);
      col.push(1, 1, 1);
      eau.push(0.12, 6);
    }
    for (let k = 0; k < N; k++) idx.push(b, b + 1 + ((k + 1) % N), b + 1 + k);
    b += N + 1;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  if (avecEau) g.setAttribute('eau', new THREE.Float32BufferAttribute(eau, 2));
  g.setIndex(idx);
  g.computeBoundingSphere();
  return g;
}

/** Paille, crottin, cailloux, éclats de planche posés sur la boue (pavés fusionnés). */
export function semisBoue(bourrelets: Bourrelet[]): Boite[] {
  const l: Boite[] = [];
  const PAILLE = ['#8a7448', '#7a6640', '#94804e', '#6e5c3a'];
  for (let i = 0; i < 700; i++) {
    const h = (k: number) => hash2(i, k, 961);
    const place = h(9) < 0.3;
    const x = place ? -DEMI_PLACE + 44 * h(1) : -90 + 180 * h(1);
    const z = place ? 14 + 30 * h(2) : 2.2 + 11.6 * h(2);
    const y = hauteurBoue(x, z, bourrelets);
    if (y < -0.06) continue; // pas dans l'eau
    const t = h(3);
    if (t < 0.7) {
      const L = 0.08 + 0.12 * h(4), long = h(5) < 0.5;
      const c = PAILLE[Math.floor(h(6) * 4)];
      l.push({ a: [x, y - 0.006, z], b: long ? [x + L, y + 0.01, z + 0.014] : [x + 0.014, y + 0.01, z + L], c });
    } else if (t < 0.85) {
      const s = 0.05 + 0.04 * h(4);
      l.push({ a: [x - s, y - 0.015, z - s], b: [x + s, y + s * 0.5, z + s], c: h(5) < 0.5 ? '#3a2c1e' : '#4a3826' });
    } else {
      const s = 0.04 + 0.05 * h(4);
      l.push({ a: [x - s, y - 0.03, z - s * 0.8], b: [x + s, y + s * 0.5, z + s * 0.8], c: h(5) < 0.5 ? '#6e665c' : '#5a544c' });
    }
  }
  return l;
}

/** Trottoirs de planches (dessus à 0,25) : nord (z 0…2) partout, sud (z 14…16) hors de la place. */
export function trottoirs(): Boite[] {
  const l: Boite[] = [];
  const BOIS = ['#7a6248', '#6e5840', '#86704f', '#665238', '#8a7456'];
  const rangee = (z0: number, z1: number, xs: [number, number][], graine: number) => {
    for (const [xa, xb] of xs) {
      let i = 0;
      for (let x = xa; x < xb - 0.05; x += 0.31, i++) {
        const h = (k: number) => hash2(i + graine, k, 971);
        const manque = h(1) < 0.025 && Math.abs(x) > 8;
        const dy = -0.015 * h(2);
        if (!manque) l.push({ a: [x, 0.13 + dy, z0], b: [Math.min(xb, x + 0.29), 0.25 + dy, z1], c: BOIS[Math.floor(h(3) * BOIS.length)] });
      }
      // lambourdes, bordure, terre sombre dessous
      l.push({ a: [xa, -0.3, z0], b: [xb, 0.05, z1], c: '#2e2620' });
      for (const z of [z0 + 0.15, (z0 + z1) / 2, z1 - 0.15]) l.push({ a: [xa, 0.05, z - 0.07], b: [xb, 0.13, z + 0.07], c: '#4a3a2a' });
      const zb = z1 > 10 ? z0 : z1;
      l.push({ a: [xa, -0.2, zb - 0.09], b: [xb, 0.2, zb + 0.06], c: '#5a4632' });
    }
  };
  rangee(0.02, 2.0, [[-112, 112]], 0);
  rangee(14.0, Z_SUD - 0.02, [[-112, -DEMI_PLACE], [DEMI_PLACE, 112]], 500);
  return l;
}
