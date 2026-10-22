import * as THREE from 'three';
import { R_BUTTE } from './commun';

// Géométries de la plaine, construites UNE fois (mises en cache au niveau du module).

// ——— Butte en colonnes dont la hauteur est calculée dans le shader (méthode de poissonglobe/decors/fond/sable.ts) ———
// Chaque sommet porte : aCol (centre de SA colonne), aMur (1 = mur, centre de la colonne voisine), aHaut (1 = prend la
// hauteur de sa colonne, 0 = celle de la voisine). Les murs suivent quand les hauteurs changent (croissance, écorché) ;
// un mur à l'envers est éliminé (face arrière). Une frontière de colonne passe par x = 0 et z = 0 (plans de coupe).

const cacheButte = new Map<number, THREE.BufferGeometry>();

export function geometrieButte(c: number): THREE.BufferGeometry {
  const deja = cacheButte.get(c);
  if (deja) return deja;
  const n = Math.ceil((R_BUTTE * 1.12) / c);
  const pos: number[] = [], nor: number[] = [], col: number[] = [], mur: number[] = [], haut: number[] = [], idx: number[] = [];
  let nv = 0;
  const dedans = (i: number, j: number) => Math.hypot((i + 0.5) * c, (j + 0.5) * c) < R_BUTTE * 1.12;
  const v = (x: number, z: number, nx: number, ny: number, nz: number, cx: number, cz: number, m: number, mx: number, mz: number, h: number) => {
    pos.push(x, 0, z);
    nor.push(nx, ny, nz);
    col.push(cx, cz);
    mur.push(m, mx, mz);
    haut.push(h);
  };
  for (let j = -n; j < n; j++)
    for (let i = -n; i < n; i++) {
      if (!dedans(i, j)) continue;
      const x = i * c, z = j * c, cx = x + c / 2, cz = z + c / 2;
      v(x, z, 0, 1, 0, cx, cz, 0, cx, cz, 1);
      v(x, z + c, 0, 1, 0, cx, cz, 0, cx, cz, 1);
      v(x + c, z + c, 0, 1, 0, cx, cz, 0, cx, cz, 1);
      v(x + c, z, 0, 1, 0, cx, cz, 0, cx, cz, 1);
      idx.push(nv, nv + 1, nv + 2, nv, nv + 2, nv + 3);
      nv += 4;
      const murs: [number, number, number, number, number, number, number, number, number][] = [
        [1, 0, x + c, z + c, 0, -c, 1, 0, 0],
        [-1, 0, x, z, 0, c, -1, 0, 0],
        [0, 1, x, z + c, c, 0, 0, 0, 1],
        [0, -1, x + c, z, -c, 0, 0, 0, -1],
      ];
      for (const [di, dj, px, pz, ux, uz, nx, ny, nz] of murs) {
        const vx = cx + di * c, vz = cz + dj * c;
        v(px, pz, nx, ny, nz, cx, cz, 1, vx, vz, 0);
        v(px + ux, pz + uz, nx, ny, nz, cx, cz, 1, vx, vz, 0);
        v(px + ux, pz + uz, nx, ny, nz, cx, cz, 1, vx, vz, 1);
        v(px, pz, nx, ny, nz, cx, cz, 1, vx, vz, 1);
        idx.push(nv, nv + 1, nv + 2, nv, nv + 2, nv + 3);
        nv += 4;
      }
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('aCol', new THREE.Float32BufferAttribute(col, 2));
  g.setAttribute('aMur', new THREE.Float32BufferAttribute(mur, 3));
  g.setAttribute('aHaut', new THREE.Float32BufferAttribute(haut, 1));
  g.setIndex(new THREE.Uint32BufferAttribute(idx, 1));
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1.2, 0), R_BUTTE * 1.3);
  g.boundingBox = new THREE.Box3(new THREE.Vector3(-R_BUTTE * 1.2, -0.1, -R_BUTTE * 1.2), new THREE.Vector3(R_BUTTE * 1.2, 3, R_BUTTE * 1.2));
  cacheButte.set(c, g);
  return g;
}

// ——— Mailleur de cellules colorées (arbustes, cactus, touffes) ———

type Cell = { x: number; y: number; z: number; c: [number, number, number] };
type Boite = { p: [number, number, number]; s: [number, number, number]; c: [number, number, number] };

const hex = (h: string): [number, number, number] => {
  const c = new THREE.Color(h);
  return [c.r, c.g, c.b];
};

/** Fusionne des cellules d'une grille (taille t, faces internes retirées) et des boîtes libres en une géométrie à couleurs de sommets. */
export function mailler(cells: Map<string, Cell>, t: number, boites: Boite[] = []): THREE.BufferGeometry {
  const pos: number[] = [], nor: number[] = [], colr: number[] = [], idx: number[] = [];
  let nv = 0;
  const face = (o: [number, number, number], a: [number, number, number], b: [number, number, number], n: [number, number, number], c: [number, number, number], k: number) => {
    const s = (0.82 + 0.18 * Math.max(0, n[1])) * k;
    const pts = [o, [o[0] + a[0], o[1] + a[1], o[2] + a[2]], [o[0] + a[0] + b[0], o[1] + a[1] + b[1], o[2] + a[2] + b[2]], [o[0] + b[0], o[1] + b[1], o[2] + b[2]]];
    for (const p of pts) {
      pos.push(p[0], p[1], p[2]);
      nor.push(n[0], n[1], n[2]);
      colr.push(c[0] * s, c[1] * s, c[2] * s);
    }
    idx.push(nv, nv + 1, nv + 2, nv, nv + 2, nv + 3);
    nv += 4;
  };
  const cube = (x0: number, y0: number, z0: number, sx: number, sy: number, sz: number, c: [number, number, number], voisin?: (dx: number, dy: number, dz: number) => boolean) => {
    const libre = (dx: number, dy: number, dz: number) => !voisin || !voisin(dx, dy, dz);
    if (libre(0, 1, 0)) face([x0, y0 + sy, z0], [0, 0, sz], [sx, 0, 0], [0, 1, 0], c, 1);
    if (libre(0, -1, 0)) face([x0, y0, z0], [sx, 0, 0], [0, 0, sz], [0, -1, 0], c, 0.7);
    if (libre(1, 0, 0)) face([x0 + sx, y0, z0], [0, sy, 0], [0, 0, sz], [1, 0, 0], c, 0.92);
    if (libre(-1, 0, 0)) face([x0, y0, z0], [0, 0, sz], [0, sy, 0], [-1, 0, 0], c, 0.92);
    if (libre(0, 0, 1)) face([x0, y0, z0 + sz], [sx, 0, 0], [0, sy, 0], [0, 0, 1], c, 0.88);
    if (libre(0, 0, -1)) face([x0, y0, z0], [0, sy, 0], [sx, 0, 0], [0, 0, -1], c, 0.88);
  };
  cells.forEach((cl) => {
    cube(cl.x * t - t / 2, cl.y * t, cl.z * t - t / 2, t, t, t, cl.c, (dx, dy, dz) => cells.has(`${cl.x + dx},${cl.y + dy},${cl.z + dz}`));
  });
  for (const b of boites) cube(b.p[0] - b.s[0] / 2, b.p[1], b.p[2] - b.s[2] / 2, b.s[0], b.s[1], b.s[2], b.c);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(colr, 3));
  g.setIndex(new THREE.Uint32BufferAttribute(idx, 1));
  g.computeBoundingSphere();
  g.computeBoundingBox();
  return g;
}

// Générateur pseudo-aléatoire déterministe
function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const ECORCE = ['#b9b6ad', '#a7a49b', '#c9c6bc', '#97938a'].map(hex);
const ECORCE_PIED = hex('#7c776e');
const FEUILLE = ['#8d9a76', '#7d8a66', '#a0a985'].map(hex);
const EPINE = hex('#e2ddcf');

export type Plante = { fine: THREE.BufferGeometry; grossiere: THREE.BufferGeometry; hauteur: number };

/**
 * Arbuste épineux de la caatinga : tronc court qui se divise, branches tortueuses gris-argent presque nues, rares
 * bouquets de petites feuilles gris-vert, épines claires (option). Hauteur ≈ 3 m (taille 1).
 */
function arbuste(seed: number, epines: boolean): Plante {
  const r = rng(seed * 7919 + 13);
  const t = 0.12;
  const cells = new Map<string, Cell>();
  const boites: Boite[] = [];
  const pose = (x: number, y: number, z: number, c: [number, number, number]) => {
    const k = `${Math.round(x / t)},${Math.round(y / t)},${Math.round(z / t)}`;
    if (!cells.has(k)) cells.set(k, { x: Math.round(x / t), y: Math.round(y / t), z: Math.round(z / t), c });
  };
  let hMax = 0;
  const branche = (p: THREE.Vector3, d: THREE.Vector3, L: number, ep: number, prof: number) => {
    const pas = t * 0.8;
    const q = p.clone();
    const dir = d.clone().normalize();
    let parcouru = 0;
    while (parcouru < L) {
      // tortueux : la direction se tord par à-coups
      if (r() < 0.22) {
        dir.x += (r() - 0.5) * 0.9;
        dir.z += (r() - 0.5) * 0.9;
        dir.y += (r() - 0.35) * 0.4;
        dir.normalize();
      }
      q.addScaledVector(dir, pas);
      parcouru += pas;
      const c = q.y < 0.35 ? ECORCE_PIED : ECORCE[Math.floor(r() * ECORCE.length)];
      pose(q.x, q.y, q.z, c);
      if (ep > 1) {
        pose(q.x + t, q.y, q.z, c);
        if (ep > 2) pose(q.x, q.y, q.z + t, c);
      }
      if (epines && prof > 0 && r() < 0.3) {
        const a = r() * Math.PI * 2;
        boites.push({ p: [q.x + Math.cos(a) * t * 0.75, q.y + t * 0.3, q.z + Math.sin(a) * t * 0.75], s: [0.03, 0.03, 0.03], c: EPINE });
        boites.push({ p: [q.x + Math.cos(a) * t * 1.0, q.y + t * 0.35, q.z + Math.sin(a) * t * 1.0], s: [0.025, 0.025, 0.025], c: EPINE });
      }
      hMax = Math.max(hMax, q.y);
    }
    if (prof >= 3) {
      if (r() < 0.55) {
        // rare bouquet de feuilles
        const f = FEUILLE[Math.floor(r() * FEUILLE.length)];
        for (let k = 0; k < 4 + Math.floor(r() * 4); k++) pose(q.x + (r() - 0.5) * 0.36, q.y + (r() - 0.3) * 0.24, q.z + (r() - 0.5) * 0.36, f);
      }
      return;
    }
    const nb = prof === 0 ? 3 + Math.floor(r() * 2) : 2 + Math.floor(r() * 2);
    for (let k = 0; k < nb; k++) {
      const a = (k / nb) * Math.PI * 2 + r() * 1.2;
      const ouv = prof === 0 ? 0.55 + r() * 0.35 : 0.5 + r() * 0.6;
      const nd = new THREE.Vector3(dir.x * 0.4 + Math.cos(a) * ouv, 0.55 + r() * 0.5, dir.z * 0.4 + Math.sin(a) * ouv);
      branche(q, nd, L * (0.62 + r() * 0.25), Math.max(1, ep - 1), prof + 1);
    }
  };
  branche(new THREE.Vector3(0, -t, 0), new THREE.Vector3((r() - 0.5) * 0.3, 1, (r() - 0.5) * 0.3), 1.0 + r() * 0.4, 3, 0);
  const fine = mailler(cells, t, boites);
  // version grossière (vue de loin) : cellules de 0,48 m, couleur moyenne
  const T = 0.48;
  const gros = new Map<string, Cell>();
  cells.forEach((cl) => {
    const x = Math.round((cl.x * t) / T), y = Math.floor((cl.y * t) / T), z = Math.round((cl.z * t) / T);
    const k = `${x},${y},${z}`;
    if (!gros.has(k)) gros.set(k, { x, y, z, c: y === 0 ? ECORCE_PIED : ECORCE[(x + z + y) & 3] });
  });
  return { fine, grossiere: mailler(gros, T), hauteur: hMax };
}

const CACTUS = ['#5c8a68', '#4f7b5d', '#6b9a74'].map(hex);
const CACTUS_COTE = hex('#41684f');
const CACTUS_POINTE = hex('#9cbf8e');

/** Cactus colonne (mandacaru) : fût de 0,3 m à côtes, 2 à 4 bras en candélabre, 3 à 5 m. */
function cactus(seed: number, epines: boolean): Plante {
  const r = rng(seed * 104729 + 7);
  const t = 0.15;
  const cells = new Map<string, Cell>();
  const boites: Boite[] = [];
  const pose = (x: number, y: number, z: number, c: [number, number, number]) => {
    const k = `${x},${y},${z}`;
    if (!cells.has(k)) cells.set(k, { x, y, z, c });
  };
  const fut = (x0: number, z0: number, y0: number, y1: number) => {
    for (let y = y0; y <= y1; y++)
      for (let dx = 0; dx < 2; dx++)
        for (let dz = 0; dz < 2; dz++) {
          const cote = (y + dx * 2 + dz) % 3 === 0;
          pose(x0 + dx, y, z0 + dz, y === y1 ? CACTUS_POINTE : cote ? CACTUS_COTE : CACTUS[(y + dx + dz) % 3]);
          if (epines && y % 2 === 0 && r() < 0.35) boites.push({ p: [(x0 + dx) * t + (dx ? 0.09 : -0.09), y * t + 0.05, (z0 + dz) * t], s: [0.025, 0.025, 0.025], c: EPINE });
        }
  };
  const H = 20 + Math.floor(r() * 10);
  fut(0, 0, 0, H);
  const bras = 2 + Math.floor(r() * 3);
  for (let k = 0; k < bras; k++) {
    const a = Math.floor(r() * 4);
    const [dx, dz] = [[1, 0], [-1, 0], [0, 1], [0, -1]][a];
    const yb = 6 + Math.floor(r() * (H - 12));
    const sort = 2 + Math.floor(r() * 2);
    const x0 = dx * (sort + 1), z0 = dz * (sort + 1);
    for (let s = 1; s <= sort + 1; s++) for (let e = 0; e < 2; e++) pose(dx * s + (dx === 0 ? e : 0), yb, dz * s + (dz === 0 ? e : 0), CACTUS[1]);
    fut(x0, z0, yb, Math.min(H - 1, yb + 5 + Math.floor(r() * 8)));
  }
  const fine = mailler(cells, t, boites);
  const T = 0.45;
  const gros = new Map<string, Cell>();
  cells.forEach((cl) => {
    const x = Math.round((cl.x * t) / T), y = Math.floor((cl.y * t) / T), z = Math.round((cl.z * t) / T);
    const k = `${x},${y},${z}`;
    if (!gros.has(k)) gros.set(k, { x, y, z, c: CACTUS[0] });
  });
  return { fine, grossiere: mailler(gros, T), hauteur: (H + 1) * t };
}

let plantes: { arbustes: Plante[]; cactus: Plante[]; arbustesEpines: Plante[]; cactusEpines: Plante[] } | null = null;
/** 4 arbustes et 2 cactus (fins + grossiers), et leurs versions à épines pour les premiers plans. */
export function plantesCaatinga() {
  if (!plantes)
    plantes = {
      arbustes: [1, 2, 3, 4].map((s) => arbuste(s, false)),
      cactus: [1, 2].map((s) => cactus(s, false)),
      arbustesEpines: [1, 2, 3, 4].map((s) => arbuste(s, true)),
      cactusEpines: [1, 2].map((s) => cactus(s, true)),
    };
  return plantes;
}

const PAILLE = ['#d6bf80', '#c4a96a', '#e0cf98', '#ad9358'].map(hex);
let touffe: THREE.BufferGeometry | null = null;
/** Touffe d'herbe sèche paille (brins fins de 0,2 à 0,5 m). */
export function geometrieTouffe(): THREE.BufferGeometry {
  if (touffe) return touffe;
  const r = rng(4242);
  const boites: Boite[] = [];
  for (let k = 0; k < 9; k++) {
    const a = r() * Math.PI * 2, d = r() * 0.16;
    const h = 0.18 + r() * 0.32;
    boites.push({ p: [Math.cos(a) * d, 0, Math.sin(a) * d], s: [0.035, h, 0.035], c: PAILLE[k % 4] });
  }
  touffe = mailler(new Map(), 1, boites);
  return touffe;
}

const CAILLOU = ['#9b958c', '#b0a99e', '#857f77'].map(hex);
let caillou: THREE.BufferGeometry | null = null;
export function geometrieCaillou(): THREE.BufferGeometry {
  if (caillou) return caillou;
  caillou = mailler(new Map(), 1, [
    { p: [0, 0, 0], s: [0.18, 0.1, 0.14], c: CAILLOU[0] },
    { p: [0.05, 0.1, 0.02], s: [0.1, 0.05, 0.08], c: CAILLOU[1] },
  ]);
  return caillou;
}

let cone: THREE.BufferGeometry | null = null;
/** Butte très lointaine : trois pavés empilés (au-delà de 1 100 m, elle fait moins de 20 pixels). */
export function geometrieButteLoin(): THREE.BufferGeometry {
  if (cone) return cone;
  const T = hex('#b25a33'), T2 = hex('#c06a3c'), P = hex('#b49a63');
  cone = mailler(new Map(), 1, [
    { p: [0, -0.05, 0], s: [8.2, 0.95, 8.2], c: P },
    { p: [0, 0.9, 0], s: [6.0, 0.85, 6.0], c: T },
    { p: [0, 1.75, 0], s: [3.4, 0.7, 3.4], c: T2 },
  ]);
  return cone;
}
