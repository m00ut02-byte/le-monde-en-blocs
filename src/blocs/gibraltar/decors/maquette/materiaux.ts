import * as THREE from 'three';
import { brancherEau } from '../../../kit/matieres';
import { FOND, NX, NZ, X0, Z0, terrainMaquette } from './geo';

// Matériaux de la maquette : colonnes du relief (couleur, strates, sel, fond découvert : tout dans le shader,
// piloté par des uniforms), leur ombre (même coupe), l'eau du kit étendue (profondeur lue dans la carte des hauteurs,
// l'eau disparaît sous le relief : pas de clignotement), saumure des lacs salés.

export const MQ_U = {
  uMqNiveau: { value: 0 },
  uMqSel: { value: 0 },
  uMqAncien: { value: 0 },
  uMqChaleur: { value: 0 },
  uMqCoupe: { value: 0 },
  uMqSaumure: { value: 0 },
  uMqH: { value: null as THREE.Texture | null },
};

const GLSL_COMMUN = /* glsl */ `
uniform float uMqNiveau; uniform float uMqSel; uniform float uMqAncien; uniform float uMqChaleur; uniform float uMqCoupe; uniform float uMqSaumure;
float mqHash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float mqNoise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mqHash(i), mqHash(i + vec2(1.0, 0.0)), f.x), mix(mqHash(i + vec2(0.0, 1.0)), mqHash(i + vec2(1.0, 1.0)), f.x), f.y);
}
float mqCoupeZ(float x) { return 0.3 * (x - 90.0) - 18.0; }
bool mqCache(vec2 c) { return uMqCoupe > 0.001 && c.y > mqCoupeZ(c.x) + (1.0 - uMqCoupe) * 220.0; }
`;

const VERT_COUPE = /* glsl */ `
#include <begin_vertex>
#ifdef USE_INSTANCING
  if (mqCache(vec2(instanceMatrix[3].x, instanceMatrix[3].z))) transformed = vec3(0.0);
#endif
`;

let matRelief: THREE.MeshStandardMaterial | null = null;
export function materiauRelief(): THREE.MeshStandardMaterial {
  if (matRelief) return matRelief;
  const m = new THREE.MeshStandardMaterial({ roughness: 0.92, metalness: 0 });
  m.onBeforeCompile = (shader) => {
    for (const [k, v] of Object.entries(MQ_U)) shader.uniforms[k] = v;
    shader.vertexShader = shader.vertexShader
      .replace('void main() {', `${GLSL_COMMUN}\nattribute vec3 aCol; attribute float aH;\nvarying vec3 vMqCol; varying float vMqH; varying vec3 vMqW; varying vec3 vMqN;\nvoid main() {`)
      .replace('#include <begin_vertex>', VERT_COUPE)
      .replace(
        '#include <worldpos_vertex>',
        `#include <worldpos_vertex>
  vMqCol = aCol; vMqH = aH; vMqN = normal;
  vMqW = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace('void main() {', `${GLSL_COMMUN}\nvarying vec3 vMqCol; varying float vMqH; varying vec3 vMqW; varying vec3 vMqN;\nvoid main() {`)
      .replace(
        '#include <color_fragment>',
        /* glsl */ `#include <color_fragment>
  {
    vec3 col = vMqCol;
    float top = vMqH;
    float niv = vMqW.x < 0.0 ? 0.0 : uMqNiveau;
    bool fondMarin = top < 0.0;
    bool sec = top > niv + 0.001;
    vec2 cel = floor(vMqW.xz + vec2(vMqN.x, vMqN.z) * -0.01);
    float hc = mqHash(cel + 0.37);
    vec3 vase = mix(vec3(0.40, 0.30, 0.20), vec3(0.54, 0.43, 0.30), hc * 0.5 + 0.5 * mqNoise(cel / 7.0));
    vase = mix(vase, vec3(0.36, 0.25, 0.18), smoothstep(1.0, 6.0, -top) * 0.5 * mqNoise(cel / 4.0 + 9.0));
    vec3 selC = vec3(0.93, 0.92, 0.88);
    float selF = 0.0;
    if (fondMarin && sec) {
      float prof = smoothstep(3.5, 7.2, -top);
      float nn = mqNoise(vMqW.xz * 0.28) * 0.65 + mqNoise(vMqW.xz * 1.3) * 0.35;
      float s = uMqSel * 1.05 - (1.0 - prof) * 1.3 + (nn - 0.5) * 0.9;
      selF = smoothstep(0.0, 0.12, s);
    }
    if (vMqN.y > 0.5) {
      if (fondMarin && sec) {
        col = vase;
        float mouille = 1.0 - smoothstep(0.0, 0.75, top - niv);
        col *= 1.0 - 0.38 * mouille;
        col = mix(col, selC * (0.94 + 0.06 * mqHash(floor(vMqW.xz * 8.0))), selF);
      }
      // grain pixel (8 pixels par case) et liseré de case : on lit des blocs
      col *= 0.95 + 0.1 * mqHash(floor(vMqW.xz * 8.0) + 3.1);
      vec2 fr = fract(vMqW.xz);
      float e = min(min(fr.x, 1.0 - fr.x), min(fr.y, 1.0 - fr.y));
      col *= mix(0.84, 1.0, smoothstep(0.0, 0.07, e));
    } else {
      // côtés : peau de la couleur du dessus, puis strates (lits de 0,5 unité), plus sombres en profondeur
      float y = vMqW.y;
      float bande = floor(y * 2.0);
      float hb = mqHash(vec2(bande, 7.0));
      vec3 strate = mix(vec3(0.42, 0.33, 0.25), vec3(0.58, 0.48, 0.37), hb);
      strate = mix(strate, vec3(0.50, 0.47, 0.44), step(0.72, mqHash(vec2(bande, 11.0))) * 0.7);
      float ligne = fract(y * 2.0);
      strate *= mix(0.82, 1.0, smoothstep(0.0, 0.08, ligne));
      float h = (vMqW.x + vMqW.z) * 8.0;
      strate *= 0.94 + 0.08 * mqHash(vec2(floor(h), bande));
      vec3 peau = (fondMarin && sec) ? mix(vase * 0.8, selC * 0.8, selF * 0.6) : vMqCol * 0.8;
      col = (top - y) < 0.2 ? peau : strate;
      col *= mix(0.62, 1.0, smoothstep(${FOND.toFixed(1)}, ${(FOND + 9).toFixed(1)}, y));
      float lat = abs(vMqN.x) > 0.5 ? fract(vMqW.z) : fract(vMqW.x);
      col *= mix(0.8, 1.0, smoothstep(0.0, 0.05, min(lat, 1.0 - lat)));
    }
    // époque ancienne : verts → bruns poussiéreux
    float l = dot(col, vec3(0.3, 0.59, 0.11));
    col = mix(col, vec3(l * 1.25, l * 0.98, l * 0.72), uMqAncien * 0.75);
    // chaleur : tout pâlit
    col = mix(col, vec3(l) * vec3(1.12, 1.06, 0.95), uMqChaleur * 0.12);
    diffuseColor.rgb = col;
  }`,
      );
  };
  m.customProgramCacheKey = () => 'gb-maquette-relief-v1';
  matRelief = m;
  return m;
}

let matOmbre: THREE.MeshDepthMaterial | null = null;
/** Matériau d'ombre des colonnes : la même coupe que le relief. */
export function materiauOmbreRelief(): THREE.MeshDepthMaterial {
  if (matOmbre) return matOmbre;
  const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  m.onBeforeCompile = (shader) => {
    for (const [k, v] of Object.entries(MQ_U)) shader.uniforms[k] = v;
    shader.vertexShader = shader.vertexShader.replace('void main() {', `${GLSL_COMMUN}\nvoid main() {`).replace('#include <begin_vertex>', VERT_COUPE);
  };
  m.customProgramCacheKey = () => 'gb-maquette-ombre-v1';
  matOmbre = m;
  return m;
}

let matEau: THREE.MeshStandardMaterial | null = null;
/** Eau du kit (brancherEau) : profondeur lue dans la carte des hauteurs, rien sous le relief, saumure des lacs salés. */
export function materiauEauMaquette(): THREE.MeshStandardMaterial {
  if (matEau) return matEau;
  MQ_U.uMqH.value = terrainMaquette().tex;
  const m = new THREE.MeshStandardMaterial({
    vertexColors: true, transparent: true, roughness: 0.12, metalness: 0, envMapIntensity: 0.7, depthWrite: false,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
  });
  brancherEau(m);
  const base = m.onBeforeCompile;
  m.onBeforeCompile = (shader, renderer) => {
    base.call(m, shader, renderer);
    for (const [k, v] of Object.entries(MQ_U)) shader.uniforms[k] = v;
    const avant = shader.fragmentShader;
    shader.fragmentShader = shader.fragmentShader
      .replace('void main() {\n  float eauOmbre = 1.0;', `${GLSL_COMMUN}\nuniform sampler2D uMqH;\nvoid main() {\n  float eauOmbre = 1.0;`)
      .replace(
        '  bool eauConnu = (vEau.x + vEau.y) > 0.01;\n  float eauProf = eauConnu ? vEau.x : 4.0;\n  float eauRiv = eauConnu ? vEau.y : 16.0;',
        /* glsl */ `  vec2 mqUv = (vEauW.xz - vec2(${X0.toFixed(1)}, ${Z0.toFixed(1)})) / vec2(${NX.toFixed(1)}, ${NZ.toFixed(1)});
  if (mqUv.x < 0.0 || mqUv.y < 0.0 || mqUv.x > 1.0 || mqUv.y > 1.0) discard;
  float mqHt = texture2D(uMqH, mqUv).r;
  float mqProf = vEauW.y - mqHt;
  if (mqProf < 0.02) discard;
  if (mqCache(floor(vEauW.xz) + 0.5)) discard;
  float eauProf = mqProf;
  float eauRiv = mqProf * 4.0;`,
      )
      .replace(
        '  diffuseColor.rgb = mix(eauCorpsCol, eauGlaceCol, eauIce) * (0.7 + 0.3 * vColor.r);',
        `  diffuseColor.rgb = mix(eauCorpsCol, eauGlaceCol, eauIce) * (0.7 + 0.3 * vColor.r);
  if (vEauW.x > 0.0) diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(0.16, 0.62, 0.62), vec3(0.62, 0.86, 0.8), smoothstep(0.6, 0.0, mqProf)), uMqSaumure * 0.8);`,
      );
    if (shader.fragmentShader === avant || !shader.fragmentShader.includes('mqProf') || !shader.fragmentShader.includes('uMqSaumure);')) {
      console.warn('[Maquette] le shader d’eau du kit a changé : extensions non branchées');
    }
  };
  m.customProgramCacheKey = () => 'gb-maquette-eau-v1';
  m.needsUpdate = true;
  matEau = m;
  return m;
}
