import * as THREE from 'three';
import type { V3 } from '../../../kit/camera';
import { hash2 } from '../../../kit/noise';
import { pixelTexture } from '../../../kit/textures';
import { texBois } from '../../../mccurdy/objets/ouest/bois';
import { ton } from '../../../mccurdy/decors/foire/commun';
import { boites, matiereBoites } from '../../../tunnel/decors/commun';
import type { Boite } from '../../../tunnel/decors/commun';

// Outils communs de la rue de 1860 (agent « rue », vidéo 8) : peaux des murs (planches, trois briques), collecteur de
// pavés fusionnés par matière, mur percé d'ouvertures. Tout est construit UNE fois (au niveau du module) et mis en cache.

export { ton, boites };
export type { Boite };
export const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const lisse = (t: number) => {
  const u = clamp01(t);
  return u * u * (3 - 2 * u);
};

export type Peau = 'bois' | 'rouge' | 'creme' | 'sombre' | 'uni';

const PAL_BRIQUE = {
  rouge: { briques: ['#9a4632', '#a8523a', '#8c3e2c', '#b05c40', '#93432f', '#7c3828', '#a24a34'], joint: '#c9b9a2' },
  creme: { briques: ['#d8c08a', '#ccb27c', '#e2cc98', '#c4a870', '#d0b884', '#b89c66'], joint: '#efe6d2' },
  sombre: { briques: ['#6a3a2e', '#5e3428', '#764236', '#542e24', '#6e4032', '#83503e'], joint: '#a89c8c' },
};

const textures = new Map<string, THREE.Texture>();
/** Briques 8 × 4 px en quinconce, joints clairs, une teinte par brique ; la texture couvre 2 m sans répétition. */
function texBrique(k: keyof typeof PAL_BRIQUE): THREE.Texture {
  let t = textures.get(k);
  if (!t) {
    const P = PAL_BRIQUE[k];
    t = pixelTexture(64, 64, (x, y) => {
      const rang = Math.floor(y / 4);
      if (y % 4 === 3) return P.joint;
      const dx = rang % 2 ? 4 : 0;
      if ((x + dx) % 8 === 7) return P.joint;
      const col = Math.floor((x + dx) / 8);
      const r = hash2(col, rang, 401);
      const c = P.briques[Math.floor(r * P.briques.length) % P.briques.length];
      return ton(c, 0.95 + 0.1 * hash2(x, y, 402) - (r > 0.95 ? 0.2 : 0));
    });
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(0.25, 0.25);
    t.magFilter = THREE.NearestFilter;
    textures.set(k, t);
  }
  return t;
}

const mats = new Map<string, THREE.Material>();
/** Matière d'une peau de mur (couleur par sommet × texture). */
export function matPeau(p: Peau): THREE.Material {
  let m = mats.get(p);
  if (!m) {
    if (p === 'uni') m = matiereBoites();
    else
      m = new THREE.MeshStandardMaterial({
        map: p === 'bois' ? texBois() : texBrique(p),
        vertexColors: true,
        roughness: p === 'bois' ? 0.86 : 0.93,
        metalness: 0,
        envMapIntensity: 0.25,
      });
    mats.set(p, m);
  }
  return m;
}
/** Vitres sombres (elles reflètent le ciel) ; `chaude` : vitres qui s'allument (émissif réglé par `allume`). */
export function matVitre(chaude: boolean): THREE.MeshStandardMaterial {
  const k = chaude ? 'vitreChaude' : 'vitre';
  let m = mats.get(k) as THREE.MeshStandardMaterial | undefined;
  if (!m) {
    m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.14, metalness: 0.55, envMapIntensity: 1.1 });
    if (chaude) {
      m.emissive = new THREE.Color('#ffb25a');
      m.emissiveIntensity = 0;
    }
    mats.set(k, m);
  }
  return m;
}

export type Enseigne = { texte: string; at: V3; h: number; lacet: number; panneau: string; encre: string };

/**
 * Collecteur de pavés : chaque liste devient UNE géométrie. Repère courant d'une façade : plan z = `zf`, l'avant
 * (la rue) vers +Z si `dir` = 1 (côté nord) ou vers −Z si `dir` = −1 (côté sud) ; les z passés à `b()` sont LOCAUX
 * (positifs devant la façade, négatifs dans l'immeuble).
 */
export class Chantier {
  peaux: Record<Peau, Boite[]> = { bois: [], rouge: [], creme: [], sombre: [], uni: [] };
  vitres: Boite[] = [];
  chaudes: Boite[] = [];
  /** volets ouverts toujours là, volets ouverts qui se ferment quand la rue est malade, volets fermés */
  voletsO: Boite[] = [];
  voletsOS: Boite[] = [];
  voletsC: Boite[] = [];
  enseignes: Enseigne[] = [];
  zf = 0;
  dir: 1 | -1 = 1;
  repere(zf: number, dir: 1 | -1) {
    this.zf = zf;
    this.dir = dir;
  }
  b(l: Boite[], a: V3, b: V3, c: string, lum?: number) {
    const za = this.zf + this.dir * a[2], zb = this.zf + this.dir * b[2];
    l.push({ a: [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.min(za, zb)], b: [Math.max(a[0], b[0]), Math.max(a[1], b[1]), Math.max(za, zb)], c, lum });
  }
  /** point local → monde */
  p(x: number, y: number, zl: number): V3 {
    return [x, y, this.zf + this.dir * zl];
  }
}

export type Ouv = { xa: number; xb: number; ya: number; yb: number };

/** Mur de x0 à x1, de y0 à y1, épaisseur locale za…zb, percé des ouvertures `ouv` (découpe en bandes). */
export function murPerce(ch: Chantier, l: Boite[], x0: number, x1: number, y0: number, y1: number, ouv: Ouv[], za: number, zb: number, c: string, jit: number, graine: number) {
  const ys = new Set<number>([y0, y1]);
  for (const o of ouv) {
    if (o.ya > y0 && o.ya < y1) ys.add(o.ya);
    if (o.yb > y0 && o.yb < y1) ys.add(o.yb);
  }
  const Y = [...ys].sort((p, q) => p - q);
  let n = 0;
  for (let k = 0; k < Y.length - 1; k++) {
    const ya = Y[k], yb = Y[k + 1], ym = (ya + yb) / 2;
    const trous = ouv.filter((o) => o.ya < ym && o.yb > ym).map((o) => [o.xa, o.xb] as [number, number]).sort((p, q) => p[0] - q[0]);
    let xa = x0;
    const pousse = (a: number, b: number) => ch.b(l, [a, ya, za], [b, yb, zb], ton(c, 1 + jit * (hash2(graine, n++, 437) - 0.5)));
    for (const [ta, tb] of trous) {
      if (ta > xa + 1e-3) pousse(xa, ta);
      xa = Math.max(xa, tb);
    }
    if (x1 > xa + 1e-3) pousse(xa, x1);
  }
}

/** Pavé orienté entre deux points (corde, barre, trace) : position, quaternion et échelle pour un cube unité. */
export function entre(a: V3, b: V3, ep: number): { position: V3; quaternion: THREE.Quaternion; scale: V3 } {
  const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  const L = d.length() || 1e-6;
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
  return { position: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], quaternion: q, scale: [ep, L, ep] };
}
