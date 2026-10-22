import * as THREE from 'three';
import { brancherEau } from '../../../kit/matieres';
import { GLSL_HOULE } from '../houle';
import { brancherMasqueChaloupe } from '../chaloupe/pose';

// L'OCÉAN jusqu'à l'horizon : un disque maillé en anneaux (serré au centre, lâche au loin : 41 000 sommets),
// soulevé dans le vertex shader par la MÊME houle que houle.ts, et coloré par le shader d'eau du KIT
// (brancherEau : profondeur, reflets du ciel plafonnés, scintillement, brume) que l'on ÉTEND ici :
//   - normales de la grande houle (quantifiées en carreaux de 0,5 m : lecture « blocs »),
//   - écume sur les crêtes selon la force,
//   - chemin de reflets argentés sous l'astre visible (lune ou soleil levant),
//   - masques : l'eau disparaît à l'intérieur des coques (chaloupe, canot) — piège n° 1 du contrat.
// Aucun maillage reconstruit : tout passe par des uniforms.

export const MER_U = {
  uMerT: { value: 0 },
  uMerForce: { value: 0.55 },
  uMerCentre: { value: new THREE.Vector2(0, 0) },
  uMerAstre: { value: new THREE.Vector3(0, 0.3, -1) },
  uMerAstreCol: { value: new THREE.Color('#dfe8ff') },
  uMerAstreForce: { value: 1 },
  uMerEcume: { value: 1 },
  /** masques : (x, z, cos lacet, sin lacet) et (demi-longueur, demi-largeur, actif, 0) */
  uMerMasqueA: { value: [new THREE.Vector4(), new THREE.Vector4(), new THREE.Vector4()] },
  uMerMasqueB: { value: [new THREE.Vector4(), new THREE.Vector4(), new THREE.Vector4()] },
};
export const NB_MASQUES = 3;

const PARS = /* glsl */ `
uniform float uMerT; uniform float uMerForce; uniform vec2 uMerCentre;
uniform vec3 uMerAstre; uniform vec3 uMerAstreCol; uniform float uMerAstreForce; uniform float uMerEcume;
uniform vec4 uMerMasqueA[${NB_MASQUES}]; uniform vec4 uMerMasqueB[${NB_MASQUES}];
${GLSL_HOULE}
/** la houle s'efface au loin (au-delà de 250 m du centre) : rien ne scintille à l'horizon */
float merAtt(vec2 p) { return 1.0 - smoothstep(250.0, 650.0, distance(p, uMerCentre)); }
`;

const VERT_NORMALE = /* glsl */ `
  vec2 merP = (modelMatrix * vec4(position, 1.0)).xz;
  float merA = merAtt(merP);
  vec2 merG = houlePente(merP, uMerT, uMerForce) * merA;
  float merH = houleH(merP, uMerT, uMerForce) * merA;
  vec3 objectNormal = normalize(vec3(-merG.x, 1.0, -merG.y));
  #ifdef USE_TANGENT
    vec3 objectTangent = vec3( tangent.xyz );
  #endif
`;

const FRAG_MASQUE = /* glsl */ `
  for (int i = 0; i < ${NB_MASQUES}; i++) {
    if (uMerMasqueB[i].z > 0.5) {
      vec2 d = vEauW.xz - uMerMasqueA[i].xy;
      // repère du bateau : X = vers la proue
      vec2 l = vec2(d.x * uMerMasqueA[i].z - d.y * uMerMasqueA[i].w, d.x * uMerMasqueA[i].w + d.y * uMerMasqueA[i].z);
      float u = l.x / uMerMasqueB[i].x;
      // coque effilée aux deux bouts (plus pointue à la proue)
      float demi = uMerMasqueB[i].y * sqrt(max(0.0, 1.0 - pow(abs(u), u > 0.0 ? 2.2 : 3.5)));
      if (abs(u) < 1.0 && abs(l.y) < demi) discard;
    }
  }
`;

const FRAG_ECUME = /* glsl */ `
  {
    // écume des crêtes : là où la houle dépasse 55 % de son amplitude, en plaques pixel qui se défont
    vec2 merQ = (floor(vEauW.xz * 4.0) + 0.5) / 4.0;
    float merA = merAtt(merQ);
    float merHn = houleH(merQ, uMerT, uMerForce) / houleA(uMerForce);
    float merN = kitNoise(merQ * 0.9 + vec2(uMerT * 0.4, -uMerT * 0.25)) * 0.6 + kitNoise(merQ * 2.7 - uMerT * 0.3) * 0.4;
    float merCrete = smoothstep(0.5, 0.85, merHn + (merN - 0.5) * 0.55);
    float merF = clamp((uMerForce - 0.25) / 0.75, 0.0, 1.0);
    // traînées d'écume sur le dos des vagues par gros temps
    float merTrainee = smoothstep(0.72, 0.9, kitNoise(merQ * vec2(0.35, 1.6) + vec2(0.0, uMerT * 0.2))) * merF * 0.7;
    eauFoam = max(eauFoam, clamp((merCrete * (0.25 + 0.75 * merF) + merTrainee * smoothstep(0.0, 0.4, merHn + 0.3)) * merA * uMerEcume, 0.0, 1.0));
  }
`;

const FRAG_PENTE = /* glsl */ `
  if (eauDessus) {
    // grande houle : normale par carreaux de 0,5 m (lecture « blocs »), lisse au loin
    vec2 merQ = mix((floor(vEauW.xz * 2.0) + 0.5) / 2.0, vEauW.xz, smoothstep(30.0, 90.0, distance(vEauW.xz, cameraPosition.xz)));
    eauG += houlePente(merQ, uMerT, uMerForce) * merAtt(merQ) * (1.0 - eauFoam * 0.6);
    eauN = normalize(vec3(-eauG.x, 1.0, -eauG.y));
    eauNV = clamp(dot(eauN, eauV), 0.0, 1.0);
    eauF = min(0.02 + 0.98 * pow(1.0 - eauNV, 5.0), uReflet);
    eauR = reflect(-eauV, eauN);
    eauR.y = abs(eauR.y);
  }
`;

const FRAG_ASTRE = /* glsl */ `
  // chemin de reflets sous l'astre visible : paillettes nettes + nappe argentée douce
  float merS = max(dot(eauR, normalize(uMerAstre)), 0.0);
  float merLoin = smoothstep(0.03, 0.8, eauFw);
  vec3 merAstre = uMerAstreCol * uMerAstreForce * (1.0 - eauFoam) * (pow(merS, mix(900.0, 160.0, merLoin)) * mix(9.0, 2.5, merLoin) + pow(merS, 28.0) * 0.12 + pow(merS, 6.0) * 0.02);
`;

/** Matériau de l'océan (unique, partagé). */
let matOcean: THREE.MeshStandardMaterial | null = null;
export function materiauOcean(): THREE.MeshStandardMaterial {
  if (matOcean) return matOcean;
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, transparent: true, roughness: 0.12, metalness: 0, envMapIntensity: 0.7, depthWrite: false });
  brancherEau(m);
  const base = m.onBeforeCompile;
  m.onBeforeCompile = (shader, renderer) => {
    base.call(m, shader, renderer);
    for (const [k, v] of Object.entries(MER_U)) shader.uniforms[k] = v;
    shader.vertexShader = shader.vertexShader
      .replace('void main() {', `${PARS}\nvoid main() {`)
      .replace('#include <beginnormal_vertex>', VERT_NORMALE)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n  transformed.y += merH;');
    shader.fragmentShader = shader.fragmentShader
      .replace('void main() {\n  float eauOmbre = 1.0;', `${PARS}\nvoid main() {\n  float eauOmbre = 1.0;\n${FRAG_MASQUE}`)
      .replace('  float eauVent =', `${FRAG_ECUME}\n  float eauVent =`)
      .replace('    eauR.y = abs(eauR.y);\n', `    eauR.y = abs(eauR.y);\n${FRAG_PENTE}`)
      .replace('    vec3 eauCorps = diffuseColor.rgb * eauLum;', `${FRAG_ASTRE}\n    vec3 eauCorps = diffuseColor.rgb * eauLum;`)
      .replace('    diffuseColor.a = eauAOut;', '    outgoingLight += merAstre / eauAOut;\n    diffuseColor.a = eauAOut;');
    if (!shader.fragmentShader.includes('merAstre / eauAOut') || !shader.fragmentShader.includes('houlePente(merQ')) {
      console.warn('[Mer] le shader d’eau du kit a changé : extensions de la mer non branchées');
    }
  };
  m.customProgramCacheKey = () => 'chaloupe-ocean-v1';
  // découpe automatique de la mer dans la coque de la chaloupe (brique « chaloupe », pose.ts)
  brancherMasqueChaloupe(m);
  m.needsUpdate = true;
  matOcean = m;
  return m;
}

/** Géométrie de l'océan : anneaux concentriques autour de l'origine (à placer au centre voulu). */
let geoOcean: THREE.BufferGeometry | null = null;
export function geometrieOcean(): THREE.BufferGeometry {
  if (geoOcean) return geoOcean;
  const SEG = 256;
  const rayons: number[] = [0];
  let r = 0;
  while (r < 3600) {
    r += Math.max(0.35, r * 0.045);
    rayons.push(r);
  }
  const pos: number[] = [], col: number[] = [], eau: number[] = [], idx: number[] = [];
  for (let i = 0; i < rayons.length; i++) {
    for (let s = 0; s < SEG; s++) {
      const a = (s / SEG) * Math.PI * 2 + (i % 2) * (Math.PI / SEG);
      pos.push(Math.cos(a) * rayons[i], 0, Math.sin(a) * rayons[i]);
      col.push(1, 1, 1);
      eau.push(30, 16);
    }
  }
  for (let i = 0; i < rayons.length - 1; i++) {
    for (let s = 0; s < SEG; s++) {
      const a = i * SEG + s, b = i * SEG + ((s + 1) % SEG), c = (i + 1) * SEG + s, d = (i + 1) * SEG + ((s + 1) % SEG);
      idx.push(a, b, c, b, d, c);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(new Array(pos.length).fill(0).map((_, k) => (k % 3 === 1 ? 1 : 0)), 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('eau', new THREE.Float32BufferAttribute(eau, 2));
  g.setIndex(idx);
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 4000);
  geoOcean = g;
  return g;
}
