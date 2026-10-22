import * as THREE from 'three';
import { getAtlas, tileUV, TileName, pixelTexture, tuilePixels } from '../../../kit/textures';
import { hash2 } from '../../../kit/noise';
import type { V3 } from '../../../kit/camera';

// Éléments du fond marin en blocs : rochers, coraux, algues (ondulent par le shader), particules en suspension,
// rais de lumière. Tout est construit une fois ; l'animation passe par l'uniform uTemps.

export type Boite = { p: V3; s: V3; c: string; tuile: TileName; ondule?: number };

const col = new THREE.Color();
/** Pavés texturés en une géométrie ; attribut aOnd (hauteur au-dessus du pied, phase) pour les algues. */
export function geometrieBoites(l: Boite[], pied = 0, phase = 0): THREE.BufferGeometry {
  const pos: number[] = [], nor: number[] = [], uv: number[] = [], cl: number[] = [], ond: number[] = [], idx: number[] = [];
  let nv = 0;
  const faces: { n: V3; u: V3; v: V3; o: V3 }[] = [
    { n: [0, 1, 0], o: [0, 1, 0], u: [0, 0, 1], v: [1, 0, 0] },
    { n: [0, -1, 0], o: [0, 0, 0], u: [1, 0, 0], v: [0, 0, 1] },
    { n: [1, 0, 0], o: [1, 0, 1], u: [0, 0, -1], v: [0, 1, 0] },
    { n: [-1, 0, 0], o: [0, 0, 0], u: [0, 0, 1], v: [0, 1, 0] },
    { n: [0, 0, 1], o: [0, 0, 1], u: [1, 0, 0], v: [0, 1, 0] },
    { n: [0, 0, -1], o: [1, 0, 0], u: [-1, 0, 0], v: [0, 1, 0] },
  ];
  for (const b of l) {
    const r = tileUV(b.tuile);
    col.set(b.c);
    const x0 = b.p[0] - b.s[0] / 2, y0 = b.p[1], z0 = b.p[2] - b.s[2] / 2;
    for (const fc of faces) {
      const coins: [number, number][] = [[0, 0], [1, 0], [1, 1], [0, 1]];
      for (const [a, bb] of coins) {
        const lx = fc.o[0] + fc.u[0] * a + fc.v[0] * bb, ly = fc.o[1] + fc.u[1] * a + fc.v[1] * bb, lz = fc.o[2] + fc.u[2] * a + fc.v[2] * bb;
        const y = y0 + ly * b.s[1];
        pos.push(x0 + lx * b.s[0], y, z0 + lz * b.s[2]);
        nor.push(fc.n[0], fc.n[1], fc.n[2]);
        // tuile à l'échelle du pavé (1 tuile = 0,8 unité)
        const su = Math.max(...fc.u.map((q, i) => Math.abs(q) * b.s[i])) / 0.8, sv = Math.max(...fc.v.map((q, i) => Math.abs(q) * b.s[i])) / 0.8;
        uv.push(r[0] + (r[2] - r[0]) * Math.min(1, a * Math.min(1, su)), r[1] + (r[3] - r[1]) * Math.min(1, bb * Math.min(1, sv)));
        // recoins : le pied des rochers plus sombre
        const lum = 0.7 + 0.3 * Math.min(1, Math.max(0, (y - pied) / 0.9));
        cl.push(col.r * lum, col.g * lum, col.b * lum);
        ond.push(b.ondule ? Math.max(0, y - pied) : 0, phase);
      }
      idx.push(nv, nv + 1, nv + 2, nv, nv + 2, nv + 3);
      nv += 4;
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(cl, 3));
  g.setAttribute('aOnd', new THREE.Float32BufferAttribute(ond, 2));
  g.setIndex(idx);
  g.computeBoundingSphere();
  return g;
}

const ROCHES = ['#a49c88', '#968f80', '#ab9f86', '#8f8c80'];
/** Rocher en blocs (dôme irrégulier), pied à y = 0, `taille` ≈ largeur. */
export function rocher(graine: number, taille: number): Boite[] {
  const l: Boite[] = [];
  const n = 5 + Math.floor(hash2(graine, 1, 1) * 6);
  for (let i = 0; i < n; i++) {
    const a = hash2(graine, i, 2) * Math.PI * 2, d = hash2(graine, i, 3) * 0.35 * taille;
    const w = taille * (0.35 + 0.4 * hash2(graine, i, 4)) * (1 - d / taille);
    const h = taille * (0.25 + 0.45 * hash2(graine, i, 5)) * (1 - (d / taille) * 1.2);
    const x = Math.cos(a) * d, z = Math.sin(a) * d;
    l.push({ p: [x, -0.15, z], s: [w, h + 0.15, w * (0.7 + 0.5 * hash2(graine, i, 6))], c: ROCHES[i % 4], tuile: i % 3 ? 'roche' : 'rocheB' });
    // mousse / algues encroûtées sur le dessus
    if (hash2(graine, i, 7) > 0.5) l.push({ p: [x, h - 0.02, z], s: [w * 0.7, 0.08 * taille, w * 0.6], c: '#93a46a', tuile: 'rocheB' });
  }
  return l;
}

const CORAUX = ['#d9768a', '#e09456', '#9c74c8', '#d6b84e', '#e2667a', '#6fb0a4'];
/** Corail en blocs : buisson branchu ou cerveau (dôme), pied à y = 0. */
export function corail(graine: number, taille: number): Boite[] {
  const l: Boite[] = [];
  const c = CORAUX[Math.floor(hash2(graine, 0, 9) * CORAUX.length)];
  const cerveau = hash2(graine, 0, 8) > 0.6;
  const e = 0.22 * taille;
  if (cerveau) {
    for (let y = 0; y < 3; y++)
      for (let i = -2; i <= 2; i++)
        for (let k = -2; k <= 2; k++) {
          if (i * i + k * k + y * y * 2.2 > 6) continue;
          l.push({ p: [i * e, y * e * 0.8, k * e], s: [e * 1.01, e * 0.8, e * 1.01], c: (i + k + y) % 2 ? c : '#' + new THREE.Color(c).multiplyScalar(0.85).getHexString(), tuile: 'calcaireClair' });
        }
    return l;
  }
  const branches = 3 + Math.floor(hash2(graine, 0, 7) * 4);
  for (let b = 0; b < branches; b++) {
    let x = 0, z = 0;
    const a = (b / branches) * Math.PI * 2 + hash2(graine, b, 6);
    const n = 3 + Math.floor(hash2(graine, b, 5) * 4);
    for (let y = 0; y < n; y++) {
      l.push({ p: [x, y * e, z], s: [e, e, e], c, tuile: 'calcaireClair' });
      if (y > 0 && y % 2 === 0) {
        x += Math.cos(a) * e;
        z += Math.sin(a) * e;
      }
    }
    l.push({ p: [x, n * e, z], s: [e * 0.8, e * 0.6, e * 0.8], c: '#' + new THREE.Color(c).lerp(new THREE.Color('#fff0e0'), 0.35).getHexString(), tuile: 'calcaireClair' });
  }
  return l;
}

const ALGUES = ['#5f8f3e', '#6f9a42', '#4f7f45', '#7a8e3a'];
/** Touffe d'algues : lanières de petits pavés (ondulent par le shader). */
export function algues(graine: number, taille: number): Boite[] {
  const l: Boite[] = [];
  const n = 3 + Math.floor(hash2(graine, 0, 1) * 5);
  for (let i = 0; i < n; i++) {
    const x = (hash2(graine, i, 2) - 0.5) * taille * 0.8, z = (hash2(graine, i, 3) - 0.5) * taille * 0.8;
    const seg = 4 + Math.floor(hash2(graine, i, 4) * 7);
    const h = 0.32 * taille;
    for (let s = 0; s < seg; s++) l.push({ p: [x, s * h, z], s: [0.11 * taille, h * 1.02, 0.07 * taille], c: ALGUES[(i + s) % 4], tuile: 'calcaireClair', ondule: 1 });
  }
  return l;
}

// ——— Matériaux ———
export const U_FOND = { uTemps: { value: 0 }, uLueur: { value: 1 } };

let matBloc: THREE.MeshStandardMaterial | null = null;
export function materiauBlocs(): THREE.MeshStandardMaterial {
  if (matBloc) return matBloc;
  matBloc = new THREE.MeshStandardMaterial({ map: getAtlas(), vertexColors: true, roughness: 0.9 });
  return matBloc;
}

let matAlgue: THREE.MeshStandardMaterial | null = null;
export function materiauAlgues(): THREE.MeshStandardMaterial {
  if (matAlgue) return matAlgue;
  matAlgue = new THREE.MeshStandardMaterial({ map: getAtlas(), vertexColors: true, roughness: 0.8 });
  matAlgue.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U_FOND);
    sh.vertexShader = sh.vertexShader
      .replace('void main() {', 'attribute vec2 aOnd;\nuniform float uTemps;\nvoid main() {')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
         float hO = aOnd.x;
         vec4 wO = modelMatrix * vec4(0.0, 0.0, 0.0, 1.0);
         float ph = aOnd.y + wO.x * 0.21 + wO.z * 0.17 + transformed.x * 3.0;
         transformed.x += sin(uTemps * 1.5 + ph - hO * 0.9) * 0.09 * hO * hO;
         transformed.z += cos(uTemps * 1.1 + ph * 1.3 - hO * 0.7) * 0.05 * hO * hO;`,
      );
  };
  matAlgue.customProgramCacheKey = () => 'pg-algues-v1';
  return matAlgue;
}

// Sable lointain (plan texturé répété)
let matLoin: THREE.MeshStandardMaterial | null = null;
export function materiauSableLoin(): THREE.MeshStandardMaterial {
  if (matLoin) return matLoin;
  const px = tuilePixels('sableFinB');
  const tex = pixelTexture(16, 16, (x, y) => {
    const p = px[y * 16 + x];
    return '#' + p.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');
  });
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(500, 500);
  tex.magFilter = THREE.NearestFilter;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  matLoin = new THREE.MeshStandardMaterial({ map: tex, color: '#e6e2d6', roughness: 1 });
  return matLoin;
}

// ——— Particules en suspension (petits cubes qui dérivent, animés par le shader) ———
export const VOLUME_PARTICULES = { min: [-36, 0.2, -36] as V3, taille: [72, 22, 72] as V3 };
let geoPart: THREE.BufferGeometry | null = null;
export function geometrieParticules(n = 900): THREE.BufferGeometry {
  if (geoPart) return geoPart;
  const base = new THREE.BoxGeometry(1, 1, 1);
  const bp = base.attributes.position.array as ArrayLike<number>;
  const bi = base.index!.array as ArrayLike<number>;
  const pos: number[] = [], ctr: number[] = [], idx: number[] = [];
  const nb = bp.length / 3;
  for (let i = 0; i < n; i++) {
    const s = 0.03 + 0.05 * hash2(i, 0, 21) ** 2;
    const c = [hash2(i, 1, 21), hash2(i, 2, 21), hash2(i, 3, 21), hash2(i, 4, 21)];
    for (let k = 0; k < nb; k++) {
      pos.push(bp[k * 3] * s, bp[k * 3 + 1] * s, bp[k * 3 + 2] * s);
      ctr.push(c[0], c[1], c[2], c[3]);
    }
    for (let k = 0; k < bi.length; k++) idx.push(bi[k] + i * nb);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('aGraine', new THREE.Float32BufferAttribute(ctr, 4));
  g.setIndex(idx);
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 10, 0), 80);
  return g;
}

let matPart: THREE.MeshBasicMaterial | null = null;
export function materiauParticules(): THREE.MeshBasicMaterial {
  if (matPart) return matPart;
  matPart = new THREE.MeshBasicMaterial({ color: '#d8fff6', transparent: true, opacity: 0.55, fog: true, depthWrite: false });
  matPart.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U_FOND);
    const m = VOLUME_PARTICULES.min, t = VOLUME_PARTICULES.taille;
    sh.vertexShader = sh.vertexShader
      .replace('void main() {', 'attribute vec4 aGraine;\nuniform float uTemps;\nvoid main() {')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
         vec3 mn = vec3(${m[0].toFixed(1)}, ${m[1].toFixed(1)}, ${m[2].toFixed(1)});
         vec3 tl = vec3(${t[0].toFixed(1)}, ${t[1].toFixed(1)}, ${t[2].toFixed(1)});
         vec3 c = aGraine.xyz * tl;
         c += vec3(uTemps * (0.35 + 0.3 * aGraine.w), sin(uTemps * 0.7 + aGraine.w * 30.0) * 0.4 + uTemps * 0.05, sin(uTemps * 0.5 + aGraine.x * 20.0) * 0.5);
         c = mod(c, tl) + mn;
         transformed += c;`,
      );
  };
  matPart.customProgramCacheKey = () => 'pg-part-v1';
  return matPart;
}

// ——— Rais de lumière (plans croisés, additifs, qui ondulent) ———
let matRai: THREE.ShaderMaterial | null = null;
export function materiauRai(): THREE.ShaderMaterial {
  if (matRai) return matRai;
  matRai = new THREE.ShaderMaterial({
    uniforms: { uTemps: U_FOND.uTemps, uLueur: U_FOND.uLueur, uCouleur: { value: new THREE.Color('#d6fff2') } },
    vertexShader: /* glsl */ `
      varying vec2 vUv; varying vec3 vW;
      void main() { vUv = uv; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */ `
      uniform float uTemps; uniform float uLueur; uniform vec3 uCouleur;
      varying vec2 vUv; varying vec3 vW;
      void main() {
        float bord = smoothstep(0.0, 0.35, vUv.x) * smoothstep(1.0, 0.65, vUv.x);
        float haut = smoothstep(0.0, 0.25, vUv.y) * (1.0 - smoothstep(0.75, 1.0, vUv.y));
        float bat = 0.6 + 0.4 * sin(uTemps * 0.8 + vW.x * 0.13 + vW.z * 0.07);
        float bandes = 0.75 + 0.25 * sin(vUv.x * 18.0 + uTemps * 0.6);
        float d = distance(cameraPosition, vW);
        float pres = smoothstep(2.0, 9.0, d) * (1.0 - smoothstep(60.0, 150.0, d));
        gl_FragColor = vec4(uCouleur * bord * haut * bat * bandes * pres * uLueur * 0.11, 1.0);
      }`,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    fog: false,
  });
  return matRai;
}
