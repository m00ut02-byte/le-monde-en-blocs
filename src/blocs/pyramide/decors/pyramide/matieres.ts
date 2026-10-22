import * as THREE from 'three';
import { CASES, feuilleDePierre, feuilleLisse, LISSE_ASSISES, LISSE_BLOC } from './feuilles';
import { GABARIT } from './gabarit';

// Matières de la pyramide (MeshStandardMaterial du moteur + quelques lignes de shader) :
//  - gradins (parement brut, cœur) : ombrage des recoins porté par les sommets (pied des contremarches,
//    fond des marches), ton propre à chaque bloc et à chaque assise (tirés au sort : aucun motif répété),
//    patine à grande échelle, lueur de la vague par assise ; de loin, l'ombrage et les tons se fondent
//    vers leur moyenne (pas de moirage) ;
//  - parement ravalé (faces lisses) : feuille à joints fins plaquée en coordonnées du monde, patine,
//    liseré de lumière au ras du front qui descend ;
//  - parement fantôme (vue écorchée) : la même feuille, translucide, plus dense près des arêtes, coupée
//    au-dessus du front ;
//  - brume basse (en option) : une nappe de poussière au ras du plateau, qui noie le pied de la pyramide.
// Chaque <Pyramide> possède son jeu de matières et d'uniformes (deux pyramides dans deux plans ne se
// marchent pas dessus) ; les programmes compilés, eux, sont partagés.

export type UniformesPyramide = {
  /** indice de l'assise du dessus (son pourtour est à l'air libre : pas d'ombrage de recoin) ; −1 = aucune */
  uHaut: { value: number };
  /** hauteur (y) du front de lumière : ravalement ou vague du compte */
  uFront: { value: number };
  /** force de la lueur du front (0 = éteinte) */
  uLueur: { value: number };
  /** étalement de la lueur sous le front, en assises */
  uLueurLarg: { value: number };
  uLueurCol: { value: THREE.Color };
  /** teinte multiplicative de toute la pierre */
  uTeinte: { value: THREE.Color };
  /** opacité du parement fantôme */
  uFantome: { value: number };
  /** brume basse : densité par unité (0 = aucune) et hauteur du dessus de la nappe */
  uBrumeBas: { value: number };
  uBrumeHaut: { value: number };
  /** modelé des flancs vus de loin : force de l'ombre des faces qui tournent le dos au soleil (0 = aucun) */
  uModele: { value: number };
};

export const GLSL_BRUIT = /* glsl */ `
float pyrHash(vec2 p) {
  uvec2 q = uvec2(ivec2(floor(p)) + 65536);
  uint h = q.x * 1597334677u ^ q.y * 3812015801u;
  h = (h ^ (h >> 15)) * 0x2c1b3c6du;
  h ^= h >> 12;
  h *= 0x297a2d39u;
  h ^= h >> 15;
  return float(h) * (1.0 / 4294967296.0);
}
float pyrNoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float a = pyrHash(i), b = pyrHash(i + vec2(1.0, 0.0)), c = pyrHash(i + vec2(0.0, 1.0)), d = pyrHash(i + vec2(1.0, 1.0));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}
`;

/**
 * Brume basse, à coller après #include <fog_fragment> : part du trajet caméra → point qui traverse la
 * nappe (du sol jusqu'à uBrumeHaut), fondue vers la couleur de la brume de la scène.
 * `w` = nom de la variable « position dans le monde ».
 */
export const glslBrumeBasse = (w: string) => /* glsl */ `
#ifdef USE_FOG
  if (uBrumeBas > 0.0) {
    float bbY = min(${w}.y, uBrumeHaut);
    float bbC = min(cameraPosition.y, uBrumeHaut);
    float bbD = length(${w} - cameraPosition);
    float bbDy = abs(cameraPosition.y - ${w}.y);
    float bbDedans = bbDy > 0.001 ? bbD * abs(bbC - bbY) / bbDy : (${w}.y < uBrumeHaut ? bbD : 0.0);
    // plus dense au ras du sol
    float bbSol = 1.0 - 0.6 * clamp(${w}.y / max(uBrumeHaut, 0.001), 0.0, 1.0);
    gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, 1.0 - exp(-bbDedans * uBrumeBas * bbSol));
  }
#endif
`;

const DECL = /* glsl */ `
uniform float uHaut;
uniform float uFront;
uniform float uLueur;
uniform float uLueurLarg;
uniform vec3 uLueurCol;
uniform vec3 uTeinte;
uniform float uFantome;
uniform float uBrumeBas;
uniform float uBrumeHaut;
uniform float uModele;
`;

function lier(shader: THREE.WebGLProgramParametersWithUniforms, u: UniformesPyramide) {
  for (const k of Object.keys(u) as (keyof UniformesPyramide)[]) shader.uniforms[k] = u[k];
}

/** Gradins : `style` choisit la feuille (parement brut blanc cassé ou cœur beige). */
function matiereGradins(style: 'brut' | 'coeur', u: UniformesPyramide): THREE.MeshStandardMaterial {
  const mat = new THREE.MeshStandardMaterial({ map: feuilleDePierre(style), roughness: 0.93, metalness: 0, envMapIntensity: 0.3 });
  const coeur = style === 'coeur';
  mat.onBeforeCompile = (shader) => {
    lier(shader, u);
    shader.vertexShader = shader.vertexShader
      .replace('void main() {', 'attribute vec3 aPyr;\nvarying vec3 vPyr;\nvarying vec3 vPyrW;\nvoid main() {')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\n  vPyr = aPyr;\n  vPyrW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    shader.fragmentShader = shader.fragmentShader
      .replace('void main() {', `${DECL}\nvarying vec3 vPyr;\nvarying vec3 vPyrW;\n${GLSL_BRUIT}\nvoid main() {`)
      .replace(
        '#include <map_fragment>',
        /* glsl */ `#include <map_fragment>
  {
    // taille d'un bloc à l'écran (blocs par pixel) : quand les blocs deviennent petits, les détails se
    // fondent vers leur moyenne au lieu de scintiller
    vec2 pyrB = vMapUv * ${CASES.toFixed(1)};
    float pyrFw = length(fwidth(pyrB));
    float pyrLoin = smoothstep(0.16, 0.6, pyrFw);
    float pyrLoinBloc = smoothstep(0.1, 0.38, pyrFw);
    float pyrAo = vPyr.y;
    // contremarche : l'ombre se resserre au pied (chaque marche est découpée par un trait sombre, même vue d'en bas)
    if (vPyr.z < 0.5) pyrAo = 0.5 + 0.5 * smoothstep(0.0, 0.55, clamp((vPyr.y - 0.6) / 0.4, 0.0, 1.0));
    if (vPyr.z > 0.5 && vPyr.z < 1.5 && abs(vPyr.x - uHaut) < 0.5) pyrAo = 1.0;
    pyrAo = mix(pyrAo, vPyr.z < 0.5 ? 0.86 : (vPyr.z < 1.5 ? 0.84 : 1.0), pyrLoin);
    // chaque bloc a son ton (tiré au sort sur son rang dans l'assise : jamais de motif qui se répète)
    vec2 pyrId = vPyr.z > 1.5 ? floor(pyrB) : vec2(floor(pyrB.x) + vPyr.x * 57.0, vPyr.x * 13.0 + vPyr.z * 7.0);
    float pyrHb = pyrHash(pyrId);
    vec3 pyrTon = vec3(${coeur ? '0.9 + 0.17 * pyrHb' : '0.9 + 0.15 * pyrHb'});
    ${coeur ? 'if (pyrHash(pyrId + 91.0) > 0.8) pyrTon *= vec3(0.9, 0.85, 0.78);' : 'float pyrHc = pyrHash(pyrId + 91.0); if (pyrHc > 0.83) pyrTon *= vec3(0.91, 0.88, 0.81); else if (pyrHc < 0.1) pyrTon *= vec3(1.05, 1.05, 1.06);'}
    // le dessus du chantier, vu de haut, reste calme : tons plus serrés que sur les flancs
    if (vPyr.z > 1.5) pyrTon = mix(pyrTon, vec3(0.955, 0.945, 0.93), 0.45);
    pyrTon = mix(pyrTon, vec3(${coeur ? '0.955, 0.945, 0.93' : '0.98, 0.977, 0.97'}), pyrLoinBloc);
    // chaque assise a son ton (les lits de pierre se lisent comme des bandes), estompé de loin
    float pyrH = pyrHash(vec2(vPyr.x * 3.0 + 1.0, 17.0));
    float pyrBande = mix(0.94 + 0.1 * pyrH, 0.99, pyrLoin * 0.8);
    // … et les lits se regroupent par bancs de 3 et de 7 assises : ces bandes larges restent lisibles de très loin
    float pyrH3 = pyrHash(vec2(floor(vPyr.x / 3.0) * 5.0 + 2.0, 29.0));
    float pyrH7 = pyrHash(vec2(floor((vPyr.x + 2.0) / 7.0) * 3.0 + 1.0, 43.0));
    pyrBande *= (0.94 + 0.095 * pyrH3) * (0.945 + 0.09 * pyrH7);
    // patine à grande échelle : la face n'est jamais un aplat, même de très loin
    vec2 pyrQ = vec2(vPyrW.x + vPyrW.z * 0.7, vPyrW.y * 2.3 + vPyrW.z * 0.4);
    float pyrPat = 0.85 + 0.28 * (0.6 * pyrNoise(pyrQ / 31.0) + 0.4 * pyrNoise(pyrQ / 8.5 + 40.0));
    diffuseColor.rgb *= pyrAo * pyrBande * pyrPat * pyrTon * uTeinte;
    // modelé : de loin, les gradins ne se voient plus et leurs dessus, toujours éclairés, « remontent » les faces
    // à l'ombre ; on assombrit donc (et on refroidit) la face ENTIÈRE qui tourne le dos au soleil, comme le ferait
    // une pyramide lisse : toujours une face au soleil et une face à l'ombre. De près, rien ne change.
    #if NUM_DIR_LIGHTS > 0
    if (uModele > 0.001 && vPyr.z < 1.5) {
      vec3 pyrSol = normalize((vec4(directionalLights[0].direction, 0.0) * viewMatrix).xyz);
      vec2 pyrDir = abs(vPyrW.x) > abs(vPyrW.z) ? vec2(sign(vPyrW.x), 0.0) : vec2(0.0, sign(vPyrW.z));
      vec3 pyrNf = normalize(vec3(pyrDir.x * ${GABARIT.pente.toFixed(3)}, 1.0, pyrDir.y * ${GABARIT.pente.toFixed(3)}));
      float pyrOmb = 1.0 - smoothstep(-0.05, 0.42, dot(pyrNf, pyrSol));
      float pyrDeLoin = smoothstep(0.03, 0.2, pyrFw);
      diffuseColor.rgb *= mix(vec3(1.0), vec3(0.6, 0.65, 0.78), clamp(uModele * pyrOmb * pyrDeLoin, 0.0, 1.0));
    }
    #endif
  }`,
      )
      .replace(
        '#include <emissivemap_fragment>',
        /* glsl */ `#include <emissivemap_fragment>
  if (uLueur > 0.001) {
    // vague de lumière : teinte PAR ASSISE (toute l'assise s'allume d'un bloc), sous le front
    float pyrD = uFront - (vPyr.x + 1.0);
    float pyrG = pyrD > -0.5 ? exp(-max(pyrD, 0.0) / max(uLueurLarg, 0.01)) : 0.0;
    totalEmissiveRadiance += uLueurCol * (uLueur * pyrG) * (0.55 + 0.45 * diffuseColor.rgb);
  }`,
      )
      .replace('#include <fog_fragment>', `#include <fog_fragment>\n${glslBrumeBasse('vPyrW')}`);
  };
  mat.customProgramCacheKey = () => `pyramide-gradins-${style}-v11`;
  return mat;
}

/** Parement ravalé (opaque) ou fantôme (translucide, coupé au-dessus du front). */
function matiereLisse(fantome: boolean, u: UniformesPyramide): THREE.MeshStandardMaterial {
  const mat = new THREE.MeshStandardMaterial({
    map: feuilleLisse(),
    roughness: fantome ? 0.8 : 0.58,
    metalness: 0,
    envMapIntensity: fantome ? 0.1 : 0.4,
    transparent: fantome,
    depthWrite: !fantome,
  });
  const H = GABARIT.hauteur.toFixed(1);
  const D = GABARIT.demiCote.toFixed(1);
  const R = (GABARIT.retrait / GABARIT.hauteurAssise).toFixed(3);
  mat.onBeforeCompile = (shader) => {
    lier(shader, u);
    shader.vertexShader = shader.vertexShader
      .replace('void main() {', 'varying vec3 vLisW;\nvarying float vLisU;\nvoid main() {')
      .replace(
        '#include <worldpos_vertex>',
        /* glsl */ `#include <worldpos_vertex>
  vLisW = (modelMatrix * vec4(transformed, 1.0)).xyz;
  {
    vec3 lisN = normalize(mat3(modelMatrix) * objectNormal);
    vLisU = abs(lisN.x) > abs(lisN.z) ? vLisW.z : vLisW.x;
    vMapUv = vec2(vLisU / ${(LISSE_BLOC * 2).toFixed(1)}, (${H} - vLisW.y) / ${LISSE_ASSISES.toFixed(1)});
  }`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace('void main() {', `${DECL}\nvarying vec3 vLisW;\nvarying float vLisU;\n${GLSL_BRUIT}\nvoid main() {${fantome ? '\n  if (vLisW.y > uFront) discard;' : ''}`)
      .replace(
        '#include <map_fragment>',
        /* glsl */ `#include <map_fragment>
  {
    ${fantome ? `// de tout près, les joints du fantôme se fondent dans sa couleur moyenne : un voile, pas des traits en biais
    float lisPres = 1.0 - smoothstep(10.0, 60.0, distance(cameraPosition, vLisW));
    diffuseColor.rgb = mix(diffuseColor.rgb, texture2D(map, vMapUv, 9.0).rgb, lisPres);` : ''}
    vec2 lisQ = vec2(vLisW.x + vLisW.z, vLisW.y * 1.7);
    float lisPat = 0.9 + 0.17 * (0.6 * pyrNoise(lisQ / 37.0) + 0.4 * pyrNoise(lisQ / 10.0 + 12.0));
    ${fantome ? '' : `// bancs d'assises (par 7 et par 3 rangs, 4 à 6 % de contraste) et coulures verticales légères : de loin, la face
    // ravalée au soleil n'est plus un aplat (elle se lisait comme une primitive 3D)
    float lisBanc = (0.955 + 0.085 * pyrHash(vec2(floor(vLisW.y / 7.0) * 3.0 + 1.0, 43.0))) * (0.975 + 0.05 * pyrHash(vec2(floor((vLisW.y + 2.0) / 3.0) * 5.0 + 2.0, 29.0)));
    lisPat *= lisBanc * (0.965 + 0.07 * pyrNoise(vec2(vLisU / 6.0, vLisW.y / 55.0 + 7.0)));`}
    diffuseColor.rgb *= lisPat * uTeinte;
    ${
      fantome
        ? /* glsl */ `// le fantôme est plus dense près des arêtes et du pied : on lit le volume du parement, pas un simple voile
    float lisBord = (${D} - ${R} * vLisW.y) - abs(vLisU);
    float lisA = uFantome * (1.0 + 1.6 * exp(-max(lisBord, 0.0) / 7.0) + 1.2 * exp(-max(vLisW.y, 0.0) / 4.0));
    diffuseColor.a = min(0.85, lisA);`
        : ''
    }
  }`,
      )
      .replace(
        '#include <emissivemap_fragment>',
        /* glsl */ `#include <emissivemap_fragment>
  if (uLueur > 0.001) {
    // liseré de lumière au ras du front
    float lisD = ${fantome ? 'uFront - vLisW.y' : 'vLisW.y - uFront'};
    float lisG = exp(-max(lisD, 0.0) / ${fantome ? '1.6' : '2.6'});
    totalEmissiveRadiance += uLueurCol * (uLueur * lisG * ${fantome ? '1.4' : '0.9'});
    ${fantome ? 'diffuseColor.a = min(1.0, diffuseColor.a + lisG * uLueur * 0.6);' : ''}
  }`,
      )
      .replace('#include <fog_fragment>', `#include <fog_fragment>\n${glslBrumeBasse('vLisW')}`);
  };
  mat.customProgramCacheKey = () => (fantome ? 'pyramide-fantome-v6' : 'pyramide-lisse-v7');
  return mat;
}

export type MatieresPyramide = {
  uniformes: UniformesPyramide;
  /** gradins de parement brut (blanc cassé) */
  brut: THREE.MeshStandardMaterial;
  /** blocs du cœur et dessus du chantier (beige) */
  coeur: THREE.MeshStandardMaterial;
  /** parement ravalé */
  lisse: THREE.MeshStandardMaterial;
  /** parement fantôme de la vue écorchée */
  fantome: THREE.MeshStandardMaterial;
};

/** Crée un jeu de matières indépendant (à mémoriser par instance de pyramide). */
export function creerMatieresPyramide(): MatieresPyramide {
  const uniformes: UniformesPyramide = {
    uHaut: { value: -1 },
    uFront: { value: GABARIT.hauteur },
    uLueur: { value: 0 },
    uLueurLarg: { value: 5 },
    uLueurCol: { value: new THREE.Color('#fff1c4') },
    uTeinte: { value: new THREE.Color(1, 1, 1) },
    uFantome: { value: 0.2 },
    uBrumeBas: { value: 0 },
    uBrumeHaut: { value: 45 },
    uModele: { value: 0.6 },
  };
  return {
    uniformes,
    brut: matiereGradins('brut', uniformes),
    coeur: matiereGradins('coeur', uniformes),
    lisse: matiereLisse(false, uniformes),
    fantome: matiereLisse(true, uniformes),
  };
}
