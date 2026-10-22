import * as THREE from 'three';
import type { Look } from './Stage';
import { ATLAS_COLS, ATLAS_ROWS, TILES } from './textures';

// Matières « shader pack » du monde en blocs, branchées sur les MeshStandardMaterial du kit
// (onBeforeCompile : l'API des matériaux reste celle de three, rien n'est renommé).
//
//  - EAU : couleur selon la profondeur (le mailleur fournit, par sommet, la colonne d'eau et la
//    distance à la rive : attribut `eau`), reflets du ciel avec un Fresnel plafonné (jamais de
//    miroir), reflet sombre des lisières en vue rasante, vagues procédurales déterministes
//    (fonction du numéro d'image), scintillement du soleil, écume pixel le long des rives,
//    gel progressif depuis les rives (look.glace).
//  - SOLIDES : neige qui recouvre le dessus des blocs exposés au ciel et borde le haut de leurs
//    côtés (look.neige), feuillage des trembles vert → doré → nu (look.feuillage).
//
// Les réglages viennent du Look (voir Stage.tsx) et du numéro d'image : <Stage> appelle
// reglerMatieres(look, frame) avant chaque rendu. Sans <Stage>, appeler reglerMatieres soi-même.

/** Réglages de l'eau (tout est optionnel dans look.eau ; valeurs par défaut : EAU_DEFAUT). */
export type EauStyle = {
  /** couleur de l'eau peu profonde (berges, hauts-fonds) */
  peu: string;
  /** couleur de l'eau profonde */
  profond: string;
  /** profondeur (en blocs) qui fait passer ≈ 63 % de « peu » à « profond » */
  profondeur: number;
  /** opacité de l'eau peu profonde (on voit le fond) */
  alphaPeu: number;
  /** opacité de l'eau profonde */
  alphaProfond: number;
  /** plafond du Fresnel (0,5 : jamais un miroir, même en rasant) */
  reflet: number;
  /**
   * teinte des reflets du ciel : le reflet est en partie désaturé puis teinté (un ciel pêche + pervenche
   * ne donne plus un miroir mauve ; il reste de l'eau)
   */
  refletTeinte: string;
  /** part de cette teinte dans le reflet (0 = ciel brut, 1 = ciel gris teinté) */
  refletNeutre: number;
  /** couleur des reflets de la lisière (vue rasante : la forêt qui se reflète, au lieu du ciel) */
  lisiere: string;
  /** force de ces reflets sombres (0 = ciel seul) */
  rive: number;
  /** couleur de l'écume */
  ecume: string;
  /** quantité d'écume le long des rives (0 = aucune) */
  ecumeForce: number;
  /** largeur de la bande d'écume (blocs) */
  ecumeLargeur: number;
  /** force des vagues (0 = lisse) */
  vagues: number;
  /** force du scintillement du soleil */
  scintille: number;
  /** vitesse des vagues (1 = normale) */
  vitesse: number;
  /** pixels par bloc pour les vagues (16 = vagues « pixel » comme les textures ; 0 = lisses) */
  pixel: number;
  /** couleur de la glace (look.glace) */
  glace: string;
  /** couleur de la glace sur l'eau profonde */
  glaceProfonde: string;
};

/** Eau de lac boréal vue du ciel : berges sarcelle claires et translucides, fond bleu nuit. */
export const EAU_DEFAUT: EauStyle = {
  peu: '#4fa7a0',
  profond: '#0c2440',
  profondeur: 2.6,
  alphaPeu: 0.5,
  alphaProfond: 0.95,
  reflet: 0.5,
  refletTeinte: '#9ccbe2',
  refletNeutre: 0.5,
  lisiere: '#27331f',
  rive: 0.8,
  ecume: '#eef4ef',
  ecumeForce: 0.85,
  ecumeLargeur: 0.9,
  vagues: 1,
  scintille: 1,
  vitesse: 1,
  pixel: 16,
  glace: '#dfeef7',
  glaceProfonde: '#8fb6d3',
};

const col = () => ({ value: new THREE.Color() });
const num = (v = 0) => ({ value: v });

/** Uniformes partagés par toutes les matières du kit (mis à jour par reglerMatieres). */
export const MATIERES_UNIFORMS = {
  uT: num(0),
  uSunDir: { value: new THREE.Vector3(0, 1, 0) },
  uSunCol: col(),
  uSunRaw: col(),
  uHorizon: col(),
  uZenith: col(),
  uPeu: col(),
  uProfond: col(),
  uProf: num(2.6),
  uAPeu: num(0.5),
  uAProf: num(0.95),
  uReflet: num(0.6),
  uReflTeinte: col(),
  uReflNeutre: num(0.55),
  uLisiere: col(),
  uRive: num(0.75),
  uEcumeCol: col(),
  uEcume: num(0.85),
  uEcumeL: num(0.9),
  uVagues: num(1),
  uScint: num(1),
  uVitesse: num(1),
  uPixel: num(16),
  uGlaceCol: col(),
  uGlaceProf: col(),
  uGlace: num(0),
  uNeige: num(0),
  uNeigeCol: col(),
  uFeuillage: num(1),
};

const norm3 = (v: readonly number[]) => {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l] as const;
};

/**
 * Règle les matières pour l'image `frame` avec le Look `look` (eau, neige, glace, feuillage).
 * Appelé automatiquement par <Stage> ; à appeler soi-même si on rend sans <Stage>.
 * `frame` = numéro d'image (le temps des vagues = frame / 30 s) : les vagues et le scintillement
 * sont une fonction pure de ce nombre.
 */
export function reglerMatieres(look: Look, frame: number) {
  const U = MATIERES_UNIFORMS;
  const e: EauStyle = { ...EAU_DEFAUT, ...(look.eau ?? {}) };
  U.uT.value = frame / 30;
  const d = norm3(look.sunDir);
  U.uSunDir.value.set(d[0], d[1], d[2]);
  U.uSunRaw.value.set(look.sunColor);
  U.uSunCol.value.set(look.sunColor).multiplyScalar(look.sunIntensity);
  U.uHorizon.value.set(look.horizon);
  U.uZenith.value.set(look.zenith);
  U.uPeu.value.set(e.peu);
  U.uProfond.value.set(e.profond);
  U.uProf.value = e.profondeur;
  U.uAPeu.value = e.alphaPeu;
  U.uAProf.value = e.alphaProfond;
  U.uReflet.value = e.reflet;
  U.uReflTeinte.value.set(e.refletTeinte);
  U.uReflNeutre.value = e.refletNeutre;
  U.uLisiere.value.set(e.lisiere);
  U.uRive.value = e.rive;
  U.uEcumeCol.value.set(e.ecume);
  U.uEcume.value = e.ecumeForce;
  U.uEcumeL.value = e.ecumeLargeur;
  U.uVagues.value = e.vagues;
  U.uScint.value = e.scintille;
  U.uVitesse.value = e.vitesse;
  U.uPixel.value = e.pixel;
  U.uGlaceCol.value.set(e.glace);
  U.uGlaceProf.value.set(e.glaceProfonde);
  U.uGlace.value = Math.min(1, Math.max(0, look.glace ?? 0));
  U.uNeige.value = Math.min(1, Math.max(0, look.neige ?? 0));
  U.uNeigeCol.value.set('#f1f5f9');
  U.uFeuillage.value = Math.min(2, Math.max(0, look.feuillage ?? 1));
}

// ——— GLSL commun ———
const GLSL_BRUIT = /* glsl */ `
float kitHash(vec2 p) {
  uvec2 q = uvec2(ivec2(floor(p)) + 65536);
  uint h = q.x * 1597334677u ^ q.y * 3812015801u;
  h = (h ^ (h >> 15)) * 0x2c1b3c6du;
  h ^= h >> 12;
  h *= 0x297a2d39u;
  h ^= h >> 15;
  return float(h) * (1.0 / 4294967296.0);
}
float kitNoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float a = kitHash(i), b = kitHash(i + vec2(1.0, 0.0)), c = kitHash(i + vec2(0.0, 1.0)), d = kitHash(i + vec2(1.0, 1.0));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}
`;

const uniformDecl = (names: (keyof typeof MATIERES_UNIFORMS)[]) =>
  names
    .map((n) => {
      const v = MATIERES_UNIFORMS[n].value;
      const t = v instanceof THREE.Color ? 'vec3' : v instanceof THREE.Vector3 ? 'vec3' : 'float';
      return `uniform ${t} ${n};`;
    })
    .join('\n');

const bindUniforms = (shader: THREE.WebGLProgramParametersWithUniforms, names: (keyof typeof MATIERES_UNIFORMS)[]) => {
  for (const n of names) shader.uniforms[n] = MATIERES_UNIFORMS[n];
};

// ——— EAU ———
const EAU_U: (keyof typeof MATIERES_UNIFORMS)[] = [
  'uT', 'uSunDir', 'uSunCol', 'uSunRaw', 'uHorizon', 'uZenith', 'uPeu', 'uProfond', 'uProf', 'uAPeu', 'uAProf',
  'uReflet', 'uReflTeinte', 'uReflNeutre', 'uLisiere', 'uRive', 'uEcumeCol', 'uEcume', 'uEcumeL', 'uVagues', 'uScint', 'uVitesse', 'uPixel',
  'uGlaceCol', 'uGlaceProf', 'uGlace', 'uNeige', 'uNeigeCol',
];

const EAU_FRAG_PARS = /* glsl */ `
${uniformDecl(EAU_U)}
varying vec2 vEau;
varying vec3 vEauW;
varying vec3 vEauNg;
${GLSL_BRUIT}
/** Pente (dh/dx, dh/dz) de la houle : somme de vagues directionnelles, filtrées selon la taille du pixel. */
vec2 eauPente(vec2 p, float t, float fw) {
  vec2 g = vec2(0.0);
  float L = 7.0;
  for (int i = 0; i < 10; i++) {
    float fi = float(i);
    float a = 0.65 + sin(fi * 2.39996) * 1.35;
    vec2 d = vec2(cos(a), sin(a));
    float k = 6.28318 / L;
    float w = sqrt(9.8 * k) * 0.33 * uVitesse;
    float fade = 1.0 - smoothstep(L * 0.12, L * 0.35, fw);
    g += d * (0.085 * cos(dot(d, p) * k - w * t + fi * 1.7)) * fade;
    L *= 0.74;
  }
  return g;
}
/**
 * Ciel vu dans la direction d (dégradé du dôme du Stage, sans le disque du soleil), décalé vers le
 * zénith : l'eau reflète un ciel plus bleu que la bande de l'horizon (lecture « eau », pas « miroir »).
 */
vec3 eauCiel(vec3 d) {
  vec3 c = mix(uHorizon, uZenith, pow(clamp(d.y * 1.8 + 0.1, 0.0, 1.0), 0.55));
  float s = max(dot(d, uSunDir), 0.0);
  return c + uSunRaw * (pow(s, 24.0) * 0.35 + pow(s, 4.0) * 0.12);
}
/** Fissures de la glace (cellules pixel). */
float eauFissure(vec2 q) {
  vec2 c = q / 2.3;
  vec2 ic = floor(c);
  float d1 = 9.0, d2 = 9.0;
  for (int j = -1; j <= 1; j++)
    for (int i = -1; i <= 1; i++) {
      vec2 o = ic + vec2(float(i), float(j));
      vec2 pt = o + vec2(kitHash(o * 1.31 + 7.0), kitHash(o * 0.77 + 3.0));
      float dd = length(c - pt);
      if (dd < d1) { d2 = d1; d1 = dd; } else if (dd < d2) { d2 = dd; }
    }
  return 1.0 - smoothstep(0.0, 0.045, d2 - d1);
}
`;

const EAU_FRAG_COULEUR = /* glsl */ `
  // —— eau : profondeur, rive, glace, écume (couleur du corps de l'eau) ——
  bool eauConnu = (vEau.x + vEau.y) > 0.01;
  float eauProf = eauConnu ? vEau.x : 4.0;
  float eauRiv = eauConnu ? vEau.y : 16.0;
  bool eauDessus = vEauNg.y > 0.5;
  float eauFw = length(fwidth(vEauW.xz));
  vec2 eauP = vEauW.xz;
  if (uPixel > 0.0) eauP = (floor(eauP * uPixel) + 0.5) / uPixel;
  float eauTps = uT * uVitesse;
  float eauB1 = kitNoise(eauP * 1.6 + vec2(eauTps * 0.35, -eauTps * 0.22));
  float eauB2 = kitNoise(eauP * 3.3 + vec2(-eauTps * 0.3, eauTps * 0.41) + 17.0);
  float eauDk = 1.0 - exp(-eauProf / max(uProf, 0.1));
  // front du gel : immobile (bruit sans temps), dentelé à l'échelle du pixel
  vec2 eauQ0 = floor(vEauW.xz * 16.0);
  float eauFront = uGlace * 19.0;
  float eauIce = uGlace >= 0.999 ? 1.0 : (1.0 - smoothstep(eauFront - 0.8, eauFront, eauRiv + (kitNoise(vEauW.xz * 0.45 + 5.0) * 0.7 + kitNoise(eauQ0 / 6.0) * 0.3 - 0.5) * 3.0)) * step(0.001, uGlace);
  float eauFoamRaw = (1.0 - smoothstep(0.25, 0.25 + uEcumeL, eauRiv + (eauB1 - 0.5) * 0.8)) * (0.45 + 0.75 * eauB2);
  float eauFoam = smoothstep(0.42, 0.62, eauFoamRaw) * uEcume * (1.0 - eauIce);
  float eauVent = kitNoise(vEauW.xz / 34.0 + vec2(eauTps * 0.012, 3.0));
  vec3 eauCorpsCol = mix(uPeu, uProfond, eauDk) * (0.88 + 0.24 * eauVent);
  vec3 eauGlaceCol = mix(uGlaceCol, uGlaceProf, eauDk * 0.85);
  vec2 eauQ = floor(vEauW.xz * 16.0);
  eauGlaceCol *= 0.94 + 0.08 * kitHash(eauQ);
  eauGlaceCol = mix(eauGlaceCol, uGlaceProf * 0.7, eauFissure(eauQ / 16.0) * 0.8);
  eauGlaceCol = mix(eauGlaceCol, uNeigeCol, uNeige * smoothstep(0.35, 0.65, kitNoise(eauQ / 22.0) * 0.7 + kitHash(eauQ) * 0.3 + uNeige * 0.5 - 0.2));
  diffuseColor.rgb = mix(eauCorpsCol, eauGlaceCol, eauIce) * (0.7 + 0.3 * vColor.r);
`;

const EAU_FRAG_FINAL = /* glsl */ `
  {
    // —— eau : composition (corps éclairé + reflet du ciel plafonné + scintillement + écume) ——
    vec3 eauLum = (reflectedLight.directDiffuse + reflectedLight.indirectDiffuse) / max(diffuseColor.rgb, vec3(0.02));
    vec3 eauV = normalize(cameraPosition - vEauW);
    // en vue rasante, les pentes visibles s'aplatissent (sinon le reflet se découpe en grosses cellules)
    float eauM = (0.55 + 0.9 * eauVent) * mix(0.16, 1.0, smoothstep(0.02, 0.5, eauV.y));
    vec2 eauG = eauDessus ? eauPente(eauP, eauTps, eauFw) * eauM * uVagues * (1.0 - 0.94 * eauIce) : vec2(0.0);
    vec3 eauN = eauDessus ? normalize(vec3(-eauG.x, 1.0, -eauG.y)) : normalize(vEauNg);
    float eauNV = clamp(dot(eauN, eauV), 0.0, 1.0);
    float eauF = (0.02 + 0.98 * pow(1.0 - eauNV, 5.0));
    eauF = min(eauF, mix(uReflet, 0.32, eauIce));
    vec3 eauR = reflect(-eauV, eauN);
    eauR.y = abs(eauR.y);
    vec3 eauSky = eauCiel(eauR);
    float eauSkyL = dot(eauSky, vec3(0.299, 0.587, 0.114));
    eauSky = mix(eauSky, eauSkyL * uReflTeinte, uReflNeutre) * 0.9;
    // vue rasante : ce qui se reflète près de l'horizon, c'est la lisière (sombre), pas le ciel
    // (piloté surtout par l'angle de vue, peu par les vagues : pas d'anneaux sombres au premier plan)
    float eauLis = uRive * (1.0 - smoothstep(0.0, 0.22, mix(eauV.y, eauR.y, 0.3))) * (1.0 - eauIce * 0.6);
    eauSky = mix(eauSky, uLisiere * (0.85 + 0.3 * eauB2), eauLis);
    // scintillement du soleil (net de près, plus large et plus doux au loin)
    float eauS = max(dot(eauR, uSunDir), 0.0);
    float eauShin = mix(2600.0, 220.0, smoothstep(0.03, 0.8, eauFw));
    eauShin = mix(eauShin, 180.0, eauIce);
    float eauGlint = (pow(eauS, eauShin) * mix(16.0, 3.0, smoothstep(0.03, 0.8, eauFw)) + pow(eauS, 70.0) * 0.18) * uScint;
    eauGlint *= eauOmbre * (1.0 - eauFoam) * smoothstep(-0.02, 0.08, uSunDir.y);
    // corps de l'eau (ou glace) et écume
    vec3 eauCorps = diffuseColor.rgb * eauLum;
    float eauA = mix(uAPeu, uAProf, eauDk);
    eauA = mix(eauA, mix(0.86, 0.97, eauDk), eauIce);
    eauCorps = mix(eauCorps, uEcumeCol * eauLum, eauFoam);
    eauA = mix(eauA, 0.96, eauFoam);
    eauF *= (1.0 - eauFoam);
    float eauT = (1.0 - eauA) * (1.0 - eauF);
    float eauAOut = clamp(1.0 - eauT, 0.001, 1.0);
    outgoingLight = (eauCorps * eauA * (1.0 - eauF) + eauSky * eauF + uSunCol * eauGlint) / eauAOut;
    diffuseColor.a = eauAOut;
  }
`;

let lightsChunkEau: string | null = null;
/** lights_fragment_begin de three, modifié pour garder la visibilité du soleil (ombre portée sur l'eau). */
function lightsAvecOmbre(): string {
  if (lightsChunkEau) return lightsChunkEau;
  const src = THREE.ShaderChunk.lights_fragment_begin;
  const re = /directLight\.color \*= \( directLight\.visible && receiveShadow \) \? getShadow\( directionalShadowMap\[ i \]([^;]*);/;
  const m = src.match(re);
  lightsChunkEau = m
    ? src.replace(re, `directLight.color *= ( eauOmbre = min( eauOmbre, ( directLight.visible && receiveShadow ) ? getShadow( directionalShadowMap[ i ]${m[1]} ) );`)
    : src;
  return lightsChunkEau;
}

/** Branche le shader d'eau sur un MeshStandardMaterial (à appeler une seule fois par matériau). */
export function brancherEau(mat: THREE.MeshStandardMaterial) {
  mat.onBeforeCompile = (shader) => {
    bindUniforms(shader, EAU_U);
    shader.vertexShader = shader.vertexShader
      .replace('void main() {', 'attribute vec2 eau;\nvarying vec2 vEau;\nvarying vec3 vEauW;\nvarying vec3 vEauNg;\nvoid main() {')
      .replace(
        '#include <worldpos_vertex>',
        '#include <worldpos_vertex>\n  vEau = eau;\n  vEauW = (modelMatrix * vec4(transformed, 1.0)).xyz;\n  vEauNg = normalize(mat3(modelMatrix) * objectNormal);',
      );
    shader.fragmentShader = shader.fragmentShader
      .replace('void main() {', `${EAU_FRAG_PARS}\nvoid main() {\n  float eauOmbre = 1.0;`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n${EAU_FRAG_COULEUR}`)
      .replace('#include <lights_fragment_begin>', lightsAvecOmbre())
      .replace('#include <opaque_fragment>', `${EAU_FRAG_FINAL}\n#include <opaque_fragment>`);
  };
  mat.customProgramCacheKey = () => 'kit-eau-v1';
  mat.needsUpdate = true;
}

// ——— SOLIDES : neige et feuillage ———
const SOL_U: (keyof typeof MATIERES_UNIFORMS)[] = ['uNeige', 'uNeigeCol', 'uFeuillage'];

const SOL_FRAG_PARS = /* glsl */ `
${uniformDecl(SOL_U)}
varying float vCiel;
varying vec3 vSolW;
varying vec3 vSolN;
${GLSL_BRUIT}
#define ATLAS_COLS ${ATLAS_COLS.toFixed(1)}
#define ATLAS_ROWS ${ATLAS_ROWS.toFixed(1)}
#define TID_ASPEN ${TILES.aspen.toFixed(1)}
`;

const SOL_FRAG_MAP = /* glsl */ `
#ifdef USE_MAP
  {
    // —— feuillage des trembles : 0 = vert d'été, 1 = doré (texture), 2 = nu (gris-brun) ——
    vec2 solCell = floor(vMapUv * vec2(ATLAS_COLS, ATLAS_ROWS));
    float solTid = solCell.y * ATLAS_COLS + solCell.x;
    if (abs(solTid - TID_ASPEN) < 0.5 && abs(uFeuillage - 1.0) > 0.001) {
      vec3 c = diffuseColor.rgb;
      vec3 vert = vec3(c.g * 0.3, c.g * 0.95, c.b * 0.8 + 0.012);
      float l = dot(c, vec3(0.3, 0.59, 0.11));
      vec3 nu = vec3(l * 0.62, l * 0.5, l * 0.42);
      diffuseColor.rgb = uFeuillage < 1.0 ? mix(vert, c, uFeuillage) : mix(c, nu, uFeuillage - 1.0);
    }
  }
#endif
`;

const SOL_FRAG_NEIGE = /* glsl */ `
  if (uNeige > 0.001 && vCiel > 0.5) {
    // —— neige : dessus des blocs exposés au ciel + liseré en haut des côtés ——
    vec3 q = floor(vSolW * 16.0 + 0.001);
    float neige = 0.0;
    if (vSolN.y > 0.5) {
      // plaques continues (bruit à ~1,75 bloc) + un peu de grain au bord : plus de « sel et poivre » en plan rapproché
      float n = 0.85 * kitNoise(q.xz / 28.0) + 0.15 * kitHash(q.xz);
      neige = step(n, uNeige * 1.15 - 0.05);
    } else if (abs(vSolN.y) < 0.5) {
      float colPix = floor((vSolW.x + vSolW.z) * 16.0 + 0.001);
      float row = floor(fract(vSolW.y - 0.0001) * 16.0);
      float bande = uNeige * (2.0 + 3.0 * kitHash(vec2(colPix, floor(vSolW.y) * 7.0 + 3.0)));
      neige = step(16.0 - bande, row + 0.5);
    }
    if (neige > 0.5) {
      float h = kitHash(q.xz + q.y * 31.0);
      vec3 sn = uNeigeCol * (0.94 + 0.06 * h);
      sn = mix(sn, sn * vec3(0.88, 0.93, 1.0), step(0.82, h));
      sn = h > 0.985 ? vec3(1.15) : sn;
      diffuseColor.rgb = sn * (0.45 + 0.55 * vColor.r);
    }
  }
`;

/** Branche neige + feuillage sur le matériau des blocs opaques (une seule fois par matériau). */
export function brancherSolide(mat: THREE.MeshStandardMaterial) {
  mat.onBeforeCompile = (shader) => {
    bindUniforms(shader, SOL_U);
    shader.vertexShader = shader.vertexShader
      .replace('void main() {', 'attribute float ciel;\nvarying float vCiel;\nvarying vec3 vSolW;\nvarying vec3 vSolN;\nvoid main() {')
      .replace(
        '#include <worldpos_vertex>',
        '#include <worldpos_vertex>\n  vCiel = ciel;\n  vSolW = (modelMatrix * vec4(transformed, 1.0)).xyz;\n  vSolN = normalize(mat3(modelMatrix) * objectNormal);',
      );
    shader.fragmentShader = shader.fragmentShader
      .replace('void main() {', `${SOL_FRAG_PARS}\nvoid main() {`)
      .replace('#include <map_fragment>', `#include <map_fragment>\n${SOL_FRAG_MAP}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n${SOL_FRAG_NEIGE}`);
  };
  mat.customProgramCacheKey = () => 'kit-solide-v1';
  mat.needsUpdate = true;
}
