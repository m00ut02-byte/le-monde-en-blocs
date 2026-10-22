import * as THREE from 'three';
import { hash2 } from '../kit/noise';

// Blocs « couleur pleine » pour les vues lointaines (globe, maquette) : chaque case porte sa propre
// couleur (dégradés de profondeur, biomes, champs…), une petite texture de biseau donne l'aspect « bloc »,
// et l'ombrage des recoins (occlusion par sommet) est le même que celui du kit.

/** Types de case (octet de poids fort). */
export const VIDE = 0;
export const OPAQUE = 1;
/** Eau : maillage séparé (brillant, légèrement transparent). */
export const EAU = 2;
/** Plein mais jamais dessiné (cœur de la planète, dessous de la maquette) : bouche les faces voisines. */
export const CACHE = 3;

export class GrilleCouleurs {
  readonly d: Uint32Array;
  constructor(readonly sx: number, readonly sy: number, readonly sz: number) {
    this.d = new Uint32Array(sx * sy * sz);
  }
  inside(x: number, y: number, z: number) {
    return x >= 0 && y >= 0 && z >= 0 && x < this.sx && y < this.sy && z < this.sz;
  }
  /** couleur = 0xRRGGBB (sRGB). */
  set(x: number, y: number, z: number, couleur: number, type = OPAQUE) {
    if (!this.inside(x, y, z)) return;
    this.d[x + this.sx * (z + this.sz * y)] = ((type & 0xff) << 24) | (couleur & 0xffffff);
  }
  get(x: number, y: number, z: number): number {
    if (!this.inside(x, y, z)) return 0;
    return this.d[x + this.sx * (z + this.sz * y)];
  }
  type(x: number, y: number, z: number): number {
    return this.get(x, y, z) >>> 24;
  }
}

// sRGB (octet) → linéaire
const LIN = new Float32Array(256);
for (let i = 0; i < 256; i++) {
  const c = i / 255;
  LIN[i] = c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}

type Face = { n: [number, number, number]; u: [number, number, number]; v: [number, number, number]; o: [number, number, number] };
const FACES: Face[] = [
  { n: [0, 1, 0], u: [0, 0, 1], v: [1, 0, 0], o: [0, 1, 0] },
  { n: [0, -1, 0], u: [1, 0, 0], v: [0, 0, 1], o: [0, 0, 0] },
  { n: [1, 0, 0], u: [0, 0, -1], v: [0, 1, 0], o: [1, 0, 1] },
  { n: [-1, 0, 0], u: [0, 0, 1], v: [0, 1, 0], o: [0, 0, 0] },
  { n: [0, 0, 1], u: [1, 0, 0], v: [0, 1, 0], o: [0, 0, 1] },
  { n: [0, 0, -1], u: [-1, 0, 0], v: [0, 1, 0], o: [1, 0, 0] },
];
const CORNERS: [number, number][] = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
const AO = [0.45, 0.66, 0.84, 1.0];

/** Tampons qui grandissent (évite des millions de push). */
class Tampon {
  pos = new Float32Array(1 << 16);
  nor = new Float32Array(1 << 16);
  uv = new Float32Array(1 << 15);
  col = new Float32Array(1 << 16);
  idx = new Uint32Array(1 << 15);
  nv = 0;
  ni = 0;
  private grow() {
    const g = <T extends Float32Array | Uint32Array>(a: T, need: number): T => {
      if (need <= a.length) return a;
      const b = new (a.constructor as { new (n: number): T })(Math.max(need, a.length * 2));
      b.set(a);
      return b;
    };
    this.pos = g(this.pos, (this.nv + 4) * 3);
    this.nor = g(this.nor, (this.nv + 4) * 3);
    this.col = g(this.col, (this.nv + 4) * 3);
    this.uv = g(this.uv, (this.nv + 4) * 2);
    this.idx = g(this.idx, this.ni + 6);
  }
  quad(p: number[], n: [number, number, number], c: number[], diag: boolean, centre?: [number, number, number]) {
    this.grow();
    const b = this.nv;
    for (let k = 0; k < 4; k++) {
      this.pos.set([p[k * 3], p[k * 3 + 1], p[k * 3 + 2]], (b + k) * 3);
      if (centre) {
        const dx = p[k * 3] - centre[0], dy = p[k * 3 + 1] - centre[1], dz = p[k * 3 + 2] - centre[2];
        const l = Math.hypot(dx, dy, dz) || 1;
        this.nor.set([dx / l, dy / l, dz / l], (b + k) * 3);
      } else this.nor.set(n, (b + k) * 3);
      this.col.set([c[k * 3], c[k * 3 + 1], c[k * 3 + 2]], (b + k) * 3);
    }
    this.uv.set([0, 1, 1, 1, 1, 0, 0, 0], b * 2);
    const tris = diag ? [b, b + 1, b + 3, b + 1, b + 2, b + 3] : [b, b + 1, b + 2, b, b + 2, b + 3];
    this.idx.set(tris, this.ni);
    this.nv += 4;
    this.ni += 6;
  }
  geometrie(): THREE.BufferGeometry {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.pos.slice(0, this.nv * 3), 3));
    geo.setAttribute('normal', new THREE.BufferAttribute(this.nor.slice(0, this.nv * 3), 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(this.uv.slice(0, this.nv * 2), 2));
    geo.setAttribute('color', new THREE.BufferAttribute(this.col.slice(0, this.nv * 3), 3));
    geo.setIndex(new THREE.BufferAttribute(this.idx.slice(0, this.ni), 1));
    geo.computeBoundingSphere();
    return geo;
  }
}

export type OptionsMaillage = {
  /** Décalage ajouté à toutes les positions (ex. [-cx, -cy, -cz] pour centrer). */
  origine?: [number, number, number];
  /** Ne garde que les cases acceptées ; les autres comptent comme du vide (leurs voisines montrent leurs flancs). */
  filtre?: (x: number, y: number, z: number) => boolean;
  /** Abaisse le dessus de l'eau (comme Minecraft). */
  baisseEau?: number;
  /**
   * Normales de l'eau « lissées » vers l'extérieur d'une sphère de ce centre (coordonnées du maillage, après origine) :
   * les marches de l'océan d'une planète en blocs ne font plus de rayures, le reflet du soleil devient une seule tache.
   */
  centreNormalesEau?: [number, number, number];
  /** Luminosité des coins selon le nombre de voisins qui les bouchent (0 → 3) ; défaut [0,45 0,66 0,84 1]. */
  ao?: [number, number, number, number];
};

/** Construit les géométries (opaque + eau) d'une grille de couleurs. */
export function construireMaillages(g: GrilleCouleurs, opts: OptionsMaillage = {}) {
  const [ox, oy, oz] = opts.origine ?? [0, 0, 0];
  const filtre = opts.filtre;
  const baisse = opts.baisseEau ?? 0;
  const AOC = opts.ao ?? AO;
  const opaque = new Tampon();
  const eau = new Tampon();
  const t = (x: number, y: number, z: number) => {
    if (!g.inside(x, y, z)) return VIDE;
    const ty = g.d[x + g.sx * (z + g.sz * y)] >>> 24;
    if (ty && filtre && !filtre(x, y, z)) return VIDE;
    return ty;
  };
  const bouche = (x: number, y: number, z: number) => {
    const ty = t(x, y, z);
    return ty === OPAQUE || ty === CACHE;
  };
  const p = new Array<number>(12);
  const c = new Array<number>(12);
  for (let y = 0; y < g.sy; y++) {
    for (let z = 0; z < g.sz; z++) {
      for (let x = 0; x < g.sx; x++) {
        const v = g.d[x + g.sx * (z + g.sz * y)];
        const ty = v >>> 24;
        if (ty !== OPAQUE && ty !== EAU) continue;
        if (filtre && !filtre(x, y, z)) continue;
        const r = LIN[(v >> 16) & 255], gg = LIN[(v >> 8) & 255], b = LIN[v & 255];
        const estEau = ty === EAU;
        for (const f of FACES) {
          const nx = x + f.n[0], ny = y + f.n[1], nz = z + f.n[2];
          const tn = t(nx, ny, nz);
          if (estEau ? tn !== VIDE : tn === OPAQUE || tn === CACHE) continue;
          const ao: number[] = [];
          for (let k = 0; k < 4; k++) {
            const [su, sv] = CORNERS[k];
            const cu = su > 0 ? 1 : 0, cv = sv > 0 ? 1 : 0;
            p[k * 3] = x + f.o[0] + f.u[0] * cu + f.v[0] * cv + ox;
            let py = y + f.o[1] + f.u[1] * cu + f.v[1] * cv;
            if (estEau && baisse && py > y + 0.5) py -= baisse;
            p[k * 3 + 1] = py + oy;
            p[k * 3 + 2] = z + f.o[2] + f.u[2] * cu + f.v[2] * cv + oz;
            let a = 3;
            if (!estEau) {
              const s1 = bouche(nx + f.u[0] * su, ny + f.u[1] * su, nz + f.u[2] * su) ? 1 : 0;
              const s2 = bouche(nx + f.v[0] * sv, ny + f.v[1] * sv, nz + f.v[2] * sv) ? 1 : 0;
              const cr = bouche(nx + f.u[0] * su + f.v[0] * sv, ny + f.u[1] * su + f.v[1] * sv, nz + f.u[2] * su + f.v[2] * sv) ? 1 : 0;
              a = s1 && s2 ? 0 : 3 - (s1 + s2 + cr);
            }
            ao.push(a);
            const k2 = AOC[a];
            c[k * 3] = r * k2;
            c[k * 3 + 1] = gg * k2;
            c[k * 3 + 2] = b * k2;
          }
          if (estEau) eau.quad(p, f.n, c, false, opts.centreNormalesEau);
          else opaque.quad(p, f.n, c, ao[0] + ao[2] > ao[1] + ao[3]);
        }
      }
    }
  }
  return { opaque: opaque.geometrie(), eau: eau.geometrie() };
}

// ——— Couleurs ———
export const hexNum = (h: string) => parseInt(h.slice(1), 16);
/** Mélange de deux couleurs 0xRRGGBB (t = 0 → a). */
export function melange(a: number, b: number, t: number): number {
  const u = Math.max(0, Math.min(1, t));
  const m = (s: number) => Math.round(((a >> s) & 255) * (1 - u) + ((b >> s) & 255) * u);
  return (m(16) << 16) | (m(8) << 8) | m(0);
}
/** Éclaircit (k > 1) ou assombrit (k < 1). */
export function nuance(a: number, k: number): number {
  const m = (s: number) => Math.max(0, Math.min(255, Math.round(((a >> s) & 255) * k)));
  return (m(16) << 16) | (m(8) << 8) | m(0);
}
/** Désature vers un gris de même luminosité (t = 1 → gris). */
export function desature(a: number, t: number, teinte = 0xa8a398): number {
  const l = (((a >> 16) & 255) * 0.3 + ((a >> 8) & 255) * 0.59 + (a & 255) * 0.11) / 160;
  return melange(a, nuance(teinte, l), t);
}
/** Variation déterministe (±amp) d'une couleur, par case. */
export const varie = (a: number, x: number, y: number, z: number, amp = 0.08, sel = 0) =>
  nuance(a, 1 + (hash2(x * 31 + z, y * 17 - z * 7, sel) - 0.5) * 2 * amp);

// ——— Texture de biseau (aspect « bloc », avec mipmaps pour ne pas scintiller de loin) ———
function textureBiseau(eau: boolean): THREE.CanvasTexture {
  const N = 16;
  const canvas = document.createElement('canvas');
  canvas.width = N;
  canvas.height = N;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(N, N);
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      let v: number;
      if (eau) {
        // petites vaguelettes horizontales
        const band = (y + Math.floor(hash2(0, y, 5) * 3)) % 5 === 0 && hash2(x, y, 6) > 0.45;
        v = band ? 255 : 226 + hash2(x, y, 7) * 18;
      } else {
        v = 232 + hash2(x, y, 3) * 23;
        if (x === 0 || y === 0) v = 255;
        if (x === N - 1 || y === N - 1) v = 196;
      }
      const o = (y * N + x) * 4;
      img.data[o] = v;
      img.data[o + 1] = v;
      img.data[o + 2] = v;
      img.data[o + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = 8;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

let mats: { opaque: THREE.MeshStandardMaterial; eau: THREE.MeshPhysicalMaterial } | null = null;
/** Matériaux partagés (créés une fois par onglet de rendu). */
export function materiauxCouleur() {
  mats ??= {
    opaque: new THREE.MeshStandardMaterial({ map: textureBiseau(false), vertexColors: true, roughness: 0.9, metalness: 0, envMapIntensity: 0.35 }),
    eau: new THREE.MeshPhysicalMaterial({
      map: textureBiseau(true),
      vertexColors: true,
      // reflet du soleil large et doux (v3) : un disque blanc net se lisait comme un trou ou une lune
      roughness: 0.42,
      metalness: 0,
      specularIntensity: 0.12,
      envMapIntensity: 0.6,
      transparent: true,
      opacity: 0.92,
      depthWrite: true,
    }),
  };
  return mats;
}
