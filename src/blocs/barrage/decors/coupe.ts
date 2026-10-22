import { B, Grid } from '../../kit/voxel';
import { hash2, vnoise } from '../../kit/noise';
import type { Cam, V3 } from '../../kit/camera';

// Décor S08 : un lac de castors vu EN COUPE, comme une maquette de musée tranchée net.
// La tranche est le plan avant z = COUPE.sz (on regarde vers −Z) : on y lit la hutte coupée en deux,
// sa chambre AU SEC au-dessus de l'eau, le tunnel d'entrée qui débouche SOUS l'eau, la réserve de
// branches plantées dans la vase, le fond du lac, la berge (à gauche) et la rive du fond avec ses arbres.
//
// Repère : 1 unité = 1 bloc, Y vers le haut, coin (0,0,0) de la grille à l'origine (comme le kit).

export const COUPE = {
  sx: 42,
  sy: 34,
  sz: 26,
  /** y de la première couche d'air au-dessus du lac (dernière couche d'eau = EAU − 1) */
  EAU: 16,
  /** surface visible de l'eau (le mailleur abaisse l'eau de 0,125) */
  surface: 16,
  /** fond moyen du lac (dessus de la vase) */
  FOND: 8,
  /** sol de la berge (dessus de l'herbe) */
  BERGE: 18,
  /** centre de la hutte (x, z) : la hutte est coupée en deux par la tranche */
  HX: 16,
  HZ: 25,
  /** sommet du dôme */
  SOMMET: 21.5,
};

/** Rayon extérieur de la hutte à la hauteur y (dôme posé sur le fond). */
export function rayonHutte(y: number): number {
  const base = COUPE.FOND - 0.5;
  const h = (y - base) / (COUPE.SOMMET - base);
  if (h < 0 || h > 1) return 0;
  // dôme écrasé : large à la base, épaule arrondie au-dessus de l'eau
  return 7.4 * Math.pow(1 - Math.pow(h, 2.4), 0.55);
}

/** Chambre (air) : ellipsoïde au-dessus de l'eau, plancher en y = PLANCHER. */
export const CHAMBRE = { cx: COUPE.HX - 0.6, cy: 17, cz: COUPE.HZ, rx: 3.8, ry: 2.7, rz: 3.6, PLANCHER: 17 };

/** Tunnel : du trou du plancher (x ≈ HX + 2.5) en biais vers le bas jusqu'à la sortie sous l'eau. */
const TUN_A: [number, number] = [COUPE.HX + 2.5, 16.6];
const TUN_B: [number, number] = [COUPE.HX + 7.4, 8.6];
const TUN_R = 1.0;
const TUN_Z0 = COUPE.HZ - 2;

function distSeg(px: number, py: number, a: [number, number], b: [number, number]): number {
  const dx = b[0] - a[0], dy = b[1] - a[1];
  const t = Math.max(0, Math.min(1, ((px - a[0]) * dx + (py - a[1]) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(px - a[0] - t * dx, py - a[1] - t * dy);
}

/** Dessus du terrain (premier y libre) de la colonne (x, z), hutte non comprise. */
function sol(x: number, z: number): number {
  const { BERGE, FOND } = COUPE;
  const fond = FOND + Math.round((vnoise(x / 5, z / 5, 7) - 0.5) * 2.2);
  // berge de gauche (pente douce), rive du fond
  const tg = Math.min(1, Math.max(0, (10.5 - x) / 4.5));
  const tf = Math.min(1, Math.max(0, (5 - z) / 4));
  const t = Math.max(tg, tf);
  const ondule = Math.round((vnoise(x / 4, z / 4, 9) - 0.5) * 1.6);
  return Math.round(fond + (BERGE + (t >= 1 ? ondule : 0) - fond) * (t * t * (3 - 2 * t)));
}

export type Arbre = { x: number; z: number; y: number; type: 'epinette' | 'tremble'; h: number };
export type Baton = { at: V3; long: number; ep: number; rot: V3 };

export type Coupe = {
  grid: Grid;
  /** arbres posés (les feuilles des trembles sont dessinées à part : elles tombent en hiver) */
  arbres: Arbre[];
  /** feuilles des trembles (centres des blocs) */
  feuilles: V3[];
  /** bâtons de la réserve et brindilles qui hérissent la hutte */
  batons: Baton[];
  /** colonnes du lac gelables (x, z) avec le moment (0..1) où la glace s'y forme */
  glace: { x: number; z: number; t: number }[];
  /** dessus exposés au ciel (x, y du dessus, z) qui reçoivent la neige, avec le moment d'apparition */
  neige: { x: number; y: number; z: number; t: number }[];
  /** 1 = bloc qui borde un creux de la hutte (chambre, tunnel) : assombri pour que le creux se lise */
  bordCreux: Uint8Array;
  /** 1 = cellule creuse de la hutte (air de la chambre, eau du tunnel) */
  creux: Uint8Array;
};

let cache: Coupe | null = null;

/** Diorama mémorisé (construit une seule fois par onglet). */
export function getCoupe(): Coupe {
  if (cache) return cache;
  const { sx, sy, sz, EAU, HX, HZ } = COUPE;
  const g = new Grid(sx, sy, sz);
  const h = (x: number, z: number, s: number) => hash2(x, z, s);

  // 1) terrain + eau
  for (let z = 0; z < sz; z++)
    for (let x = 0; x < sx; x++) {
      const top = sol(x, z);
      const berge = top >= EAU;
      for (let y = 0; y < top; y++) {
        const d = top - 1 - y; // profondeur sous la surface du sol
        let b: number;
        // strates horizontales nettes (lecture « maquette ») : roche, gravier, terre, puis vase ou herbe
        const n = h(x, y * 31 + z, 1);
        if (y < 3) b = B.stone;
        else if (y < 5) b = n > 0.8 ? B.stone : B.gravel;
        else if (berge) b = d === 0 ? B.grass : B.dirt;
        else b = d < 2 ? B.mud : B.dirt;
        g.set(x, y, z, b);
      }
      for (let y = top; y < EAU; y++) g.set(x, y, z, B.water);
    }

  // 2) hutte : dôme de branches et de boue, coupé par la tranche
  for (let y = COUPE.FOND - 2; y <= COUPE.SOMMET; y++) {
    const r0 = rayonHutte(y);
    if (r0 <= 0 && y >= COUPE.FOND) continue;
    for (let z = Math.max(0, HZ - 9); z < sz; z++)
      for (let x = HX - 9; x <= HX + 9; x++) {
        const r = Math.hypot(x + 0.5 - HX, z + 0.5 - HZ);
        const rr = (y < COUPE.FOND ? rayonHutte(COUPE.FOND) : r0) * (1 + 0.1 * (vnoise(x / 2.2 + y, z / 2.2, 4) - 0.5));
        if (r > rr) continue;
        if (y < COUPE.FOND && g.get(x, y, z) !== B.water && g.get(x, y, z) !== 0) continue; // ne creuse pas le fond
        const peau = rr - r; // épaisseur depuis l'extérieur
        const n = h(x, y * 57 + z, 5);
        let b: number;
        if (peau < 1.3) b = y >= EAU - 1 ? (n > 0.45 ? B.mud : B.dam) : n > 0.6 ? B.mud : B.branches;
        else b = n > 0.86 ? B.log : n > 0.62 ? B.mud : n > 0.3 ? B.branches : B.dam;
        g.set(x, y, z, b);
      }
  }
  // 3) chambre au sec (air) + litière de copeaux
  const C = CHAMBRE;
  for (let y = C.PLANCHER; y <= C.cy + C.ry; y++)
    for (let z = Math.floor(C.cz - C.rz); z < sz; z++)
      for (let x = Math.floor(C.cx - C.rx); x <= Math.ceil(C.cx + C.rx); x++) {
        const e = ((x + 0.5 - C.cx) / C.rx) ** 2 + ((y + 0.5 - C.cy) / C.ry) ** 2 + ((z + 0.5 - C.cz) / C.rz) ** 2;
        if (e <= 1) g.set(x, y, z, 0);
      }
  for (let z = Math.floor(C.cz - C.rz); z < sz; z++)
    for (let x = Math.floor(C.cx - C.rx); x <= Math.ceil(C.cx + C.rx); x++)
      if (g.get(x, C.PLANCHER, z) === 0 && g.get(x, C.PLANCHER - 1, z)) g.set(x, C.PLANCHER - 1, z, B.sticks);

  const creux = new Uint8Array(sx * sy * sz);
  const ic = (x: number, y: number, z: number) => x + sx * (z + sz * y);
  for (let y = C.PLANCHER; y <= C.cy + C.ry; y++)
    for (let z = 0; z < sz; z++)
      for (let x = 0; x < sx; x++) if (Math.hypot(x + 0.5 - HX, z + 0.5 - HZ) < rayonHutte(y) && g.get(x, y, z) === 0) creux[ic(x, y, z)] = 1;
  // 4) tunnel : eau sous la surface, air au-dessus (le trou du plancher)
  for (let y = 4; y <= C.PLANCHER; y++)
    for (let x = HX - 2; x <= HX + 12; x++) {
      if (distSeg(x + 0.5, y + 0.5, TUN_A, TUN_B) > TUN_R) continue;
      for (let z = TUN_Z0; z < sz; z++) {
        // le tunnel ne creuse que la hutte (pas le fond du lac au-delà)
        const r = Math.hypot(x + 0.5 - HX, z + 0.5 - HZ);
        if (r > rayonHutte(Math.max(y, COUPE.FOND)) + 1.5 && g.get(x, y, z) !== B.water) continue;
        g.set(x, y, z, y < EAU ? B.water : 0);
        if (r < rayonHutte(Math.max(y, COUPE.FOND)) - 0.3) creux[ic(x, y, z)] = 1;
      }
    }

  // 5) arbres : berge de gauche et rive du fond
  const arbres: Arbre[] = [];
  const feuilles: V3[] = [];
  const poser = (x: number, z: number, type: Arbre['type'], hh: number) => {
    const y = g.top(x, z) + 1;
    if (y < EAU + 1) return;
    arbres.push({ x, z, y, type, h: hh });
    if (type === 'epinette') {
      g.fill(x, y, z, x, y + 1, z, B.log);
      for (let k = 0; k < hh; k++) {
        const r = Math.max(0, Math.round((1 - k / hh) * 2.6 - (k % 2) * 0.6));
        for (let dz = -r; dz <= r; dz++)
          for (let dx = -r; dx <= r; dx++) if (Math.abs(dx) + Math.abs(dz) <= r + (r > 1 ? 1 : 0)) {
            if (!g.get(x + dx, y + 2 + k, z + dz)) g.set(x + dx, y + 2 + k, z + dz, B.spruce);
          }
      }
      g.set(x, y + 2 + hh, z, B.spruce);
    } else {
      g.fill(x, y, z, x, y + hh - 1, z, B.birch);
      const cy = y + hh;
      // ramure (cachée par les feuilles à l'automne, visible quand l'arbre est nu)
      g.set(x, cy, z, B.birch);
      g.set(x + 1, cy, z, B.birch);
      g.set(x - 1, cy + 1, z, B.birch);
      g.set(x, cy + 1, z + 1, B.birch);
      g.set(x, cy + 2, z - 1, B.birch);
      for (let dy = -1; dy <= 2; dy++)
        for (let dz = -2; dz <= 2; dz++)
          for (let dx = -2; dx <= 2; dx++) {
            const d = Math.hypot(dx, dy * 1.2, dz);
            if (d > 2.4 || (d > 1.8 && hash2(x + dx, z + dz, dy + 40) > 0.5)) continue;
            if (dx === 0 && dz === 0 && dy < 0) continue;
            feuilles.push([x + dx + 0.5, cy + dy + 0.5, z + dz + 0.5]);
          }
    }
  };
  poser(2, 22, 'epinette', 9);
  poser(4, 17, 'tremble', 5);
  poser(1, 12, 'epinette', 11);
  poser(3, 7, 'tremble', 6);
  poser(1, 2, 'epinette', 10);
  poser(8, 1, 'tremble', 5);
  poser(13, 2, 'epinette', 12);
  poser(18, 1, 'tremble', 6);
  poser(23, 2, 'epinette', 10);
  poser(28, 1, 'tremble', 6);
  poser(32, 2, 'epinette', 8);
  poser(37, 1, 'tremble', 5);
  poser(40, 3, 'epinette', 11);
  // roseaux au bord de l'eau
  for (let z = 6; z < sz; z++)
    for (let x = 3; x < 10; x++) {
      const t = g.top(x, z);
      if (t === EAU - 1 && g.get(x, t, z) === B.grass && hash2(x, z, 11) > 0.45) g.set(x, t, z, B.reeds);
    }

  // 6) bâtons : réserve plantée dans la vase + brindilles qui hérissent la hutte
  const batons: Baton[] = [];
  for (let i = 0; i < 46; i++) {
    const x = HX + 8.5 + hash2(i, 1, 21) * 6.5;
    const z = 13 + hash2(i, 2, 21) * 9 + (hash2(i, 9, 21) > 0.75 ? 3.4 : 0);
    const y0 = g.top(Math.floor(x), Math.floor(z), true) + 0.4;
    const long = Math.min(EAU - 1.6 - y0, 3.5 + hash2(i, 3, 21) * 5);
    if (long < 1.5) continue;
    const incl = (hash2(i, 4, 21) - 0.5) * 50;
    const az = hash2(i, 5, 21) * 360;
    batons.push({ at: [x, y0 + long / 2 - 0.3, z], long, ep: 0.18 + hash2(i, 6, 21) * 0.14, rot: [incl, az, (hash2(i, 7, 21) - 0.5) * 30] });
  }
  // tas couché sur le fond, au pied de la réserve
  for (let i = 0; i < 18; i++) {
    const x = HX + 8.5 + hash2(i, 1, 22) * 6.5;
    const z = 13 + hash2(i, 2, 22) * 9;
    const y0 = g.top(Math.floor(x), Math.floor(z), true) + 1.1 + hash2(i, 8, 22) * 0.6;
    batons.push({ at: [x, y0, z], long: 2 + hash2(i, 3, 22) * 3, ep: 0.2 + hash2(i, 6, 22) * 0.12, rot: [80 + hash2(i, 4, 22) * 20, hash2(i, 5, 22) * 180, 0] });
  }
  for (let i = 0; i < 70; i++) {
    const a = hash2(i, 1, 23) * Math.PI - Math.PI; // demi-dôme visible (z ≤ HZ)
    const y = EAU - 0.5 + hash2(i, 2, 23) * (COUPE.SOMMET - EAU);
    const r = rayonHutte(y) - 0.2;
    if (r <= 0.5) continue;
    const x = HX + Math.cos(a) * r, z = HZ + Math.sin(a) * r;
    const out = (Math.atan2(Math.sin(a), Math.cos(a)) * 180) / Math.PI;
    batons.push({ at: [x, y, z], long: 1.2 + hash2(i, 3, 23) * 1.8, ep: 0.13 + hash2(i, 4, 23) * 0.08, rot: [60 + hash2(i, 5, 23) * 40, 90 - out, (hash2(i, 6, 23) - 0.5) * 50] });
  }

  // 7) glace : colonnes d'eau de surface du lac (hors tunnel intérieur), ordre = distance aux rives
  const surf: { x: number; z: number }[] = [];
  const distRive = new Map<number, number>();
  const file: number[] = [];
  const idx = (x: number, z: number) => x + sx * z;
  for (let z = 0; z < sz; z++)
    for (let x = 0; x < sx; x++) {
      if (g.get(x, EAU - 1, z) !== B.water || g.get(x, EAU, z) !== 0) continue;
      if (Math.hypot(x + 0.5 - HX, z + 0.5 - HZ) < rayonHutte(EAU)) continue; // trou du plancher (intérieur)
      surf.push({ x, z });
      const bord = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dz]) => {
        const v = g.get(x + dx, EAU - 1, z + dz);
        return z + dz >= 0 && x + dx >= 0 && x + dx < sx && v !== B.water;
      });
      if (bord) {
        distRive.set(idx(x, z), 0);
        file.push(idx(x, z));
      }
    }
  const estSurf = new Set(surf.map((c) => idx(c.x, c.z)));
  for (let i = 0; i < file.length; i++) {
    const k = file[i];
    const x = k % sx, z = Math.floor(k / sx);
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const kk = idx(x + dx, z + dz);
      if (x + dx < 0 || x + dx >= sx || !estSurf.has(kk) || distRive.has(kk)) continue;
      distRive.set(kk, distRive.get(k)! + 1);
      file.push(kk);
    }
  }
  const dmax = Math.max(1, ...Array.from(distRive.values()));
  const glace = surf.map(({ x, z }) => ({ x, z, t: Math.min(0.97, ((distRive.get(idx(x, z)) ?? dmax) / dmax) * 0.82 + hash2(x, z, 30) * 0.12) }));

  // 8) neige : dessus du bloc le plus haut de chaque colonne (pas l'eau, pas l'intérieur de la hutte)
  const neige: Coupe['neige'] = [];
  for (let z = 0; z < sz; z++)
    for (let x = 0; x < sx; x++) {
      const y = g.top(x, z);
      if (y < 0 || g.get(x, y, z) === B.water) continue;
      neige.push({ x, y: y + 1, z, t: 0.12 + hash2(x, z, 31) * 0.62 + (y > EAU + 4 ? -0.08 : 0) });
    }

  const bordCreux = new Uint8Array(sx * sy * sz);
  for (let y = 1; y < sy - 1; y++)
    for (let z = 1; z < sz; z++)
      for (let x = 1; x < sx - 1; x++) {
        if (creux[ic(x, y, z)]) continue;
        let n = 0;
        for (let dy = -1; dy <= 1; dy++) for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) if (z + dz < sz && creux[ic(x + dx, y + dy, z + dz)]) n++;
        if (n) bordCreux[ic(x, y, z)] = 1;
      }
  cache = { grid: g, arbres, feuilles, batons, glace, neige, bordCreux, creux };
  return cache;
}

// ——— Emplacements exportés ———
const { HX, HZ } = COUPE;
/** Pieds de 3 castors dans la chambre (sur la litière), visibles depuis la tranche ; yaw conseillé (vers la caméra ≈ 0). */
export const PLACES_CHAMBRE: { at: V3; yaw: number }[] = [
  { at: [HX - 2.4, CHAMBRE.PLANCHER, HZ - 0.9], yaw: 25 }, // v3 : plus près du centre (n'est plus coupé par le bord gauche en gros plan)
  { at: [HX - 1.4, CHAMBRE.PLANCHER, HZ - 2.0], yaw: -10 },
  { at: [HX + 0.2, CHAMBRE.PLANCHER, HZ - 0.7], yaw: -40 },
];

/**
 * Chemin de nage (centre du corps) : du large, sous l'eau, entrée du tunnel, montée dans le tunnel,
 * sortie par le trou du plancher, puis le castor se hisse dans la chambre.
 */
export const CHEMIN_NAGE: V3[] = [
  [HX + 18, 11, HZ - 1],
  [HX + 12, 10.2, HZ - 1],
  [TUN_B[0], TUN_B[1] + 0.2, HZ - 1],
  [(TUN_A[0] + TUN_B[0]) / 2, (TUN_A[1] + TUN_B[1]) / 2, HZ - 1],
  [TUN_A[0] + 0.4, 15.2, HZ - 1],
  [TUN_A[0], 16.2, HZ - 1],
  [HX + 0.6, CHAMBRE.PLANCHER + 0.45, HZ - 1],
];

/** Point du chemin de nage à t ∈ [0, 1] (vitesse constante le long du tracé) + cap (yaw) et tangage (degrés). */
export function nageAt(t: number): { pos: V3; yaw: number; tangage: number } {
  const P = CHEMIN_NAGE;
  const L: number[] = [0];
  for (let i = 1; i < P.length; i++) L.push(L[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1], P[i][2] - P[i - 1][2]));
  const s = Math.max(0, Math.min(1, t)) * L[L.length - 1];
  let i = 1;
  while (i < P.length - 1 && L[i] < s) i++;
  const u = (s - L[i - 1]) / (L[i] - L[i - 1] || 1);
  const a = P[i - 1], b = P[i];
  const pos: V3 = [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u];
  const d: V3 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const yaw = (Math.atan2(d[0], d[2]) * 180) / Math.PI;
  const tangage = (-Math.atan2(d[1], Math.hypot(d[0], d[2])) * 180) / Math.PI;
  return { pos, yaw, tangage };
}

/** Centre de la réserve de branches (sous l'eau). */
export const RESERVE: V3 = [HX + 11.5, 11, 18];
/** Sortie du tunnel dans le lac (sous l'eau, même sous la glace). */
export const ENTREE_TUNNEL: V3 = [TUN_B[0], TUN_B[1], HZ - 1];

export type PlanCoupe = 'large' | 'chambre' | 'tunnel';
/** Caméras conseillées (9:16). « large » : toute la coupe lisible ; « chambre » : les castors au sec ; « tunnel » : la nage. */
export const CAMS_COUPE: Record<PlanCoupe, Cam> = {
  large: { pos: [HX + 4.5, 47, HZ + 52], target: [HX + 4.5, 12.5, HZ - 5], fov: 40, bokeh: 0 },
  chambre: { pos: [HX - 0.6, 21.5, HZ + 21], target: [HX - 0.6, 17.4, HZ - 1.5], fov: 40, bokeh: 1.2 },
  tunnel: { pos: [HX + 5.6, 17, HZ + 29], target: [HX + 5.6, 13, HZ - 1], fov: 40, bokeh: 0.6 },
};
