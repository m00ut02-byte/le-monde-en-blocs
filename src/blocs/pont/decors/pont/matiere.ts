import * as THREE from 'three';
import type { V3 } from '../../../kit/camera';

// MATIÈRE DU GRANIT NUMÉROTÉ et lots de blocs instanciés.
//
// Un « lot » = un InstancedMesh de cubes unité : chaque instance porte sa taille, son numéro, son grain, son ton.
// Tout le dessin est fait dans le shader, en coordonnées locales du bloc (16 pixels par unité, comme le kit) :
//  - grain de granit pixel (mouchetures sombres et claires), ton propre à chaque bloc ;
//  - JOINT marqué d'un pixel sur tout le pourtour de chaque face, filtré quand il devient plus fin qu'un pixel
//    d'écran (pas de fourmillement de loin) ;
//  - NUMÉRO peint en blanc (chiffres pixel 3 × 5, ombre d'un pixel) sur les deux grandes faces (±Z) et, si
//    demandé, sur le dessus. De loin il se réduit à un trait clair, puis disparaît ;
//  - variantes : pavés de la chaussée, dalles du trottoir, béton du noyau.
// Le pont, les blocs isolés et les piles partagent ce code ; chaque usage a ses uniformes.

export type DescBloc = {
  taille: V3;
  /** numéro peint (0 = aucun) */
  n: number;
  graine: number;
  /** 0 granit, 1 chaussée, 2 trottoir */
  matiere: number;
  /** bloc du cœur (devient du béton quand uNoyau = 1) */
  interieur?: boolean;
  /** numéro aussi sur le dessus */
  dessus?: boolean;
  ton: V3;
  /** centre au repos, dans le repère de l'ouvrage (patine, trace de l'eau) */
  repos: V3;
};

export type UniformesGranit = {
  uBase: { value: THREE.Color };
  uChaussee: { value: THREE.Color };
  uTrottoir: { value: THREE.Color };
  uBeton: { value: THREE.Color };
  uPeinture: { value: THREE.Color };
  /** teinte multiplicative de toute la pierre */
  uTeinte: { value: THREE.Color };
  /** 1 = les blocs du cœur sont en béton lisse */
  uNoyau: { value: number };
  /** patine à grande échelle et coulures sous la corniche, 0 → 1 */
  uPatine: { value: number };
  /** trace sombre de l'eau au pied des piles, 0 → 1 */
  uMaree: { value: number };
};

const DECL_V = /* glsl */ `
attribute vec3 aTaille;
attribute vec4 aInfo;
attribute vec3 aTon;
attribute vec2 aPeint;
attribute vec3 aRepos;
varying vec3 vLoc;
varying vec3 vNl;
varying vec3 vT;
varying vec4 vInfo;
varying vec3 vTon;
varying vec2 vPeint;
varying vec3 vRepos;
`;

const DECL_F = /* glsl */ `
uniform vec3 uBase;
uniform vec3 uChaussee;
uniform vec3 uTrottoir;
uniform vec3 uBeton;
uniform vec3 uPeinture;
uniform vec3 uTeinte;
uniform float uNoyau;
uniform float uPatine;
uniform float uMaree;
varying vec3 vLoc;
varying vec3 vNl;
varying vec3 vT;
varying vec4 vInfo;
varying vec3 vTon;
varying vec2 vPeint;
varying vec3 vRepos;
vec3 pntLueur = vec3(0.0);
float pntHash(vec2 p) {
  uvec2 q = uvec2(ivec2(floor(p)) + 65536);
  uint h = q.x * 1597334677u ^ q.y * 3812015801u;
  h = (h ^ (h >> 15)) * 0x2c1b3c6du;
  h ^= h >> 12;
  h *= 0x297a2d39u;
  h ^= h >> 15;
  return float(h) * (1.0 / 4294967296.0);
}
float pntBruit(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(pntHash(i), pntHash(i + vec2(1.0, 0.0)), f.x), mix(pntHash(i + vec2(0.0, 1.0)), pntHash(i + vec2(1.0, 1.0)), f.x), f.y);
}
// chiffres pixel 3 x 5, une ligne de trois bits par rangée, du haut vers le bas
const int PNT_CH[10] = int[10](31599, 11415, 29671, 29647, 23497, 31183, 31215, 29257, 31727, 31695);
float pntChiffre(vec2 g, int nd, float larg, int val) {
  if (g.x < 0.0 || g.y < 0.0 || g.x >= larg || g.y >= 5.0) return 0.0;
  int col = int(floor(g.x));
  int row = 4 - int(floor(g.y));
  int di = col / 4;
  int c = col - di * 4;
  if (c == 3) return 0.0;
  int p = 1;
  for (int k = 0; k < 3; k++) { if (k < nd - 1 - di) p *= 10; }
  int d = (val / p) % 10;
  int idx = 14 - (row * 3 + c);
  return float((PNT_CH[d] >> idx) & 1);
}
`;

const CORPS_F = /* glsl */ `
{
  vec3 pAn = abs(vNl);
  vec2 pUv; vec2 pDim; float pFace;
  if (pAn.z > 0.5) { pUv = vec2(vLoc.x * sign(vNl.z), vLoc.y); pDim = vT.xy; pFace = 0.0; }
  else if (pAn.x > 0.5) { pUv = vec2(-vLoc.z * sign(vNl.x), vLoc.y); pDim = vT.zy; pFace = 1.0; }
  else { pUv = vec2(vLoc.x, -vLoc.z * sign(vNl.y)); pDim = vT.xz; pFace = vNl.y > 0.0 ? 2.0 : 3.0; }
  vec2 pQ = pUv + pDim * 0.5;
  vec2 pQp = pQ * 16.0;
  float pFw = max(length(fwidth(pQp)), 0.0001);
  float pPres = 1.0 - smoothstep(0.6, 1.7, pFw);
  vec2 pPx = floor(pQp);
  float pGr = vInfo.y;
  float pH = pntHash(pPx + vec2(pGr * 37.0 + pFace * 11.0, pGr * 91.0 + 3.0));
  float pH3 = pntHash(floor(pQp / 3.0) + vec2(pGr * 53.0 + 7.0, pFace * 29.0 + pGr * 17.0));
  float pType = vInfo.z;
  float pDrap = vInfo.w;
  bool pInt = mod(pDrap, 2.0) > 0.5;
  vec2 pE = min(pQ, pDim - pQ) * 16.0;
  if (pFace > 0.5 && pFace < 1.5 && abs(vT.z - 0.5) < 0.01) {
    // flanc d'une pile : les bouts de deux blocs voisins se lisent comme UNE pierre posée en travers (appareil en
    // quinconce d'une assise à l'autre), pas comme un carrelage de bouts carrés
    float pJj = floor((vRepos.z - vLoc.z + 2.5) / 0.5 + 0.01);
    float pKk = floor((vRepos.y - vLoc.y + 3.0) / 0.5 + 0.01);
    bool pPaire = mod(pJj + pKk, 2.0) < 0.5;
    pE.x = (pPaire != (vNl.x < 0.0)) ? pDim.x * 16.0 - pQp.x : pQp.x;
  }
  float pJm = 1.0 - smoothstep(1.0 - 0.6 * pFw, 1.0 + 0.6 * pFw, min(pE.x, pE.y));
  float pJs = mix(0.44, 0.17, smoothstep(1.0, 5.0, pFw));
  vec3 pC;
  bool pBeton = uNoyau > 0.5 && pInt;
  if (pBeton) {
    // béton du noyau : aplat clair, traces de coffrage horizontales, pas de joint entre blocs
    pC = uBeton * (0.965 + 0.05 * pH3 + 0.03 * pH * pPres);
    pC *= 1.0 - 0.1 * pPres * step(7.0, mod(pPx.y, 8.0)) * step(pFace, 1.5);
  } else {
    vec3 pB = pType < 0.5 ? uBase : (pType < 1.5 ? uChaussee : uTrottoir);
    pC = pB * (0.95 + 0.1 * pH3);
    // mouchetures du granit
    pC *= mix(1.0, 0.7, step(pH, 0.1) * pPres);
    pC *= mix(1.0, 1.17, step(0.87, pH) * pPres);
    if (pType > 0.5 && pType < 1.5 && pFace > 1.5) {
      // pavés de la chaussée : petits pavés en quinconce
      vec2 pS = vec2(mod(pPx.x + 4.0 * mod(floor(pPx.y / 4.0), 2.0), 8.0), mod(pPx.y, 4.0));
      pC *= 1.0 - 0.26 * pPres * max(step(pS.x, 0.5), step(pS.y, 0.5));
      pJs *= 0.45;
    }
    if (pType > 1.5) pJs *= 0.75;
    // joint d'un pixel autour de la face, puis un liseré clair en haut et sombre en bas (pierre bombée)
    pC *= 1.0 - pJs * pJm;
    if (pFace < 1.5) {
      float pHaut = step(1.0, pDim.y * 16.0 - pQp.y) * step(pDim.y * 16.0 - pQp.y, 2.0);
      float pBas = step(1.0, pQp.y) * step(pQp.y, 2.0);
      pC *= 1.0 + pPres * (0.075 * pHaut - 0.07 * pBas) * (1.0 - pJm);
    }
    pC *= vTon;
    // patine : grandes plages, coulures sombres sous la corniche
    float pPat = pntBruit(vec2(vRepos.x * 0.31 + vRepos.z * 0.9, vRepos.y * 0.55 + 4.0));
    float pPat2 = pntBruit(vec2(vRepos.x * 0.09 + 20.0, vRepos.y * 0.21 + vRepos.z * 0.3));
    pC *= 1.0 - uPatine * (0.15 * pPat + 0.1 * pPat2 - 0.1);
    if (pFace < 1.5) {
      float pCoul = pntHash(vec2(floor(vRepos.x * 5.0) + floor(vRepos.z) * 31.0, 5.0));
      float pSous = smoothstep(3.6, 5.5, vRepos.y) * (1.0 - step(5.5, vRepos.y));
      pC *= 1.0 - uPatine * 0.2 * pSous * smoothstep(0.45, 1.0, pCoul);
    }
    // trace de l'eau : le pied des piles est plus sombre et verdi
    float pEau = 1.0 - smoothstep(0.25, 1.05, vRepos.y + 0.3 * pntBruit(vec2(vRepos.x * 1.7, vRepos.z * 1.7 + 9.0)));
    pC = mix(pC, pC * vec3(0.6, 0.66, 0.6), uMaree * pEau);
  }
  // ——— numéro peint ———
  bool pNumFace = pFace < 0.5 || (pFace > 1.5 && pFace < 2.5 && mod(floor(pDrap / 2.0), 2.0) > 0.5);
  if (pNumFace && !pBeton && vPeint.x > 0.002 && vInfo.x > 0.5) {
    int pVal = int(vInfo.x + 0.5);
    int pNd = pVal < 10 ? 1 : (pVal < 100 ? 2 : (pVal < 1000 ? 3 : 4));
    float pW = float(pNd) * 4.0 - 1.0;
    float pS = min(pDim.x * 0.8 / pW, pDim.y * 0.6 / 5.0);
    vec2 pG = pUv / pS + vec2(pW * 0.5, 2.5);
    float pFwP = length(fwidth(pUv)) / pS;
    float pChif = pntChiffre(pG, pNd, pW, pVal);
    float pOmb = pntChiffre(pG + vec2(-1.0, 1.0), pNd, pW, pVal);
    // le pinceau avance de gauche à droite, chaque colonne de haut en bas
    float pTr = step(floor(pG.x) + (4.0 - floor(pG.y)) * 0.2, vPeint.y * (pW + 1.0) - 0.001);
    float pDet = 1.0 - smoothstep(0.42, 0.72, pFwP);
    float pRect = (pG.x >= 0.0 && pG.x < pW && pG.y >= 1.0 && pG.y < 4.0) ? 0.5 : 0.0;
    float pLoin = 1.0 - smoothstep(1.4, 2.6, pFwP);
    float pOp = min(vPeint.x, 1.0) * pLoin * pTr;
    float pA = mix(pRect, pChif, pDet) * pOp;
    pC = mix(pC, pC * 0.5, pOmb * (1.0 - pChif) * pDet * pOp * 0.75);
    pC = mix(pC, uPeinture, pA * 0.96);
    pntLueur = uPeinture * pA * max(vPeint.x - 1.0, 0.0);
  }
  diffuseColor.rgb *= pC * uTeinte;
}
`;

/** Granit gris clair, un peu froid (accordé au bloc des objets). */
export const COULEURS_GRANIT = {
  base: '#a4aab1',
  chaussee: '#5f6166',
  trottoir: '#bcbcb8',
  beton: '#c9c3b6',
  peinture: '#f6f3ea',
};

/** Crée une matière de granit numéroté et ses uniformes (les programmes compilés sont partagés). */
export function creerMatiereGranit(): { mat: THREE.MeshStandardMaterial; u: UniformesGranit } {
  const u: UniformesGranit = {
    uBase: { value: new THREE.Color(COULEURS_GRANIT.base) },
    uChaussee: { value: new THREE.Color(COULEURS_GRANIT.chaussee) },
    uTrottoir: { value: new THREE.Color(COULEURS_GRANIT.trottoir) },
    uBeton: { value: new THREE.Color(COULEURS_GRANIT.beton) },
    uPeinture: { value: new THREE.Color(COULEURS_GRANIT.peinture) },
    uTeinte: { value: new THREE.Color('#ffffff') },
    uNoyau: { value: 0 },
    uPatine: { value: 0 },
    uMaree: { value: 0 },
  };
  const mat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.9, metalness: 0, envMapIntensity: 0.3 });
  mat.onBeforeCompile = (shader) => {
    for (const k of Object.keys(u) as (keyof UniformesGranit)[]) shader.uniforms[k] = u[k];
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `${DECL_V}\n#include <common>`)
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
  vLoc = position * aTaille;
  vNl = normal;
  vT = aTaille;
  vInfo = aInfo;
  vTon = aTon;
  vPeint = aPeint;
  vRepos = aRepos + position * aTaille;`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `${DECL_F}\n#include <common>`)
      .replace('#include <map_fragment>', `#include <map_fragment>\n${CORPS_F}`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n  totalEmissiveRadiance += pntLueur;');
  };
  mat.customProgramCacheKey = () => 'granit-numerote-v1';
  return { mat, u };
}

const CUBE = new THREE.BoxGeometry(1, 1, 1);

export type Lot = {
  mesh: THREE.InstancedMesh;
  /** par instance : [opacité du numéro (au-delà de 1 : éclat), tracé du pinceau 0 → 1] */
  peint: THREE.InstancedBufferAttribute;
  nombre: number;
};

/** Crée un lot de blocs instanciés (matrices à remplir par l'appelant). */
export function creerLot(descs: DescBloc[], mat: THREE.Material): Lot {
  const n = descs.length;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', CUBE.getAttribute('position'));
  geo.setAttribute('normal', CUBE.getAttribute('normal'));
  geo.setAttribute('uv', CUBE.getAttribute('uv'));
  geo.setIndex(CUBE.getIndex());
  const taille = new Float32Array(n * 3), info = new Float32Array(n * 4), ton = new Float32Array(n * 3), peint = new Float32Array(n * 2), repos = new Float32Array(n * 3);
  descs.forEach((d, i) => {
    taille.set(d.taille, i * 3);
    info.set([d.n, d.graine, d.matiere, (d.interieur ? 1 : 0) + (d.dessus ? 2 : 0)], i * 4);
    ton.set(d.ton, i * 3);
    peint.set([1, 1], i * 2);
    repos.set(d.repos, i * 3);
  });
  geo.setAttribute('aTaille', new THREE.InstancedBufferAttribute(taille, 3));
  geo.setAttribute('aInfo', new THREE.InstancedBufferAttribute(info, 4));
  geo.setAttribute('aTon', new THREE.InstancedBufferAttribute(ton, 3));
  const aPeint = new THREE.InstancedBufferAttribute(peint, 2);
  aPeint.setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('aPeint', aPeint);
  geo.setAttribute('aRepos', new THREE.InstancedBufferAttribute(repos, 3));
  const mesh = new THREE.InstancedMesh(geo, mat, Math.max(1, n));
  mesh.count = n;
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.frustumCulled = false;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return { mesh, peint: aPeint, nombre: n };
}
