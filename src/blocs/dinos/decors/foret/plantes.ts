import * as THREE from 'three';
import { Grid } from '../../../kit/voxel';
import { hash2, vnoise } from '../../../kit/noise';
import type { V3 } from '../../../kit/camera';
import { fusionner, mailler, Teinte } from './mailleur';
import { M } from './textures';

// Végétation du Crétacé, sculptée en petites cellules puis maillée UNE fois par modèle (mémorisée) : cycas, araucaria,
// conifère (podocarpe), fougère arborescente, fougère basse, tronc couché moussu ; et des pavés colorés (prêles,
// coussins de mousse, silhouettes lointaines). Pied de chaque modèle en (0, 0, 0). Méthode reprise du bush (vidéo 4).

/** Sculpteur : dessine en MÈTRES dans une grille de cellules `c` ; (0, 0, 0) = milieu du plancher. `decal` décale
 *  l'origine (deux grilles superposées d'un même arbre ne partagent jamais un plan de face). */
class Sculpteur {
  readonly g: Grid;
  constructor(readonly c: number, largeur: number, hauteur: number, readonly decal = 0) {
    const n = Math.ceil(largeur / c);
    this.g = new Grid(n, Math.ceil(hauteur / c) + 1, n);
  }
  i(x: number) { return Math.floor((x - this.decal) / this.c + this.g.sx / 2); }
  j(y: number) { return Math.floor((y - this.decal) / this.c); }
  pose(x: number, y: number, z: number, id: number, ecrase = true) {
    const a = this.i(x), b = this.j(y), d = this.i(z);
    if (!ecrase && this.g.get(a, b, d) !== 0) return;
    this.g.set(a, b, d, id);
  }
  boule(x: number, y: number, z: number, r: number, id: number | ((dx: number, dy: number, dz: number) => number), ecrase = true) {
    const c = this.c, n = Math.ceil(r / c);
    const a0 = this.i(x), b0 = this.j(y), d0 = this.i(z);
    for (let b = -n; b <= n; b++)
      for (let d = -n; d <= n; d++)
        for (let a = -n; a <= n; a++) {
          const px = (a0 + a + 0.5 - this.g.sx / 2) * c + this.decal - x, py = (b0 + b + 0.5) * c + this.decal - y, pz = (d0 + d + 0.5 - this.g.sx / 2) * c + this.decal - z;
          if (px * px + py * py + pz * pz > r * r && (a || b || d)) continue;
          if (!ecrase && this.g.get(a0 + a, b0 + b, d0 + d) !== 0) continue;
          const v = typeof id === 'number' ? id : id(px, py, pz);
          if (v) this.g.set(a0 + a, b0 + b, d0 + d, v);
        }
  }
  trait(a: V3, b: V3, ra: number, rb: number, id: number, ecrase = true) {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    const n = Math.max(1, Math.ceil(L / (this.c * 0.5)));
    for (let k = 0; k <= n; k++) {
      const t = k / n;
      this.boule(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t, ra + (rb - ra) * t, id, ecrase);
    }
  }
  /** coordonnées en mètres du centre d'une cellule */
  m(a: number, b: number, d: number): V3 {
    return [(a + 0.5 - this.g.sx / 2) * this.c + this.decal, (b + 0.5) * this.c + this.decal, (d + 0.5 - this.g.sx / 2) * this.c + this.decal];
  }
  geometrie(texels: 1 | 2 | 4 | 8 | 16, teinte?: Teinte, souple?: (p: V3, id: number) => number, graine = 0): THREE.BufferGeometry {
    return mailler(this.g, {
      cellule: this.c,
      texels,
      origine: [(-this.g.sx / 2) * this.c + this.decal, this.decal, (-this.g.sz / 2) * this.c + this.decal],
      teinte,
      souple: souple ? (a, b, d, id) => souple(this.m(a, b, d), id) : undefined,
      graine,
    });
  }
}

const cache = new Map<string, THREE.BufferGeometry>();
const memo = (cle: string, f: () => THREE.BufferGeometry): THREE.BufferGeometry => {
  let g = cache.get(cle);
  if (!g) cache.set(cle, (g = f()));
  return g;
};

const teinteFeuilles: Teinte = (x, y, z, _id, face) => {
  const l = (face === 0 ? 1.1 : face === 1 ? 0.62 : 0.88) * (0.9 + 0.18 * hash2(x * 3 + y * 7, z * 5 - y, 931));
  const k = vnoise(x / 6 + y / 8, z / 6, 932) - 0.5;
  return [l * (1 + k * 0.12), l * (1 + k * 0.06), l * (1 - k * 0.12)];
};
const teinteBois: Teinte = (x, y, z) => 0.9 + 0.16 * vnoise(x / 3 + z / 4, y / 9, 934);

// ——— CYCAS ———
/** Cycas trapu : tronc écailleux en barillet, couronne de palmes rigides en rosette, cône laineux au centre (les graines
 *  sont à part : `grainesCycas`). `taille` = hauteur totale (≈ 1,8 pour le cycas vedette). */
export function cycas(graine: number, taille = 1.8): THREE.BufferGeometry {
  return memo(`cycas:${graine}:${taille}`, () => {
    const T = taille / 1.8;
    const r = (k: number) => hash2(graine * 17 + k, graine * 3 - k, 1001);
    const c = (taille >= 1.7 ? 0.035 : 0.05) * T;
    const s = new Sculpteur(c, 3.3 * T, taille + 0.3);
    const ht = 0.62 * T, rt = 0.2 * T;
    // tronc en barillet, un peu penché
    for (let k = 0; k <= 12; k++) {
      const t = k / 12;
      s.boule(0.03 * T * t, ht * t, 0.02 * T * t, rt * (1.08 - 0.25 * t + 0.12 * Math.sin(t * Math.PI)), M.cycasTronc);
    }
    // cône laineux au cœur
    s.boule(0, ht + 0.12 * T, 0, 0.17 * T, (dx, dy) => (dy < -0.12 * T ? 0 : M.cone));
    s.boule(0, ht + 0.24 * T, 0, 0.11 * T, M.cone);
    // palmes : deux couronnes (intérieure dressée, extérieure étalée), rigides, folioles en peigne en V
    const N = 18;
    for (let k = 0; k < N; k++) {
      const ext = k % 2 === 0;
      const az = (k / N) * Math.PI * 2 + (r(k) - 0.5) * 0.25;
      const el = ext ? 0.38 + r(30 + k) * 0.2 : 0.72 + r(30 + k) * 0.16;
      const L = (ext ? 1.2 : 1.0) * T * (0.88 + r(60 + k) * 0.2);
      const n = Math.ceil(L / (c * 0.5));
      const ca = Math.cos(az), sa = Math.sin(az);
      for (let i = 0; i <= n; i++) {
        const t = i / n;
        const d = 0.17 * T + t * L * Math.cos(el);
        const y = ht + 0.05 * T + L * (Math.sin(el) * t - 0.42 * t * t * (ext ? 1 : 0.6));
        const cx = ca * d, cz = sa * d;
        s.pose(cx, y, cz, M.palme);
        if (t < 0.1) continue;
        const w = 0.22 * T * Math.pow(1 - t, 0.6) * Math.min(1, (t - 0.1) * 5);
        const nw = Math.round(w / c);
        if (i % 3 === 2) continue; // peigne : un rang sur trois manque
        for (let q = 1; q <= nw; q++) {
          const lev = q * c * 0.45;
          s.pose(cx - sa * q * c, y + lev, cz + ca * q * c, M.palme);
          s.pose(cx + sa * q * c, y + lev, cz - ca * q * c, M.palme);
        }
      }
    }
    return s.geometrie(8, (x, y, z, id, face) => (id === M.palme ? teinteFeuilles(x, y, z, id, face) : teinteBois(x, y, z, id, face)), (p, id) => (id === M.palme ? Math.max(0, Math.hypot(p[0], p[2]) - 0.2 * T) * 0.55 : 0), graine);
  });
}

/** Les graines orange du cycas : 14 grosses graines en deux rangs autour du cône (pavés), centre du cône en (0, yCone, 0). */
export function grainesCycas(taille = 1.8): { cubes: Cube[]; centre: V3 } {
  const T = taille / 1.8;
  const ht = 0.62 * T;
  const centre: V3 = [0, ht + 0.16 * T, 0];
  const cubes: Cube[] = [];
  for (let k = 0; k < 14; k++) {
    const rang = k < 8 ? 0 : 1;
    const az = (k / (rang ? 6 : 8)) * Math.PI * 2 + rang * 0.4;
    const R = (rang ? 0.11 : 0.17) * T, y = ht + (rang ? 0.24 : 0.11) * T;
    const col = ['#c85a12', '#d6641a', '#bc5010', '#de6c1c'][k % 4];
    cubes.push({ c: [Math.cos(az) * R, y, Math.sin(az) * R], s: [0.095 * T, 0.12 * T, 0.095 * T], col, haut: '#e2701e' });
  }
  return { cubes, centre };
}

// ——— ARAUCARIA ———
export type OptionsAraucaria = {
  detail?: 'vedette' | 'pres' | 'loin';
  /** deux grosses branches horizontales à y = `fourche.y`, vers le cap `fourche.cap` (radians, 0 = +Z) : l'appui de la plateforme */
  fourche?: { y: number; cap: number };
};

/** Araucaria géant : tronc droit nu jusqu'à mi-hauteur, branches en étages (verticilles de 5) qui se relèvent au bout,
 *  rameaux en cordes vert sombre, cime en dôme. `H` = hauteur (≈ 25 m pour le vedette). */
export function araucaria(graine: number, H = 25, o: OptionsAraucaria = {}): THREE.BufferGeometry {
  const detail = o.detail ?? 'pres';
  return memo(`arau:${graine}:${H}:${detail}:${o.fourche ? `${o.fourche.y}/${o.fourche.cap.toFixed(3)}` : ''}`, () => {
    const r = (k: number) => hash2(graine * 29 + k, graine * 13 - k * 5, 1101);
    const cB = detail === 'vedette' ? 0.1 : detail === 'pres' ? 0.2 : 0.35, cF = detail === 'vedette' ? 0.2 : detail === 'pres' ? 0.32 : 0.55;
    const larg = H * 0.52 + 2;
    const bois = new Sculpteur(cB, larg, H + 1);
    const feuil = new Sculpteur(cF, larg + 2, H + 2.5, 0.017);
    const r0 = 0.22 + H * 0.013;
    bois.trait([0, -0.2, 0], [0, H, 0], r0, r0 * 0.35, M.ecorceArau);
    bois.boule(0, 0.15, 0, r0 * 1.35, M.ecorceArau); // empattement
    const y0 = H * (0.42 + r(1) * 0.08), pas = detail === 'loin' ? 1.6 : 1.25;
    const nbEt = Math.floor((H - 0.6 - y0) / pas) + 1;
    for (let e = 0; e < nbEt; e++) {
      const yv = y0 + e * pas;
      const t = e / Math.max(1, nbEt - 1);
      const prof = Math.max(0.12, Math.pow(Math.sin(Math.PI * (0.22 + 0.78 * t)), 0.75) * (1.05 - 0.3 * t));
      const nb = 5;
      for (let j = 0; j < nb; j++) {
        if (r(10 + e * 7 + j) < 0.12) continue; // une branche manque ici et là
        const az = e * 2.4 + (j / nb) * Math.PI * 2 + (r(200 + e * 7 + j) - 0.5) * 0.5;
        const L = H * 0.2 * prof * (0.85 + r(400 + e * 7 + j) * 0.3);
        const ca = Math.cos(az), sa = Math.sin(az);
        const p = (u: number): V3 => [sa * u * L, yv - 0.14 * L * Math.sin(u * 2.2) + 0.12 * L * u * u * u, ca * u * L];
        bois.trait(p(0), p(0.55), Math.max(cB * 0.6, r0 * 0.28 * (1 - t * 0.5)), cB * 0.55, M.ecorceArau);
        // rameaux en cordes le long de la moitié externe, bouquet relevé au bout
        const nf = Math.ceil(L / (cF * 0.6));
        for (let i = 0; i <= nf; i++) {
          const u = 0.3 + 0.7 * (i / nf);
          const q = p(u);
          const ep = (0.32 + 0.22 * u) * (detail === 'loin' ? 1.2 : 1);
          feuil.boule(q[0], q[1], q[2], ep, (dx, dy, dz) => (hash2(Math.round((q[0] + dx) / cF) * 3 + Math.round((q[1] + dy) / cF) * 17, Math.round((q[2] + dz) / cF) * 7, 1102 + e) > 0.82 ? 0 : dy > ep * 0.35 ? M.aiguillesClair : M.aiguilles), false);
          // cordes pendantes
          if (i % 3 === 1 && r(600 + e * 31 + j * 5 + i) > 0.35) {
            const Lp = 0.5 + r(700 + e * 31 + j * 5 + i) * 1.1;
            for (let s2 = 0; s2 < Lp; s2 += cF) feuil.pose(q[0], q[1] - ep - s2, q[2], M.aiguilles, false);
          }
        }
        const b = p(1);
        feuil.boule(b[0], b[1] + 0.25, b[2], 0.5 + 0.2 * (1 - t), M.aiguillesClair, false);
      }
    }
    // cime
    feuil.boule(0, H - 0.2, 0, 0.9, M.aiguillesClair, false);
    feuil.boule(0, H - 1.1, 0, 1.3, M.aiguilles, false);
    // chicots de branches mortes sur le fût nu
    for (let k = 0; k < 4; k++) {
      const az = r(800 + k) * Math.PI * 2, yy = 2.5 + r(810 + k) * (y0 - 3.5);
      bois.trait([0, yy, 0], [Math.sin(az) * (r0 + 0.5), yy + 0.15, Math.cos(az) * (r0 + 0.5)], 0.09, 0.05, M.ecorceArau);
    }
    if (o.fourche) {
      const { y, cap } = o.fourche;
      for (const dA of [-0.5, 0.5]) {
        const az = cap + dA;
        const a: V3 = [0, y, 0], b: V3 = [Math.sin(az) * 3.3, y + 0.12, Math.cos(az) * 3.3];
        bois.trait(a, b, 0.17, 0.08, M.ecorceArau);
      }
    }
    return fusionner([
      { geo: bois.geometrie(detail === 'loin' ? 8 : 4, teinteBois, undefined, graine), at: [0, 0, 0] },
      { geo: feuil.geometrie(detail === 'loin' ? 8 : 4, teinteFeuilles, (p) => Math.min(1.4, Math.hypot(p[0], p[2]) * 0.16 + (p[1] > H - 3 ? 0.3 : 0)), graine), at: [0, 0, 0] },
    ]);
  });
}

// ——— CONIFÈRE ———
/** Conifère du Crétacé (podocarpe / cyprès chauve) : cône étroit en jupes ébouriffées, vert bleuté, tronc roux. */
export function conifere(graine: number, H = 16, detail: 'pres' | 'loin' = 'pres'): THREE.BufferGeometry {
  return memo(`conif:${graine}:${H}:${detail}`, () => {
    const r = (k: number) => hash2(graine * 23 + k, graine * 11 - k, 1201);
    const cB = detail === 'pres' ? 0.2 : 0.3, cF = detail === 'pres' ? 0.3 : 0.5;
    const R0 = H * 0.2 + 0.5;
    const bois = new Sculpteur(cB, 2, H + 1);
    const feuil = new Sculpteur(cF, R0 * 2 + 2, H + 2, 0.019);
    bois.trait([0, -0.2, 0], [0, H * 0.9, 0], 0.18 + H * 0.01, 0.08, M.ecorceArau);
    const yb = H * (0.22 + r(1) * 0.12);
    for (let y = yb; y < H; y += cF * 2.2) {
      const t = (y - yb) / (H - yb);
      const R = R0 * Math.pow(1 - t, 0.85) * (0.85 + 0.3 * r(Math.floor(y * 3))) + 0.35;
      const nR = Math.ceil(R / cF);
      for (let a = -nR; a <= nR; a++)
        for (let d = -nR; d <= nR; d++) {
          const q = Math.hypot(a, d) * cF / R;
          if (q > 1) continue;
          const hh = hash2(a * 7 + Math.floor(y * 10), d * 13, 1202 + graine);
          if (hh > (q < 0.6 ? 0.92 : 0.6)) continue;
          const yy = y - q * q * 0.6; // jupes qui retombent
          feuil.pose(a * cF, yy, d * cF, M.conifere, false);
          if (q < 0.7) feuil.pose(a * cF, yy + cF, d * cF, M.conifere, false);
        }
    }
    feuil.boule(0, H, 0, 0.45, M.conifere, false);
    return fusionner([
      { geo: bois.geometrie(4, teinteBois, undefined, graine), at: [0, 0, 0] },
      { geo: feuil.geometrie(detail === 'pres' ? 4 : 8, teinteFeuilles, (p) => Math.hypot(p[0], p[2]) * 0.18, graine), at: [0, 0, 0] },
    ]);
  });
}

// ——— FOUGÈRES ———
const teinteFougere: Teinte = (x, y, z, id, face) => {
  if (id === M.troncFougere) return 0.88 + 0.22 * hash2(x, y + z, 951);
  const l = (face === 0 ? 1.12 : face === 1 ? 0.6 : 0.86) * (0.9 + 0.18 * hash2(x, z, 952));
  return id === M.fougereMorte ? l * 0.95 : l;
};

/**
 * Fougère arborescente (`stipe` > 0 : tronc fibreux de cette hauteur, couronne de grandes frondes arquées, crosses au
 * cœur, jupe de frondes mortes qui pendent) ou fougère basse (`stipe` = 0). `envergure` = longueur d'une fronde.
 * Algorithme de la fougère du bush (vidéo 4), repris avec la souplesse au vent et les crosses.
 */
export function fougereArbo(graine: number, stipe = 4, envergure = 2.6): THREE.BufferGeometry {
  return memo(`fougA:${graine}:${stipe}:${envergure}`, () => {
    const r = (k: number) => hash2(graine * 13 + k, graine * 7 - k, 955);
    const c = stipe > 0 ? 0.09 : 0.055;
    const s = new Sculpteur(c, envergure * 2.3 + 0.8, stipe + envergure * 0.9 + 0.6);
    if (stipe > 0) {
      const pench = (r(90) - 0.5) * 0.5;
      s.trait([0, -0.1, 0], [pench, stipe, pench * 0.5], 0.17, 0.12, M.troncFougere);
      // jupe de frondes mortes
      for (let k = 0; k < 7; k++) {
        const az = (k / 7) * Math.PI * 2 + r(100 + k);
        const L = envergure * 0.55;
        for (let d = 0; d < L; d += c * 0.6) {
          const out = 0.15 + d * 0.28;
          s.pose(pench + Math.cos(az) * out, stipe - 0.05 - d * 0.95, pench * 0.5 + Math.sin(az) * out, M.fougereMorte, false);
          if (d > 0.15 && d < L * 0.8) s.pose(pench + Math.cos(az + 0.25) * out, stipe - 0.05 - d * 0.95, pench * 0.5 + Math.sin(az + 0.25) * out, M.fougereMorte, false);
        }
      }
    }
    const top: V3 = stipe > 0 ? [(r(90) - 0.5) * 0.5, stipe, (r(90) - 0.5) * 0.25] : [0, 0, 0];
    const nb = stipe > 0 ? 11 : 7;
    for (let k = 0; k < nb; k++) {
      const az = (k / nb) * Math.PI * 2 + r(k) * 0.5;
      const L = envergure * (0.78 + r(20 + k) * 0.32);
      const leve = stipe > 0 ? 0.5 + r(40 + k) * 0.35 : 0.65 + r(40 + k) * 0.3;
      const n = Math.ceil(L / (c * 0.5));
      for (let i = 0; i <= n; i++) {
        const t = i / n;
        const d = t * L * 0.95, y = top[1] + L * (leve * Math.sin(t * 2.0) - 0.5 * t * t) + c * 0.5;
        const w = L * 0.16 * Math.pow(Math.sin(Math.min(1, t * 1.08 + 0.05) * Math.PI), 0.7);
        const nw = Math.max(0, Math.round(w / c));
        for (let q = -nw; q <= nw; q++) {
          if (Math.abs(q) === nw && nw > 0 && i % 2 === 0) continue;
          if (q !== 0 && Math.abs(q) % 3 === 0 && i % 4 < 2) continue; // pennes séparées
          s.pose(top[0] + Math.cos(az) * d - Math.sin(az) * q * c, Math.max(c * 0.5, y - Math.abs(q) * c * 0.25), top[2] + Math.sin(az) * d + Math.cos(az) * q * c, M.fougere);
        }
      }
    }
    // crosses (jeunes frondes enroulées) au cœur
    if (stipe > 0)
      for (let k = 0; k < 3; k++) {
        const az = r(300 + k) * Math.PI * 2;
        const base: V3 = [top[0] + Math.cos(az) * 0.12, top[1], top[2] + Math.sin(az) * 0.12];
        for (let a = 0; a < 5.5; a += 0.35) {
          const rr = 0.16 * (1 - a / 7);
          s.pose(base[0] + Math.cos(az) * (rr * Math.sin(a)), base[1] + 0.2 + rr * (1 - Math.cos(a)) + (a < 1 ? a * 0.15 : 0.15), base[2] + Math.sin(az) * (rr * Math.sin(a)), M.fougere);
        }
      }
    return s.geometrie(stipe > 0 ? 8 : 16, teinteFougere, (p, id) => (id === M.fougere ? Math.max(0, Math.hypot(p[0] - top[0], p[2] - top[2]) - 0.2) * (stipe > 0 ? 0.55 : 0.4) : id === M.fougereMorte ? 0.12 : 0), graine);
  });
}

/** Tronc couché moussu le long de X (longueur L, diamètre d), un moignon de branche. */
export function troncMoussu(graine: number, L = 4, d = 0.6): THREE.BufferGeometry {
  return memo(`log:${graine}:${L}:${d}`, () => {
    const c = 0.08;
    const s = new Sculpteur(c, L + 1, d + 1);
    const rr = d / 2;
    s.trait([-L / 2, rr * 0.85, 0], [L / 2, rr * 0.75, 0.15], rr, rr * 0.8, M.boisMort);
    const xm = (hash2(graine, 1, 972) - 0.5) * L * 0.5;
    s.trait([xm, rr, 0], [xm + 0.3, rr + 0.55, -0.35], rr * 0.4, rr * 0.25, M.boisMort);
    return s.geometrie(8, (x, y, z) => 0.85 + 0.25 * vnoise(x / 6, z / 6 + y, 971), undefined, graine);
  });
}

// ——— Pavés colorés (prêles, mousses, cailloux, silhouettes lointaines) ———
export type Cube = { c: V3; s: V3 | number; col: string; haut?: string; souple?: number };

const tmp = new THREE.Color();
const FACES_CUBE: { n: V3; q: V3[] }[] = [
  { n: [0, 1, 0], q: [[-1, 1, -1], [-1, 1, 1], [1, 1, 1], [1, 1, -1]] },
  { n: [0, -1, 0], q: [[-1, -1, -1], [1, -1, -1], [1, -1, 1], [-1, -1, 1]] },
  { n: [1, 0, 0], q: [[1, -1, 1], [1, -1, -1], [1, 1, -1], [1, 1, 1]] },
  { n: [-1, 0, 0], q: [[-1, -1, -1], [-1, -1, 1], [-1, 1, 1], [-1, 1, -1]] },
  { n: [0, 0, 1], q: [[-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]] },
  { n: [0, 0, -1], q: [[1, -1, -1], [-1, -1, -1], [-1, 1, -1], [1, 1, -1]] },
];

/** Une seule géométrie pour une liste de pavés colorés (couleur par sommet, bas des côtés assombri, `souple` au vent). */
export function geometrieCubes(cubes: Cube[], sansDessous = true): THREE.BufferGeometry {
  const pos: number[] = [], nor: number[] = [], col: number[] = [], sou: number[] = [], idx: number[] = [];
  let nv = 0;
  for (const k of cubes) {
    const s: V3 = typeof k.s === 'number' ? [k.s, k.s, k.s] : k.s;
    for (let fi = 0; fi < 6; fi++) {
      if (sansDessous && fi === 1) continue;
      const f = FACES_CUBE[fi];
      tmp.set(fi === 0 ? (k.haut ?? k.col) : k.col);
      for (const q of f.q) {
        pos.push(k.c[0] + (q[0] * s[0]) / 2, k.c[1] + (q[1] * s[1]) / 2, k.c[2] + (q[2] * s[2]) / 2);
        nor.push(f.n[0], f.n[1], f.n[2]);
        const m = fi === 0 ? 1 : q[1] < 0 ? 0.7 : 0.92;
        col.push(tmp.r * m, tmp.g * m, tmp.b * m);
        sou.push((k.souple ?? 0) * (q[1] > 0 ? 1 : 0.6));
      }
      idx.push(nv, nv + 1, nv + 2, nv, nv + 2, nv + 3);
      nv += 4;
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('souple', new THREE.Float32BufferAttribute(sou, 1));
  g.setIndex(nv > 65535 ? new THREE.Uint32BufferAttribute(idx, 1) : new THREE.Uint16BufferAttribute(idx, 1));
  g.computeBoundingSphere();
  return g;
}

/** Touffe de prêles : tiges vertes segmentées (nœuds sombres), verticilles de rameaux fins, pied en (x, y, z). */
export function preles(out: Cube[], x: number, y: number, z: number, h: number, graine: number) {
  const nb = 5 + Math.floor(hash2(graine, 1, 1301) * 6);
  for (let k = 0; k < nb; k++) {
    const a = hash2(graine, k, 1302) * Math.PI * 2, d = 0.04 + hash2(graine, k, 1303) * 0.16;
    const hh = h * (0.5 + 0.5 * hash2(graine, k, 1304));
    const px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d;
    const seg = 0.13, ep = 0.032;
    for (let s = 0; s < hh; s += seg) {
      const t = s / hh, so = t * t * 0.8;
      const lx = px + Math.cos(a) * t * 0.05, lz = pz + Math.sin(a) * t * 0.05;
      out.push({ c: [lx, y + s + seg * 0.45, lz], s: [ep, seg * 0.86, ep], col: t > 0.85 ? '#7a8a44' : '#5a8a36', souple: so });
      out.push({ c: [lx, y + s + seg * 0.93, lz], s: [ep * 1.25, seg * 0.12, ep * 1.25], col: '#2a3a1c', souple: so });
      // verticille de rameaux fins sur la moitié basse des grandes tiges
      if (hh > 0.6 && t > 0.2 && t < 0.75 && Math.round(s / seg) % 2 === 0)
        for (let q = 0; q < 4; q++) {
          const b = q * 1.57 + t * 3;
          out.push({ c: [lx + Math.cos(b) * 0.06, y + s + seg * 0.8, lz + Math.sin(b) * 0.06], s: [Math.abs(Math.cos(b)) * 0.09 + 0.014, 0.014, Math.abs(Math.sin(b)) * 0.09 + 0.014], col: '#6a9a3e', souple: so });
        }
    }
    out.push({ c: [px + Math.cos(a) * 0.05, y + hh + 0.04, pz + Math.sin(a) * 0.05], s: [ep * 1.3, 0.08, ep * 1.3], col: '#8a7a40', souple: 0.8 });
  }
}
