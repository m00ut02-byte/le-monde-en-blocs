import * as THREE from 'three';
import { CHENAL, fondChenal } from './relief';

// LE FLOT EN BLOCS : un ruban de colonnes d'eau (6 × 6 unités = 60 m) qui suit le lit du chenal. Chaque sommet garde
// (fond, épaisseur) : le shader place y = fond + épaisseur × uEp, si bien que le flot gonfle sans remaillage.
// La couleur est procédurale (bruit pixel qui file vers l'aval, écume sur les marches et les pentes raides) ;
// `uFront` coupe le flot à l'avant (il dévale la pente), `uDemi` règle sa largeur. Deux matières indépendantes :
// la cascade et le filet de la digue (chacune ses uniformes).

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lisse = (t: number) => {
  const u = clamp(t);
  return u * u * (3 - 2 * u);
};

export const FLOT = { x0: -170, x1: 760, c: 6, demi: 192 };

/** Surface du flot plein (uEp = 1) au point x : océan, rabattement au seuil, nappe sur la pente, fosse au pied. */
export function surfacePleine(x: number): number {
  const f = fondChenal(x);
  if (x < -110) return 0.4;
  if (x < 52) return 0.4 + (-9 - 0.4) * lisse((x + 110) / 162);
  if (x < CHENAL.xPied) return f + 16 + 8 * Math.sin(Math.PI * clamp((x - 52) / 508));
  return Math.max(f + 8, -150);
}
/** Épaisseur pleine au point x (surface − fond). */
export const epaisseurPleine = (x: number) => Math.max(2, surfacePleine(x) - fondChenal(x) - 0.5);
/** y de la surface du flot à x pour une épaisseur relative ep (0…1). */
export const surfaceFlot = (x: number, ep: number) => fondChenal(x) + 0.5 + epaisseurPleine(x) * ep;

let geo: THREE.BufferGeometry | null = null;
export function geoFlot(): THREE.BufferGeometry {
  if (geo) return geo;
  const { x0, x1, c, demi } = FLOT;
  const nx = Math.round((x1 - x0) / c), nz = Math.round((2 * demi) / c);
  const pos: number[] = [], nor: number[] = [], base: number[] = [], pente: number[] = [], idx: number[] = [];
  let nv = 0;
  // fond et épaisseur quantifiés par colonne (marches lisibles)
  const F = (i: number) => {
    const x = x0 + (i + 0.5) * c;
    return Math.floor((fondChenal(x) + 0.5) / 2) * 2;
  };
  const E = (i: number) => {
    const x = x0 + (i + 0.5) * c;
    return Math.max(2, Math.round((surfacePleine(x) - F(i)) / 2) * 2);
  };
  const P = (i: number) => clamp((F(i - 1) - F(i + 1)) / (4 * c));
  const quad = (p: number[][], n: number[], b: number[][], pe: number) => {
    for (let k = 0; k < 4; k++) {
      pos.push(p[k][0], 0, p[k][1]);
      nor.push(n[0], n[1], n[2]);
      base.push(b[k][0], b[k][1]);
      pente.push(pe);
    }
    idx.push(nv, nv + 1, nv + 2, nv, nv + 2, nv + 3);
    nv += 4;
  };
  // petite houle de colonnes en travers (0, 1 ou 2) : le flot n'est pas une planche
  const B = (i: number, j: number) => {
    const v = Math.sin(i * 1.7 + j * 0.9) + Math.sin(i * 0.53 - j * 1.31);
    return v > 1.1 ? 2 : v > 0.3 ? 1 : 0;
  };
  for (let i = 0; i < nx; i++) {
    const x = x0 + i * c;
    const fa = F(i), ea = E(i), pe = P(i);
    for (let j = 0; j < nz; j++) {
      const z = -demi + j * c;
      const top = [fa, ea + B(i, j)];
      quad([[x, z], [x, z + c], [x + c, z + c], [x + c, z]], [0, 1, 0], [top, top, top, top], pe);
      // marche vers l'aval (+X) jusqu'au dessus de la colonne suivante (dans un sens ou dans l'autre)
      if (i < nx - 1) {
        const bas = [F(i + 1), E(i + 1) + B(i + 1, j)];
        quad([[x + c, z + c], [x + c, z], [x + c, z], [x + c, z + c]], [1, 0, 0], [bas, bas, top, top], Math.max(pe, 0.6));
      }
      // marche en travers avec la colonne voisine (j − 1)
      if (j > 0 && B(i, j) !== B(i, j - 1)) {
        const lo = [fa, ea + B(i, j - 1)];
        quad([[x + c, z], [x, z], [x, z], [x + c, z]], [0, 0, -1], [lo, lo, top, top], pe);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('aBase', new THREE.Float32BufferAttribute(base, 2));
  g.setAttribute('aPente', new THREE.Float32BufferAttribute(pente, 1));
  g.setIndex(new THREE.Uint32BufferAttribute(idx, 1));
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(300, -80, 0), 700);
  geo = g;
  return g;
}

export type UniformsFlot = {
  uT: { value: number };
  uEp: { value: number };
  uFront: { value: number };
  uDemi: { value: number };
  uZc: { value: number };
  uProfond: { value: THREE.Color };
  uClair: { value: THREE.Color };
  uEcume: { value: THREE.Color };
};

export function creerMatiereFlot(): { mat: THREE.MeshStandardMaterial; u: UniformsFlot } {
  const u: UniformsFlot = {
    uT: { value: 0 },
    uEp: { value: 1 },
    uFront: { value: 1000 },
    uDemi: { value: 200 },
    uZc: { value: 0 },
    uProfond: { value: new THREE.Color('#0c4f70') },
    uClair: { value: new THREE.Color('#2fa6b8') },
    uEcume: { value: new THREE.Color('#f4fbff') },
  };
  const mat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.35, metalness: 0, envMapIntensity: 0.6, side: THREE.DoubleSide });
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader
      .replace('void main() {', 'attribute vec2 aBase;\nattribute float aPente;\nuniform float uEp;\nvarying vec3 vFW;\nvarying float vFP;\nvarying vec3 vFN;\nvoid main() {')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n  transformed.y = aBase.x + 0.5 + aBase.y * uEp;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\n  vFW = (modelMatrix * vec4(transformed, 1.0)).xyz;\n  vFP = aPente;\n  vFN = normal;');
    s.fragmentShader = s.fragmentShader
      .replace(
        'void main() {',
        `uniform float uT; uniform float uFront; uniform float uDemi; uniform float uZc;
uniform vec3 uProfond; uniform vec3 uClair; uniform vec3 uEcume;
varying vec3 vFW; varying float vFP; varying vec3 vFN;
float fH(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float fN(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(fH(i), fH(i + vec2(1.0, 0.0)), f.x), mix(fH(i + vec2(0.0, 1.0)), fH(i + vec2(1.0, 1.0)), f.x), f.y); }
void main() {`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
  {
    vec2 p = floor(vFW.xz / 1.5) * 1.5;
    float bordZ = uDemi - abs(vFW.z - uZc);
    float dent = fN(vec2(p.x * 0.11, 3.0)) * 10.0 + fN(vec2(p.x * 0.5, 7.0)) * 4.0;
    if (bordZ < 0.0 - dent * 0.4) discard;
    float avant = uFront - vFW.x;
    float dentF = fN(vec2(p.y * 0.05, 11.0 + floor(uT * 0.1))) * 26.0 + fN(vec2(p.y * 0.3, 2.0)) * 8.0;
    if (avant < -dentF) discard;
    float vit = 18.0 + 90.0 * vFP;
    float s = vFW.x - uT * vit;
    float marche = vFN.x > 0.5 ? 1.0 : 0.0;
    // stries de courant : bruit très étiré dans le sens du flot (sur les marches : dans le sens de la chute)
    float stries = fN(vec2(s * 0.012, p.y * 0.3)) * 0.65 + fN(vec2(s * 0.03, p.y * 0.9 + 3.0)) * 0.35;
    float stM = fN(vec2(p.y * 0.35, (vFW.y + uT * vit) * 0.08));
    float st = mix(stries, stM, marche);
    float n = fN(vec2(s * 0.06, p.y * 0.08));
    // écume : crêtes des grandes marches, bords, front, pied ; ailleurs seulement des stries claires
    float e = marche * smoothstep(0.55, 0.85, vFP) * smoothstep(0.35, 0.7, n);
    e = max(e, smoothstep(0.86, 0.95, st) * 0.8);
    e = max(e, 1.0 - smoothstep(0.0, 9.0, bordZ + dent * 0.4));
    e = max(e, 1.0 - smoothstep(-dentF, 24.0 - dentF, avant));
    e = max(e, smoothstep(${(CHENAL.xPied - 40).toFixed(1)}, ${(CHENAL.xPied + 60).toFixed(1)}, vFW.x) * smoothstep(0.4, 0.7, n + 0.2));
    vec3 corps = mix(uProfond, uClair, smoothstep(0.35, 0.85, st) * 0.9 + vFP * 0.25);
    corps += vec3(0.05, 0.09, 0.1) * smoothstep(0.7, 0.86, st);
    diffuseColor.rgb = mix(corps, uEcume, clamp(e, 0.0, 1.0));
  }`,
      );
  };
  mat.customProgramCacheKey = () => 'gibraltar-flot-v2';
  return { mat, u };
}

let cascade: ReturnType<typeof creerMatiereFlot> | null = null;
let filet: ReturnType<typeof creerMatiereFlot> | null = null;
export const matiereCascade = () => (cascade ??= creerMatiereFlot());
export const matiereFilet = () => (filet ??= creerMatiereFlot());
