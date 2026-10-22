import * as THREE from 'three';

// Matières de la brique site : terrain (dessus = broussailles / sable / gravier, faces coupées = planche de géologue
// sable / calcaire coquillier / argile verte / nappe), béton gris chaud en panneaux, acier sombre en plaques.
// Tout est calculé dans le shader à partir de la position monde (les colonnes de 1 m et les grands blocs se raccordent sans
// couture) ; la couleur d'instance multiplie (brûlure du cratère, table plus sombre).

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

export const UNIFORMS_SITE = {
  /** 1 = orage (sol mouillé, plus sombre et luisant) */
  uMouille: { value: 0 },
  /** 0…1 : brûlure du béton autour de la fusée (cratère de S02) */
  uBrule: { value: 0 },
};

const GLSL_STRATES = /* glsl */ `
float b1(float u){ return -4.0 + 0.5 * sin(u * 0.05 + 1.0) + 0.3 * sin(u * 0.17); }
float b2(float u){ return -13.0 + 0.8 * sin(u * 0.03 + 2.0) + 0.4 * sin(u * 0.11 + 0.4); }
float b3(float u){ return -21.0 + 0.7 * sin(u * 0.04 + 0.5) + 0.3 * sin(u * 0.13 + 1.0); }
int couche(vec2 c){ if (c.y > b1(c.x)) return 0; if (c.y > b2(c.x)) return 1; if (c.y > b3(c.x)) return 2; return 3; }
vec3 strate(vec2 p){
  vec2 cell = floor(p);
  vec2 cc = cell + 0.5;
  int k = couche(cc);
  float t = vno(cc * vec2(0.05, 0.35) + float(k) * 17.0) * 0.8 + vno(cc * vec2(0.02, 0.15) + 5.0) * 0.2;
  int ton = t < 0.36 ? 0 : (t < 0.7 ? 1 : 2);
  vec3 col;
  if (k == 0) {
    // sable clair
    col = ton == 0 ? hexa(203.0, 188.0, 148.0) : (ton == 1 ? hexa(194.0, 179.0, 139.0) : hexa(210.0, 196.0, 157.0));
  } else if (k == 1) {
    // calcaire coquillier : crème grisé, coquilles claires en pixels de 25 cm
    col = ton == 0 ? hexa(178.0, 166.0, 138.0) : (ton == 1 ? hexa(168.0, 156.0, 128.0) : hexa(186.0, 175.0, 147.0));
    vec2 q = floor(p * 4.0);
    float s = h21(q + 9.1);
    if (s > 0.93) col = hexa(214.0, 206.0, 188.0);
    else if (s < 0.05) col *= 0.78;
  } else if (k == 2) {
    // argile verte
    col = ton == 0 ? hexa(108.0, 132.0, 98.0) : (ton == 1 ? hexa(99.0, 123.0, 90.0) : hexa(117.0, 140.0, 105.0));
  } else {
    // nappe : sable gorgé d'eau, bleu sombre, filets clairs
    col = ton == 0 ? hexa(54.0, 80.0, 108.0) : (ton == 1 ? hexa(48.0, 72.0, 100.0) : hexa(62.0, 90.0, 118.0));
    float fy = fract(p.y * 0.5 + 0.13 * sin(p.x * 0.3));
    if (fy > 0.45 && fy < 0.52 && h21(cell + 3.3) > 0.4) col = hexa(84.0, 116.0, 142.0);
  }
  vec2 sp = floor(fract(p) * 8.0);
  float lod = clamp(1.0 - max(fwidth(p.x), fwidth(p.y)) * 6.0, 0.0, 1.0);
  col *= 1.0 + (h21(cell * 8.0 + sp) - 0.5) * 0.08 * lod;
  vec2 fp = fract(p);
  float jt = min(min(fp.x, 1.0 - fp.x), min(fp.y, 1.0 - fp.y));
  col *= mix(1.0, jt < 0.035 ? 0.94 : 1.0, lod);
  if (couche(cc + vec2(0.0, 1.0)) != k && fp.y > 0.86) col *= 0.7;
  col *= 1.0 - clamp(-p.y / 40.0, 0.0, 1.0) * 0.15;
  return col;
}
`;

const cache = new Map<string, THREE.Material>();
const memo = <T extends THREE.Material>(k: string, f: () => T): T => {
  let m = cache.get(k) as T | undefined;
  if (!m) cache.set(k, (m = f()));
  return m;
};

/** Terrain : dessus (broussailles, gravier autour de la dalle, sable de plage) et faces coupées en strates. */
export const matTerrain = () =>
  memo('terrain', () => {
    const m = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.92, metalness: 0 });
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, UNIFORMS_SITE);
      VERT_WP(s);
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', `#include <common>\n${GLSL_COMMUN}\nuniform float uMouille;\nuniform float uBrule;\n${GLSL_STRATES}`)
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
          float rgh = 0.92;
          vec3 c;
          if (vNw.y > 0.5) {
            vec2 q = vec2(vWp.x, vWp.z);
            vec2 cel = floor(q);
            if (vWp.x > 54.5) {
              // plage : sable sec puis mouillé sous la ligne d'eau
              c = mix(hexa(206.0, 190.0, 150.0), hexa(198.0, 182.0, 142.0), h21(cel));
              float mouille = smoothstep(-0.9, -1.6, vWp.y);
              c = mix(c, hexa(150.0, 136.0, 104.0), mouille);
              rgh = mix(0.9, 0.4, mouille);
            } else if (vWp.y > -0.05) {
              float dx = max(max(-30.0 - q.x, q.x - 30.0), 0.0);
              float dz = max(max(-40.0 - q.y, q.y - 0.0), 0.0);
              float d = max(dx, dz);
              float n = vno(cel * 0.09) * 0.65 + vno(cel * 0.31 + 7.0) * 0.35;
              vec3 sable = mix(hexa(188.0, 172.0, 128.0), hexa(176.0, 160.0, 118.0), h21(cel + 1.0));
              vec3 herbe = mix(hexa(118.0, 134.0, 72.0), hexa(104.0, 122.0, 64.0), h21(cel + 2.0));
              vec3 fonce = mix(hexa(86.0, 108.0, 56.0), hexa(96.0, 116.0, 60.0), h21(cel + 3.0));
              c = n < 0.38 ? sable : (n < 0.62 ? herbe : fonce);
              // gravier damé autour de la dalle (8 m), avec bord irrégulier
              float bord = 8.0 + 2.0 * (vno(cel * 0.2) - 0.5);
              if (d < bord) c = mix(hexa(160.0, 153.0, 138.0), hexa(150.0, 143.0, 129.0), h21(cel + 4.0));
              // fossé ouvert : bord de terre retournée
              if (q.x > -88.0 && q.x < -52.0 && q.y > -19.0 && q.y < -1.0) c = mix(c, sable, 0.7);
            } else {
              // terre creusée (fonds, marches du fossé, cratère) : la strate à cette profondeur, un peu plus sombre
              c = mix(strate(vec2(vWp.x, vWp.y - 0.5)), mix(hexa(146.0, 128.0, 98.0), hexa(134.0, 117.0, 90.0), h21(cel + 6.0)), 0.7);
            }
            vec2 sp = floor(fract(q) * 8.0);
            float lod = clamp(1.0 - max(fwidth(q.x), fwidth(q.y)) * 4.0, 0.0, 1.0);
            c *= 1.0 + (h21(cel * 8.0 + sp) - 0.5) * 0.1 * lod;
          } else if (abs(vNw.x) > 0.5) {
            c = strate(vec2(-vWp.z, vWp.y));
          } else {
            c = strate(vec2(vWp.x, vWp.y));
          }
          c *= 1.0 - 0.22 * uMouille;
          rgh = mix(rgh, 0.45, uMouille * 0.6);
          diffuseColor.rgb *= c;`,
        )
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = rgh;');
    };
    m.customProgramCacheKey = () => 'pdt-terrain-v1';
    return m;
  });

/** Béton (dalle, table, piliers) ou acier (déflecteur) en panneaux : joints, nuance par panneau, grain pixel, taches. */
export const matPanneaux = (cle: 'beton' | 'pilier' | 'acier') =>
  memo(`pan-${cle}`, () => {
    const acier = cle === 'acier';
    const m = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: acier ? 0.5 : 0.86, metalness: acier ? 0.45 : 0 });
    const a = acier ? 'hexa(72.0, 75.0, 80.0)' : cle === 'pilier' ? 'hexa(168.0, 163.0, 153.0)' : 'hexa(180.0, 175.0, 165.0)';
    const b = acier ? 'hexa(82.0, 85.0, 90.0)' : cle === 'pilier' ? 'hexa(178.0, 173.0, 163.0)' : 'hexa(191.0, 186.0, 176.0)';
    const taille = acier ? '2.0' : '5.0';
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, UNIFORMS_SITE);
      VERT_WP(s);
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', `#include <common>\n${GLSL_COMMUN}\nuniform float uMouille;\nuniform float uBrule;`)
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
          vec2 p = abs(vNw.y) > 0.5 ? vWp.xz : (abs(vNw.x) > 0.5 ? vWp.zy : vWp.xy);
          vec2 P = p / ${taille};
          vec2 cp = floor(P);
          vec3 c = mix(${a}, ${b}, h21(cp + 2.0));
          vec2 cell = floor(p);
          vec2 sp = floor(fract(p) * 8.0);
          float lod = clamp(1.0 - max(fwidth(p.x), fwidth(p.y)) * 5.0, 0.0, 1.0);
          c *= 1.0 + (h21(cell * 8.0 + sp) - 0.5) * 0.07 * lod;
          c *= 0.95 + 0.05 * vno(p * 0.35 + 3.0);
          vec2 fp = fract(P);
          float j = min(min(fp.x, 1.0 - fp.x), min(fp.y, 1.0 - fp.y)) * ${taille};
          if (j < 0.06) c *= mix(1.0, 0.76, lod);
          ${acier ? '' : `
          float r = length(vWp.xz - vec2(0.0, -10.0)) + (vno(vWp.xz * 0.6) - 0.5) * 4.0;
          float br = uBrule * (1.0 - smoothstep(5.0, 17.0, r));
          c = mix(c, hexa(58.0, 53.0, 50.0), br * 0.85);`}
          c *= 1.0 - 0.2 * uMouille;
          diffuseColor.rgb *= c;`,
        )
        .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.4, uMouille * 0.6);`);
    };
    m.customProgramCacheKey = () => `pdt-pan-${cle}-v1`;
    return m;
  });

/** Section de la mer sous la ligne d'eau (face z = 0 devant le fond marin) : bleu sombre, plus foncé en profondeur. */
export const matSectionMer = () =>
  memo('section-mer', () => {
    const m = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.3 });
    m.onBeforeCompile = (s) => {
      VERT_WP(s);
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', `#include <common>\n${GLSL_COMMUN}`)
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
          float d = clamp((-1.5 - vWp.y) / 6.0, 0.0, 1.0);
          vec3 c = mix(hexa(52.0, 112.0, 128.0), hexa(24.0, 56.0, 84.0), d);
          vec2 cell = floor(vWp.xy * 2.0);
          c *= 1.0 + (h21(cell) - 0.5) * 0.06;
          diffuseColor.rgb *= c;`,
        );
    };
    m.customProgramCacheKey = () => 'pdt-section-mer-v1';
    return m;
  });
