import * as THREE from 'three';
import { Grid } from '../../../kit/voxel';
import { hash2, vnoise } from '../../../kit/noise';
import { mailler, Teinte } from './mailleur';
import { M } from './textures';

// Piédestaux et accessoires de pierre et de bois, taillés en petites cellules (5 cm pour les vedettes du premier
// plan, 10 cm pour ceux du sentier). Toutes les géométries sont centrées en x et z, posées sur y = 0, et leur
// DESSUS est exactement à la hauteur demandée (un nombre entier de cellules).

const teintePierre = (graine: number): Teinte => (x, y, z, _id, face) => {
  const lit = 0.9 + 0.14 * hash2(Math.floor(y / 3) + graine, 7, 981);
  const tache = 0.92 + 0.16 * vnoise(x / 6 + graine, z / 6 + y / 5, 982);
  const l = lit * tache * (face === 0 ? 1.06 : 1);
  return [l * 1.01, l, l * 0.98];
};

/** Pierre à dessus PLAT (dalle) : `lx` × `lz` au sol, dessus à `haut`. Bords écornés, pied un peu plus large. */
export function dalle(o: { lx: number; lz: number; haut: number; c?: number; graine?: number }): THREE.BufferGeometry {
  const c = o.c ?? 0.05, graine = o.graine ?? 0;
  const nx = Math.round(o.lx / c), nz = Math.round(o.lz / c), ny = Math.round(o.haut / c);
  const g = new Grid(nx + 6, ny, nz + 6);
  const cx = g.sx / 2, cz = g.sz / 2;
  for (let k = 0; k < ny; k++) {
    const t = k / Math.max(1, ny - 1);
    for (let j = 0; j < g.sz; j++)
      for (let i = 0; i < g.sx; i++) {
        const px = (i + 0.5 - cx) / (nx / 2), pz = (j + 0.5 - cz) / (nz / 2);
        const e = Math.pow(Math.abs(px), 3.4) + Math.pow(Math.abs(pz), 3.4);
        const b = hash2(Math.floor(i / 2) + graine * 7, Math.floor(j / 2) + Math.floor(k / 2) * 13, 983) - 0.5;
        // pied évasé, lit du milieu en retrait (fissure), dessus presque plein mais écorné
        const lim = t < 0.3 ? 1.22 + b * 0.3 : k === ny - 1 ? 0.9 + b * 0.22 : Math.floor(ny * 0.55) === k ? 0.86 + b * 0.1 : 1.04 + b * 0.24;
        if (e < lim) g.set(i, k, j, M.granit);
      }
  }
  return mailler(g, { cellule: c, texels: c <= 0.06 ? 2 : 4, origine: [-cx * c, 0, -cz * c], teinte: teintePierre(graine), graine });
}

/**
 * Souche : cylindre de `rayon`, dessus plat à `haut` (bois clair à cernes), écorce rugueuse, empattement de racines.
 * `eclat` : une esquille de bois dépasse sur un bord (côté nord), sans toucher au reste du dessus.
 */
export function souche(o: { rayon: number; haut: number; c?: number; graine?: number; eclat?: boolean }): THREE.BufferGeometry {
  const c = o.c ?? 0.05, graine = o.graine ?? 0;
  const R = o.rayon / c, ny = Math.round(o.haut / c);
  const n = Math.ceil(R * 2 + R * 1.6 + 4);
  const g = new Grid(n, ny + 4, n);
  const m = n / 2;
  const racines = [0.4, 1.7, 2.9, 4.2, 5.4].map((a, k) => a + (hash2(graine, k, 984) - 0.5) * 0.7);
  for (let k = 0; k < ny; k++) {
    const t = k / ny;
    for (let j = 0; j < n; j++)
      for (let i = 0; i < n; i++) {
        const dx = i + 0.5 - m, dz = j + 0.5 - m;
        const d = Math.hypot(dx, dz), a = Math.atan2(dz, dx);
        let lim = R * (1 + 0.16 * Math.max(0, 1 - t / 0.5)) + (hash2(Math.floor(((a + Math.PI) / (Math.PI * 2)) * 14) + graine, 3, 985) - 0.5) * 1.1;
        for (const ra of racines) {
          const da = Math.abs(((a - ra + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
          if (da < 0.3) lim += R * 0.75 * Math.pow(Math.max(0, 1 - t / 0.34), 2) * (1 - da / 0.3);
        }
        if (k === ny - 1) lim = Math.min(lim, R);
        if (d < lim) g.set(i, k, j, M.souche);
      }
  }
  if (o.eclat)
    for (let j = 0; j < n; j++)
      for (let i = 0; i < n; i++) {
        const dx = i + 0.5 - m, dz = j + 0.5 - m;
        const d = Math.hypot(dx, dz);
        if (d < R && d > R * 0.72 && dz < -R * 0.55 && dx > -R * 0.2) {
          const hh = 1 + Math.floor(hash2(i + graine, j, 986) * 2.6);
          for (let s = 0; s < hh; s++) g.set(i, ny + s, j, M.souche);
        }
      }
  const teinte: Teinte = (x, y, z, _id, face) => {
    if (face === 0 && y >= ny - 1) {
      const d = Math.hypot(x + 0.5 - m, z + 0.5 - m);
      const cerne = Math.floor(d / 1.5) % 2 ? 0.8 : 1.02;
      return d < 1.2 ? 0.7 : d > R - 1.2 ? 0.74 : cerne * (0.95 + 0.08 * hash2(x, z, 987));
    }
    return 0.86 + 0.22 * vnoise(x / 4 + graine, y / 5 + z / 4, 988);
  };
  return mailler(g, { cellule: c, texels: c <= 0.06 ? 2 : 4, origine: [-m * c, 0, -m * c], teinte, graine });
}

// ——— La pierre bombée de S04 ———
export const BOMBEE_DIM = { demiX: 0.85, demiZ: 0.52, haut: 0.5, bosse: 0.58, sommetX: 0.1 };

/**
 * Hauteur du dessus de la pierre bombée à l'écart dx de son centre (le long de X, sur sa ligne de crête) :
 * une calotte plate à 0,5 entre dx ≈ −0,22 et +0,51, une pente ronde vers la gauche (−X), un flanc raide à droite.
 */
export function profilBombee(dx: number): number {
  return Math.max(0, Math.min(BOMBEE_DIM.haut, bosseBrute(dx)));
}
const bosseBrute = (dx: number) => {
  const { demiX: a, bosse: H, sommetX: x0 } = BOMBEE_DIM;
  return H * (dx < x0 ? 1 - Math.pow(Math.min(1, (x0 - dx) / (a + x0)), 2.2) : 1 - Math.pow(Math.min(1, (dx - x0) / (a - x0)), 4));
};

export function bombee(graine = 0): THREE.BufferGeometry {
  const c = 0.05;
  const { demiX, demiZ, haut } = BOMBEE_DIM;
  const nx = Math.round((demiX * 2) / c) + 6, nz = Math.round((demiZ * 2) / c) + 6, ny = Math.round(haut / c);
  const g = new Grid(nx, ny, nz);
  const cx = nx / 2, cz = nz / 2;
  for (let j = 0; j < nz; j++)
    for (let i = 0; i < nx; i++) {
      const dx = (i + 0.5 - cx) * c, dz = (j + 0.5 - cz) * c;
      const gz = 1 - Math.pow(Math.min(1, Math.abs(dz) / demiZ), 3);
      const brut = bosseBrute(dx) * gz;
      if (brut <= 0) continue;
      let h = Math.min(haut, brut);
      // flancs irréguliers (jamais la calotte ni la ligne de roulement)
      if (h < haut * 0.7 && Math.abs(dz) > 0.2) h += (hash2(Math.floor(i / 2) + graine, Math.floor(j / 2), 991) - 0.5) * 0.08;
      const top = Math.round(h / c);
      for (let k = 0; k < top; k++) g.set(i, k, j, M.granit);
    }
  return mailler(g, { cellule: c, texels: 2, origine: [-cx * c, 0, -cz * c], teinte: teintePierre(graine + 5), graine });
}

/**
 * Habillage de l'entrée du terrier, à plaquer sur la face sud du talus : le trou carré d'un bloc (1 × 1, creusé dans
 * le terrain) devient une bouche en arche de 0,84 de large et 0,87 de haut, cernée de terre, de pierres et de racines,
 * avec deux tas de déblais devant. Origine = milieu du seuil, au sol, dans le plan de la face ; le talus est vers −Z.
 */
export function arche(graine = 0): THREE.BufferGeometry {
  const c = 0.125;
  const g = new Grid(20, 14, 14);
  const cx = 10, z0 = 3; // z local = (j − z0) × c ; j < z0 : dans le tunnel
  const forme = (x: number, y: number) => (y < 0.45 ? Math.abs(x) / 0.42 : Math.hypot(x / 0.42, (y - 0.45) / 0.42));
  for (let k = 0; k < 14; k++)
    for (let j = 0; j < 14; j++)
      for (let i = 0; i < 20; i++) {
        const x = (i + 0.5 - cx) * c, y = (k + 0.5) * c, z = (j + 0.5 - z0) * c;
        const q = forme(x, y);
        if (q < 1) continue;
        const hh = hash2(i * 7 + k * 31 + graine, j * 13, 995);
        const dedans = Math.abs(x) < 0.5 && y < 1;
        if (z < 0.125) {
          if (z < 0) {
            if (dedans) g.set(i, k, j, M.terrier);
          } else if (dedans || q < 1.5 + (hash2(Math.floor(i / 2), Math.floor(k / 2) + graine, 996) - 0.5) * 0.5) g.set(i, k, j, hh > 0.72 ? M.granit : hh > 0.3 ? M.terre : M.talus);
        } else if (z < 0.25) {
          if (q < 1.3 && hash2(Math.floor(i / 2) + graine, Math.floor(k / 2), 997) > 0.42) g.set(i, k, j, hh > 0.6 ? M.granit : M.terre);
        }
      }
  // racines qui pendent devant le linteau
  for (const [i, L] of [[cx - 4, 4], [cx + 3, 2]] as const) for (let s = 0; s < L; s++) g.set(i, 12 - s, z0 + 1, M.boisMort);
  // déblais : deux tas bas de part et d'autre du seuil
  for (const [mx, mz, r] of [[-0.82, 0.55, 0.42], [0.86, 0.42, 0.36]] as const)
    for (let k = 0; k < 3; k++)
      for (let j = 0; j < 14; j++)
        for (let i = 0; i < 20; i++) {
          const x = (i + 0.5 - cx) * c - mx, y = (k + 0.5) * c, z = (j + 0.5 - z0) * c - mz;
          if (Math.hypot(x / r, y / 0.3, z / (r * 1.25)) < 1 && g.get(i, k, j) === 0) g.set(i, k, j, M.terre);
        }
  const teinte: Teinte = (x, y, z, id) => (id === M.terrier ? 0.8 : id === M.granit ? 0.85 + 0.2 * hash2(Math.floor(x / 2), Math.floor(y / 2) + z, 999) : 0.82 + 0.2 * vnoise(x / 3, y / 3 + z, 1000));
  return mailler(g, { cellule: c, texels: 4, origine: [-cx * c, 0, -z0 * c], teinte, graine });
}
