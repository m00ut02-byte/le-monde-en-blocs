import * as THREE from 'three';

// Matières de la brique sol-ville : strates de la coupe (planche de géologue), sol de la ville (rues, trottoirs, esplanade, parcs),
// façades à fenêtres, pieux à tronçons. Tout est calculé dans le shader à partir de la position monde : aucune incrustation.

const GLSL_COMMUN = /* glsl */ `
varying vec3 vWp;
varying vec3 vNw;
float h21(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float vno(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h21(i), h21(i + vec2(1.0, 0.0)), f.x), mix(h21(i + vec2(0.0, 1.0)), h21(i + vec2(1.0, 1.0)), f.x), f.y); }
vec3 hexa(float r, float g, float b){ return pow(vec3(r, g, b) / 255.0, vec3(2.2)); }
`;

const VERT_WP = (shader: THREE.WebGLProgramParametersWithUniforms) => {
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', '#include <common>\nvarying vec3 vWp;\nvarying vec3 vNw;')
    .replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      vec4 wpI = vec4(transformed, 1.0);
      vec3 nI = objectNormal;
      #ifdef USE_INSTANCING
        wpI = instanceMatrix * wpI;
        nI = mat3(instanceMatrix) * nI;
      #endif
      vWp = (modelMatrix * wpI).xyz;
      vNw = normalize(mat3(modelMatrix) * nI);`,
    );
};

/** Couleur des strates à la cellule (u, y) — u = x sur la face z = 0. `boue` = 1 : pas de chaussée en tête (comblement de la fosse). */
const GLSL_STRATES = /* glsl */ `
uniform float uEcrase;
uniform float uMouille;
float bord1(float u){ float a = abs(u);
  return -6.0 + 0.7 * sin(u * 0.045 + 1.0) + 0.45 * sin(u * 0.13 + 0.3)
    - uEcrase * 3.0 * (1.0 - smoothstep(14.0, 23.0, a)) + uEcrase * 2.6 * exp(-pow((a - 27.0) / 5.0, 2.0)); }
float bord2(float u){ float a = abs(u);
  return -32.0 + 1.3 * sin(u * 0.028 + 2.0) + 0.6 * sin(u * 0.083 + 0.7)
    - uEcrase * 1.6 * (1.0 - smoothstep(14.0, 26.0, a)) + uEcrase * 0.9 * exp(-pow((a - 29.0) / 6.0, 2.0)); }
int couche(vec2 c){ if (c.y > bord1(c.x)) return 0; if (c.y > bord2(c.x)) return 1; return 2; }
vec3 strate(vec2 p, float boue, out float rough){
  vec2 cell = floor(p);
  vec2 cc = cell + 0.5;
  int k = couche(cc);
  float t = vno(cc * vec2(0.045, 0.3) + float(k) * 17.0) * 0.8 + vno(cc * vec2(0.02, 0.15) + 5.0) * 0.2;
  int ton = t < 0.36 ? 0 : (t < 0.7 ? 1 : 2);
  vec3 col;
  if (k == 0) {
    col = ton == 0 ? hexa(112.0, 88.0, 66.0) : (ton == 1 ? hexa(103.0, 80.0, 60.0) : hexa(121.0, 96.0, 71.0));
    if (h21(cell + 3.1) > 0.94) col *= 0.82;
    rough = 0.92;
    if (boue < 0.5 && cc.y > -1.0) { col = hexa(76.0, 75.0, 78.0); rough = 0.8; }       // chaussée
    else if (boue < 0.5 && cc.y > -2.0) { col = hexa(128.0, 120.0, 108.0); rough = 0.9; } // grave
  } else if (k == 1) {
    col = ton == 0 ? hexa(108.0, 117.0, 128.0) : (ton == 1 ? hexa(101.0, 110.0, 122.0) : hexa(115.0, 124.0, 133.0));
    rough = 0.32;
    // reflets d'argile mouillée : fines lignes claires dans quelques blocs
    float fy = fract(p.y);
    if (h21(cell + 7.7) > 0.8 && fy > 0.42 && fy < 0.52) col *= 1.16;
  } else {
    // rocher massif : blocs de 2 m, joints sombres
    col = ton == 0 ? hexa(122.0, 94.0, 87.0) : (ton == 1 ? hexa(114.0, 87.0, 81.0) : hexa(129.0, 101.0, 92.0));
    rough = 0.85;
    vec2 g2 = fract(vec2(p.x * 0.5 + floor(p.y * 0.5) * 0.5, p.y * 0.5));
    float j2 = min(min(g2.x, 1.0 - g2.x), min(g2.y, 1.0 - g2.y));
    if (j2 < 0.025) col *= 0.8;
  }
  // grain pixel discret (8 × 8 par bloc), estompé de loin
  vec2 sp = floor(fract(p) * 8.0);
  float lod = clamp(1.0 - max(fwidth(p.x), fwidth(p.y)) * 6.0, 0.0, 1.0);
  col *= 1.0 + (h21(cell * 8.0 + sp) - 0.5) * 0.08 * lod;
  // joints de blocs très légers
  vec2 fp = fract(p);
  float jt = min(min(fp.x, 1.0 - fp.x), min(fp.y, 1.0 - fp.y));
  col *= mix(1.0, jt < 0.035 ? 0.93 : 1.0, lod);
  // contour sombre de la limite de couche (trait de la planche)
  if (couche(cc + vec2(0.0, 1.0)) != k && fp.y > 0.86) col *= 0.7;
  // assombrissement doux en profondeur
  col *= 1.0 - clamp(-p.y / 50.0, 0.0, 1.0) * 0.18;
  return col;
}
`;

const cache = new Map<string, THREE.Material>();
const memo = <T extends THREE.Material>(k: string, f: () => T): T => {
  let m = cache.get(k) as T | undefined;
  if (!m) cache.set(k, (m = f()));
  return m;
};

export type UniformsSol = { uEcrase: { value: number }; uMouille: { value: number } };
export const UNIFORMS_SOL: UniformsSol = { uEcrase: { value: 0 }, uMouille: { value: 0 } };

/** Strates de la coupe. axe 'x' : face z = cte (u = x) ; 'z' : face x = cte (u = z). `boue` : comblement de la fosse (dessus = boue luisante). */
export const matStrates = (axe: 'x' | 'z', boue = false) =>
  memo(`strates-${axe}-${boue}`, () => {
    const m = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.9, metalness: 0 });
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, UNIFORMS_SOL);
      VERT_WP(s);
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', `#include <common>\n${GLSL_COMMUN}\n${GLSL_STRATES}`)
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
          float rgh = 0.9;
          vec2 pS = ${axe === 'x' ? 'vec2(vWp.x, vWp.y)' : 'vec2(-vWp.z, vWp.y)'};
          vec3 cS = strate(pS, ${boue ? '1.0' : '0.0'}, rgh);
          if (vNw.y > 0.5) {
            // dessus : boue luisante (comblement) ou terre
            vec2 c2 = floor(vWp.xz);
            vec3 boueC = mix(hexa(88.0, 74.0, 60.0), hexa(99.0, 84.0, 68.0), h21(c2));
            vec2 cel = floor(vec2(vWp.x, -vWp.z) / 2.0);
            vec3 dalle = mod(cel.x + cel.y, 2.0) < 1.0 ? hexa(170.0, 162.0, 150.0) : hexa(156.0, 149.0, 138.0);
            float bb = clamp(uEcrase * 4.0 + (vWp.y < -0.05 ? 1.0 : 0.0), 0.0, 1.0);
            cS = mix(dalle, boueC, bb);
            rgh = mix(0.8, 0.3, bb);
          }
          diffuseColor.rgb = cS;`,
        )
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = rgh;');
    };
    m.customProgramCacheKey = () => `strates-${axe}-${boue}`;
    return m;
  });

/** Parois de la fosse (même strates, u selon la paroi). */
export const matParoi = (axe: 'x' | 'z') => matStrates(axe, true);

/** Sol de la ville : rues (marquage), trottoirs, esplanade dallée, îlots, parcs. Mêmes règles que `cotes.ts`. */
export const matVille = () =>
  memo('ville', () => {
    const m = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.9 });
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, UNIFORMS_SOL);
      VERT_WP(s);
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', `#include <common>\n${GLSL_COMMUN}\nuniform float uEcrase;\nuniform float uMouille;`)
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
          float rgh = 0.9;
          vec2 q = vec2(vWp.x, -vWp.z);
          float ax = abs(q.x) - 34.0, az = q.y - 34.0;
          float mx = mod(ax, 70.0), mz = mod(az, 70.0);
          bool rueX = ax >= 0.0 && mx < 12.0;
          bool rueZ = az >= 0.0 && mz < 12.0;
          bool trot = (ax >= -3.0 && (mx < 15.0 || mx > 67.0)) || (az >= -3.0 && (mz < 15.0 || mz > 67.0)) || q.y < 3.0;
          float lod = clamp(1.0 - max(fwidth(q.x), fwidth(q.y)) * 3.0, 0.0, 1.0);
          vec3 c;
          if (rueX || rueZ) {
            c = hexa(70.0, 71.0, 75.0) * (0.96 + 0.06 * vno(q * 0.7));
            rgh = mix(0.75, 0.22, uMouille);
            float lx = abs(mx - 6.0), lz = abs(mz - 6.0);
            bool tiret = (rueX && !rueZ && lx < 0.15 && mod(q.y, 6.0) < 3.0) || (rueZ && !rueX && lz < 0.15 && mod(q.x, 6.0) < 3.0);
            bool pieton = (rueX && rueZ) ? false : ((rueX && az >= -3.0 && (mz > 66.0 || mz < 0.0) && mod(q.x, 1.2) < 0.6) || (rueZ && ax >= -3.0 && mod(q.y, 1.2) < 0.6 && (mx > 66.0)));
            if (tiret || pieton) c = mix(c, hexa(200.0, 196.0, 184.0), lod * 0.9);
          } else if (trot) {
            c = hexa(158.0, 153.0, 144.0);
            vec2 d = fract(q / 1.5);
            if (min(d.x, d.y) < 0.05) c *= mix(1.0, 0.9, lod);
            rgh = mix(0.85, 0.4, uMouille);
          } else if (abs(q.x) < 34.0 && q.y < 34.0) {
            // esplanade dallée de la tour : grandes dalles de 2 m, deux tons
            vec2 cel = floor(q / 2.0);
            c = mod(cel.x + cel.y, 2.0) < 1.0 ? hexa(170.0, 162.0, 150.0) : hexa(156.0, 149.0, 138.0);
            vec2 d = fract(q / 2.0);
            if (min(d.x, d.y) < 0.03) c *= mix(1.0, 0.88, lod);
            rgh = mix(0.8, 0.35, uMouille);
          } else {
            // îlot : parc (règle entière de cotes.ts) ou sol de pied d'immeuble
            float i = ax < 0.0 ? 0.0 : (floor((ax - 12.0) / 70.0) + 1.0) * sign(q.x);
            float j = az < 0.0 ? 0.0 : floor((az - 12.0) / 70.0) + 1.0;
            float r = mod(i * 3.0 + j * 5.0, 7.0);
            if (j > 0.0 && abs(r) < 0.5) {
              c = mix(hexa(84.0, 128.0, 60.0), hexa(98.0, 142.0, 66.0), vno(floor(q) * 0.15));
              rgh = 0.95;
            } else {
              c = hexa(132.0, 127.0, 118.0) * (0.95 + 0.08 * vno(q * 0.2));
            }
          }
          c *= 1.0 - 0.25 * uMouille;
          diffuseColor.rgb = c;`,
        )
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = rgh;');
    };
    m.customProgramCacheKey = () => 'ville-sol';
    return m;
  });

export const UNIFORMS_FACADE = { uSoir: { value: 0 } };

/** Façades : couleur d'instance + fenêtres (vitres bleu-vert), étages de 3,5 m ; le soir, des fenêtres s'allument. */
export const matFacade = () =>
  memo('facade', () => {
    const m = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.75 });
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, UNIFORMS_FACADE);
      VERT_WP(s);
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', `#include <common>\n${GLSL_COMMUN}\nuniform float uSoir;\nfloat fenetre;\nfloat allume;`)
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
          fenetre = 0.0; allume = 0.0;
          if (abs(vNw.y) < 0.5) {
            float u = abs(vNw.x) > 0.5 ? vWp.z : vWp.x;
            vec2 g = vec2(u / 2.6, (vWp.y - 0.6) / 3.5);
            vec2 f = fract(g);
            float w = (f.x > 0.18 && f.x < 0.82 && f.y > 0.3 && f.y < 0.85 && vWp.y > 2.0) ? 1.0 : 0.0;
            float lod = clamp(1.0 - max(fwidth(g.x), fwidth(g.y)) * 2.5, 0.0, 1.0);
            fenetre = mix(0.45, w, lod);
            vec3 vitre = mix(hexa(70.0, 104.0, 118.0), hexa(110.0, 146.0, 160.0), f.y);
            diffuseColor.rgb = mix(diffuseColor.rgb, vitre, fenetre * 0.9);
            allume = (h21(floor(g) + floor(vWp.xz * 0.05)) > 0.62 ? 1.0 : 0.0) * fenetre * uSoir;
          } else {
            diffuseColor.rgb *= 0.78;
          }`,
        )
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.25, fenetre);')
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vec3(1.0, 0.62, 0.3) * allume * 0.9;');
    };
    m.customProgramCacheKey = () => 'facade-v1';
    return m;
  });

/** Pieu de béton préfabriqué : tronçons de 3,3 m deux tons qui DESCENDENT avec le pieu, sabot d'acier sombre au bout. */
export function matPieu(): THREE.MeshStandardMaterial & { userData: { u: { uBas: { value: number }; uCx: { value: number } } } } {
  const u = { uBas: { value: 0 }, uCx: { value: 0 } };
  const m = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.82 }) as THREE.MeshStandardMaterial & { userData: { u: typeof u } };
  m.userData.u = u;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    VERT_WP(s);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\n${GLSL_COMMUN}\nuniform float uBas;
uniform float uCx;`)
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        float d = vWp.y - uBas;
        float k = floor(d / 3.3);
        vec3 c = mod(k, 2.0) < 1.0 ? hexa(169.0, 164.0, 154.0) : hexa(157.0, 152.0, 142.0);
        if (fract(d / 3.3) < 0.04) c *= 0.66;
        if (d < 1.0) c = hexa(88.0, 84.0, 80.0);
        vec2 sp = floor(fract(vec2(vWp.x + vWp.z, d)) * 8.0);
        c *= 1.0 + (h21(sp + k) - 0.5) * 0.1;
        // arêtes sombres (pieu de 1,6 m centré en uCx, z = 0)
        float ex = abs(vWp.x - uCx), ez = abs(vWp.z);
        if (max(ex, ez) > 0.66 && min(ex, ez) > 0.0) { if ((abs(vNw.z) > 0.5 && ex > 0.66) || (abs(vNw.x) > 0.5 && ez > 0.66)) c *= 0.7; }
        diffuseColor.rgb = c;`,
      );
  };
  m.customProgramCacheKey = () => 'pieu';
  return m;
}

export const UNIFORMS_RADIER = { uHaut: { value: 0 }, uFrais: { value: 1 } };
/** Radier : béton gris chaud par blocs de 1 m (nuance par bloc, joints fins), arêtes de la dalle plus sombres ; frais = sombre et luisant. */
export const matRadier = () =>
  memo('radier', () => {
    const m = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.85 });
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, UNIFORMS_RADIER);
      VERT_WP(s);
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', `#include <common>
${GLSL_COMMUN}
uniform float uHaut;
uniform float uFrais;`)
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
          vec2 p = abs(vNw.y) > 0.5 ? vWp.xz : (abs(vNw.x) > 0.5 ? vWp.zy : vWp.xy);
          vec2 cell = floor(p);
          vec3 c = mix(hexa(157.0, 152.0, 142.0), hexa(169.0, 164.0, 154.0), h21(cell + 2.0));
          vec2 sp = floor(fract(p) * 8.0);
          c *= 1.0 + (h21(cell * 8.0 + sp) - 0.5) * 0.08;
          vec2 fp = fract(p);
          if (min(min(fp.x, 1.0 - fp.x), min(fp.y, 1.0 - fp.y)) < 0.03) c *= 0.88;
          // arêtes de la dalle
          float a1 = 23.97 - abs(vWp.x), a2 = 1.0 - vWp.z, a3 = uHaut - vWp.y;
          int n = (a1 < 0.35 ? 1 : 0) + (a2 < 0.35 ? 1 : 0) + (a3 < 0.35 ? 1 : 0);
          if (n >= 2) c *= 0.68;
          c = mix(c, hexa(112.0, 108.0, 102.0), uFrais);
          diffuseColor.rgb = c;`,
        )
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(0.85, 0.3, uFrais);');
    };
    m.customProgramCacheKey = () => 'radier';
    return m;
  });
