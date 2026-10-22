import React from 'react';
import * as THREE from 'three';
import type { V3 } from '../../../kit/camera';
import { fbm, hash2 } from '../../../kit/noise';
import { Cube, clamp, h3, memo, nuageCubes, tire } from './commun';
import { FeuilleMorte } from './feuille';

// Décors MACRO (1 u = 1 cm) : grains de terre de 0,1 à 0,2 cm en relief (cubes instanciés, un peu tournés),
// faits pour une profondeur de champ courte et une lumière rasante.
//   'litiere' : sol de litière (y ≈ 0) avec un trou de galerie Ø 0,8 en (0, 0, 0), bourrelet de terre fraîche, feuilles, brindilles
//   'galerie' : galerie montante en coupe (face coupée sur z = 0, vue depuis +Z), Ø 0,84, lumière qui vient d'en haut
//   'sommet'  : sommet de butte à ciel ouvert, trou de sortie en (0, 0, 0), grains frais, plaine floue derrière (vers −Z)

export type VueMacro = 'litiere' | 'galerie' | 'sommet';

const TERRE: [string, number][] = [['#a85a2e', 3], ['#b5683a', 3], ['#8a4a2b', 2], ['#c98d45', 2], ['#7a4630', 2], ['#d2b47c', 1]];
const FRAIS: [string, number][] = [['#7a4026', 3], ['#733d24', 2], ['#80452a', 2]];
const LITIERE: [string, number][] = [['#9c5f3a', 4], ['#a4663e', 3], ['#955a37', 2]];
const CROUTE: [string, number][] = [['#c07846', 4], ['#b87242', 3], ['#c8804c', 2]];

/** grain de terre : cube un peu aplati, un peu tourné */
function grain(c: Cube[], x: number, y: number, z: number, t: number, col: string, g: number) {
  const h = (k: number) => h3(x, z + y, g + k);
  const s = t * (0.9 + h(1) * 0.2);
  c.push({ p: [x + (h(2) - 0.5) * t * 0.15, y, z + (h(3) - 0.5) * t * 0.15], s: [s, s * (0.6 + h(4) * 0.25), s * (0.9 + h(5) * 0.15)], c: col, rot: [(h(6) - 0.5) * 0.5, (h(7) - 0.5) * 0.15] });
}

// ——— Litière ———
export const solLitiere = (x: number, z: number) => {
  const r = Math.hypot(x, z);
  const bourrelet = r < 0.45 ? 0 : 0.22 * Math.exp(-Math.pow((r - 0.75) / 0.35, 2));
  return (fbm(x * 0.07, z * 0.07, 301, 3) - 0.5) * 1.1 + bourrelet;
};
const LITIERE_GRAINS = memo(() => {
  const c: Cube[] = [];
  for (let x = -40; x < 40; ) {
    const ax = Math.abs(x);
    const s = ax < 7 ? 0.12 : ax < 20 ? 0.3 : 0.6;
    for (let z = -40; z < 14; ) {
      const az = Math.abs(z);
      const sz = Math.max(s, az < 7 ? 0.12 : az < 20 ? 0.3 : 0.6);
      const cx = x + s / 2, cz = z + sz / 2, r = Math.hypot(cx, cz);
      if (r > 42) { z += sz; continue; }
      const t = Math.max(s, sz);
      if (r < 0.44) { z += sz; continue; }
      const y = solLitiere(cx, cz);
      const frais = r < 1.0;
      grain(c, cx, y - t * 0.3, cz, t * 1.05, frais ? tire(FRAIS, h3(cx, cz, 312)) : tire(LITIERE, h3(cx, cz, 313)), 314);
      // rares grains posés dessus : un peu de relief, sans chaos
      if (t < 0.2 && h3(cx, cz, 315) > 0.93) grain(c, cx, y + t * 0.35, cz, t * 0.8, frais ? tire(FRAIS, h3(cx, cz, 316)) : tire(LITIERE, h3(cx, cz, 317)), 318);
      z += sz;
    }
    x += s;
  }
  // le puits : anneaux de grains sombres qui descendent, fond noir-brun
  for (let k = 0; k < 12; k++) {
    const y = -0.1 - k * 0.14, n = 18;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + k * 0.4, r = 0.47;
      const sombre = 1 - k / 12;
      void sombre;
      grain(c, Math.cos(a) * r, y, Math.sin(a) * r, 0.15, k < 2 ? '#5a2e1a' : k < 5 ? '#3a1d10' : '#22110a', 320);
    }
  }
  c.push({ p: [0, -1.85, 0], s: [1.0, 0.1, 1.0], c: '#1a0e08' });
  // cailloux et brindilles grises
  for (let i = 0; i < 10; i++) {
    const a = hash2(i, 1, 321) * Math.PI * 2, d = 7 + hash2(i, 2, 321) * 14;
    const x = Math.cos(a) * d, z = Math.sin(a) * d * 0.8 - 2;
    const t = 0.2 + hash2(i, 3, 321) * 0.25;
    c.push({ p: [x, solLitiere(x, z) + t * 0.2, z], s: [t * 1.3, t * 0.8, t], c: tire([['#a8957e', 2], ['#9a8a76', 2], ['#c2ad8e', 1]], hash2(i, 4, 321)), rot: [hash2(i, 5, 321) * 3, 0.1] });
  }
  for (let i = 0; i < 5; i++) {
    const a = hash2(i, 1, 322) * Math.PI * 2, d = 8 + hash2(i, 2, 322) * 12;
    const x = Math.cos(a) * d, z = Math.sin(a) * d * 0.8 - 3, l = 4 + hash2(i, 3, 322) * 6;
    c.push({ p: [x, solLitiere(x, z) + 0.1, z], s: [l, 0.13, 0.14], c: tire([['#6e5e4e', 2], ['#5f5145', 1], ['#7d6b58', 1]], hash2(i, 4, 322)), rot: [hash2(i, 5, 322) * 3.14, 0.04] });
  }
  return nuageCubes(c);
});
/** feuilles mortes posées autour du trou (la feuille TIRÉE est posée par le plan, voir CHEMINS_MACRO.litiereFeuille) */
export const FEUILLES_LITIERE: { p: V3; lacet: number; taille: number; pli: number }[] = [
  { p: [-4.6, 0, -1.2], lacet: 0.6, taille: 1.0, pli: 0.25 },
  { p: [2.6, 0, -4.4], lacet: 2.4, taille: 1.15, pli: 0.1 },
  { p: [-2.2, 0, -7.5], lacet: -0.9, taille: 1.1, pli: 0.35 },
  { p: [5.5, 0, 1.6], lacet: -2.4, taille: 0.9, pli: 0.2 },
  { p: [-8.5, 0, 3.5], lacet: 1.9, taille: 1.2, pli: 0.3 },
  { p: [7.5, 0, -9], lacet: 0.2, taille: 1.0, pli: 0.15 },
  { p: [-6.5, 0, -13], lacet: 2.9, taille: 1.3, pli: 0.2 },
];

// ——— Galerie montante en coupe ———
export const R_GALERIE = 0.42;
export const Z_GALERIE = -0.12;
/** axe de la galerie (dans le plan de la coupe), s de 0 (bas) à 1 (sortie en haut) */
export const axeGalerie = (s: number): [number, number] => [-3.2 + 5.6 * s + 0.8 * Math.sin(s * Math.PI * 1.4), -7 + 13.2 * s];
const N_AXE = 160;
const AXE = memo(() => Array.from({ length: N_AXE + 1 }, (_, i) => axeGalerie(i / N_AXE)));
/** distance (dans le plan) à l'axe de la galerie */
export function distAxe(x: number, y: number): { d: number; s: number } {
  let best = 1e9, bs = 0;
  const a = AXE();
  for (let i = 0; i < N_AXE; i++) {
    const [ax, ay] = a[i], [bx, by] = a[i + 1];
    const vx = bx - ax, vy = by - ay, l2 = vx * vx + vy * vy;
    const t = clamp(((x - ax) * vx + (y - ay) * vy) / l2);
    const d = Math.hypot(x - ax - vx * t, y - ay - vy * t);
    if (d < best) { best = d; bs = (i + t) / N_AXE; }
  }
  return { d: best, s: bs };
}
const Y_HAUT = 6.2;
const GALERIE_GRAINS = memo(() => {
  const c: Cube[] = [];
  const s = 0.14;
  const Rf = Math.sqrt(R_GALERIE * R_GALERIE - Z_GALERIE * Z_GALERIE);
  for (let x = -7; x < 7; x += s)
    for (let y = -11; y < Y_HAUT; y += s) {
      const cx = x + s / 2, cy = y + s / 2;
      const { d } = distAxe(cx, cy);
      const k = h3(cx, cy, 331);
      // strates fines de la paroi (ocre, rouille, beige) + grains
      const bande = Math.floor((cy + (fbm(cx * 0.2, 0, 332, 2) - 0.5) * 2.5) / 1.6);
      const b3 = ((bande % 3) + 3) % 3;
      const pal: [string, number][] = b3 === 0 ? [['#b0663a', 4], ['#a85f35', 3], ['#b97040', 2], ['#9a5631', 1]] : b3 === 1 ? [['#b9773f', 4], ['#c08045', 3], ['#b0703c', 2], ['#a86538', 1]] : [['#bf8650', 4], ['#b87e4a', 3], ['#c58e58', 2], ['#a8703f', 1]];
      if (d < R_GALERIE) {
        // paroi du fond de la galerie : terre lissée et tassée, plus sombre
        const z = d < Rf ? Z_GALERIE - Math.sqrt(R_GALERIE * R_GALERIE - d * d) : 0;
        const ombre = d < Rf ? 1 : 0;
        const col = new THREE.Color(tire(pal, k)).multiplyScalar(ombre ? 0.78 : 1).lerp(new THREE.Color('#7a4a2c'), ombre ? 0.35 : 0);
        c.push({ p: [cx, cy, z - 0.2], s: [s * 1.02, s * 1.02, 0.4], c: col });
        // lèvre : quelques grains qui débordent sur l'ouverture
        if (d > Rf - 0.06 && d < Rf && k > 0.85) grain(c, cx, cy, -0.03, s * 0.8, tire(pal, h3(cx, cy, 333)), 334);
      } else {
        const avance = (h3(cx, cy, 335) - 0.5) * 0.03 + (fbm(cx * 0.6, cy * 0.6, 344, 2) - 0.5) * 0.18;
        // paroi plus lisse : teinte qui varie par plages (fbm), pas grain par grain
        const col = new THREE.Color(pal[0][0]).lerp(new THREE.Color(pal[1][0]), fbm(cx * 0.5, cy * 0.5, 345, 2)).multiplyScalar(0.94 + h3(cx, cy, 346) * 0.08);
        c.push({ p: [cx, cy, -0.2 + avance / 2], s: [s, s, 0.4 + avance], c: col });
        // rares cailloux clairs
        if (h3(cx, cy, 338) > 0.995) c.push({ p: [cx, cy, 0.04], s: [0.32, 0.26, 0.2], c: tire([['#e0d6c2', 2], ['#bfb5a3', 1]], k), rot: [k * 3, 0.2] });
      }
    }
  // dessus du sol (y = Y_HAUT) vers le fond, avec le trou de sortie
  const [sx] = axeGalerie(1);
  for (let x = -7; x < 7; x += s)
    for (let z = -4; z < 0; z += s) {
      const cx = x + s / 2, cz = z + s / 2;
      if (Math.hypot(cx - sx, cz - Z_GALERIE) < R_GALERIE + 0.05) continue;
      grain(c, cx, Y_HAUT + 0.02 + (h3(cx, cz, 339) - 0.5) * 0.06, cz, s * 1.05, tire(CROUTE, h3(cx, cz, 340)), 341);
    }
  // grains tombés au fond de la galerie
  for (let i = 0; i < 70; i++) {
    const sa = hash2(i, 1, 342);
    const [ax, ay] = axeGalerie(sa);
    const [bx, by] = axeGalerie(Math.min(1, sa + 0.01));
    const tx = bx - ax, ty = by - ay, l = Math.hypot(tx, ty);
    const nx = ty / l, ny = -tx / l; // côté « bas » de la galerie
    const r = R_GALERIE - 0.08;
    grain(c, ax + nx * r, ay + ny * r, Z_GALERIE + (hash2(i, 2, 342) - 0.5) * 0.4, 0.1, tire(FRAIS, hash2(i, 3, 342)), 343);
  }
  return nuageCubes(c);
});
/** point du plancher de la galerie (côté bas), et vecteur « haut » local (vers l'axe) */
export function plancherGalerie(s: number, cote = 0): { p: V3; haut: V3; avant: V3 } {
  const [ax, ay] = axeGalerie(s);
  const [bx, by] = axeGalerie(Math.min(1, s + 0.005));
  const tx = bx - ax, ty = by - ay, l = Math.hypot(tx, ty) || 1;
  const nx = ty / l, ny = -tx / l;
  const r = R_GALERIE - 0.02;
  return { p: [ax + nx * r, ay + ny * r, Z_GALERIE + cote], haut: [-nx, -ny, 0], avant: [tx / l, ty / l, 0] };
}
const matLueur = memo(() => new THREE.MeshBasicMaterial({ color: '#fff3d8', fog: false, toneMapped: false }));
const geoDisque = memo(() => new THREE.CircleGeometry(1, 20));

// ——— Sommet de butte ———
export const solSommet = (x: number, z: number) => {
  const r = Math.hypot(x, z);
  const tas = r < 0.42 ? -0.3 : 0.34 * Math.exp(-Math.pow((r - 0.75) / 0.5, 2)) + 0.12 * Math.exp(-Math.pow((r - 1.6) / 0.7, 2));
  return -(r * r) / 160 + (fbm(x * 0.1, z * 0.1, 351, 3) - 0.5) * 0.5 + tas;
};
const SOMMET_GRAINS = memo(() => {
  const c: Cube[] = [];
  for (let x = -40; x < 40; ) {
    const ax = Math.abs(x);
    const s = ax < 7 ? 0.12 : ax < 18 ? 0.3 : 0.6;
    for (let z = -40; z < 12; ) {
      const az = Math.abs(z);
      const sz = Math.max(s, az < 7 ? 0.12 : az < 18 ? 0.3 : 0.6);
      const cx = x + s / 2, cz = z + sz / 2, r = Math.hypot(cx, cz), t = Math.max(s, sz);
      if (r > 40 || r < 0.42) { z += sz; continue; }
      const y = solSommet(cx, cz);
      const frais = r < 2.0 || (r < 3.2 && h3(cx, cz, 352) > 0.7);
      grain(c, cx, y - t * 0.3, cz, t * 1.05, frais ? tire(FRAIS, h3(cx, cz, 353)) : tire(CROUTE, h3(cx, cz, 354)), 355);
      if (t < 0.2 && h3(cx, cz, 356) > (frais ? 0.7 : 0.94)) grain(c, cx, y + t * 0.4, cz, t * 0.85, frais ? tire(FRAIS, h3(cx, cz, 357)) : tire(CROUTE, h3(cx, cz, 358)), 359);
      z += sz;
    }
    x += s;
  }
  for (let k = 0; k < 10; k++) {
    const y = -0.2 - k * 0.14, n = 18;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + k * 0.4;
      grain(c, Math.cos(a) * 0.46, y, Math.sin(a) * 0.46, 0.15, k < 2 ? '#5a2e1a' : k < 5 ? '#3a1d10' : '#22110a', 361);
    }
  }
  c.push({ p: [0, -1.65, 0], s: [1.0, 0.1, 1.0], c: '#1a0e08' });
  // brins d'herbe sèche au bord (ils donnent l'échelle)
  for (let i = 0; i < 14; i++) {
    // touffes au bord du sommet, de côté (jamais derrière le trou)
    const cote = i % 2 ? 1 : -1, x = cote * (6 + hash2(i, 2, 362) * 6), z = -2 - hash2(i, 1, 362) * 8;
    const hb = 3 + hash2(i, 3, 362) * 4;
    for (let k = 0; k < 4; k++) {
      const pen = cote * (0.25 + hash2(i, 10 + k, 362) * 0.4);
      c.push({ p: [x + Math.sin(pen) * hb * 0.5 + k * 0.2, solSommet(x, z) + Math.cos(pen) * hb * 0.5 - 0.3, z + k * 0.15], s: [0.12, hb, 0.12], c: tire([['#d9c486', 2], ['#c4ab6a', 2], ['#e6d6a0', 1]], hash2(i, 4 + k, 362)), rot: [Math.PI / 2, pen] });
    }
  }
  return nuageCubes(c);
});
/** toile de fond : la plaine aux buttes, très loin derrière (elle sera floue) */
const TEX_PLAINE = memo(() => {
  const cv = document.createElement('canvas');
  cv.width = 1024;
  cv.height = 512;
  const g = cv.getContext('2d')!;
  const hz = 150; // ligne d'horizon (px)
  const d = g.createLinearGradient(0, hz, 0, 512);
  d.addColorStop(0, '#e9c79a');
  d.addColorStop(0.25, '#c98f5e');
  d.addColorStop(1, '#9c5a34');
  g.fillStyle = d;
  g.fillRect(0, hz, 1024, 512 - hz);
  // rangées de buttes : de plus en plus grandes vers le bas
  for (let row = 0; row < 14; row++) {
    const y = hz + 4 + Math.pow(row / 13, 1.8) * 330, k = 0.08 + Math.pow(row / 13, 1.8) * 1.3;
    const pas = 140 * k, rw = 46 * k, rh = 13 * k;
    for (let x = -pas + ((row * 37) % pas); x < 1024 + pas; x += pas) {
      g.fillStyle = row % 2 ? '#b8703f' : '#ad6639';
      g.beginPath();
      g.ellipse(x, y, rw, rh, 0, Math.PI, 0);
      g.fill();
      g.fillStyle = 'rgba(70,30,40,0.22)';
      g.beginPath();
      g.ellipse(x + rw * 0.3, y, rw * 0.7, rh * 0.8, 0, Math.PI, 0);
      g.fill();
      // arbustes gris
      g.fillStyle = 'rgba(140,140,132,0.8)';
      g.beginPath();
      g.ellipse(x + pas * 0.5, y - rh * 0.4, rw * 0.3, rh * 0.9, 0, 0, Math.PI * 2);
      g.fill();
    }
  }
  // brume de chaleur sur l'horizon
  const b = g.createLinearGradient(0, hz - 30, 0, hz + 90);
  b.addColorStop(0, 'rgba(240,215,170,0)');
  b.addColorStop(0.35, 'rgba(240,215,170,0.85)');
  b.addColorStop(1, 'rgba(240,215,170,0)');
  g.fillStyle = b;
  g.fillRect(0, hz - 30, 1024, 120);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
});
const matPlaine = memo(() => new THREE.MeshBasicMaterial({ map: TEX_PLAINE(), transparent: true, fog: false, depthWrite: false }));
const matPlaineSoir = memo(() => new THREE.MeshBasicMaterial({ map: TEX_PLAINE(), transparent: true, fog: false, depthWrite: false, color: '#d9a0a0' }));

// ——— Poussière en suspension (toutes les vues) ———
const geoPoussiere = memo(() => new THREE.BoxGeometry(1, 1, 1));
const matPoussiere = memo(() => new THREE.MeshBasicMaterial({ color: '#ffe2a8', transparent: true, opacity: 0.55, depthWrite: false, fog: false }));
const Poussiere: React.FC<{ f: number; centre: V3; etendue: number; teinte: string }> = ({ f, centre, etendue, teinte }) => {
  matPoussiere().color.set(teinte);
  return (
    <>
      {Array.from({ length: 46 }, (_, i) => {
        const t = f / 30;
        const x = centre[0] + (hash2(i, 1, 371) - 0.5) * etendue + Math.sin(t * 0.5 + i) * 0.4 + t * 0.15;
        const y = centre[1] + (hash2(i, 2, 371) - 0.3) * etendue * 0.6 + Math.sin(t * 0.7 + i * 2) * 0.3;
        const z = centre[2] + (hash2(i, 3, 371) - 0.5) * etendue * 0.8;
        const s = 0.03 + hash2(i, 4, 371) * 0.05;
        return <mesh key={i} geometry={geoPoussiere()} material={matPoussiere()} position={[x, y, z]} scale={s} rotation={[t + i, i, 0]} />;
      })}
    </>
  );
};

export type PropsMacroSol = {
  vue: VueMacro;
  /** 'dore' (S01, S13), 'sousSol' (S06-S07), 'coucher' (S13), 'crepuscule' (S12) : lumières d'appoint et teintes */
  look?: 'dore' | 'sousSol' | 'coucher' | 'crepuscule';
  /** image (globale de préférence) : poussière, feuilles qui frémissent */
  f: number;
  /** feuilles mortes posées (litière), défaut true */
  feuilles?: boolean;
  /** poussière en suspension, défaut true */
  poussiere?: boolean;
};

export const MacroSolScene: React.FC<PropsMacroSol> = ({ vue, look = vue === 'galerie' ? 'sousSol' : 'dore', f, feuilles = true, poussiere = true }) => {
  const teinte = look === 'crepuscule' ? '#c8c0ff' : look === 'coucher' ? '#ffc0a0' : '#ffe2a8';
  if (vue === 'litiere')
    return (
      <>
        <primitive object={LITIERE_GRAINS()} />
        {feuilles ? FEUILLES_LITIERE.map((l, i) => <FeuilleMorte key={i} position={[l.p[0], 0.08 + solLitiereMoy(l.p[0], l.p[2], l.lacet), l.p[2]]} lacet={l.lacet} taille={l.taille} pli={l.pli * 0.3} f={f + i * 13} />) : null}
        {poussiere ? <Poussiere f={f} centre={[0, 1.5, 1]} etendue={8} teinte={teinte} /> : null}
      </>
    );
  if (vue === 'galerie') {
    const [sx] = axeGalerie(1);
    return (
      <>
        <primitive object={GALERIE_GRAINS()} />
        {/* le jour, en haut de la galerie */}
        <mesh geometry={geoDisque()} material={matLueur()} position={[sx, Y_HAUT + 0.6, Z_GALERIE - 0.1]} rotation={[0.2, 0, 0]} scale={0.9} />
        <pointLight position={[sx - 0.3, Y_HAUT - 0.2, 0.9]} intensity={look === 'crepuscule' ? 14 : 24} distance={22} decay={1.4} color={look === 'crepuscule' ? '#ffc090' : '#fff1d8'} />
        <pointLight position={[-0.5, -1, 2.5]} intensity={9} distance={14} decay={1.4} color="#ffb070" />
        <pointLight position={[0.5, -5.5, 2.5]} intensity={6} distance={10} decay={1.4} color="#ff9a5a" />
        {poussiere ? <Poussiere f={f} centre={[0.5, 2.5, 0.6]} etendue={6} teinte={teinte} /> : null}
      </>
    );
  }
  return (
    <>
      <primitive object={SOMMET_GRAINS()} />
      <mesh material={look === 'coucher' || look === 'crepuscule' ? matPlaineSoir() : matPlaine()} position={[0, -266, -900]} scale={[2600, 1300, 1]}>
        <planeGeometry args={[1, 1]} />
      </mesh>
      {poussiere ? <Poussiere f={f} centre={[0, 1.6, 0.5]} etendue={7} teinte={teinte} /> : null}
    </>
  );
};
/** hauteur sous une feuille posée en (x, z) avec ce lacet : elle repose sur les grains les plus hauts */
export const solLitiereMoy = (x: number, z: number, lacet = 0) => {
  let m = -1e9;
  const c = Math.cos(lacet), s = Math.sin(lacet);
  for (const [dx, dz] of [[0.5, 0], [2, 0.6], [3.5, -0.4], [2, -0.6]]) m = Math.max(m, solLitiere(x + dx * c + dz * s, z - dx * s + dz * c));
  return m;
};
