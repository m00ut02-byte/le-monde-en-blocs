import * as THREE from 'three';
import { hash2 } from '../../../kit/noise';
import type { V3 } from '../../../kit/camera';
import { atlasArizona, Tuile, uvTuile } from './textures';

// Mailleur de l'Arizona. Deux outils qui écrivent dans un même tampon de sommets :
//  - `champ` : un CHAMP DE HAUTEURS en colonnes carrées (le dessus de chaque colonne + les murs vers les voisines
//    plus basses), hauteurs libres (le fond du canal est à −2,5), ombrage des recoins par sommet comme le kit ;
//  - `pave` : un pavé texturé à densité de pixels constante (cactus, palmiers, cailloux, maisons, pont bouche-trou).
// Tout est construit une fois (au niveau du module, voir terrain.ts) : rien n'est remaillé à l'image.

export type Teinte = number | readonly [number, number, number];
type Part = readonly [number, number, number, number];
const PLEIN: Part = [0, 0, 1, 1];
const OMBRE = [0.42, 0.64, 0.83, 1.0];

const uvs = new Map<Tuile, [number, number, number, number]>();
const rect = (t: Tuile) => {
  let r = uvs.get(t);
  if (!r) uvs.set(t, (r = uvTuile(t)));
  return r;
};

export class Tampon {
  pos: number[] = [];
  nor: number[] = [];
  uv: number[] = [];
  col: number[] = [];
  idx: number[] = [];
  private nv = 0;

  /**
   * Quadrilatère p, p+u, p+u+v, p+v (u × v = normale n). `part` = portion de la tuile (a0, b0, a1, b1) le long de u
   * et de v, de 0 à 1 ; `lum` = luminosité des 4 coins ; `rot` = quarts de tour de la tuile (dessus).
   */
  quad(p: V3, u: V3, v: V3, n: V3, tuile: Tuile, t: Teinte = 1, lum: readonly [number, number, number, number] | number = 1, part: Part = PLEIN, rot = 0) {
    const r = rect(tuile);
    const du = r[2] - r[0], dv = r[3] - r[1];
    const tr = typeof t === 'number' ? t : t[0], tv = typeof t === 'number' ? t : t[1], tb = typeof t === 'number' ? t : t[2];
    const coins: [number, number][] = [[0, 0], [1, 0], [1, 1], [0, 1]];
    const l4 = typeof lum === 'number' ? [lum, lum, lum, lum] : lum;
    for (let k = 0; k < 4; k++) {
      const [cu, cv] = coins[k];
      this.pos.push(p[0] + u[0] * cu + v[0] * cv, p[1] + u[1] * cu + v[1] * cv, p[2] + u[2] * cu + v[2] * cv);
      this.nor.push(n[0], n[1], n[2]);
      let qa = part[0] + (part[2] - part[0]) * cu, qb = part[1] + (part[3] - part[1]) * cv;
      for (let q = 0; q < rot; q++) [qa, qb] = [qb, 1 - qa];
      this.uv.push(r[0] + du * qa, r[3] - dv * qb);
      this.col.push(l4[k] * tr, l4[k] * tv, l4[k] * tb);
    }
    const b = this.nv;
    if (l4[0] + l4[2] > l4[1] + l4[3]) this.idx.push(b, b + 1, b + 3, b + 1, b + 2, b + 3);
    else this.idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
    this.nv += 4;
  }

  get vide() {
    return this.nv === 0;
  }

  geometrie(): THREE.BufferGeometry {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    geo.setIndex(this.pos.length / 3 > 65535 ? new THREE.Uint32BufferAttribute(this.idx, 1) : new THREE.Uint16BufferAttribute(this.idx, 1));
    geo.computeBoundingSphere();
    return geo;
  }
}

// ——— Champ de hauteurs ———

export type Matiere = {
  haut: Tuile[];
  cote: Tuile[];
  /** tuiles du segment le plus haut de chaque mur (écume en tête de vague) ; absent = comme `cote` */
  coteHaut?: Tuile[];
  /** dessus orienté : quarts de tour imposés (route, traces de pneus) ; absent = rotation au hasard */
  rot?: number;
};

export type OptionsChamp = {
  /** coin (x, z) de la colonne (0, 0), nombre de colonnes, côté d'une colonne */
  x0: number;
  z0: number;
  nx: number;
  nz: number;
  c: number;
  /** y du dessus de la colonne (i, j) ; null = pas de colonne (trou). Appelée aussi une colonne hors du champ. */
  h: (i: number, j: number) => number | null;
  mat: (i: number, j: number, h: number) => Matiere;
  /** teinte au point (x, y, z) du monde ; face 0 = dessus, 1 = mur */
  teinte?: (x: number, y: number, z: number, face: 0 | 1) => Teinte;
  /** si donné : le champ est un objet posé, on ferme son pourtour par des murs jusqu'à y = base */
  base?: number;
  graine?: number;
};

const DIRS: { di: number; dj: number; p: (x: number, z: number, c: number) => [number, number]; u: V3; n: V3 }[] = [
  { di: 1, dj: 0, p: (x, z, c) => [x + c, z + c], u: [0, 0, -1], n: [1, 0, 0] },
  { di: -1, dj: 0, p: (x, z) => [x, z], u: [0, 0, 1], n: [-1, 0, 0] },
  { di: 0, dj: 1, p: (x, z, c) => [x, z + c], u: [1, 0, 0], n: [0, 0, 1] },
  { di: 0, dj: -1, p: (x, z, c) => [x + c, z], u: [-1, 0, 0], n: [0, 0, -1] },
];

/** Ajoute au tampon le champ de hauteurs décrit par `o`. */
export function champ(t: Tampon, o: OptionsChamp): Tampon {
  const { x0, z0, nx, nz, c } = o;
  const g = o.graine ?? 0;
  const W = nx + 2;
  const H = new Float64Array(W * (nz + 2));
  for (let j = -1; j <= nz; j++)
    for (let i = -1; i <= nx; i++) {
      const dehors = i < 0 || j < 0 || i >= nx || j >= nz;
      const v = dehors && o.base !== undefined ? o.base : o.h(i, j);
      H[i + 1 + W * (j + 1)] = v === null ? NaN : v;
    }
  const hh = (i: number, j: number) => H[i + 1 + W * (j + 1)];
  for (let j = 0; j < nz; j++)
    for (let i = 0; i < nx; i++) {
      const hc = hh(i, j);
      if (Number.isNaN(hc)) continue;
      const m = o.mat(i, j, hc);
      const x = x0 + i * c, z = z0 + j * c;
      // dessus
      const haut = (si: number, sj: number) => {
        const a = hh(i + si, j) > hc + 0.3 ? 1 : 0, b = hh(i, j + sj) > hc + 0.3 ? 1 : 0, d = hh(i + si, j + sj) > hc + 0.3 ? 1 : 0;
        return OMBRE[a && b ? 0 : 3 - (a + b + d)];
      };
      const tuile = m.haut.length > 1 ? m.haut[Math.floor(hash2(i * 7 + g, j * 13 + Math.round(hc * 2), 801) * m.haut.length)] : m.haut[0];
      const rot = m.rot ?? Math.floor(hash2(i * 3 + g, j * 5, 802) * 4);
      t.quad([x, hc, z], [0, 0, c], [c, 0, 0], [0, 1, 0], tuile, o.teinte ? o.teinte(x + c / 2, hc, z + c / 2, 0) : 1, [haut(-1, -1), haut(-1, 1), haut(1, 1), haut(1, -1)], PLEIN, rot);
      // murs vers les voisines plus basses
      for (let d = 0; d < 4; d++) {
        const D = DIRS[d];
        const hv = hh(i + D.di, j + D.dj);
        // un trou voisin : pas de mur (raccord avec un autre maillage), sauf pour un objet posé (mur jusqu'à sa base)
        const hn = Number.isNaN(hv) && o.base !== undefined ? o.base : hv;
        if (Number.isNaN(hn) || hn >= hc - 1e-3) continue;
        const [px, pz] = D.p(x, z, c);
        const lumY = (y: number) => 0.6 + 0.4 * Math.min(1, Math.max(0, (y - hn) / Math.max(1, c)));
        let ya = hn;
        while (ya < hc - 1e-6) {
          const k = Math.floor(ya / c + 1e-6);
          const yb = Math.min(hc, (k + 1) * c);
          const lc = yb >= hc - 1e-6 && m.coteHaut ? m.coteHaut : m.cote;
          const tu = lc.length > 1 ? lc[Math.floor(hash2(i * 11 + k * 5 + g, j * 17 + d, 803) * lc.length)] : lc[0];
          const la = lumY(ya), lb = lumY(yb);
          t.quad([px, ya, pz], [D.u[0] * c, 0, D.u[2] * c], [0, yb - ya, 0], D.n, tu, o.teinte ? o.teinte(x + c / 2, (ya + yb) / 2, z + c / 2, 1) : 1, [la, la, lb, lb], [0, ya / c - k, 1, yb / c - k]);
          ya = yb;
        }
      }
    }
  return t;
}

// ——— Pavés ———

export type OptionsPave = {
  /** teinte unie, ou fonction du centre de chaque carreau */
  teinte?: Teinte | ((x: number, y: number, z: number) => Teinte);
  /** pixels de texture par unité (défaut 16 : une tuile par mètre) */
  px?: number;
  /** luminosité au pied des faces verticales (assise dans l'ombre) ; 1 = aucune */
  lumBas?: number;
  /** ne pas mailler le dessous (objet posé au sol) : défaut true */
  sansBas?: boolean;
  graine?: number;
};

export type TuilesPave = Tuile | { cote: Tuile | Tuile[]; haut?: Tuile | Tuile[]; bas?: Tuile };

const liste = (v: Tuile | Tuile[] | undefined, d: Tuile[]): Tuile[] => (v === undefined ? d : Array.isArray(v) ? v : [v]);

/** Ajoute un pavé (coins min et max) au tampon ; ses faces sont découpées en carreaux d'une tuile. */
export function pave(t: Tampon, a: V3, b: V3, tuiles: TuilesPave, o: OptionsPave = {}): Tampon {
  const px = o.px ?? 16, T = TUILE_M(px), g = o.graine ?? 0;
  const cote = typeof tuiles === 'string' ? [tuiles] : liste(tuiles.cote, []);
  const haut = typeof tuiles === 'string' ? [tuiles] : liste(tuiles.haut, cote);
  const bas = typeof tuiles === 'string' ? [tuiles] : liste(tuiles.bas, haut);
  const lx = b[0] - a[0], ly = b[1] - a[1], lz = b[2] - a[2];
  const faces: { p: V3; u: V3; v: V3; n: V3; lu: number; lv: number; tu: Tuile[]; vert: boolean }[] = [
    { p: [a[0], b[1], a[2]], u: [0, 0, 1], v: [1, 0, 0], n: [0, 1, 0], lu: lz, lv: lx, tu: haut, vert: false },
    { p: [b[0], a[1], b[2]], u: [0, 0, -1], v: [0, 1, 0], n: [1, 0, 0], lu: lz, lv: ly, tu: cote, vert: true },
    { p: [a[0], a[1], a[2]], u: [0, 0, 1], v: [0, 1, 0], n: [-1, 0, 0], lu: lz, lv: ly, tu: cote, vert: true },
    { p: [a[0], a[1], b[2]], u: [1, 0, 0], v: [0, 1, 0], n: [0, 0, 1], lu: lx, lv: ly, tu: cote, vert: true },
    { p: [b[0], a[1], a[2]], u: [-1, 0, 0], v: [0, 1, 0], n: [0, 0, -1], lu: lx, lv: ly, tu: cote, vert: true },
  ];
  if (o.sansBas === false) faces.push({ p: [a[0], a[1], a[2]], u: [1, 0, 0], v: [0, 0, 1], n: [0, -1, 0], lu: lx, lv: lz, tu: bas, vert: false });
  const lb = o.lumBas ?? 1;
  faces.forEach((F, fi) => {
    const na = Math.max(1, Math.ceil(F.lu / T - 1e-6)), nb = Math.max(1, Math.ceil(F.lv / T - 1e-6));
    for (let ib = 0; ib < nb; ib++)
      for (let ia = 0; ia < na; ia++) {
        const a0 = ia * T, a1 = Math.min(F.lu, a0 + T), b0 = ib * T, b1 = Math.min(F.lv, b0 + T);
        const fa = (a1 - a0) / T, fb = (b1 - b0) / T;
        const p: V3 = [F.p[0] + F.u[0] * a0 + F.v[0] * b0, F.p[1] + F.u[1] * a0 + F.v[1] * b0, F.p[2] + F.u[2] * a0 + F.v[2] * b0];
        const hsh = hash2(Math.round(p[0] * 8) + ia * 7 + g, Math.round(p[2] * 8) + ib * 13 + fi * 31 + Math.round(p[1] * 8), 811);
        const tu = F.tu[Math.floor(hsh * F.tu.length) % F.tu.length];
        // un carreau plus petit qu'une tuile en montre un morceau tiré au hasard (au pixel près)
        const oa = fa < 0.999 ? Math.floor(hash2(g + fi, ia + ib * 5, 812) * (1 - fa) * 16) / 16 : 0;
        const ob = fb < 0.999 && !F.vert ? Math.floor(hash2(g + fi * 3, ia * 3 + ib, 813) * (1 - fb) * 16) / 16 : 0;
        const cx = p[0] + (F.u[0] * (a1 - a0) + F.v[0] * (b1 - b0)) / 2, cy = p[1] + (F.u[1] * (a1 - a0) + F.v[1] * (b1 - b0)) / 2, cz = p[2] + (F.u[2] * (a1 - a0) + F.v[2] * (b1 - b0)) / 2;
        const te = typeof o.teinte === 'function' ? o.teinte(cx, cy, cz) : (o.teinte ?? 1);
        const l0 = F.vert ? lb + (1 - lb) * Math.min(1, b0 / 0.8) : 1, l1 = F.vert ? lb + (1 - lb) * Math.min(1, b1 / 0.8) : 1;
        t.quad(p, [F.u[0] * (a1 - a0), F.u[1] * (a1 - a0), F.u[2] * (a1 - a0)], [F.v[0] * (b1 - b0), F.v[1] * (b1 - b0), F.v[2] * (b1 - b0)], F.n, tu, te, [l0, l0, l1, l1], [oa, ob, oa + fa, ob + fb]);
      }
  });
  return t;
}

const TUILE_M = (px: number) => 16 / px;

let matiere: THREE.MeshStandardMaterial | null = null;
/** Matière partagée des blocs de l'Arizona (atlas du décor, couleur par sommet). */
export function matiereArizona(): THREE.MeshStandardMaterial {
  matiere ??= new THREE.MeshStandardMaterial({ map: atlasArizona(), vertexColors: true, roughness: 0.94, metalness: 0, envMapIntensity: 0.12 });
  return matiere;
}

let matVague: THREE.MeshStandardMaterial | null = null;
/** Matière des blocs d'eau de la vague : plus lisse, elle accroche le ciel. */
export function matiereVague(): THREE.MeshStandardMaterial {
  matVague ??= new THREE.MeshStandardMaterial({ map: atlasArizona(), vertexColors: true, roughness: 0.3, metalness: 0, envMapIntensity: 0.7 });
  return matVague;
}
