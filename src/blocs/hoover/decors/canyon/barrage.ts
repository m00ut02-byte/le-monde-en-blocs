import * as THREE from 'three';
import { hash2 } from '../../../kit/noise';
import { hauteurCanyon } from './terrain';

// LE BARRAGE D'ENSEMBLE (vidéo 10) : un champ de cases de 3 m dont la HAUTEUR EST CALCULÉE DANS LE SHADER
// (méthode du sable de la vidéo 9, `poissonglobe/decors/fond/sable.ts`) : chaque sommet porte la recette de sa case
// (hauteur finie, décalage de sa colonne de 15 × 15 m) ; les murs ont leurs sommets du bas sur la case voisine.
// `progres`, `monolithe`, `lisse`, `chaleur`, `fissures`, `transparence`, `reflet`, `etincelles` ne sont que des
// uniforms : rien n'est remaillé à l'image. Les tuyaux (S12) sont un second maillage fixe, coupé par le même calcul.

export const BARRAGE = {
  /** crête */
  hauteur: 221,
  /** rayon de l'arc (face amont), centre en aval */
  rayon: 260,
  /** z de la face amont au milieu (le point le plus en amont) */
  zAxe: -12,
  /** épaisseur en crête et à la base */
  crete: 14,
  base: 200,
  /** demi-longueur maillée (les extrémités s'enfoncent dans la roche) */
  demi: 195,
  voxel: 3,
  couche: 1.5,
  colonne: 15,
} as const;

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

/** z de la face amont à l'abscisse x (arc : le milieu est le plus en amont) */
export const zAmont = (x: number) => BARRAGE.zAxe + BARRAGE.rayon - Math.sqrt(BARRAGE.rayon ** 2 - x * x);
/** épaisseur du barrage à la hauteur y (14 m en crête, 200 m à la base) */
export const epaisseur = (y: number) => BARRAGE.crete + (BARRAGE.base - BARRAGE.crete) * Math.pow(clamp((BARRAGE.hauteur - y) / BARRAGE.hauteur, 0, 1), 1.25);
/** z de la face aval à la hauteur y, à l'abscisse x */
export const zAval = (x: number, y: number) => zAmont(x) + epaisseur(y);

/** hauteur finie (dessus) de la case qui contient (x, z), ou null hors du barrage */
export function hauteurFinie(x: number, z: number): number | null {
  if (Math.abs(x) > BARRAGE.demi) return null;
  const s = z - zAmont(x);
  if (s < 0 || s > BARRAGE.base) return null;
  if (s <= BARRAGE.crete) return BARRAGE.hauteur;
  const y = BARRAGE.hauteur * (1 - Math.pow((s - BARRAGE.crete) / (BARRAGE.base - BARRAGE.crete), 0.8));
  return Math.max(BARRAGE.voxel, Math.round(y / BARRAGE.voxel) * BARRAGE.voxel);
}

/** décalage (0…1) de la colonne (i, j) : damier + hasard ; plus il est grand, plus la colonne est en retard */
export const decalColonne = (i: number, j: number) => 0.55 * ((i + j) & 1) + 0.45 * hash2(i, j, 741);
/** indices de la colonne de 15 × 15 m qui contient (x, z) */
export const colonneDe = (x: number, z: number): [number, number] => [Math.floor((x + BARRAGE.demi) / BARRAGE.colonne), Math.floor((z - BARRAGE.zAxe) / BARRAGE.colonne)];

/** étalement des départs des colonnes (en part de `progres`) */
const ETALE = 0.55;
/** hauteur du haut des colonnes pour `progres` (même formule que le shader), y du dessus de la colonne (i, j) */
export function hauteurColonne(progres: number, i: number, j: number, hF: number): number {
  const u = clamp(progres * (1 + ETALE) - decalColonne(i, j) * ETALE, 0, 1);
  return Math.min(hF, Math.floor((u * BARRAGE.hauteur) / BARRAGE.couche) * BARRAGE.couche);
}

// ——— maillage ———
type Recette = { hF: number; dec: number; ci: number; cj: number };

let geoBarrage: THREE.BufferGeometry | null = null;
export function getGeoBarrage(): THREE.BufferGeometry {
  if (geoBarrage) return geoBarrage;
  const c = BARRAGE.voxel;
  const x0 = -BARRAGE.demi, z0 = BARRAGE.zAxe;
  const nx = Math.round((2 * BARRAGE.demi) / c), nz = Math.ceil((zAmont(BARRAGE.demi) + BARRAGE.base - z0) / c);
  const cases: (Recette | null)[] = new Array(nx * nz).fill(null);
  for (let j = 0; j < nz; j++)
    for (let i = 0; i < nx; i++) {
      const x = x0 + (i + 0.5) * c, z = z0 + (j + 0.5) * c;
      const hF = hauteurFinie(x, z);
      if (hF === null) continue;
      // case entièrement noyée dans la roche : inutile
      if (hauteurCanyon(x, z) > hF + 6) continue;
      const [ci, cj] = colonneDe(x, z);
      cases[i + nx * j] = { hF, dec: decalColonne(ci, cj), ci, cj };
    }
  const get = (i: number, j: number) => (i < 0 || j < 0 || i >= nx || j >= nz ? null : cases[i + nx * j]);
  const pos: number[] = [], nor: number[] = [], rec: number[] = [], recV: number[] = [], idx: number[] = [];
  let nv = 0;
  const PIED: Recette = { hF: -2, dec: 0, ci: -1, cj: -1 };
  const sommet = (x: number, z: number, n: number[], a: Recette, b: Recette) => {
    pos.push(x, 0, z);
    nor.push(n[0], n[1], n[2]);
    rec.push(a.hF, a.dec, a.ci, a.cj);
    recV.push(b.hF, b.dec, b.ci, b.cj);
  };
  for (let j = 0; j < nz; j++)
    for (let i = 0; i < nx; i++) {
      const k = get(i, j);
      if (!k) continue;
      const x = x0 + i * c, z = z0 + j * c;
      sommet(x, z, [0, 1, 0], k, k);
      sommet(x, z + c, [0, 1, 0], k, k);
      sommet(x + c, z + c, [0, 1, 0], k, k);
      sommet(x + c, z, [0, 1, 0], k, k);
      idx.push(nv, nv + 1, nv + 2, nv, nv + 2, nv + 3);
      nv += 4;
      const murs: [number, number, number, number, number, number, number[]][] = [
        [1, 0, x + c, z + c, 0, -c, [1, 0, 0]],
        [-1, 0, x, z, 0, c, [-1, 0, 0]],
        [0, 1, x, z + c, c, 0, [0, 0, 1]],
        [0, -1, x + c, z, -c, 0, [0, 0, -1]],
      ];
      for (const [di, dj, px, pz, ux, uz, n] of murs) {
        const v = get(i + di, j + dj) ?? PIED;
        // même colonne, même hauteur finie : jamais de mur
        if (v.ci === k.ci && v.cj === k.cj && v.hF === k.hF) continue;
        sommet(px, pz, n, v, k);
        sommet(px + ux, pz + uz, n, v, k);
        sommet(px + ux, pz + uz, n, k, v);
        sommet(px, pz, n, k, v);
        idx.push(nv, nv + 1, nv + 2, nv, nv + 2, nv + 3);
        nv += 4;
      }
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('aRec', new THREE.Float32BufferAttribute(rec, 4));
  g.setAttribute('aRecV', new THREE.Float32BufferAttribute(recV, 4));
  g.setIndex(new THREE.Uint32BufferAttribute(idx, 1));
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 110, 120), 330);
  return g;
}

// ——— tuyaux (S12) : serpentins dans les couches, un toutes les 6 m, coupés par la même hauteur de colonne ———
let geoTuyaux: THREE.BufferGeometry | null = null;
export function getGeoTuyaux(): THREE.BufferGeometry {
  if (geoTuyaux) return geoTuyaux;
  const pos: number[] = [], rec: number[] = [], idx: number[] = [];
  let nv = 0;
  const e = 0.55; // demi-épaisseur visible
  const boite = (a: number[], b: number[], y: number, dec: number, ordre: number) => {
    const P = [
      [a[0] - e, y - e, a[1] - e], [b[0] + e, y - e, a[1] - e], [b[0] + e, y - e, b[1] + e], [a[0] - e, y - e, b[1] + e],
      [a[0] - e, y + e, a[1] - e], [b[0] + e, y + e, a[1] - e], [b[0] + e, y + e, b[1] + e], [a[0] - e, y + e, b[1] + e],
    ];
    for (const p of P) {
      pos.push(p[0], p[1], p[2]);
      rec.push(y, dec, ordre, 0);
    }
    const F = [[4, 5, 6, 4, 6, 7], [0, 2, 1, 0, 3, 2], [0, 1, 5, 0, 5, 4], [3, 7, 6, 3, 6, 2], [0, 4, 7, 0, 7, 3], [1, 2, 6, 1, 6, 5]];
    for (const f of F) for (const q of f) idx.push(nv + q);
    nv += 8;
  };
  const C = BARRAGE.colonne;
  const nci = Math.round((2 * BARRAGE.demi) / C), ncj = Math.ceil((zAmont(BARRAGE.demi) + BARRAGE.base - BARRAGE.zAxe) / C);
  for (let y = 4.5; y < BARRAGE.hauteur - 3; y += 6)
    for (let cj = 0; cj < ncj; cj++)
      for (let ci = 0; ci < nci; ci++) {
        const xa = -BARRAGE.demi + ci * C, za = BARRAGE.zAxe + cj * C;
        const dedans = (x: number, z: number) => {
          const h = hauteurFinie(x, z);
          return h !== null && h > y + 1.5 && hauteurCanyon(x, z) < y;
        };
        const lignes = [3, 7.5, 12].filter((dz) => dedans(xa + 2, za + dz) && dedans(xa + 13, za + dz));
        if (lignes.length === 0) continue;
        const dec = decalColonne(ci, cj);
        const ordre = clamp(y / BARRAGE.hauteur, 0, 1) * 0.55 + hash2(ci, cj, 742) * 0.45;
        lignes.forEach((dz, k) => {
          boite([xa + 2, za + dz], [xa + 13, za + dz], y, dec, ordre);
          const suiv = lignes[k + 1];
          if (suiv !== undefined) {
            const xb = k % 2 === 0 ? xa + 13 : xa + 2;
            boite([xb, za + dz], [xb, za + suiv], y, dec, ordre);
          }
        });
      }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('aRec', new THREE.Float32BufferAttribute(rec, 4));
  g.setIndex(new THREE.Uint32BufferAttribute(idx, 1));
  g.computeVertexNormals();
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 110, 120), 330);
  return g;
}

// ——— matériaux ———
export type UniformsBarrage = {
  uProgres: { value: number };
  uMono: { value: number };
  uLisse: { value: number };
  uChaleur: { value: number };
  uFiss: { value: number };
  uTransp: { value: number };
  uAllume: { value: number };
  uReflet: { value: number };
  uEtinc: { value: number };
  uT: { value: number };
};

export const nouveauxUniformsBarrage = (): UniformsBarrage => ({
  uProgres: { value: 1 },
  uMono: { value: 0 },
  uLisse: { value: 0 },
  uChaleur: { value: 0 },
  uFiss: { value: 0 },
  uTransp: { value: 0 },
  uAllume: { value: 0 },
  uReflet: { value: 0 },
  uEtinc: { value: 0 },
  uT: { value: 0 },
});

const HAUTEUR_GLSL = /* glsl */ `
uniform float uProgres;
uniform float uMono;
float hColonne(vec4 r) {
  if (r.x < -1.0) return -2.0;
  float u = clamp(uProgres * ${(1 + ETALE).toFixed(3)} - r.y * ${ETALE.toFixed(3)}, 0.0, 1.0);
  float h = min(r.x, floor(u * ${BARRAGE.hauteur.toFixed(1)} / ${BARRAGE.couche.toFixed(2)}) * ${BARRAGE.couche.toFixed(2)});
  // monolithe : chaque colonne rejoint la forme finie, un peu décalée des voisines
  float m = smoothstep(r.y * 0.4, r.y * 0.4 + 0.6, uMono);
  h = mix(h, r.x, m);
  return h < 0.75 ? -2.0 : h;
}
`;

const PARS_V = /* glsl */ `
attribute vec4 aRec;
attribute vec4 aRecV;
${HAUTEUR_GLSL}
varying vec3 vMonde;
varying float vPied;
varying float vFrais;
varying vec3 vNg;
`;

const CORPS_V = /* glsl */ `
#include <begin_vertex>
float hA = hColonne(aRec);
float hB = hColonne(aRecV);
transformed.y += hA;
vPied = normal.y > 0.5 ? 100.0 : max(0.0, hA - min(hA, hB));
// dessus d'une colonne qui monte encore : béton frais
vFrais = (normal.y > 0.5 && hA < aRec.x - 0.1 && uMono < 0.5) ? 1.0 : 0.0;
vMonde = (modelMatrix * vec4(transformed, 1.0)).xyz;
vNg = normal;
`;

const PARS_F = /* glsl */ `
uniform float uMono;
uniform float uLisse;
uniform float uChaleur;
uniform float uFiss;
uniform float uTransp;
uniform float uReflet;
uniform float uEtinc;
uniform float uT;
varying vec3 vMonde;
varying float vPied;
varying float vFrais;
varying vec3 vNg;
float hb(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float vb(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hb(i), hb(i + vec2(1, 0)), f.x), mix(hb(i + vec2(0, 1)), hb(i + vec2(1, 1)), f.x), f.y);
}
// distance au bord de cellule de Voronoï (fissures)
float bordVoronoi(vec2 p, out vec2 idc) {
  vec2 n = floor(p), f = fract(p);
  vec2 mg, mr; float md = 8.0;
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
    vec2 g = vec2(float(i), float(j));
    vec2 o = vec2(hb(n + g), hb(n + g + 17.3));
    vec2 r = g + o - f; float d = dot(r, r);
    if (d < md) { md = d; mr = r; mg = g; }
  }
  idc = n + mg;
  md = 8.0;
  for (int j = -2; j <= 2; j++) for (int i = -2; i <= 2; i++) {
    vec2 g = mg + vec2(float(i), float(j));
    vec2 o = vec2(hb(n + g), hb(n + g + 17.3));
    vec2 r = g + o - f;
    if (dot(mr - r, mr - r) > 0.00001) md = min(md, dot(0.5 * (mr + r), normalize(r - mr)));
  }
  return md;
}
`;

const COULEUR_F = /* glsl */ `
#include <color_fragment>
vec3 P = vMonde;
bool dessus = vNg.y > 0.5;
// coordonnées dans le plan de la face
vec2 q = dessus ? P.xz : (abs(vNg.x) > 0.5 ? P.zy : P.xy);
// grain pixel : 8 pixels par voxel de 3 m
vec2 px = floor(q / 0.375);
float grain = hb(px + floor(P.y)) * 0.08 - 0.04;
// béton sec : gris clair beige ; chaque couche de 1,50 m a sa nuance
float coucheK = floor(P.y / ${BARRAGE.couche.toFixed(2)});
vec2 col = floor(vec2(P.x + ${BARRAGE.demi.toFixed(1)}, P.z - (${BARRAGE.zAxe.toFixed(1)})) / ${BARRAGE.colonne.toFixed(1)});
float nuance = (hb(vec2(coucheK, col.x * 7.0 + col.y)) - 0.5) * 0.07 * (1.0 - uLisse * 0.8) * (1.0 - uMono);
vec3 beton = vec3(0.64, 0.6, 0.52) * (1.0 + grain + nuance);
// lignes de reprise entre couches (faces verticales)
float ligne = (!dessus && fract(P.y / ${BARRAGE.couche.toFixed(2)}) < 0.1) ? 1.0 : 0.0;
beton *= 1.0 - 0.1 * ligne * (1.0 - uLisse * 0.85) * (1.0 - uMono);
// joints entre colonnes : sillon sombre
vec2 lc = mod(vec2(P.x + ${BARRAGE.demi.toFixed(1)}, P.z - (${BARRAGE.zAxe.toFixed(1)})), ${BARRAGE.colonne.toFixed(1)});
float dj = min(min(lc.x, ${BARRAGE.colonne.toFixed(1)} - lc.x), min(lc.y, ${BARRAGE.colonne.toFixed(1)} - lc.y));
float joint = (1.0 - smoothstep(0.35, 0.75, dj)) * (1.0 - uMono) * (1.0 - 0.75 * uLisse);
beton *= 1.0 - 0.55 * joint;
// pied des murs entre colonnes : ombrage de recoin
beton *= mix(0.55, 1.0, smoothstep(0.0, 5.0, vPied));
// béton frais (dessus des colonnes qui montent) : gris foncé
beton = mix(beton, vec3(0.42, 0.42, 0.41) * (1.0 + grain), vFrais);
// chaleur : le béton roussit
beton = mix(beton, vec3(0.42, 0.2, 0.14), uChaleur * 0.85);
diffuseColor.rgb = beton;
// fissures
vec2 idc;
float fis = 0.0;
if (uFiss > 0.001) {
  float b1 = bordVoronoi(q / 24.0, idc);
  float b2 = bordVoronoi(q / 8.0 + 3.7, idc);
  float avance = uFiss * 1.7 - length(vec2(P.x / 230.0, (P.y - 20.0) / 240.0)) - 0.35 * hb(floor(q / 24.0));
  float l1 = (1.0 - smoothstep(0.012, 0.035, b1)) * step(0.0, avance) * step(0.38, vb(q / 40.0 + 2.0) + 0.25 * avance);
  float l2 = (1.0 - smoothstep(0.02, 0.05, b2)) * step(0.25, avance) * step(0.45, vb(q / 30.0));
  fis = max(l1, l2 * 0.9);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.03, 0.02, 0.02), fis);
}
// transparence : verre fumé
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.1, 0.13, 0.18), uTransp * 0.9);
diffuseColor.a = mix(1.0, 0.5, uTransp);
`;

const EMISSIF_F = /* glsl */ `
#include <emissivemap_fragment>
// rougeoiement (S07)
float braise = vb(vMonde.xy / 38.0 + vec2(0.0, uT * 0.12)) * 0.6 + vb(vMonde.zy / 15.0 - uT * 0.2) * 0.4;
float bas = 0.45 + 0.55 * (1.0 - clamp(vMonde.y / 221.0, 0.0, 1.0));
totalEmissiveRadiance += vec3(1.0, 0.2, 0.03) * uChaleur * (0.2 + 0.6 * braise) * bas * 0.75;
totalEmissiveRadiance += vec3(1.0, 0.32, 0.04) * fis * uChaleur * 1.5;
// reflet bleu glacé qui court sur la façade (S01)
if (uReflet > 0.0 && uReflet < 1.0) {
  float u = vMonde.x * 0.85 + vMonde.y * 0.55;
  float c = mix(-330.0, 330.0, uReflet);
  float band = exp(-pow((u - c) / 26.0, 2.0)) + 0.55 * exp(-pow((u - c + 48.0) / 9.0, 2.0));
  float env = sin(3.14159 * uReflet);
  totalEmissiveRadiance += vec3(0.3, 0.72, 1.0) * band * env * 1.0;
}
// étincelles : le béton durcit encore (S16)
if (uEtinc > 0.0) {
  vec2 qe = floor((vNg.y > 0.5 ? vMonde.xz : (abs(vNg.x) > 0.5 ? vMonde.zy : vMonde.xy)) / 2.6);
  float h = hb(qe + 0.37);
  float clig = pow(max(0.0, sin(uT * (2.0 + 3.0 * hb(qe + 5.1)) + h * 40.0)), 24.0);
  totalEmissiveRadiance += vec3(1.0, 0.88, 0.6) * step(0.972, h) * clig * uEtinc * 7.0;
}
// transparence : liseré du verre
if (uTransp > 0.0) {
  float rim = pow(1.0 - abs(dot(normal, normalize(vViewPosition))), 3.0);
  totalEmissiveRadiance += vec3(0.4, 0.65, 0.9) * rim * uTransp * 0.25;
}
`;

function patchV(shader: { vertexShader: string; uniforms: Record<string, { value: unknown }> }, u: UniformsBarrage) {
  Object.assign(shader.uniforms, u);
  shader.vertexShader = shader.vertexShader.replace('void main() {', `${PARS_V}\nvoid main() {`).replace('#include <begin_vertex>', CORPS_V);
}

/** Matériaux du barrage pour un jeu d'uniforms : opaque, transparent (verre fumé) et ombre (même déformation). */
export function materiauxBarrage(u: UniformsBarrage, cle: string) {
  const fabrique = (transparent: boolean) => {
    const m = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.86, metalness: 0, envMapIntensity: 0.25, transparent, depthWrite: true });
    m.onBeforeCompile = (shader) => {
      patchV(shader, u);
      shader.fragmentShader = shader.fragmentShader
        .replace('void main() {', `${PARS_F}\nvoid main() {`)
        .replace('#include <color_fragment>', COULEUR_F)
        .replace('#include <emissivemap_fragment>', EMISSIF_F);
    };
    m.customProgramCacheKey = () => `hv-barrage-${transparent ? 't' : 'o'}-${cle}`;
    return m;
  };
  const ombre = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  ombre.onBeforeCompile = (shader) => patchV(shader, u);
  ombre.customProgramCacheKey = () => `hv-barrage-ombre-${cle}`;
  return { opaque: fabrique(false), verre: fabrique(true), ombre };
}

/** Matériau des tuyaux : bleu nuit éteint → bleu glacé lumineux par vagues, flux qui court ; coupé au-dessus des colonnes. */
export function materiauTuyaux(u: UniformsBarrage, cle: string): THREE.ShaderMaterial {
  const m = new THREE.ShaderMaterial({
    uniforms: u as unknown as Record<string, THREE.IUniform>,
    vertexShader: /* glsl */ `
      attribute vec4 aRec;
      ${HAUTEUR_GLSL}
      varying float vOrdre;
      varying float vCoupe;
      varying vec3 vP;
      void main() {
        float h = hColonne(vec4(1000.0, aRec.y, 0.0, 0.0));
        vCoupe = aRec.x - h;
        vOrdre = aRec.z;
        vP = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform float uAllume;
      uniform float uT;
      uniform float uTransp;
      varying float vOrdre;
      varying float vCoupe;
      varying vec3 vP;
      void main() {
        if (vCoupe > 0.0 || uTransp < 0.02) discard;
        float on = smoothstep(vOrdre * 0.8, vOrdre * 0.8 + 0.2, uAllume);
        float flux = 0.5 + 0.5 * sin((vP.x + vP.z) * 0.35 - uT * 6.0);
        vec3 eteint = vec3(0.07, 0.12, 0.22);
        vec3 glace = vec3(0.18, 0.62, 1.15) * (0.85 + 0.5 * flux);
        gl_FragColor = vec4(mix(eteint, glace, on) * mix(0.6, 1.0, uTransp), 1.0);
      }`,
  });
  m.customProgramCacheKey = () => `hv-tuyaux-${cle}`;
  return m;
}
