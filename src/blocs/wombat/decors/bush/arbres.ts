import * as THREE from 'three';
import { Grid } from '../../../kit/voxel';
import { hash2, vnoise } from '../../../kit/noise';
import type { V3 } from '../../../kit/camera';
import { fusionner, mailler, Teinte } from './mailleur';
import { M } from './textures';

// Végétation du bush, sculptée en petites cellules puis maillée UNE fois par modèle (mémorisée) :
// eucalyptus (tronc clair qui pèle, charpente ouverte, feuillage gris-vert en touffes aérées et pendantes),
// fougère arborescente, fougère au sol, mimosa (acacia en fleur), tronc mort couché.
// Toutes les géométries ont leur pied en (0, 0, 0).

/** Sculpteur : dessine en MÈTRES dans une grille de cellules `c` ; (0, 0, 0) = milieu du plancher de la grille. */
class Sculpteur {
  readonly g: Grid;
  constructor(readonly c: number, readonly largeur: number, readonly hauteur: number) {
    const n = Math.ceil(largeur / c);
    this.g = new Grid(n, Math.ceil(hauteur / c), n);
  }
  /** indice de cellule d'une coordonnée en mètres */
  i(x: number) { return Math.floor(x / this.c + this.g.sx / 2); }
  j(y: number) { return Math.floor(y / this.c); }
  pose(x: number, y: number, z: number, id: number, ecrase = true) {
    const a = this.i(x), b = this.j(y), d = this.i(z);
    if (!ecrase && this.g.get(a, b, d) !== 0) return;
    this.g.set(a, b, d, id);
  }
  /** boule pleine de rayon r (au moins une cellule) */
  boule(x: number, y: number, z: number, r: number, id: number | ((dx: number, dy: number, dz: number) => number)) {
    const c = this.c, n = Math.ceil(r / c);
    const a0 = this.i(x), b0 = this.j(y), d0 = this.i(z);
    for (let b = -n; b <= n; b++)
      for (let d = -n; d <= n; d++)
        for (let a = -n; a <= n; a++) {
          const px = (a0 + a + 0.5 - this.g.sx / 2) * c - x, py = (b0 + b + 0.5) * c - y, pz = (d0 + d + 0.5 - this.g.sx / 2) * c - z;
          if (px * px + py * py + pz * pz > r * r && (a || b || d)) continue;
          if (typeof id === 'number') this.g.set(a0 + a, b0 + b, d0 + d, id);
          else {
            const v = id(px, py, pz);
            if (v) this.g.set(a0 + a, b0 + b, d0 + d, v);
          }
        }
  }
  /** trait épais de a (rayon ra) à b (rayon rb) */
  trait(a: V3, b: V3, ra: number, rb: number, id: number) {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    const n = Math.max(1, Math.ceil(L / (this.c * 0.5)));
    for (let k = 0; k <= n; k++) {
      const t = k / n;
      this.boule(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t, ra + (rb - ra) * t, id);
    }
  }
  /** maille la grille, pied au milieu du plancher */
  geometrie(texels: 1 | 2 | 4 | 8 | 16, teinte?: Teinte, graine = 0): THREE.BufferGeometry {
    return mailler(this.g, { cellule: this.c, texels, origine: [(-this.g.sx / 2) * this.c, 0, (-this.g.sz / 2) * this.c], teinte, graine });
  }
}

const cache = new Map<string, THREE.BufferGeometry>();
const memo = (cle: string, f: () => THREE.BufferGeometry): THREE.BufferGeometry => {
  let g = cache.get(cle);
  if (!g) cache.set(cle, (g = f()));
  return g;
};

/** feuillage : dessus clair, dessous sombre, nuances vertes ou bleutées par paquets (volume lisible sans lumière) */
const teinteFeuille: Teinte = (x, y, z, _id, face) => {
  const l = (face === 0 ? 1.1 : face === 1 ? 0.66 : 0.9) * (0.88 + 0.2 * hash2(x * 3 + y * 7, z * 5 - y, 931));
  const k = vnoise(x / 5 + y / 7, z / 5, 932) - 0.5;
  return [l * (1 + k * 0.16), l * (1 + k * 0.04), l * (1 - k * 0.2)];
};
const teinteTronc: Teinte = (x, y, z, id) => {
  if (id === M.ruban) return 0.82 + 0.3 * hash2(x + y * 3, z, 933);
  return 0.9 + 0.14 * vnoise(x / 3 + z / 4, y / 9, 934);
};

/**
 * Eucalyptus. `detail` : 'pres' (tronc en cellules de 12,5 cm, feuillage de 30 cm) ou 'loin' (25 cm et 75 cm).
 * `taille` multiplie les dimensions (1 = environ 13 à 16 m). Sept silhouettes selon la graine.
 */
export function eucalyptus(graine: number, detail: 'pres' | 'loin' = 'pres', taille = 1): THREE.BufferGeometry {
  return memo(`euca:${graine}:${detail}:${taille}`, () => {
    const r = (k: number) => hash2(graine * 31 + k, graine * 17 - k * 3, 901);
    const cT = detail === 'pres' ? 0.125 : 0.25, cF = detail === 'pres' ? 0.3 : 0.75;
    const tronc = new Sculpteur(cT, 15 * taille, 17 * taille);
    const feuil = new Sculpteur(cF, 19 * taille, 19 * taille);
    const H = (4.6 + r(1) * 3.6) * taille;
    const r0 = (0.27 + r(2) * 0.1) * taille;
    const penche = (0.4 + r(3) * 1.1) * taille, cap = r(4) * Math.PI * 2;
    const ecorce = r(5) > 0.6 ? M.ecorcePelee : M.ecorce;
    const bas = r(6) > 0.45 ? (0.9 + r(7) * 1.6) * taille : 0;
    const pt = (t: number): V3 => [Math.cos(cap) * penche * t * t, H * t, Math.sin(cap) * penche * t * t];
    // tronc : légèrement penché et courbé, empattement au pied
    const N = 14;
    for (let k = 0; k < N; k++) {
      const a = pt(k / N), b = pt((k + 1) / N);
      const ra = r0 * (1 - 0.3 * (k / N)) * (k === 0 ? 1.35 : 1), rb = r0 * (1 - 0.3 * ((k + 1) / N));
      tronc.trait(a, b, ra, rb, a[1] < bas ? M.ecorceBas : ecorce);
    }
    // lanières d'écorce qui pendent
    const nbRubans = detail === 'pres' ? 9 : 4;
    for (let k = 0; k < nbRubans; k++) {
      const t = 0.22 + r(20 + k) * 0.7, ang = r(40 + k) * Math.PI * 2;
      const p = pt(t), rr = r0 * (1 - 0.3 * t) + cT * 0.6;
      const L = (0.5 + r(60 + k) * 1.1) * taille;
      for (let s = 0; s < L; s += cT) {
        const out = s > L * 0.6 ? cT * 0.9 : 0;
        tronc.pose(p[0] + Math.cos(ang) * (rr + out), p[1] - s, p[2] + Math.sin(ang) * (rr + out), M.ruban, false);
      }
    }
    // charpente : 3 à 5 branches maîtresses qui s'ouvrent en coupe, puis des rameaux
    const nb = 3 + Math.floor(r(8) * 2.99);
    const touffes: { p: V3; rx: number; ry: number }[] = [];
    for (let k = 0; k < nb; k++) {
      const az = cap + (k / nb) * Math.PI * 2 + (r(100 + k) - 0.5) * 0.9;
      const el = k === 0 ? 1.25 : 0.55 + r(110 + k) * 0.5;
      const L = (3.4 + r(120 + k) * 3.2) * taille;
      const dep = pt(0.82 + r(130 + k) * 0.18);
      const mi: V3 = [dep[0] + Math.cos(az) * Math.cos(el) * L * 0.5, dep[1] + Math.sin(el) * L * 0.45, dep[2] + Math.sin(az) * Math.cos(el) * L * 0.5];
      const fin: V3 = [mi[0] + Math.cos(az) * Math.cos(el) * L * 0.42, mi[1] + Math.sin(el + 0.35) * L * 0.55, mi[2] + Math.sin(az) * Math.cos(el) * L * 0.42];
      tronc.trait(dep, mi, r0 * 0.55, r0 * 0.36, ecorce);
      tronc.trait(mi, fin, r0 * 0.36, r0 * 0.16, ecorce);
      touffes.push({ p: [fin[0], fin[1] + 0.3 * taille, fin[2]], rx: (1.5 + r(140 + k) * 0.9) * taille, ry: (0.75 + r(150 + k) * 0.4) * taille });
      // rameau latéral et sa touffe
      const az2 = az + (r(160 + k) > 0.5 ? 1 : -1) * (0.7 + r(170 + k) * 0.6);
      const L2 = (1.8 + r(180 + k) * 1.8) * taille;
      const fin2: V3 = [mi[0] + Math.cos(az2) * L2, mi[1] + L2 * (0.35 + r(190 + k) * 0.5), mi[2] + Math.sin(az2) * L2];
      tronc.trait(mi, fin2, r0 * 0.3, r0 * 0.14, ecorce);
      touffes.push({ p: [fin2[0], fin2[1] + 0.2 * taille, fin2[2]], rx: (1.2 + r(200 + k) * 0.8) * taille, ry: (0.6 + r(210 + k) * 0.35) * taille });
      if (r(220 + k) > 0.45) touffes.push({ p: [(mi[0] + fin[0]) / 2 + (r(230 + k) - 0.5) * 1.6, (mi[1] + fin[1]) / 2 + 0.7 * taille, (mi[2] + fin[2]) / 2 + (r(240 + k) - 0.5) * 1.6], rx: (1.0 + r(250 + k) * 0.6) * taille, ry: 0.55 * taille });
    }
    // une branche morte, nue, sur certains arbres
    if (r(9) > 0.55) {
      const az = cap + 2.2 + r(10) * 2, dep = pt(0.62);
      tronc.trait(dep, [dep[0] + Math.cos(az) * 1.9 * taille, dep[1] + 1.0 * taille, dep[2] + Math.sin(az) * 1.9 * taille], r0 * 0.3, r0 * 0.12, M.boisMort);
    }
    // touffes : galettes ajourées (jamais une boule pleine), dessus en pousses claires, franges qui pendent
    const g = feuil.g, c = cF;
    touffes.forEach((t, n) => {
      const nx = Math.ceil(t.rx / c), ny = Math.ceil(t.ry / c);
      const a0 = feuil.i(t.p[0]), b0 = feuil.j(t.p[1]), d0 = feuil.i(t.p[2]);
      for (let d = -nx; d <= nx; d++)
        for (let a = -nx; a <= nx; a++) {
          let basCol = 99;
          for (let b = ny; b >= -ny; b--) {
            const q = Math.hypot((a * c) / t.rx, (d * c) / t.rx) ** 2 + ((b * c) / t.ry) ** 2;
            if (q > 1) continue;
            const hh = hash2(a0 + a + b * 13, d0 + d - b * 7, 941 + n);
            if (hh > (q < 0.3 ? 0.8 : q < 0.7 ? 0.5 : 0.3)) continue;
            g.set(a0 + a, b0 + b, d0 + d, b > 0 && hash2(a0 + a, d0 + d + b, 942) > 0.5 ? M.feuilleClair : M.feuille);
            basCol = b;
          }
          // feuilles pendantes sous la touffe
          if (basCol < 99 && hash2(a0 + a, d0 + d, 943 + n) > 0.6) {
            const L = 1 + Math.floor(hash2(a0 + a, d0 + d, 944) * 3);
            for (let s = 1; s <= L; s++) g.set(a0 + a, b0 + basCol - s, d0 + d, M.feuille);
          }
        }
    });
    return fusionner([
      { geo: tronc.geometrie(4, teinteTronc, graine), at: [0, 0, 0] },
      { geo: feuil.geometrie(detail === 'pres' ? 4 : 8, teinteFeuille, graine), at: [0, 0, 0] },
    ]);
  });
}

const teinteFougere: Teinte = (x, y, z, id, face) => (id === M.troncFougere ? 0.9 + 0.2 * hash2(x, y + z, 951) : (face === 0 ? 1.12 : face === 1 ? 0.6 : 0.86) * (0.9 + 0.2 * hash2(x, z, 952)));

/**
 * Fougère : `stipe` > 0 = fougère arborescente (tronc brun fibreux de cette hauteur, couronne de frondes arquées) ;
 * `stipe` = 0 = touffe de fougère au sol. `envergure` = longueur d'une fronde.
 */
export function fougere(graine: number, stipe = 0, envergure = 1): THREE.BufferGeometry {
  return memo(`foug:${graine}:${stipe}:${envergure}`, () => {
    const r = (k: number) => hash2(graine * 13 + k, graine * 7 - k, 955);
    const c = stipe > 0 ? 0.125 : 0.0625 * 1.6;
    const s = new Sculpteur(c, envergure * 2.4 + 0.6, stipe + envergure * 0.9 + 0.6);
    if (stipe > 0) s.trait([0, 0, 0], [0, stipe, 0], 0.15, 0.11, M.troncFougere);
    const nb = stipe > 0 ? 9 : 6;
    for (let k = 0; k < nb; k++) {
      const az = (k / nb) * Math.PI * 2 + r(k) * 0.5;
      const L = envergure * (0.75 + r(20 + k) * 0.35);
      const leve = stipe > 0 ? 0.42 + r(40 + k) * 0.3 : 0.55 + r(40 + k) * 0.25;
      const n = Math.ceil(L / (c * 0.5));
      for (let i = 0; i <= n; i++) {
        const t = i / n;
        const d = t * L * 0.95, y = stipe + L * (leve * Math.sin(t * 2.0) - 0.42 * t * t) + c * 0.5;
        const w = L * 0.17 * Math.pow(Math.sin(Math.min(1, t * 1.08 + 0.05) * Math.PI), 0.7);
        const nw = Math.max(0, Math.round(w / c));
        for (let q = -nw; q <= nw; q++) {
          // pennes : une cellule sur deux manque au bord (fronde dentelée)
          if (Math.abs(q) === nw && nw > 0 && i % 2 === 0) continue;
          s.pose(Math.cos(az) * d - Math.sin(az) * q * c, Math.max(c * 0.5, y), Math.sin(az) * d + Math.cos(az) * q * c, M.fougere);
        }
      }
    }
    return s.geometrie(4, teinteFougere, graine);
  });
}

const teinteMimosa: Teinte = (x, y, z, id, face) => (id === M.mimosa ? 1.05 : (face === 0 ? 1.08 : face === 1 ? 0.62 : 0.88) * (0.9 + 0.18 * hash2(x + y, z, 961)));

/** Mimosa (acacia en fleur) : arbuste arrondi vert olive, piqué de pompons jaunes. `taille` = hauteur approximative. */
export function mimosa(graine: number, taille = 2): THREE.BufferGeometry {
  return memo(`mimosa:${graine}:${taille}`, () => {
    const r = (k: number) => hash2(graine * 11 + k, graine * 5 - k, 965);
    const c = 0.125;
    const s = new Sculpteur(c, taille * 1.7 + 0.5, taille * 1.25 + 0.4);
    const boules: V3[] = [];
    for (let k = 0; k < 3; k++) {
      const az = (k / 3) * Math.PI * 2 + r(k) * 2, d = taille * (0.18 + r(10 + k) * 0.22);
      const fin: V3 = [Math.cos(az) * d, taille * (0.6 + r(20 + k) * 0.3), Math.sin(az) * d];
      s.trait([Math.cos(az) * 0.08, 0, Math.sin(az) * 0.08], fin, 0.07, 0.05, M.ecorceBas);
      boules.push(fin);
    }
    boules.forEach((b, n) => {
      const R = taille * (0.36 + r(30 + n) * 0.12);
      s.boule(b[0], b[1], b[2], R, (dx, dy, dz) => {
        const q = Math.hypot(dx, dy * 1.25, dz) / R;
        const hh = hash2(Math.round(dx / c) * 7 + Math.round(dy / c) * 31 + n, Math.round(dz / c) * 13, 966);
        if (hh > (q < 0.5 ? 0.9 : 0.6)) return 0;
        return q > 0.62 && hh < 0.24 ? M.mimosa : M.acacia;
      });
    });
    return s.geometrie(4, teinteMimosa, graine);
  });
}

const teinteBoisMort: Teinte = (x, y, z) => 0.85 + 0.25 * vnoise(x / 6, z / 6 + y, 971);

/** Tronc mort couché le long de X (longueur L, diamètre d), creux à un bout, avec un moignon de branche. */
export function troncCouche(graine: number, L = 3.2, d = 0.45): THREE.BufferGeometry {
  return memo(`couche:${graine}:${L}:${d}`, () => {
    const c = 0.0625 * 1.6;
    const s = new Sculpteur(c, L + 0.8, d + 0.9);
    const rr = d / 2;
    s.trait([-L / 2, rr * 0.92, 0], [L / 2, rr * 0.8, 0.12], rr, rr * 0.82, M.boisMort);
    const xm = (hash2(graine, 1, 972) - 0.5) * L * 0.5;
    s.trait([xm, rr, 0], [xm + 0.25, rr + 0.5, -0.3], rr * 0.4, rr * 0.25, M.boisMort);
    // bout creux
    s.trait([-L / 2 - 0.05, rr * 0.92, 0], [-L / 2 + 0.3, rr * 0.92, 0], rr * 0.55, rr * 0.5, M.vide);
    return s.geometrie(4, teinteBoisMort, graine);
  });
}
