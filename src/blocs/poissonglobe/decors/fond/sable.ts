import * as THREE from 'three';
import { getAtlas, tileUV, TileName } from '../../../kit/textures';

// Sable en colonnes DONT LA HAUTEUR EST CALCULÉE DANS LE SHADER (vidéo 9).
// Chaque sommet porte la « recette » de sa colonne (aCol) : hauteur finale, instant de creusement, genre, hauteur de base.
// Les murs entre deux colonnes ont leurs sommets du haut sur la colonne et ceux du bas sur la voisine : quand les
// hauteurs changent (progres, efface), les murs suivent ; un mur à l'envers est simplement éliminé (face arrière).
// Rien n'est remaillé à l'image : seuls les uniforms changent.

/** Recette d'une colonne : hauteur finale, instant (0…1 de `progres`, < 0 = toujours fait), genre (0 dehors, 1 rayons, 2 centre), hauteur de base. */
export type Colonne = { hF: number; ordre: number; genre: number; hB: number; teinte: number };

export type OptionsChamp = {
  x0: number;
  z0: number;
  nx: number;
  nz: number;
  c: number;
  col: (i: number, j: number) => Colonne | null;
  /** nombre de colonnes couvertes par une tuile de sable (densité du grain) */
  parTuile?: number;
  tuiles: TileName[];
  /** hauteur du pied des murs du pourtour */
  pied?: number;
  /** garder tous les murs (trous pilotés par uniform) */
  tousMurs?: boolean;
  graine?: number;
};

const hashI = (i: number, j: number, s: number) => {
  let h = Math.imul(i | 0, 374761393) ^ Math.imul(j | 0, 668265263) ^ Math.imul(s + 1013, 982451653);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
};

export function construireChamp(o: OptionsChamp): THREE.BufferGeometry {
  const { x0, z0, nx, nz, c } = o;
  const pt = o.parTuile ?? 4;
  const g = o.graine ?? 0;
  const cols: (Colonne | null)[] = new Array(nx * nz);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) cols[i + nx * j] = o.col(i, j);
  const get = (i: number, j: number) => (i < 0 || j < 0 || i >= nx || j >= nz ? null : cols[i + nx * j]);
  const pos: number[] = [], nor: number[] = [], uv: number[] = [], colr: number[] = [], acol: number[] = [], actr: number[] = [], idx: number[] = [];
  let nv = 0;
  const pied: Colonne = { hF: o.pied ?? -0.4, ordre: -1, genre: 0, hB: o.pied ?? -0.4, teinte: 0.8 };
  const uvs = o.tuiles.map((t) => tileUV(t));
  // v : sommet (x, z), recette, centre de colonne, uv dans la tuile
  const sommet = (x: number, z: number, n: [number, number, number], k: Colonne, cx: number, cz: number, u: number, v: number, r: [number, number, number, number], t: number) => {
    pos.push(x, 0, z);
    nor.push(n[0], n[1], n[2]);
    uv.push(r[0] + (r[2] - r[0]) * u, r[1] + (r[3] - r[1]) * v);
    colr.push(t, t, t);
    acol.push(k.hF, k.ordre, k.genre, k.hB);
    actr.push(cx, cz);
  };
  for (let j = 0; j < nz; j++)
    for (let i = 0; i < nx; i++) {
      const k = cols[i + nx * j];
      if (!k) continue;
      const x = x0 + i * c, z = z0 + j * c, cx = x + c / 2, cz = z + c / 2;
      const r = uvs[Math.floor(hashI(Math.floor(i / pt), Math.floor(j / pt), g) * uvs.length)];
      const a0 = (i % pt) / pt, b0 = (j % pt) / pt, d = 1 / pt;
      const t = k.teinte;
      // dessus (normale +Y) : p, p+Z, p+Z+X, p+X
      sommet(x, z, [0, 1, 0], k, cx, cz, a0, b0, r, t);
      sommet(x, z + c, [0, 1, 0], k, cx, cz, a0, b0 + d, r, t);
      sommet(x + c, z + c, [0, 1, 0], k, cx, cz, a0 + d, b0 + d, r, t);
      sommet(x + c, z, [0, 1, 0], k, cx, cz, a0 + d, b0, r, t);
      idx.push(nv, nv + 1, nv + 2, nv, nv + 2, nv + 3);
      nv += 4;
      // murs : bas = voisine, haut = colonne
      const murs: [number, number, number, number, number, number, [number, number, number]][] = [
        [1, 0, x + c, z + c, 0, -c, [1, 0, 0]],
        [-1, 0, x, z, 0, c, [-1, 0, 0]],
        [0, 1, x, z + c, c, 0, [0, 0, 1]],
        [0, -1, x + c, z, -c, 0, [0, 0, -1]],
      ];
      for (const [di, dj, px, pz, ux, uz, n] of murs) {
        const v0 = get(i + di, j + dj);
        const vk = v0 ?? pied;
        if (v0 && !o.tousMurs && v0.hF === k.hF && v0.hB === k.hB && (v0.ordre === k.ordre || v0.hF === v0.hB)) continue;
        const vcx = v0 ? cx + di * c : cx, vcz = v0 ? cz + dj * c : cz;
        const tm = t;
        sommet(px, pz, n, vk, vcx, vcz, a0, 0.2, r, tm);
        sommet(px + ux, pz + uz, n, vk, vcx, vcz, a0 + d, 0.2, r, tm);
        sommet(px + ux, pz + uz, n, k, cx, cz, a0 + d, 0.2 + d, r, tm);
        sommet(px, pz, n, k, cx, cz, a0, 0.2 + d, r, tm);
        idx.push(nv, nv + 1, nv + 2, nv, nv + 2, nv + 3);
        nv += 4;
      }
    }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colr, 3));
  geo.setAttribute('aCol', new THREE.Float32BufferAttribute(acol, 4));
  geo.setAttribute('aCtr', new THREE.Float32BufferAttribute(actr, 2));
  geo.setIndex(new THREE.Uint32BufferAttribute(idx, 1));
  // boîte englobante large (les hauteurs viennent du shader)
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(x0 + (nx * c) / 2, 0, z0 + (nz * c) / 2), Math.hypot(nx * c, nz * c) / 2 + 2);
  return geo;
}

// ——— Matériau ———

export type UniformsSable = {
  uProgres: { value: number };
  uEfface: { value: number };
  uFen: { value: number };
  uTemps: { value: number };
  uCaust: { value: number };
  uCaustCol: { value: THREE.Color };
  uCentre: { value: number };
  uTrous: { value: THREE.Vector4[] };
};

export const nouveauxUniforms = (): UniformsSable => ({
  uProgres: { value: 1 },
  uEfface: { value: 0 },
  uFen: { value: 0.008 },
  uTemps: { value: 0 },
  uCaust: { value: 1 },
  uCaustCol: { value: new THREE.Color('#c8fff4') },
  uCentre: { value: 0 },
  uTrous: { value: [0, 1, 2, 3].map(() => new THREE.Vector4(0, 0, 0, 0)) },
});

const PARS_V = /* glsl */ `
attribute vec4 aCol;
attribute vec2 aCtr;
uniform float uProgres;
uniform float uEfface;
uniform float uFen;
uniform vec4 uTrous[4];
varying float vH;
varying float vGenre;
varying float vFait;
varying vec3 vMonde;
float hashS(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
`;

const CORPS_V = /* glsl */ `
#include <begin_vertex>
float fait = aCol.y < 0.0 ? 1.0 : smoothstep(aCol.y, aCol.y + uFen, uProgres);
float hh = mix(aCol.w, aCol.x, fait);
// le courant adoucit d'abord les crêtes (les plus hautes) puis comble les creux, avec un peu d'irrégularité
float ef = clamp(uEfface * 1.25 - 0.25 * hashS(floor(aCtr * 1.3)) - 0.15 * max(aCol.x, 0.0), 0.0, 1.0);
hh = mix(hh, aCol.w, smoothstep(0.0, 1.0, ef));
vec2 cw = (modelMatrix * vec4(aCtr.x, 0.0, aCtr.y, 1.0)).xz;
for (int i = 0; i < 4; i++) {
  if (uTrous[i].w > 0.5 && distance(cw, uTrous[i].xy) < uTrous[i].z) hh = -0.09;
}
transformed.y += hh;
vH = hh;
vGenre = aCol.z;
vFait = fait;
vMonde = (modelMatrix * vec4(transformed, 1.0)).xyz;
`;

const PARS_F = /* glsl */ `
uniform float uTemps;
uniform float uCaust;
uniform vec3 uCaustCol;
uniform float uCentre;
varying float vH;
varying float vGenre;
varying float vFait;
varying vec3 vMonde;
float caustique(vec2 p, float t) {
  p = floor(p * 6.0) / 6.0;
  vec2 q = p * 0.6;
  float a = 0.0;
  for (int i = 0; i < 3; i++) {
    float fi = float(i);
    q += vec2(sin(q.y * 1.7 + t * 0.9 + fi), cos(q.x * 1.5 - t * 0.75 + fi * 1.3)) * 0.65;
    a += abs(sin(q.x + q.y + t * 0.3));
  }
  float v = 1.0 - a / 3.0;
  return pow(clamp(v * 1.35, 0.0, 1.0), 3.0) * 1.7;
}
`;

const COULEUR_F = /* glsl */ `
#include <color_fragment>
diffuseColor.rgb *= mix(0.46, 1.08, smoothstep(-0.34, 0.3, vH));
if (vGenre > 1.5) diffuseColor.rgb *= mix(1.0, 1.14, vFait);
`;

const EMISSIF_F = /* glsl */ `
#include <emissivemap_fragment>
float cst = caustique(vMonde.xz, uTemps) * smoothstep(-0.5, 0.2, vH);
totalEmissiveRadiance += uCaustCol * cst * uCaust * diffuseColor.rgb * 0.3;
if (vGenre > 1.5) totalEmissiveRadiance += vec3(1.0, 0.93, 0.75) * uCentre * 0.45 * diffuseColor.rgb * vFait;
`;

function patchVertex(shader: { vertexShader: string; uniforms: Record<string, { value: unknown }> }, u: UniformsSable) {
  Object.assign(shader.uniforms, u);
  shader.vertexShader = shader.vertexShader.replace('void main() {', `${PARS_V}\nvoid main() {`).replace('#include <begin_vertex>', CORPS_V);
}

/** Matériau du sable piloté (couleur + caustiques) et son matériau d'ombre (même déformation). */
export function materiauxSable(u: UniformsSable, cle: string): { mat: THREE.MeshStandardMaterial; ombre: THREE.MeshDepthMaterial } {
  const mat = new THREE.MeshStandardMaterial({ map: getAtlas(), vertexColors: true, roughness: 0.95, metalness: 0 });
  mat.onBeforeCompile = (shader) => {
    patchVertex(shader, u);
    shader.fragmentShader = shader.fragmentShader
      .replace('void main() {', `${PARS_F}\nvoid main() {`)
      .replace('#include <color_fragment>', COULEUR_F)
      .replace('#include <emissivemap_fragment>', EMISSIF_F);
  };
  mat.customProgramCacheKey = () => 'pg-sable-' + cle;
  const ombre = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  ombre.onBeforeCompile = (shader) => patchVertex(shader, u);
  ombre.customProgramCacheKey = () => 'pg-sable-ombre-' + cle;
  return { mat, ombre };
}
