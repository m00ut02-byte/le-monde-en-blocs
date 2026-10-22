import * as THREE from 'three';
import { hash2 } from '../../../kit/noise';
import { pixelTexture } from '../../../kit/textures';
import type { V3 } from '../../../kit/camera';

// PAVÉS TEXTURÉS de Londres : des boîtes alignées sur les axes, de taille libre (un quai à y = 1,5, une cabine de
// 0,9 de côté), habillées de textures pixel (16 pixels par unité) qui se RÉPÈTENT sur les faces. Une seule géométrie
// par matière pour tout le décor. Les côtés prennent leur texture depuis le pied du pavé (les fenêtres partent du
// sol de chaque immeuble), les dessus sont calés sur le monde (deux dalles voisines se raccordent).

export type Matiere =
  | 'granit' | 'paves' | 'brique' | 'briqueFen' | 'rouge' | 'rougeFen' | 'pierre' | 'pierreFen' | 'ardoise' | 'route' | 'uni';

export type Pave = {
  /** bornes : x0, x1, y0, y1, z0, z1 */
  b: [number, number, number, number, number, number];
  /** matière des côtés */
  m: Matiere;
  /** matière du dessus (défaut : celle des côtés) */
  haut?: Matiere;
  /** teinte multiplicative '#rrggbb' (couleur du pavé pour la matière 'uni') */
  t?: string;
  /** teinte du dessus (défaut : t) */
  tHaut?: string;
  /** dessine aussi la face du dessous (linteau, passerelle : ce qu'on voit d'en bas) */
  dessous?: boolean;
};

// ——— Textures ———
const mixHex = (a: string, b: string, t: number) => {
  const pa = [1, 3, 5].map((i) => parseInt(a.slice(i, i + 2), 16)), pb = [1, 3, 5].map((i) => parseInt(b.slice(i, i + 2), 16));
  return '#' + pa.map((v, i) => Math.round(v + (pb[i] - v) * t).toString(16).padStart(2, '0')).join('');
};
const choix = (l: string[], r: number) => l[Math.min(l.length - 1, Math.floor(r * l.length))];

type Palette = { briques: string[]; joint: string };
const STOCK: Palette = { briques: ['#8f7557', '#84694d', '#9a8062', '#7a6046', '#8b6f4e'], joint: '#5d4c3b' };
const ROUGE: Palette = { briques: ['#8a4f3e', '#7c4536', '#965a46', '#6f3d30', '#84503a'], joint: '#4f3229' };
const PORTLAND: Palette = { briques: ['#c3bfb2', '#b9b5a8', '#cbc7ba', '#b2ada0'], joint: '#8f8b80' };

/** appareil de briques (8 × 4 pixels, en quinconce) ou de pierre de taille (16 × 8) */
function mur(p: Palette, x: number, y: number, lb: number, hb: number, sel: number): string {
  const rang = Math.floor(y / hb);
  const xx = x + (rang % 2 ? lb / 2 : 0);
  if (y % hb === hb - 1 || xx % lb === lb - 1) return p.joint;
  const c = choix(p.briques, hash2(Math.floor(xx / lb), rang, sel));
  return hash2(x, y, sel + 9) > 0.86 ? mixHex(c, '#3a332c', 0.22) : c;
}

/** mur percé d'une fenêtre à guillotine (cellule de 32 × 48 pixels = 2 × 3 unités) */
function murFenetre(p: Palette, x: number, y: number, lb: number, hb: number, sel: number, arc = false): string {
  const fx = x - 10, fy = y - 12; // fenêtre : 12 × 22 pixels
  if (fx >= -1 && fx <= 12 && fy >= -3 && fy < -1) return arc && (fx < 1 || fx > 10) && fy === -3 ? mur(p, x, y, lb, hb, sel) : '#b3aa98'; // linteau
  if (fx >= -1 && fx <= 12 && fy >= 22 && fy < 24) return '#a79e8c'; // appui
  if (fx >= 0 && fx < 12 && fy >= 0 && fy < 22) {
    if (arc && fy === 0 && (fx < 2 || fx > 9)) return '#b3aa98';
    if (fx === 0 || fx === 11 || fy === 0 || fy === 21 || fy === 10 || fx === 5 || fx === 6) return '#d5cdb9'; // menuiserie crème
    const reflet = (fx + fy) % 9 < 2 && fy < 10;
    return reflet ? '#6f8597' : fy < 10 ? '#34424f' : '#2a3540';
  }
  return mur(p, x, y, lb, hb, sel);
}

const cache = new Map<Matiere, THREE.Texture | null>();
/** taille d'une répétition de la texture, en unités monde */
export const TAILLE: Record<Matiere, [number, number]> = {
  granit: [2, 1], paves: [1, 1], brique: [1, 1], briqueFen: [2, 3], rouge: [1, 1], rougeFen: [2, 3], pierre: [1, 1], pierreFen: [2, 3], ardoise: [1, 1], route: [1, 1], uni: [1, 1],
};

function texture(m: Matiere): THREE.Texture | null {
  if (cache.has(m)) return cache.get(m)!;
  let t: THREE.CanvasTexture | null = null;
  const GRANIT = ['#9b9c98', '#8f918e', '#a6a6a0', '#88898a', '#9d9a93'];
  if (m === 'granit')
    t = pixelTexture(32, 16, (x, y) => {
      const rang = Math.floor(y / 8), xx = (x + (rang ? 8 : 0)) % 32;
      if (y % 8 === 7) return '#5e605f';
      if (xx % 16 === 15) return '#666867';
      const c = choix(GRANIT, hash2(Math.floor(xx / 16), rang, 11));
      const g = hash2(x, y, 12);
      return y % 8 === 0 ? mixHex(c, '#ffffff', 0.1) : g > 0.9 ? mixHex(c, '#4b4d4e', 0.3) : g < 0.08 ? mixHex(c, '#ffffff', 0.14) : c;
    });
  else if (m === 'paves')
    t = pixelTexture(16, 16, (x, y) => {
      const rang = Math.floor(y / 4), xx = (x + (rang % 2 ? 3 : 0)) % 16;
      if (y % 4 === 3 || xx % 6 === 5) return '#5b5a57';
      const c = choix(['#8e8c86', '#84827c', '#98958d', '#7b7a76', '#8a8780'], hash2(Math.floor(xx / 6), rang, 21));
      return hash2(x, y, 22) > 0.88 ? mixHex(c, '#55534f', 0.3) : c;
    });
  else if (m === 'brique') t = pixelTexture(16, 16, (x, y) => mur(STOCK, x, y, 8, 4, 31));
  else if (m === 'briqueFen') t = pixelTexture(32, 48, (x, y) => murFenetre(STOCK, x, y, 8, 4, 31));
  else if (m === 'rouge') t = pixelTexture(16, 16, (x, y) => mur(ROUGE, x, y, 8, 4, 41));
  else if (m === 'rougeFen') t = pixelTexture(32, 48, (x, y) => murFenetre(ROUGE, x, y, 8, 4, 41, true));
  else if (m === 'pierre') t = pixelTexture(16, 16, (x, y) => mur(PORTLAND, x, y, 16, 8, 51));
  else if (m === 'pierreFen') t = pixelTexture(32, 48, (x, y) => murFenetre(PORTLAND, x, y, 16, 8, 51, true));
  else if (m === 'ardoise')
    t = pixelTexture(16, 16, (x, y) => {
      const rang = Math.floor(y / 4), xx = (x + (rang % 2 ? 4 : 0)) % 16;
      if (y % 4 === 3) return '#3b424c';
      if (xx % 8 === 7) return '#454d58';
      return choix(['#59626e', '#525b67', '#606975', '#4d5661'], hash2(Math.floor(xx / 8), rang, 61));
    });
  else if (m === 'route')
    t = pixelTexture(16, 16, (x, y) => {
      const g = hash2(x, y, 71);
      return g > 0.9 ? '#6d7074' : g < 0.12 ? '#4a4d51' : '#5b5e62';
    });
  if (t) {
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
    t.needsUpdate = true;
  }
  cache.set(m, t);
  return t;
}

// ——— Brume basse : dense au ras de l'eau, elle s'efface avec la hauteur ———
// Le pied des façades lointaines se dissout, les toits, les flèches et le dôme émergent : c'est ce qui détache
// les plans. Elle s'ajoute à la brume de distance du Stage (même couleur), sur les matières de CE décor seulement.
export const BRUME_BASSE = {
  /** densité par unité de distance au ras de l'eau (réglée par <Londres brume>) */
  uBrumeD: { value: 0.012 },
  /** hauteur caractéristique de la nappe */
  uBrumeH: { value: 18 },
  /** distance à partir de laquelle elle commence (le premier plan reste net, comme le pont et les personnages) */
  uBrumeN: { value: 22 },
};

/** branche la brume basse sur une matière de three (à faire une fois, à la création) */
export function brancherBrume<T extends THREE.Material>(mat: T): T {
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uBrumeD = BRUME_BASSE.uBrumeD;
    shader.uniforms.uBrumeH = BRUME_BASSE.uBrumeH;
    shader.uniforms.uBrumeN = BRUME_BASSE.uBrumeN;
    shader.vertexShader = shader.vertexShader
      .replace('void main() {', `varying float vLonY;
void main() {`)
      .replace('#include <fog_vertex>', `#include <fog_vertex>
  vLonY = (modelMatrix * vec4(transformed, 1.0)).y;`);
    shader.fragmentShader = shader.fragmentShader
      .replace('void main() {', `varying float vLonY;
uniform float uBrumeD;
uniform float uBrumeH;
uniform float uBrumeN;
void main() {`)
      .replace(
        '#include <fog_fragment>',
        `#ifdef USE_FOG
  {
    float lonLin = smoothstep(fogNear, fogFar, vFogDepth);
    float lonBas = 1.0 - exp(-max(vFogDepth - uBrumeN, 0.0) * uBrumeD * exp(-abs(vLonY) / uBrumeH));
    gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, 1.0 - (1.0 - lonLin) * (1.0 - lonBas));
  }
#endif`,
      );
  };
  mat.customProgramCacheKey = () => 'londres-brume-v2';
  return mat;
}

const mats = new Map<string, THREE.Material>();
/** matière éclairée d'un pavé texturé */
export function matierePave(m: Matiere): THREE.Material {
  let k = mats.get(m);
  if (!k) mats.set(m, (k = brancherBrume(new THREE.MeshStandardMaterial({ map: texture(m), vertexColors: true, roughness: 0.94, metalness: 0, envMapIntensity: 0.3 }))));
  return k;
}
/** matière du REFLET dans l'eau (copie retournée sous la surface) : aplat assombri et bleuté, sans éclairage, pris dans la brume */
export function matiereReflet(m: Matiere): THREE.Material {
  let k = mats.get('r:' + m);
  if (!k) mats.set('r:' + m, (k = brancherBrume(new THREE.MeshBasicMaterial({ map: texture(m), vertexColors: true, color: new THREE.Color(0.5, 0.56, 0.62) }))));
  return k;
}

// ——— Géométrie ———
const col = new THREE.Color();

/** une géométrie par matière pour une liste de pavés (pas de face du dessous) */
export function geometriesPaves(paves: Pave[]): Partial<Record<Matiere, THREE.BufferGeometry>> {
  const B: Partial<Record<Matiere, { pos: number[]; nor: number[]; uv: number[]; col: number[]; idx: number[]; n: number }>> = {};
  const buf = (m: Matiere) => (B[m] ??= { pos: [], nor: [], uv: [], col: [], idx: [], n: 0 });
  const face = (m: Matiere, t: string | undefined, n: V3, pts: [number, number, number, number, number][], y0: number, dessus: boolean) => {
    const b = buf(m);
    const [tw, th] = TAILLE[m];
    col.set(t ?? '#ffffff');
    for (const [x, y, z, u, v] of pts) {
      b.pos.push(x, y, z);
      b.nor.push(n[0], n[1], n[2]);
      b.uv.push(u / tw, v / th);
      const k = dessus ? 1 : y <= y0 + 1e-6 ? 0.8 : 1;
      b.col.push(col.r * k, col.g * k, col.b * k);
    }
    b.idx.push(b.n, b.n + 1, b.n + 2, b.n, b.n + 2, b.n + 3);
    b.n += 4;
  };
  for (const p of paves) {
    const [x0, x1, y0, y1, z0, z1] = p.b;
    const h = y1 - y0;
    face(p.haut ?? p.m, p.tHaut ?? p.t, [0, 1, 0], [[x0, y1, z0, x0, z0], [x0, y1, z1, x0, z1], [x1, y1, z1, x1, z1], [x1, y1, z0, x1, z0]], y0, true);
    face(p.m, p.t, [1, 0, 0], [[x1, y0, z1, 0, 0], [x1, y0, z0, z1 - z0, 0], [x1, y1, z0, z1 - z0, h], [x1, y1, z1, 0, h]], y0, false);
    face(p.m, p.t, [-1, 0, 0], [[x0, y0, z0, 0, 0], [x0, y0, z1, z1 - z0, 0], [x0, y1, z1, z1 - z0, h], [x0, y1, z0, 0, h]], y0, false);
    face(p.m, p.t, [0, 0, 1], [[x0, y0, z1, 0, 0], [x1, y0, z1, x1 - x0, 0], [x1, y1, z1, x1 - x0, h], [x0, y1, z1, 0, h]], y0, false);
    face(p.m, p.t, [0, 0, -1], [[x1, y0, z0, 0, 0], [x0, y0, z0, x1 - x0, 0], [x0, y1, z0, x1 - x0, h], [x1, y1, z0, 0, h]], y0, false);
    if (p.dessous) face(p.m, p.t, [0, -1, 0], [[x0, y0, z0, x0, z0], [x1, y0, z0, x1, z0], [x1, y0, z1, x1, z1], [x0, y0, z1, x0, z1]], y0, false);
  }
  const out: Partial<Record<Matiere, THREE.BufferGeometry>> = {};
  for (const m of Object.keys(B) as Matiere[]) {
    const b = B[m]!;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(b.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(b.nor, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(b.uv, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(b.col, 3));
    g.setIndex(b.n > 65535 ? new THREE.Uint32BufferAttribute(b.idx, 1) : new THREE.Uint16BufferAttribute(b.idx, 1));
    g.computeBoundingSphere();
    out[m] = g;
  }
  return out;
}
