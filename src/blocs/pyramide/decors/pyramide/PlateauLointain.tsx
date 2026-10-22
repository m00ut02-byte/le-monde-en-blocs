import React, { useMemo } from 'react';
import * as THREE from 'three';
import { B, BLOCKS } from '../../../kit/voxel';
import { hexMoyen } from './feuilles';
import { GABARIT } from './gabarit';
import { glslBrumeBasse } from './matieres';

// Le plateau LOINTAIN, vu d'en haut depuis le chantier : un grand disque de roche claire au niveau du sol
// (y = 0), avec du sable en plaques et, très loin à l'EST seulement, la bande vert sombre de la vallée
// (jamais à l'ouest). Ni dune, ni Sphinx, ni autre pyramide, ni rampe, ni fleuve lisible : tout se perd dans
// la brume du look. C'est un fond : pour un plan au sol, utiliser le vrai Plateau (decors/Plateau.tsx).
//
// L'OMBRE DE LA PYRAMIDE (prop `ombrePyramide` = nombre d'assises posées) est calculée dans le shader, à partir
// de la direction du soleil de la scène : la longue ombre du chantier s'étire sur le plateau quelle que soit la
// zone d'ombres du Stage (vue du haut de l'assise de travail, c'est elle qui donne le vide et l'échelle).

const GLSL = /* glsl */ `
float plaHash(vec2 p) {
  uvec2 q = uvec2(ivec2(floor(p)) + 65536);
  uint h = q.x * 1597334677u ^ q.y * 3812015801u;
  h = (h ^ (h >> 15)) * 0x2c1b3c6du;
  h ^= h >> 12;
  h *= 0x297a2d39u;
  h ^= h >> 15;
  return float(h) * (1.0 / 4294967296.0);
}
float plaNoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float a = plaHash(i), b = plaHash(i + vec2(1.0, 0.0)), c = plaHash(i + vec2(0.0, 1.0)), d = plaHash(i + vec2(1.0, 1.0));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}
// contrainte k·y <= c sur la hauteur y : resserre l'intervalle [lo, hi]
void plaCoupe(float k, float c, inout float lo, inout float hi) {
  if (abs(k) < 0.00001) { if (c < 0.0) hi = -1.0; }
  else if (k > 0.0) hi = min(hi, c / k);
  else lo = max(lo, c / k);
}
`;

export type PropsPlateauLointain = {
  /** rayon du disque (défaut 3600) */
  rayon?: number;
  /** hauteur du sol (défaut 0) */
  y?: number;
  /** montre la bande verte de la vallée, loin à l'est (défaut true) */
  vallee?: boolean;
  /** distance (en x) où commence la vallée (défaut 620) */
  valleeX?: number;
  /** reçoit les ombres de la zone d'ombres du Stage (défaut true ; ignoré quand `ombrePyramide` > 0) */
  ombres?: boolean;
  /**
   * Ombre portée de la pyramide, calculée sans carte d'ombres : nombre d'assises posées du volume qui la
   * projette (0 = aucune, défaut ; 150 = pyramide complète). Elle suit le soleil du look (cadran solaire).
   */
  ombrePyramide?: number;
  /** force de cette ombre, 0 → 1 (défaut 1) */
  ombreForce?: number;
  /** brume basse : nappe de poussière au ras du sol (densité par unité de trajet ; défaut 0 = aucune) */
  brumeBasse?: number;
  /** hauteur du dessus de la nappe (défaut 45) */
  brumeHauteur?: number;
};

export const PlateauLointain: React.FC<PropsPlateauLointain> = ({
  rayon = 3600,
  y = 0,
  vallee = true,
  valleeX = 620,
  ombres = true,
  ombrePyramide = 0,
  ombreForce = 1,
  brumeBasse = 0,
  brumeHauteur = 45,
}) => {
  const uniformes = useMemo(
    () => ({
      uRoche: { value: new THREE.Color() },
      uSable: { value: new THREE.Color() },
      uVallee: { value: new THREE.Color('#5f7046') },
      uValleeX: { value: 620 },
      uValleeOn: { value: 1 },
      uBrumeBas: { value: 0 },
      uBrumeHaut: { value: 45 },
      uOmbreN: { value: 0 },
      uOmbreForce: { value: 1 },
      uSolY: { value: 0 },
    }),
    [],
  );
  const mat = useMemo(() => {
    const m = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 1, metalness: 0, envMapIntensity: 0.15 });
    const D = GABARIT.demiCote.toFixed(1);
    const R = (GABARIT.retrait / GABARIT.hauteurAssise).toFixed(3);
    m.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, uniformes);
      shader.vertexShader = shader.vertexShader
        .replace('void main() {', 'varying vec3 vPlaW;\nvoid main() {')
        .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\n  vPlaW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
      shader.fragmentShader = shader.fragmentShader
        .replace('void main() {', `uniform vec3 uRoche;\nuniform vec3 uSable;\nuniform vec3 uVallee;\nuniform float uValleeX;\nuniform float uValleeOn;\nuniform float uBrumeBas;\nuniform float uBrumeHaut;\nuniform float uOmbreN;\nuniform float uOmbreForce;\nuniform float uSolY;\nvarying vec3 vPlaW;\n${GLSL}\nvoid main() {`)
        .replace(
          '#include <color_fragment>',
          /* glsl */ `#include <color_fragment>
  {
    // cases de 3 unités : de haut, le sol se lit comme des blocs ; au loin elles se fondent
    vec2 q = floor(vPlaW.xz / 3.0);
    float fw = length(fwidth(vPlaW.xz / 3.0));
    float loin = smoothstep(0.2, 0.8, fw);
    // sable en plaques ALLONGÉES par le vent (nord-nord-ouest → sud-sud-est) sur la roche claire
    vec2 qv = vec2(q.x * 0.94 - q.y * 0.34, q.x * 0.34 + q.y * 0.94);
    float n = 0.55 * plaNoise(vec2(qv.x / 7.0, qv.y / 26.0)) + 0.25 * plaNoise(q / 4.0 + 20.0) + 0.2 * plaNoise(vPlaW.xz / 190.0 + 5.0);
    float sable = mix(step(0.5, n), smoothstep(0.42, 0.58, n), loin);
    // la roche est claire et un peu grise, le sable plus doré et plus soutenu : deux valeurs, pas un tapis
    vec3 c = mix(uRoche * vec3(1.04, 1.03, 1.02), uSable * vec3(0.9, 0.82, 0.7), sable);
    c *= mix(0.93 + 0.14 * plaHash(q), 1.0, loin);
    // grands bancs de roche clairs et sombres, creux, traînées : des formes de 100 à 400 unités qui restent
    // lisibles de très loin et de très haut
    c *= 0.78 + 0.4 * plaNoise(vPlaW.xz / 140.0 + 31.0);
    c *= 0.9 + 0.2 * plaNoise(vec2(vPlaW.x * 0.94 - vPlaW.z * 0.34, vPlaW.x * 0.34 + vPlaW.z * 0.94) / vec2(34.0, 150.0) + 77.0);
    // ressauts de roche : de fines lignes sombres le long des bancs (jamais de dune)
    float banc = plaNoise(vPlaW.xz / 62.0 + 9.0);
    c *= 1.0 - 0.22 * (1.0 - smoothstep(0.0, 0.035 + fw * 0.03, abs(banc - 0.5))) * (1.0 - 0.7 * loin * loin);
    // la vallée : seulement à l'est (x > 0), basse sur l'horizon
    float bordV = uValleeX + 140.0 * (plaNoise(vec2(vPlaW.z / 260.0, 3.0)) - 0.5);
    float v = smoothstep(bordV, bordV + 90.0, vPlaW.x) * uValleeOn;
    c = mix(c, uVallee * (0.8 + 0.4 * plaNoise(vPlaW.xz / 40.0)), v);
    // l'ombre de la pyramide en chantier : un point du sol est à l'ombre s'il existe une hauteur y (0 → N
    // assises) où le rayon qui part vers le soleil traverse le carré de demi-côté 120 − 0,8 y
    #if NUM_DIR_LIGHTS > 0
    if (uOmbreN > 0.5 && uOmbreForce > 0.001) {
      vec3 sol = normalize((vec4(directionalLights[0].direction, 0.0) * viewMatrix).xyz);
      if (sol.y > 0.01) {
        vec2 a = sol.xz / sol.y;
        vec2 p = vPlaW.xz - a * uSolY;
        float lo = 0.0, hi = uOmbreN;
        plaCoupe(a.x + ${R}, ${D} - p.x, lo, hi);
        plaCoupe(${R} - a.x, ${D} + p.x, lo, hi);
        plaCoupe(a.y + ${R}, ${D} - p.y, lo, hi);
        plaCoupe(${R} - a.y, ${D} + p.y, lo, hi);
        // pénombre : large loin du pied, nette au contact
        float om = smoothstep(0.0, 0.6 + 0.012 * length(p), hi - lo) * uOmbreForce;
        c *= mix(vec3(1.0), vec3(0.4, 0.45, 0.6), om);
      }
    }
    #endif
    diffuseColor.rgb = c;
  }`,
        )
        .replace('#include <fog_fragment>', `#include <fog_fragment>
${glslBrumeBasse('vPlaW')}`);
    };
    m.customProgramCacheKey = () => 'pyramide-plateau-lointain-v5';
    return m;
  }, [uniformes]);
  // la roche du plateau = le calcaire du kit ; le sable = la tuile de sable du kit (couleurs moyennes)
  uniformes.uRoche.value.set(hexMoyen(BLOCKS[B.calcaire].top, 1.1));
  uniformes.uSable.value.set(hexMoyen(BLOCKS[B.sand].top, 1.0));
  uniformes.uValleeX.value = valleeX;
  uniformes.uValleeOn.value = vallee ? 1 : 0;
  uniformes.uBrumeBas.value = Math.max(0, brumeBasse);
  uniformes.uBrumeHaut.value = brumeHauteur;
  uniformes.uOmbreN.value = Math.max(0, Math.min(GABARIT.assises, ombrePyramide));
  uniformes.uOmbreForce.value = Math.max(0, Math.min(1, ombreForce));
  uniformes.uSolY.value = y;
  // avec l'ombre calculée, la carte d'ombres du Stage ne doit pas assombrir le sol une seconde fois
  const recoit = ombres && ombrePyramide <= 0;
  return (
    <mesh material={mat} rotation={[-Math.PI / 2, 0, 0]} position={[0, y, 0]} receiveShadow={recoit}>
      <circleGeometry args={[rayon, 72]} />
    </mesh>
  );
};
