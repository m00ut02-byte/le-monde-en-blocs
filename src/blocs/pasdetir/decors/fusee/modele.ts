import * as THREE from 'three';
import { FUSEE } from '../fusee';
import { Grille, Maillage, V3, hash } from './voxels';

// Modèle de la fusée, dans SON repère au repos (origine = centre du bas des tuyères, y vers le haut).
// Corps en blocs de 0,5 m (cercle en paliers de 12 blocs de diamètre), tuyères en blocs de 0,25 m.
// Tout ce qui ne tombe pas sur la grille (rivets, conduits, hublots, ailerons) est décalé d'au moins 2 cm des faces.

export const S = 0.5;
const R = FUSEE.rayon;
const Y_JUPE_BAS = 1.5;
const Y_COIFFE = 52;
const H = FUSEE.hauteur;

/** réservoirs : bas et haut (intérieur) ; oxygène en haut, hydrogène en bas */
export const RESERVOIRS = {
  h2: { y0: 5, y1: 30, couleur: '#9fcdbf', bulle: '#c9e4dc' },
  o2: { y0: 37, y1: 50, couleur: '#9cc3e2', bulle: '#cfe0ee' },
} as const;
export type NomReservoir = keyof typeof RESERVOIRS;
const RT = 2.45;
const DOME = 1.6;

export const COULEURS = [
  '#000000',
  '#bab5a8', // 1 corps gris clair chaud
  '#3b3a38', // 2 bandes sombres
  '#c46c2c', // 3 orange
  '#57554f', // 4 jupe
  '#8d8f8b', // 5 paroi des réservoirs
  '#b4afa2', // 6 coiffe
  '#4a4846', // 7 pointe
  '#a0592a', // 8 orange sombre (raidisseurs)
];

function rayon(y: number) {
  if (y < Y_JUPE_BAS) return 0;
  if (y < FUSEE.yJupe) return 3.3;
  if (y < Y_COIFFE) return R + 0.06;
  if (y >= H) return 0;
  const t = (y - Y_COIFFE) / (H - Y_COIFFE);
  return R * Math.pow(1 - t, 0.62) + 0.06;
}

function rayonReservoir(nom: NomReservoir, y: number) {
  const { y0, y1 } = RESERVOIRS[nom];
  if (y < y0 || y > y1) return 0;
  const d = Math.max(0, y0 + DOME - y, y - (y1 - DOME));
  return RT * Math.sqrt(Math.max(0, 1 - (d / DOME) ** 2)) + 0.06;
}

function couleurCorps(y: number, x: number, z: number) {
  const ang = ((Math.atan2(z, x) * 180) / Math.PI + 360) % 360;
  if (y < FUSEE.yJupe) return 4;
  if (y < 4) return 2;
  if (y >= 14 && y < 15) return 3;
  // marques de roulis : 2 anneaux à quartiers alternés (un quart sombre, un quart gris), décalés d'un quart
  if (y >= 23 && y < 25.5) return Math.floor(((ang + 45) % 360) / 90) % 2 === 0 ? 2 : 1;
  if (y >= 25.5 && y < 28) return Math.floor(((ang + 45) % 360) / 90) % 2 === 0 ? 1 : 2;
  if (y >= 30 && y < 36) return Math.floor(ang / 22.5) % 2 === 0 ? 3 : 8; // interétage orange à raidisseurs
  if (y >= 36 && y < 37) return 2;
  if (y >= 47 && y < 48) return 3;
  if (y >= 51.5 && y < 52.5) return 2;
  if (y >= 60) return 7;
  if (y >= Y_COIFFE) return 6;
  return 1;
}

const NX = 20;
const NY = Math.ceil(H / S) + 1;
export const G = new Grille(NX, NY, NX, S, [-5, 0, -5]);
const dedansCorps = (c: V3) => Math.hypot(c[0], c[2]) <= rayon(c[1]);

// conduit d'alimentation en oxygène (visible dans la coupe), cellule juste derrière le plan de coupe
const CONDUIT = { i: 12, k: 9 };

for (let k = 0; k < NX; k++)
  for (let j = 0; j < NY; j++)
    for (let i = 0; i < NX; i++) {
      const c = G.centre(i, j, k);
      if (!dedansCorps(c)) continue;
      const s = G.s;
      const interieur = [[s, 0, 0], [-s, 0, 0], [0, s, 0], [0, -s, 0], [0, 0, s], [0, 0, -s]].every((d) => dedansCorps([c[0] + d[0], c[1] + d[1], c[2] + d[2]]));
      if (!interieur) {
        G.set(i, j, k, couleurCorps(c[1], c[0], c[2]));
        continue;
      }
      for (const nom of ['h2', 'o2'] as NomReservoir[]) {
        const dans = (p: V3) => Math.hypot(p[0], p[2]) <= rayonReservoir(nom, p[1]);
        if (!dans(c)) continue;
        const coeur = [[s, 0, 0], [-s, 0, 0], [0, s, 0], [0, -s, 0], [0, 0, s], [0, 0, -s]].every((d) => dans([c[0] + d[0], c[1] + d[1], c[2] + d[2]]));
        if (!coeur) G.set(i, j, k, 5);
      }
      if (i === CONDUIT.i && k === CONDUIT.k && c[1] > FUSEE.yJupe && c[1] < RESERVOIRS.o2.y0 + 0.5) G.set(i, j, k, 2);
    }

/** tranches de la moitié avant (z > 0, y ≥ 3) qui s'envolent pour la coupe, du haut vers le bas */
export const TRANCHES = [3, 11, 19, 27, 35, 43, 52, 63];
export const NB_TRANCHES = TRANCHES.length - 1;
/** −1 = partie fixe ; sinon numéro de tranche avant */
export function partieDe(c: V3): number {
  if (c[2] <= 0 || c[1] < FUSEE.yJupe) return -1;
  for (let t = 0; t < NB_TRANCHES; t++) if (c[1] < TRANCHES[t + 1]) return t;
  return NB_TRANCHES - 1;
}

/** abscisse / cote de la surface extérieure sur une rangée (pour poser les détails) */
function surface(dir: '+x' | '-x' | '+z' | '-z', y: number, lat: number): number {
  const j = Math.floor(y / S);
  const l = Math.floor((lat + 5) / S);
  let best = -99;
  for (let a = 0; a < NX; a++) {
    const [i, k] = dir[1] === 'x' ? [a, l] : [l, a];
    if (!G.get(i, j, k)) continue;
    const c = G.centre(i, j, k);
    const v = dir === '+x' ? c[0] : dir === '-x' ? -c[0] : dir === '+z' ? c[2] : -c[2];
    best = Math.max(best, v + S / 2);
  }
  return best;
}

type Detail = { c: V3; t: V3; couleur: string; partie: number };

function details(): Detail[] {
  const out: Detail[] = [];
  const pose = (c: V3, t: V3, couleur: string, partie?: number) => out.push({ c, t, couleur, partie: partie ?? partieDe(c) });
  // conduit de câbles sur la face avant (+Z), par tronçons, avec colliers
  const xc = -1.25;
  for (let y = 4.3; y < 50.5; y += 2) {
    const zf = surface('+z', y + 1, xc);
    pose([xc, y + 0.97, zf + 0.15], [0.34, 1.9, 0.26], '#9a978d');
    pose([xc, y + 0.17, zf + 0.05], [0.46, 0.14, 0.06], '#55524c');
  }
  // conduit côté +X (sous les bras de la tour)
  for (let y = 4.3; y < 50.5; y += 2) {
    const xf = surface('+x', y + 1, -0.75);
    pose([xf + 0.15, y + 0.97, -0.75], [0.26, 1.9, 0.34], '#9a978d');
  }
  // hublots de la coiffe (+Z et +X), cadre sombre puis vitre bleu nuit
  for (const [dir, lat] of [['+z', -0.25], ['+z', 0.75], ['+x', 0.25]] as ['+z' | '+x', number][]) {
    const y = 53.6;
    const f = surface(dir, y, lat);
    const cadre: V3 = dir === '+z' ? [lat, y, f + 0.03] : [f + 0.03, y, lat];
    const vitre: V3 = dir === '+z' ? [lat, y, f + 0.075] : [f + 0.075, y, lat];
    pose(cadre, dir === '+z' ? [0.46, 0.46, 0.02] : [0.02, 0.46, 0.46], '#3b3a38');
    pose(vitre, dir === '+z' ? [0.32, 0.32, 0.03] : [0.03, 0.32, 0.32], '#26384f');
  }
  // 4 petits ailerons en gradins
  const tiers: [number, number, number][] = [[3.18, 5.22, 4.55], [5.2, 6.72, 4.05], [6.7, 7.82, 3.58]];
  for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    for (const [y0, y1, r1] of tiers) {
      const r0 = 2.62;
      const l = r1 - r0;
      const cr = (r0 + r1) / 2;
      const c: V3 = [dx * cr, (y0 + y1) / 2, dz * cr];
      const t: V3 = dx ? [l, y1 - y0, 0.36] : [0.36, y1 - y0, l];
      pose(c, t, y0 < 4 ? '#6e6a63' : '#aca79a', dz > 0 ? 0 : -1);
    }
  }
  // rivets : deux par face extérieure, au bord des bandes
  const rangees = [4, 14, 15, 30, 36, 37, 47, 48, 51.5, 52.5];
  for (const yr of rangees) {
    const j = Math.round(yr / S);
    for (let k = 0; k < NX; k++)
      for (let i = 0; i < NX; i++) {
        for (const jj of [j - 1, j]) {
          if (!G.get(i, jj, k)) continue;
          const c = G.centre(i, jj, k);
          for (const [nx, nz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            if (G.get(i + nx, jj, k + nz)) continue;
            if (nx * c[0] + nz * c[2] <= 0) continue;
            const yy = jj === j ? yr + 0.1 : yr - 0.1;
            for (const o of [-0.12, 0.12]) {
              const p: V3 = [c[0] + nx * (S / 2 + 0.07) + (nz ? o : 0), yy, c[2] + nz * (S / 2 + 0.07) + (nx ? o : 0)];
              pose(p, [0.09, 0.09, 0.09], '#7f7c74', partieDe(c));
            }
          }
        }
      }
  }
  return out;
}

/** géométrie fixe de chaque partie : -1 (fixe) puis tranches 0…6 */
export function construitParties(): Map<number, THREE.BufferGeometry> {
  const m = new Map<number, Maillage>();
  const de = (p: number) => {
    if (!m.has(p)) m.set(p, new Maillage());
    return m.get(p)!;
  };
  for (let p = -1; p < NB_TRANCHES; p++)
    de(p).grille(G, COULEURS, (i, j, k) => partieDe(G.centre(i, j, k)) === p);
  for (const d of details()) de(d.partie).boite(d.c, d.t, d.couleur);
  const out = new Map<number, THREE.BufferGeometry>();
  m.forEach((v, k) => out.set(k, v.geometrie()));
  return out;
}

/** faces extérieures latérales (pour le givre, les plaques, les boulons) */
export type FaceExt = { c: V3; n: V3; partie: number; y: number; h: number };
export function facesExterieures(filtre: (c: V3) => boolean): FaceExt[] {
  const out: FaceExt[] = [];
  for (let k = 0; k < NX; k++)
    for (let j = 0; j < NY; j++)
      for (let i = 0; i < NX; i++) {
        if (!G.get(i, j, k)) continue;
        const c = G.centre(i, j, k);
        if (!filtre(c)) continue;
        for (const [nx, nz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          if (G.get(i + nx, j, k + nz)) continue;
          if (nx * c[0] + nz * c[2] <= 0) continue;
          out.push({ c: [c[0] + (nx * S) / 2, c[1], c[2] + (nz * S) / 2], n: [nx, 0, nz], partie: partieDe(c), y: c[1], h: hash(i, j, k, 3) });
        }
      }
  return out;
}

/** couches de liquide d'un réservoir (moitié arrière seulement, z < 0) : une géométrie par rangée, bas à y = 0 */
export function couchesLiquide(nom: NomReservoir) {
  const { couleur } = RESERVOIRS[nom];
  const couches: { y: number; geo: THREE.BufferGeometry }[] = [];
  for (let j = 0; j < NY; j++) {
    const y0 = j * S;
    const yc = y0 + S / 2;
    if (yc < RESERVOIRS[nom].y0 || yc > RESERVOIRS[nom].y1) continue;
    const g = new Grille(NX, 1, NX, S, [-5, 0, -5]);
    let n = 0;
    for (let k = 0; k < NX / 2; k++)
      for (let i = 0; i < NX; i++) {
        const c = G.centre(i, j, k);
        if (G.get(i, j, k)) continue;
        if (Math.hypot(c[0], c[2]) > rayonReservoir(nom, yc)) continue;
        g.set(i, 0, k, 1);
        n++;
      }
    if (!n) continue;
    const mm = new Maillage();
    mm.grille(g, ['#000', couleur], () => true);
    couches.push({ y: y0, geo: mm.geometrie() });
  }
  return couches;
}

/** tuyère en cloche (blocs de 0,25 m) : coque extérieure et doublure intérieure (qui rougeoie) */
export function construitTuyere() {
  const s = 0.25;
  const n = 10;
  const ny = 7;
  const g = new Grille(n, ny, n, s, [-1.25, -0.03, -1.25]);
  const r = (y: number) => 0.5 + 0.68 * Math.pow(1 - Math.min(1, y / 1.7), 1.6);
  const dans = (c: V3) => Math.hypot(c[0], c[2]) <= r(c[1]) + 0.04;
  for (let k = 0; k < n; k++)
    for (let j = 0; j < ny; j++)
      for (let i = 0; i < n; i++) {
        const c = g.centre(i, j, k);
        if (!dans(c)) continue;
        const bord = [[s, 0], [-s, 0], [0, s], [0, -s], [s, s], [s, -s], [-s, s], [-s, -s]].some(([dx, dz]) => !dans([c[0] + dx, c[1], c[2] + dz]));
        if (bord || j === ny - 1) g.set(i, j, k, j === 0 ? 2 : 1);
      }
  const ext = new Maillage();
  const int = new Maillage();
  const coul = ['#000', '#5d5a55', '#7a5236'];
  // découpe : faces tournées vers l'axe = doublure
  const tmpM = new Maillage();
  tmpM.grille(g, coul, () => true);
  for (let v = 0; v < tmpM.pos.length; v += 18) {
    const nx = tmpM.nor[v], ny2 = tmpM.nor[v + 1], nz = tmpM.nor[v + 2];
    const cx = (tmpM.pos[v] + tmpM.pos[v + 6]) / 2, cz = (tmpM.pos[v + 2] + tmpM.pos[v + 8]) / 2;
    const dedans = (ny2 === 0 && nx * cx + nz * cz < 0) || ny2 < 0 && Math.hypot(cx, cz) < 0.45;
    const cible = dedans ? int : ext;
    cible.pos.push(...tmpM.pos.slice(v, v + 18));
    cible.nor.push(...tmpM.nor.slice(v, v + 18));
    cible.col.push(...tmpM.col.slice(v, v + 18));
    cible.uv.push(...tmpM.uv.slice((v / 18) * 12, (v / 18) * 12 + 12));
  }
  return { ext: ext.geometrie(), int: int.geometrie() };
}

export const Y_JUPE = { bas: Y_JUPE_BAS, haut: FUSEE.yJupe };
