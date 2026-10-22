import * as THREE from 'three';
import { ARBUSTE_GLSL, COMMUN_GLSL } from './commun';

// Matériaux pilotés par uniforms (rien n'est remaillé à l'image) : buttes en colonnes, sol, plantes.

export type UniformsPaysage = {
  uSoleil: { value: THREE.Vector3 };
  uSauf: { value: THREE.Vector4[] };
  uDefriche: { value: number };
  uDensite: { value: number };
  uTemps: { value: number };
  uVent: { value: number };
  uBrume: { value: number };
  uOmbreTeinte: { value: THREE.Vector3 };
  uCentre: { value: THREE.Vector3 };
  uRayonMoyen: { value: number };
};

export const nouveauxUniformsPaysage = (): UniformsPaysage => ({
  uSoleil: { value: new THREE.Vector3(0, 1, 0) },
  uSauf: { value: [0, 1, 2, 3].map(() => new THREE.Vector4(0, 0, 0, 0)) },
  uDefriche: { value: 0 },
  uDensite: { value: 0.5 },
  uTemps: { value: 0 },
  uVent: { value: 0.3 },
  uBrume: { value: 1 },
  uOmbreTeinte: { value: new THREE.Vector3(0.4, 0.4, 0.6) },
  uCentre: { value: new THREE.Vector3() },
  uRayonMoyen: { value: 380 },
});

type Shader = { vertexShader: string; fragmentShader: string; uniforms: Record<string, { value: unknown }> };

const CENTRE_INSTANCE = /* glsl */ `
#ifdef USE_INSTANCING
  vec3 centreI = (modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
#else
  vec3 centreI = (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
#endif
`;
const MONDE = /* glsl */ `
#ifdef USE_INSTANCING
  vec4 mondeP = modelMatrix * instanceMatrix * vec4(transformed, 1.0);
#else
  vec4 mondeP = modelMatrix * vec4(transformed, 1.0);
#endif
`;

// ——— Buttes ———

export type UniformsButte = {
  uC: { value: number };
  uCroissance: { value: number };
  uEcorche: { value: number };
  uCouches: { value: number };
  uGraine: { value: number };
};

const BUTTE_PARS_V = /* glsl */ `
attribute vec2 aCol;
attribute vec3 aMur;
attribute float aHaut;
uniform float uC, uCroissance, uEcorche, uGraine, uTemps, uBrume;
varying vec3 vLoc;
varying vec2 vColC;
varying float vCoupeV, vCoupeS, vTop, vGr;
varying vec3 vMondeP;
varying vec2 vPropre;
${COMMUN_GLSL}
float coupeCol(vec2 c, float g) {
  if (uEcorche <= 0.0 || c.x < 0.0 || c.y < 0.0) return 0.0;
  float o = 0.55 * (1.0 - clamp(length(c) / R_BUTTE, 0.0, 1.0)) + 0.45 * hashV(c * 8.0 + g * 100.0, 21);
  return smoothstep(o * 0.7, o * 0.7 + 0.3, uEcorche);
}
float hauteurCol(vec2 c, float g) {
  float cr = clamp(uCroissance, 0.0, 1.0);
  float rr = length(c) / (R_BUTTE * (0.3 + 0.7 * sqrt(cr)) + 1e-4);
  float n = bruitV(c * 0.75 + g * 91.0, 3) * 2.0 - 1.0;
  rr *= 1.0 + 0.06 * n;
  float h = H_BUTTE * cr * profilButte(rr) * (1.0 + 0.07 * n);
  h = floor(h / uC + 0.5) * uC;
  if (h > 0.001) h = mix(h, 0.04, coupeCol(c, g));
  if (h < 0.001) h = -0.06;
  return h;
}
`;

const BUTTE_CORPS_V = /* glsl */ `
#include <begin_vertex>
${CENTRE_INSTANCE}
#ifdef USE_INSTANCING
  float g = hashV(centreI.xz * 3.1 + 0.5, 5);
#else
  float g = uGraine;
#endif
// mur : du haut de SA colonne au haut de la voisine ; s'il est à l'envers (voisine plus haute), on l'aplatit
// (sinon il serait visible depuis l'autre côté, confondu avec le vrai mur et avec une normale fausse)
float hSoi = hauteurCol(aCol, g);
if (aMur.x > 0.5) {
  float hVois = hauteurCol(aMur.yz, g);
  transformed.y = hVois >= hSoi ? hSoi : (aHaut > 0.5 ? hSoi : hVois);
} else {
  transformed.y = hSoi;
}
vLoc = transformed;
vColC = aCol;
vTop = 1.0 - aMur.x;
vCoupeS = coupeCol(aCol, g);
vCoupeV = aMur.x * coupeCol(aMur.yz, g) * (1.0 - vCoupeS);
vPropre = centreI.xz;
vGr = g;
${MONDE}
vMondeP = mondeP.xyz;
float dcam = distance(mondeP.xyz, cameraPosition);
transformed.x += uBrume * smoothstep(300.0, 1400.0, dcam) * sin(uTemps * 9.0 + mondeP.x * 0.11 + mondeP.z * 0.07 + transformed.y * 3.0) * 0.0009 * dcam;
`;

const BUTTE_PARS_F = /* glsl */ `
uniform float uC, uCouches;
uniform vec3 uOmbreTeinte;
varying vec3 vLoc;
varying vec2 vColC;
varying float vCoupeV, vCoupeS, vTop, vGr;
varying vec3 vMondeP;
varying vec2 vPropre;
${COMMUN_GLSL}
vec3 couleurButte() {
  float rr = length(vColC) / R_BUTTE;
  vec2 bxz = floor(vColC / uC);
  float by = floor((vLoc.y - 0.002) / uC);
  float hb = hashV(bxz + vec2(by * 17.0, by * 5.0) + vGr * 50.0, 41);
  vec3 col = mix(srgb(vec3(0.58, 0.29, 0.17)), srgb(vec3(0.70, 0.37, 0.21)), hb);
  col = mix(col, srgb(vec3(0.76, 0.46, 0.28)), step(0.92, hb));
  if (vTop > 0.5) {
    float hb2 = hashV(bxz * 1.7 + 3.0 + vGr * 30.0, 42);
    float herbe = smoothstep(0.6, 0.98, rr + 0.4 * (bruitV(vColC * 0.9 + vGr * 20.0, 6) - 0.5)) * step(0.3, hb2);
    col = mix(col, mix(srgb(vec3(0.62, 0.52, 0.30)), srgb(vec3(0.82, 0.71, 0.45)), hb2), herbe);
    col = mix(col, srgb(vec3(0.60, 0.58, 0.54)), step(0.965, hb2) * step(0.5, rr));
    col = mix(col, srgb(vec3(0.84, 0.54, 0.31)), step(rr, 0.16) * step(0.45, hb2) * 0.7);
    if (vCoupeS > 0.5) col = srgb(vec3(0.40, 0.21, 0.13)) * (0.9 + 0.2 * hb);
  } else {
    col *= 0.93;
  }
  if (vCoupeV > 0.5) {
    float lam = fract(vLoc.y * 9.0 + 0.3 * bruitV(vLoc.xz * 3.0 + vLoc.y, 7));
    vec3 plein = srgb(vec3(0.50, 0.26, 0.15)) * (0.8 + 0.2 * step(0.5, lam));
    float rl = length(vLoc.xz) / R_BUTTE;
    float s = clamp(vLoc.y / H_BUTTE + 0.85 * pow(rl, 1.7), 0.0, 0.999);
    float kk = floor(s * 5.0);
    vec3 strate = kk < 0.5 ? srgb(vec3(0.36, 0.21, 0.15)) : kk < 1.5 ? srgb(vec3(0.52, 0.27, 0.16)) : kk < 2.5 ? srgb(vec3(0.70, 0.37, 0.18)) : kk < 3.5 ? srgb(vec3(0.80, 0.56, 0.31)) : srgb(vec3(0.90, 0.72, 0.48));
    strate *= 0.9 + 0.1 * step(0.5, lam);
    float fs = fract(s * 5.0);
    strate = mix(strate, srgb(vec3(0.97, 0.89, 0.70)), step(fs, 0.045) * step(0.5, kk));
    col = mix(plein, strate, clamp(uCouches, 0.0, 1.0));
  }
  float dc = distance(vMondeP, cameraPosition);
  float px = hashV(floor(vLoc.xz * 64.0) + floor(vLoc.y * 64.0) * vec2(13.0, 7.0), 43);
  col *= 1.0 + (px - 0.5) * 0.16 * (1.0 - smoothstep(25.0, 90.0, dc));
  float om = ombreButtes(vMondeP, vPropre);
  col *= mix(vec3(1.0), uOmbreTeinte, om);
  return col;
}
`;

function patchButteV(shader: Shader, u: UniformsPaysage, b: UniformsButte) {
  Object.assign(shader.uniforms, u, b);
  shader.vertexShader = shader.vertexShader.replace('void main() {', `${BUTTE_PARS_V}\nvoid main() {`).replace('#include <begin_vertex>', BUTTE_CORPS_V);
}

export function nouveauxUniformsButte(c: number): UniformsButte {
  return { uC: { value: c }, uCroissance: { value: 1 }, uEcorche: { value: 0 }, uCouches: { value: 0 }, uGraine: { value: 0.5 } };
}

/** Matériau des buttes (+ matériau d'ombre déformé pareil). */
export function materiauxButte(u: UniformsPaysage, b: UniformsButte, cle: string) {
  const mat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.96, metalness: 0, envMapIntensity: 0.25 });
  mat.onBeforeCompile = (shader) => {
    patchButteV(shader, u, b);
    shader.fragmentShader = shader.fragmentShader
      .replace('void main() {', `${BUTTE_PARS_F}\nvoid main() {`)
      .replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.rgb = couleurButte();');
  };
  mat.customProgramCacheKey = () => 'tm-butte-' + cle;
  const ombre = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  ombre.onBeforeCompile = (shader) => patchButteV(shader, u, b);
  ombre.customProgramCacheKey = () => 'tm-butte-ombre-' + cle;
  return { mat, ombre };
}

// ——— Sol ———

const SOL_PARS_V = /* glsl */ `
varying vec3 vMondeP;
`;
const SOL_CORPS_V = /* glsl */ `
#include <begin_vertex>
vMondeP = (modelMatrix * vec4(transformed, 1.0)).xyz;
`;
const SOL_PARS_F = /* glsl */ `
uniform float uDensite, uRayonMoyen;
uniform vec3 uOmbreTeinte, uCentre;
varying vec3 vMondeP;
${COMMUN_GLSL}
${ARBUSTE_GLSL}
vec3 couleurSol() {
  vec2 p = vMondeP.xz;
  float dc = distance(vMondeP, cameraPosition);
  float hb = hashV(floor(p / 0.5), 51);
  float big = bruitV(p * 0.03, 52), mid = bruitV(p * 0.11, 53), fin = bruitV(p * 0.5, 54);
  vec3 terre = srgb(vec3(0.60, 0.33, 0.19));
  vec3 paille = srgb(vec3(0.80, 0.70, 0.47)), pailleS = srgb(vec3(0.62, 0.53, 0.34));
  vec3 litiere = srgb(vec3(0.56, 0.53, 0.49));
  float hb4 = hashV(floor(p / 0.25), 56);
  float herbe = smoothstep(0.26, 0.46, big * 0.55 + mid * 0.33 + fin * 0.12 + (hb - 0.5) * 0.06);
  vec3 col = mix(terre * (0.93 + 0.1 * hb4), mix(pailleS, paille, 0.35 + 0.4 * fin + 0.15 * hb4), herbe);
  col = mix(col, litiere * (0.9 + 0.15 * hb4), uDensite * 0.4 * smoothstep(0.4, 0.8, mid + 0.08 * (hb4 - 0.5)));
  vec3 bp = butteProche(p);
  float pied = 1.0 - smoothstep(0.0, 1.6 + 1.6 * fin, bp.x);
  col = mix(col, srgb(vec3(0.66, 0.34, 0.18)) * (0.9 + 0.14 * hb4), pied * 0.8);
  float df = etatDefriche(p);
  vec3 nu = mix(srgb(vec3(0.52, 0.28, 0.17)), srgb(vec3(0.68, 0.44, 0.27)), 0.3 + 0.4 * fin + 0.1 * hb4) * (0.9 + 0.1 * step(0.5, fract(p.y / 1.5)));
  col = mix(col, nu, df * 0.8 * (1.0 - pied));
  // caatinga lointaine : couronnes gris-argent posées sur le sol, aux places exactes des arbustes
  float loin = smoothstep(uRayonMoyen - 40.0, uRayonMoyen + 10.0, distance(p, uCentre.xz));
  if (loin > 0.0 && uDensite > 0.0 && bp.x > 0.4) {
    vec2 sd = normalize(uSoleil.xz + vec2(1e-4));
    int a0 = int(floor(p.x / PAS_ARBUSTE)), b0 = int(floor(p.y / PAS_ARBUSTE));
    float couv = 0.0, omb = 0.0;
    for (int da = -1; da <= 1; da++)
      for (int db = -1; db <= 1; db++) {
        vec4 ab = arbusteCellule(a0 + da, b0 + db);
        if (ab.z >= uDensite) continue;
        if (etatDefriche(ab.xy) > 0.5) continue;
        float r = 1.25 * ab.w;
        vec2 q = p - ab.xy;
        couv = max(couv, 1.0 - smoothstep(r - 0.5, r, length(q + 0.25 * vec2(sin(q.y * 3.0), cos(q.x * 3.0)))));
        omb = max(omb, 1.0 - smoothstep(r - 0.4, r + 0.2, length(q + sd * 2.2)));
      }
    vec3 couronne = mix(srgb(vec3(0.62, 0.62, 0.58)), srgb(vec3(0.50, 0.53, 0.46)), hb);
    col = mix(col, col * uOmbreTeinte, omb * loin * 0.8);
    col = mix(col, couronne, couv * loin);
  }
  float om = ombreButtes(vec3(p.x, 0.0, p.y), vec2(1e6));
  col *= mix(vec3(1.0), uOmbreTeinte, om);
  // contact au pied
  col *= 1.0 - 0.25 * (1.0 - smoothstep(0.0, 0.9, bp.x));
  col *= 1.0 + (hashV(floor(p * 32.0), 55) - 0.5) * 0.14 * (1.0 - smoothstep(20.0, 70.0, dc));
  return col;
}
`;

export function materiauSol(u: UniformsPaysage) {
  const mat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.98, metalness: 0, envMapIntensity: 0.2 });
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, u);
    shader.vertexShader = shader.vertexShader.replace('void main() {', `${SOL_PARS_V}\nvoid main() {`).replace('#include <begin_vertex>', SOL_CORPS_V);
    shader.fragmentShader = shader.fragmentShader
      .replace('void main() {', `${SOL_PARS_F}\nvoid main() {`)
      .replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.rgb = couleurSol();');
  };
  mat.customProgramCacheKey = () => 'tm-sol';
  return mat;
}

// ——— Plantes (arbustes, cactus, touffes) ———

export type OptionsPlante = { defrichable: boolean; vent: number; ombres: boolean };

const PLANTE_PARS_V = /* glsl */ `
attribute float aRang;
uniform float uDensite, uTemps, uVent, uDefrichable, uSouple;
varying vec3 vMondeP;
${COMMUN_GLSL}
`;
const PLANTE_CORPS_V = /* glsl */ `
#include <begin_vertex>
${CENTRE_INSTANCE}
float vis = step(aRang, uDensite);
float df = uDefrichable > 0.5 ? etatDefriche(centreI.xz) : 0.0;
float ph = centreI.x * 0.31 + centreI.z * 0.17;
float hy = max(transformed.y, 0.0);
float sway = uVent * uSouple * hy * hy * (0.035 * sin(uTemps * 2.3 + ph) + 0.012 * sin(uTemps * 7.1 + ph * 3.0 + hy * 4.0));
transformed.x += sway;
transformed.z += 0.6 * sway;
if (df > 0.0 && transformed.y > 0.32) {
  float a = 1.25 * smoothstep(0.0, 0.6, df);
  vec3 q = transformed - vec3(0.0, 0.32, 0.0);
  q = vec3(q.x, q.y * cos(a) - q.z * sin(a), q.y * sin(a) + q.z * cos(a));
  q *= 1.0 - smoothstep(0.45, 1.0, df);
  transformed = vec3(0.0, 0.32, 0.0) + q;
}
transformed *= vis;
${MONDE}
vMondeP = mondeP.xyz;
`;
const PLANTE_PARS_F = /* glsl */ `
uniform vec3 uOmbreTeinte;
varying vec3 vMondeP;
${COMMUN_GLSL}
`;

function patchPlanteV(shader: Shader, u: UniformsPaysage, o: OptionsPlante) {
  Object.assign(shader.uniforms, u, { uDefrichable: { value: o.defrichable ? 1 : 0 }, uSouple: { value: o.vent } });
  shader.vertexShader = shader.vertexShader.replace('void main() {', `${PLANTE_PARS_V}\nvoid main() {`).replace('#include <begin_vertex>', PLANTE_CORPS_V);
}

export function materiauxPlante(u: UniformsPaysage, o: OptionsPlante, cle: string) {
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0, envMapIntensity: 0.3 });
  mat.onBeforeCompile = (shader) => {
    patchPlanteV(shader, u, o);
    shader.fragmentShader = shader.fragmentShader
      .replace('void main() {', `${PLANTE_PARS_F}\nvoid main() {`)
      .replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.rgb *= mix(vec3(1.0), uOmbreTeinte, ombreButtes(vMondeP, vec2(1e6)));');
  };
  mat.customProgramCacheKey = () => 'tm-plante-' + cle;
  const ombre = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  ombre.onBeforeCompile = (shader) => patchPlanteV(shader, u, o);
  ombre.customProgramCacheKey = () => 'tm-plante-ombre-' + cle;
  return { mat, ombre };
}
