import * as THREE from 'three';
import { biomeMonde, distanceCote } from '../../../geo/index';

// Sol « aux buttes » dessiné par shader : la MÊME grille hexagonale que les buttes en 3D (buttes.ts), lue en
// mètres, à n'importe quelle échelle (de 50 m à 20 000 km d'altitude). Chaque butte est un dôme (normale
// perturbée, ombre portée allongée) ; quand une maille fait moins de quelques pixels, le motif se fond en sa
// couleur moyenne (pas de moiré). Options : courbure de la Terre, zone des buttes (tache du Nord-Est du
// Brésil), masque terre / mer lu sur le planisphère de `geo/`, fondu du bord, teinte « tache » vue de l'espace.
//
// Géométrie : un disque en MÈTRES (anneaux en progression géométrique, fin près du centre), y = 0, centré à
// l'origine. On le pose dans un groupe à l'échelle de la scène.

/** Pas de la grille hexagonale des buttes (m) et hauteur d'une rangée. */
export const PAS_BUTTES = 20;
export const RANGEE_BUTTES = PAS_BUTTES * 0.8660254;
/** Rayon et hauteur moyens d'une butte (m). */
export const RAYON_BUTTE = 4.5;
export const HAUTEUR_BUTTE = 2.5;
/** Rayon du disque de sol (m). */
export const RAYON_SOL = 20_150_000;

// ——— Hachage partagé JS / GLSL (Dave Hoskins, hash22 et hash12) ———
const fract = (x: number) => x - Math.floor(x);
export function hash22(x: number, y: number): [number, number] {
  let a = fract(x * 0.1031), b = fract(y * 0.103), c = fract(x * 0.0973);
  const d = a * (b + 33.33) + b * (c + 33.33) + c * (a + 33.33);
  a += d; b += d; c += d;
  return [fract((a + b) * c), fract((a + c) * b)];
}
export function hash12(x: number, y: number): number {
  let a = fract(x * 0.1031), b = fract(y * 0.1031), c = fract(x * 0.1031);
  const d = a * (b + 33.33) + b * (c + 33.33) + c * (a + 33.33);
  a += d; b += d; c += d;
  return fract((a + b) * c);
}

export type ButteGrille = { i: number; j: number; x: number; z: number; rayon: number; hauteur: number };
/** La butte de la case (i, j) : centre (m), rayon, hauteur (exactement ce que dessine le shader). */
export function butteCase(i: number, j: number): ButteGrille {
  const ox = (((j % 2) + 2) % 2) * 0.5 * PAS_BUTTES;
  const [hx, hy] = hash22(i + 17, j - 31);
  const k = hash12(i + 5, j + 5);
  return {
    i, j,
    x: i * PAS_BUTTES + ox + (hx - 0.5) * 5,
    z: j * RANGEE_BUTTES + (hy - 0.5) * 4,
    rayon: RAYON_BUTTE * (0.88 + 0.24 * k),
    hauteur: HAUTEUR_BUTTE * (0.82 + 0.36 * hash12(i - 3, j + 11)),
  };
}

const GLSL_PARS = /* glsl */ `
uniform float uCourbure;
varying vec2 vSbM;
`;
// Courbure : le disque (coordonnées = distances au sol, en m) est ENROULÉ exactement sur la sphère de rayon
// 1 / (2 uCourbure) (projection azimutale équidistante inverse) ; à 20 150 km il couvre toute la Terre.
const GLSL_NORMALE_V = /* glsl */ `
  vec3 objectNormal = vec3(normal);
  if (uCourbure > 0.) {
    float sbRn = 0.5 / uCourbure; float sbDn = length(position.xz); float sbTn = sbDn / sbRn;
    vec2 sbUn = sbDn > 0. ? position.xz / sbDn : vec2(0.);
    objectNormal = vec3(sbUn.x * sin(sbTn), cos(sbTn), sbUn.y * sin(sbTn));
  }
  #ifdef USE_TANGENT
    vec3 objectTangent = vec3(tangent.xyz);
  #endif
`;
const GLSL_SPHERE_V = /* glsl */ `
  vec3 transformed = vec3(position);
  vSbM = position.xz;
  if (uCourbure > 0.) {
    float sbR = 0.5 / uCourbure; float sbD = length(position.xz); float sbT = sbD / sbR;
    vec2 sbU = sbD > 0. ? position.xz / sbD : vec2(0.);
    float sbS2 = sin(sbT * 0.5);
    transformed = vec3(sbU.x * sbR * sin(sbT), -2. * sbR * sbS2 * sbS2, sbU.y * sbR * sin(sbT));
  }
`;
const GLSL_FRAG = /* glsl */ `
uniform vec2 uC3D;
uniform float uRayonT;
uniform float uDetail, uZoneOn, uTache, uMer, uTerre, uBordDebut, uBordFin, uR3D, uLat0, uLon0, uMasqueOn, uOmbre;
uniform vec3 uSoleil;
uniform sampler2D uMasque;
varying vec2 vSbM;
vec2 sbHash(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973)); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.xx + p3.yz) * p3.zy); }
float sbHash1(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * .1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float sbNoise(vec2 p){ vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3. - 2. * f);
  return mix(mix(sbHash1(i), sbHash1(i + vec2(1., 0.)), u.x), mix(sbHash1(i + vec2(0., 1.)), sbHash1(i + vec2(1., 1.)), u.x), u.y); }
float sbGrain(vec2 p, float S){
  vec2 q = p / S; float row = floor(q.y + 0.5); q.x += 0.5 * mod(row, 2.);
  vec2 g = q - floor(q + 0.5); float r = length(g * vec2(1., 1.1547)) / 0.3;
  float w = max(fwidth(r), 0.05); return 1. - smoothstep(1. - w, 1. + w, r);
}
vec3 sbLin(vec3 c){ return pow(c, vec3(2.2)); }
float sbZone(vec2 m){
  vec2 k = m / vec2(290000., 260000.);
  float a = atan(k.y, k.x);
  float r = length(k) * (1. + 0.10 * sin(3. * a + 1.3) + 0.06 * sin(5. * a - 0.4) + 0.04 * sin(9. * a + 2.));
  float w = max(fwidth(r), 0.015);
  return 1. - smoothstep(1. - w, 1. + w, r);
}
`;
const GLSL_COULEUR = /* glsl */ `
  vec2 sbP = vSbM;
  float sbFw = max(fwidth(sbP.x), fwidth(sbP.y));
  float sbDet = 1. - smoothstep(${PAS_BUTTES.toFixed(1)} * 0.1, ${PAS_BUTTES.toFixed(1)} * 0.35, sbFw);
  float sbDetFin = 1. - smoothstep(0.6, 2.4, sbFw);
  // --- sol : herbe paille, terre rousse, touffes grises de caatinga ---
  float n1 = sbNoise(sbP / 6.5), n2 = sbNoise(sbP / 2.1 + 9.), n3 = sbNoise(sbP / 70. + 3.), n4 = sbNoise(sbP / 900. - 7.);
  vec3 sbHerbe = mix(vec3(.70, .60, .42), vec3(.80, .71, .50), mix(0.5, n2, sbDetFin));
  vec3 sbSol = mix(sbHerbe, vec3(.66, .43, .27), smoothstep(.5, .85, n3) * 0.55);
  float sbArb = smoothstep(.56, .70, n1 * 0.68 + n2 * 0.32);
  vec3 sbGris = mix(vec3(.47, .49, .45), vec3(.60, .61, .56), n2);
  sbSol = mix(sbSol, mix(sbGris, vec3(.53, .54, .49), 1. - sbDetFin), mix(0.26, sbArb * 0.85, sbDetFin));
  sbSol *= 0.92 + 0.16 * n4;
  // --- buttes (grille hexagonale) ---
  float sbZ = uZoneOn > 0.5 ? sbZone(sbP) : 1.;
  float sbDome = 0., sbOmb = 0.;
  vec3 sbN = vec3(0., 1., 0.);
  float sbH = 0.;
  vec2 sH = normalize(uSoleil.xz + vec2(1e-5));
  float sTan = max(uSoleil.y / max(length(uSoleil.xz), 1e-3), 0.25);
  float sbFake = smoothstep(uR3D * 0.72, uR3D, length(sbP - uC3D));
  if (sbDet > 0.001 && sbZ > 0.001) {
    float jr0 = floor(sbP.y / ${RANGEE_BUTTES.toFixed(5)} + 0.5);
    for (int dj = -1; dj <= 1; dj++) {
      float jr = jr0 + float(dj);
      float ox = mod(jr, 2.) * ${(PAS_BUTTES / 2).toFixed(1)};
      float i0 = floor((sbP.x - ox) / ${PAS_BUTTES.toFixed(1)});
      for (int di = 0; di <= 1; di++) {
        float ii = i0 + float(di);
        vec2 h = sbHash(vec2(ii + 17., jr - 31.));
        vec2 c = vec2(ii * ${PAS_BUTTES.toFixed(1)} + ox + (h.x - .5) * 5., jr * ${RANGEE_BUTTES.toFixed(5)} + (h.y - .5) * 4.);
        float rad = ${RAYON_BUTTE.toFixed(2)} * (0.88 + 0.24 * sbHash1(vec2(ii + 5., jr + 5.)));
        float ht = ${HAUTEUR_BUTTE.toFixed(2)} * (0.82 + 0.36 * sbHash1(vec2(ii - 3., jr + 11.))) * uDetail;
        vec2 d = sbP - c;
        float r = length(d) / rad;
        float w = max(fwidth(r), 0.02);
        float m = 1. - smoothstep(1. - w, 1. + w, r);
        if (m > sbDome) {
          sbDome = m;
          sbH = 1. - r * r;
          sbN = normalize(vec3(2. * ht * d.x / (rad * rad), 1., 2. * ht * d.y / (rad * rad)));
        }
        // ombre portée : ellipse allongée à l'opposé du soleil
        float L = ht / sTan;
        float al = dot(d, -sH);
        float pe = length(d + sH * al);
        float e = pow((al - L * 0.5) / (rad + L * 0.5), 2.) + pow(pe / (rad * 0.93), 2.);
        sbOmb = max(sbOmb, (1. - smoothstep(0.8, 1.05, e)) * step(0.0, al));
      }
    }
  }
  sbDome *= sbZ; sbOmb *= sbZ * (1. - sbDome) * uOmbre;
  vec3 sbRoux = mix(vec3(.58, .37, .25), vec3(.76, .54, .38), clamp(sbH, 0., 1.) * 0.8 + n2 * 0.15);
  vec3 sbDetail = mix(sbSol, sbRoux, sbDome * min(1., uDetail * 3.));
  sbDetail = mix(sbDetail, sbDetail * vec3(.55, .55, .72), sbOmb * sbFake);
  // couleur moyenne (motif plus fin qu'un pixel)
  float sbCouv = 0.19 * sbZ * min(1., uDetail * 3.);
  float n5 = sbNoise(sbP / 26000. + 4.), n6 = sbNoise(sbP / 5200. - 2.);
  vec3 sbMoySol = mix(vec3(.66, .60, .46), vec3(.50, .52, .44), 0.3 + 0.5 * (1. - sbZ) + 0.2 * n5);
  vec3 sbMoy = mix(sbMoySol, vec3(.64, .42, .29), sbCouv * 1.15) * (1. - 0.1 * sbCouv / 0.19) * (0.86 + 0.16 * n5 + 0.1 * n6);
  // palier 20-400 km : nuances de terre, taches de caatinga
  float n7 = sbNoise(sbP / 48000. + 11.), n8 = sbNoise(sbP / 13000. - 5.), n9 = sbNoise(sbP / 3100. + 1.7);
  sbMoy = mix(sbMoy, vec3(.47, .50, .40), smoothstep(.52, .72, n7 * 0.55 + n8 * 0.3 + n9 * 0.15) * 0.6);
  sbMoy = mix(sbMoy, vec3(.74, .50, .34), smoothstep(.6, .82, n8 * 0.7 + n9 * 0.3) * 0.4 * sbZ);
  sbMoy = mix(sbMoy, vec3(.80, .72, .56), smoothstep(.68, .85, n9) * 0.25);
  vec3 sbCol = mix(sbMoy, sbDetail, sbDet);
  // grain de points stylisé : quand les buttes passent sous le pixel, un semis régulier (≈ 10 à 40 px) prend
  // le relais dans la zone, de plus en plus large avec l'altitude (lecture « texture de points » jusqu'à l'espace)
  float sbLv = log2(max(sbFw * 10. / ${PAS_BUTTES.toFixed(1)}, 1.)) / 2.;
  float sbL0 = ceil(sbLv);
  float sbSa = ${PAS_BUTTES.toFixed(1)} * pow(4., sbL0);
  float sbGr = mix(sbGrain(sbP, sbSa), sbGrain(sbP, sbSa * 4.), smoothstep(0.55, 1.0, sbLv - sbL0 + 1.));
  float sbGw = (1. - sbDet) * sbZ * min(1., uDetail * 3.) * (1. - uTache) * smoothstep(0.0, 0.4, sbLv);
  float sbGo = mix(sbGrain(sbP + sH * sbSa * 0.16, sbSa), sbGrain(sbP + sH * sbSa * 0.64, sbSa * 4.), smoothstep(0.55, 1.0, sbLv - sbL0 + 1.));
  sbCol = mix(sbCol * (1. + 0.06 * sbGw), sbCol * vec3(.62, .6, .7), sbGo * (1. - sbGr) * sbGw * 0.7);
  sbCol = mix(sbCol, vec3(.70, .41, .24), sbGr * sbGw * 0.8);
  // une rivière bordée de forêt-galerie et une piste de latérite (lisibles de 5 à 400 km, à l'écart du centre)
  float sbLig = (1. - sbDet) * (1. - uTache);
  float sbRx = 9000. + 6000. * sin(sbP.y / 23000.) + 2500. * sin(sbP.y / 7100. + 1.);
  float sbDr = abs(sbP.x - sbRx);
  float sbLw = max(70., sbFw * 0.8);
  float sbFinR = 1. - smoothstep(380000., 420000., abs(sbP.y));
  float sbRiv = (1. - smoothstep(sbLw * 0.6, sbLw, sbDr)) * sbFinR;
  float sbRive = (1. - smoothstep(sbLw * 1.5, sbLw * 1.5 + max(800., sbFw * 2.5), sbDr)) * sbFinR;
  sbCol = mix(sbCol, vec3(.33, .45, .27), sbRive * sbLig * 0.85);
  sbCol = mix(sbCol, vec3(.22, .40, .46), sbRiv * sbLig);
  vec2 sbRd = vec2(0.94, 0.34);
  float sbDp = abs(dot(sbP - vec2(-4000., 1500.), vec2(-sbRd.y, sbRd.x)));
  float sbAl = dot(sbP - vec2(-4000., 1500.), sbRd);
  float sbRw = max(12., sbFw * 0.6);
  float sbRoute = (1. - smoothstep(sbRw * 0.6, sbRw, sbDp)) * (1. - smoothstep(250000., 300000., abs(sbAl))) * step(1500., abs(sbAl));
  sbCol = mix(sbCol, vec3(.82, .58, .40), sbRoute * sbLig * 0.9);
  // vue de très haut : les terres hors zone prennent la teinte du globe (savane)
  vec4 sbTex = vec4(.60, .60, .36, 1.);
  if (uMasqueOn > 0.5) {
    float sbDd = length(sbP) / uRayonT; float sbB = atan(sbP.x, -sbP.y); float sbL = radians(uLat0);
    float sbSl = clamp(sin(sbL) * cos(sbDd) + cos(sbL) * sin(sbDd) * cos(sbB), -1., 1.);
    float lat = degrees(asin(sbSl));
    float lon = uLon0 + degrees(atan(sin(sbB) * sin(sbDd) * cos(sbL), cos(sbDd) - sin(sbL) * sbSl));
    lon = mod(lon + 180., 360.) - 180.;
    sbTex = texture2D(uMasque, vec2((lon + 180.) / 360., (90. - lat) / 180.));
  }
  sbCol = mix(sbCol, sbTex.rgb, uTache * (1. - sbZ) * 0.85);
  // tache vue de l'espace : la zone des buttes en roux franc
  sbCol = mix(sbCol, vec3(.86, .43, .18), uTache * sbZ);
  // terre / mer (planisphère de geo/)
  float sbTerre = sbTex.a;
  sbCol = mix(sbTex.rgb, sbCol, sbTerre);
  float sbA = mix(uMer, mix(uTerre, 1., sbZ), sbTerre);
  sbA *= 1. - smoothstep(uBordDebut, uBordFin, length(sbP));
  diffuseColor.rgb = sbLin(sbCol);
  diffuseColor.a = sbA;
  float sbK = sbDome * sbDet * sbFake;
`;
const GLSL_NORMALE = /* glsl */ `
#include <normal_fragment_maps>
  normal = normalize(mix(normal, (viewMatrix * vec4(sbN, 0.)).xyz, sbK));
`;

export type UniformesSol = {
  uCourbure: { value: number };
  uRayonT: { value: number };
  uDetail: { value: number };
  uZoneOn: { value: number };
  uTache: { value: number };
  uMer: { value: number };
  uTerre: { value: number };
  uBordDebut: { value: number };
  uBordFin: { value: number };
  uR3D: { value: number };
  uLat0: { value: number };
  uLon0: { value: number };
  uMasqueOn: { value: number };
  uOmbre: { value: number };
  uSoleil: { value: THREE.Vector3 };
  uC3D: { value: THREE.Vector2 };
  uMasque: { value: THREE.Texture };
};

const BIOMES: Record<string, number> = {
  '#': 0x6a9a40, b: 0x3a6434, t: 0x2f7a30, s: 0x9e9a4e, d: 0xd9b878, u: 0x8d9172, p: 0x9c8a6a, m: 0x857a6d, n: 0xeef2f6, i: 0xf2f6fb,
};
let masque: THREE.DataTexture | null = null;
/** Masque terre (255) / mer (0) du planisphère de geo/ (256 × 128, ligne 0 = nord). */
function texMasque(): THREE.DataTexture {
  if (masque) return masque;
  const W = 256, H = 128;
  const d = new Uint8Array(W * H * 4);
  for (let r = 0; r < H; r++)
    for (let c = 0; c < W; c++) {
      const lat = 90 - ((r + 0.5) / H) * 180, lon = ((c + 0.5) / W) * 360 - 180;
      const b = biomeMonde(lat, lon);
      let col: number;
      if (b === '~') {
        const dc = distanceCote(lat, lon);
        col = dc < 1.2 ? 0x45b2cc : dc < 3 ? 0x2a88bd : dc < 7 ? 0x1f62a2 : 0x16488a;
      } else col = BIOMES[b] ?? 0x9a9a5a;
      d.set([(col >> 16) & 255, (col >> 8) & 255, col & 255, b === '~' ? 0 : 255], (r * W + c) * 4);
    }
  masque = new THREE.DataTexture(d, W, H, THREE.RGBAFormat);
  masque.magFilter = THREE.NearestFilter;
  masque.minFilter = THREE.NearestFilter;
  masque.flipY = false;
  masque.needsUpdate = true;
  return masque;
}

export type SolButtes = { materiau: THREE.MeshStandardMaterial; u: UniformesSol };
const sols = new Map<string, SolButtes>();
/** Matériau du sol aux buttes (un par usage : 'orbite' transparent, 'champ' opaque). */
export function solButtes(cle: 'orbite' | 'champ'): SolButtes {
  const deja = sols.get(cle);
  if (deja) return deja;
  const u: UniformesSol = {
    uCourbure: { value: 0 }, uRayonT: { value: 6.4e6 }, uDetail: { value: 1 }, uZoneOn: { value: 0 }, uTache: { value: 0 }, uMer: { value: 1 },
    uTerre: { value: 1 }, uBordDebut: { value: 1e9 }, uBordFin: { value: 2e9 }, uR3D: { value: 0 }, uLat0: { value: 0 },
    uLon0: { value: 0 }, uMasqueOn: { value: 0 }, uOmbre: { value: 1 }, uSoleil: { value: new THREE.Vector3(0, 1, 0) }, uC3D: { value: new THREE.Vector2() },
    uMasque: { value: texMasque() },
  };
  const transparent = cle === 'orbite';
  const m = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 1, metalness: 0, transparent, envMapIntensity: 0.35 });
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader
      .replace('void main() {', `${GLSL_PARS}\nvoid main() {`)
      .replace('#include <beginnormal_vertex>', GLSL_NORMALE_V)
      .replace('#include <begin_vertex>', GLSL_SPHERE_V);
    sh.fragmentShader = sh.fragmentShader
      .replace('void main() {', `${GLSL_FRAG}\nvoid main() {`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n${GLSL_COULEUR}`)
      .replace('#include <normal_fragment_maps>', GLSL_NORMALE);
  };
  m.customProgramCacheKey = () => `termites-sol-buttes-${cle}-v2`;
  const s = { materiau: m, u };
  sols.set(cle, s);
  return s;
}

let geoSol: THREE.BufferGeometry | null = null;
/** Disque de sol en mètres : anneaux en progression géométrique de 1 m à RAYON_SOL. */
export function geometrieSol(): THREE.BufferGeometry {
  if (geoSol) return geoSol;
  const NA = 190, NS = 192;
  const pos: number[] = [0, 0, 0];
  const idx: number[] = [];
  for (let a = 0; a < NA; a++) {
    const r = Math.pow(RAYON_SOL, a / (NA - 1));
    for (let s = 0; s < NS; s++) {
      const t = (s / NS) * Math.PI * 2;
      pos.push(Math.cos(t) * r, 0, Math.sin(t) * r);
    }
  }
  for (let s = 0; s < NS; s++) idx.push(0, 1 + ((s + 1) % NS), 1 + s);
  for (let a = 0; a < NA - 1; a++)
    for (let s = 0; s < NS; s++) {
      const p = 1 + a * NS + s, q = 1 + a * NS + ((s + 1) % NS);
      const p2 = p + NS, q2 = q + NS;
      idx.push(p, q, q2, p, q2, p2);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  g.setIndex(idx);
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), RAYON_SOL);
  geoSol = g;
  return g;
}
