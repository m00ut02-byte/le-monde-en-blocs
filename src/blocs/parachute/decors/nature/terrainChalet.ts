import { B, melangeBarrage } from '../../../kit/voxel';
import { hash2, vnoise } from '../../../kit/noise';
import { chicot, clamp, epinette, GrillePlancher, pin, rocher, tremble } from './outils';

// TERRAIN du chalet inondé (S03) : un bord de lac habité, en cubes d'une unité, construit une fois par onglet.
// Coordonnées du décor : origine = milieu du seuil de la porte, au niveau du sol ; +Z = sud (le lac, la caméra),
// le chalet occupe x −3,5…3,5 et z −6…0. Le BARRAGE DE CASTORS barre le fond du lac juste derrière le chalet
// (arc le long de X, vers z = −13, crête à y = 2) ; au-delà, en contrebas, l'aval et la forêt qui remonte.
// Les rives est et ouest montent en forêt à partir de |x| ≈ 30. Tout le terrain bas (dessus ≤ 0) est noyé :
// l'eau de la grille est au niveau HAUT (surface à y = 0,875) et c'est le maillage d'eau qu'on abaisse.

export const ZONE_CHALET = { x0: -62, z0: -72, sx: 124, sz: 124, sy: 60 };
export const YOFF_CHALET = 10;
/** z de l'axe du barrage pour un x (arc dont le milieu bombe vers l'aval, au nord) */
export const zBarrage = (x: number) => -13.5 + 5 * (x / 30) * (x / 30);
export const Y_CRETE_CHALET = 2;
/** hutte de castors dans le lac, à l'ouest */
export const HUTTE = { x: -19.5, z: 3.5, r: 3.6, h: 3.0 };

type Terrain = { grille: GrillePlancher; sol: Int16Array };
let cache: Terrain | null = null;

function hauteur(x: number, z: number): number {
  const dz = zBarrage(x);
  const rive = Math.max(0, Math.abs(x + 2) - (29 + 7 * vnoise(z / 19, 1.5, 851)));
  let h: number;
  if (z > dz) {
    // côté lac : pelouse noyée autour du chalet, qui descend doucement vers le large
    h = -(z > 3 ? (z - 3) * 0.1 : 0) - (vnoise(x / 8, z / 8, 852) > 0.62 ? 1 : 0);
    if (Math.abs(x) < 9 && z > -10 && z < 6) h = 0;
  } else {
    const n = dz - z;
    h = -3 + Math.max(0, n - 36) * 0.5 + (vnoise(x / 11, z / 11, 853) - 0.5) * 2;
  }
  return Math.round(h + rive * 0.62 + (rive > 0 ? (vnoise(x / 7, z / 7, 854) - 0.5) * 2.4 : 0));
}

function barrageTop(x: number, z: number): number {
  if (Math.abs(x) > 36) return -99;
  const sd = z - zBarrage(x);
  if (sd < -9 || sd > 3.6) return -99;
  const bosse = vnoise(x / 2.6, 0, 855) > 0.66 ? 1 : 0;
  const crete = Y_CRETE_CHALET + bosse;
  if (Math.abs(sd) <= 1.4) return crete;
  if (sd > 1.4) return Math.round(crete - (sd - 1.4) * 1.3);
  return Math.round(crete - (-1.4 - sd) * 0.75 + (vnoise(x / 3, sd / 2, 856) - 0.5) * 2.2);
}

export function getTerrainChalet(): Terrain {
  if (cache) return cache;
  const { sx: SX, sz: SZ, sy: SY, x0, z0 } = ZONE_CHALET;
  const Y = YOFF_CHALET;
  const g = new GrillePlancher(SX, SY, SZ);
  const sol = new Int16Array(SX * SZ);
  const I = (x: number, z: number) => x + SX * z;
  for (let gz = 0; gz < SZ; gz++) for (let gx = 0; gx < SX; gx++) sol[I(gx, gz)] = clamp(hauteur(gx + 0.5 + x0, gz + 0.5 + z0), -Y + 2, 30);
  const hAt = (x: number, z: number) => sol[I(clamp(x, 0, SX - 1), clamp(z, 0, SZ - 1))];
  for (let gz = 0; gz < SZ; gz++)
    for (let gx = 0; gx < SX; gx++) {
      const i = I(gx, gz);
      const x = gx + 0.5 + x0, z = gz + 0.5 + z0;
      const top = sol[i] + Y - 1;
      const bas = Math.max(0, Math.min(top, hAt(gx - 1, gz) + Y - 1, hAt(gx + 1, gz) + Y - 1, hAt(gx, gz - 1) + Y - 1, hAt(gx, gz + 1) + Y - 1) - 1);
      g.plancher[i] = bas;
      const n = vnoise(gx / 4, gz / 4, 861), m = vnoise(gx / 9, gz / 9, 862);
      const lac = z > zBarrage(x);
      let surf: number;
      if (sol[i] <= -2 && lac) surf = n > 0.6 ? B.gravel : B.mud;
      else if (sol[i] <= 0) surf = m > 0.72 && n > 0.5 ? B.mud : n > 0.9 ? B.coarse : B.grass;
      else surf = sol[i] <= 2 && n > 0.72 ? B.sand : n > 0.86 ? B.coarse : B.grass;
      const herbe = surf === B.grass;
      for (let y = bas; y < top; y++) g.set(gx, y, gz, y < top - 3 ? B.stone : herbe && y >= top - 2 ? B.reeds : B.dirt);
      g.set(gx, top, gz, herbe && Math.min(hAt(gx - 1, gz), hAt(gx + 1, gz), hAt(gx, gz - 1), hAt(gx, gz + 1)) < sol[i] ? B.reeds : surf);
    }

  // barrage de castors
  for (let gz = 0; gz < SZ; gz++)
    for (let gx = 0; gx < SX; gx++) {
      const x = gx + 0.5 + x0, z = gz + 0.5 + z0;
      const top = barrageTop(x, z);
      const i = I(gx, gz);
      if (top <= sol[i]) continue;
      const sd = z - zBarrage(x);
      for (let y = sol[i]; y < top; y++) {
        const dessus = y === top - 1;
        let id = melangeBarrage(gx, y, gz, dessus || sd < -1.4);
        if (dessus && Math.abs(sd) <= 1.4 && hash2(gx, gz, 857) > 0.62) id = B.mud;
        else if (sd > -1.4 && hash2(gx * 3 + y, gz * 5, 860) > 0.5) id = hash2(gx, gz + y, 861) > 0.5 ? B.sticks : B.dam; // face côté lac : bois rongé clair
        g.set(gx, y + Y, gz, id);
      }
      // bûches plantées et branches qui dépassent de la crête
      const r = hash2(gx, gz, 858);
      if (Math.abs(sd) <= 2.2 && r > 0.93) g.fill(gx, top + Y, gz, gx, top + Y + (r > 0.975 ? 1 : 0), gz, r > 0.96 ? B.log : B.sticks);
      else if (sd < -1.4 && sd > -5 && r < 0.05) g.set(gx, top + Y, gz, B.branches);
      sol[i] = top;
    }
  // la crête est dégagée là où se tient le castor (voir REPERES_CHALET.castor)
  for (const cx of [4, 5, 6, 8]) {
    const gz = Math.floor(zBarrage(cx + 0.5) - z0);
    for (let dz = -1; dz <= 1; dz++) g.fill(cx - x0, Y_CRETE_CHALET + Y, gz + dz, cx - x0, Y_CRETE_CHALET + Y + 3, gz + dz, B.air);
  }

  // hutte de castors dans le lac
  for (let gz = Math.floor(HUTTE.z - HUTTE.r - 1 - z0); gz <= HUTTE.z + HUTTE.r + 1 - z0; gz++)
    for (let gx = Math.floor(HUTTE.x - HUTTE.r - 1 - x0); gx <= HUTTE.x + HUTTE.r + 1 - x0; gx++) {
      const d = Math.hypot(gx + 0.5 + x0 - HUTTE.x, gz + 0.5 + z0 - HUTTE.z) / HUTTE.r + (vnoise(gx / 2, gz / 2, 859) - 0.5) * 0.25;
      if (d >= 1) continue;
      const top = Math.max(1, Math.round(1 + HUTTE.h * Math.sqrt(1 - d * d) - 0.4));
      const i = I(gx, gz);
      for (let y = sol[i]; y < top; y++) g.set(gx, y + Y, gz, melangeBarrage(gx, y, gz, y === top - 1));
      sol[i] = Math.max(sol[i], top);
    }

  // soubassement plein sous le chalet (l'eau n'entre pas, l'écume borde les murs)
  // (en retrait d'un bloc au nord et au sud : ses faces étaient dans le même plan que les murs de rondins et clignotaient)
  g.fill(-3 - x0, Y, -5 - z0, 2 - x0, Y, -2 - z0, B.stone);

  // arbres : forêt des rives et du fond, quelques sujets près du chalet, chicots noyés
  const pieds = (x: number, z: number) => sol[I(x - x0, z - z0)] + Y;
  const heros: [number, number, number, number][] = [
    [-10, -6, 1, 0.8], [-13, -1, 0, 0.6], [-17, -7, 0, 0.9], [22, -3, 4, 0.5], [-13, 9, 3, 0.9], [19, 8, 3, 0.4], [-24, -4, 4, 0.7], [25, -8, 1, 0.5],
  ];
  for (const [x, z, type, r] of heros) {
    const y0 = pieds(x, z);
    if (type === 0) epinette(g, x - x0, y0, z - z0, r);
    else if (type === 1) epinette(g, x - x0, y0, z - z0, r, true);
    else if (type === 2) pin(g, x - x0, y0, z - z0, r);
    else if (type === 3) chicot(g, x - x0, y0, z - z0, 3 + Math.floor(r * 5));
    else tremble(g, x - x0, y0, z - z0, r);
  }
  const surBarrage = (x: number, z: number) => barrageTop(x + 0.5, z + 0.5) > -99 || Math.hypot(x - HUTTE.x, z - HUTTE.z) < HUTTE.r + 2;
  const CELL = 4;
  for (let cz = 0; cz < SZ / CELL; cz++)
    for (let cx = 0; cx < SX / CELL; cx++) {
      const gx = cx * CELL + Math.floor(hash2(cx, cz, 871) * CELL), gz = cz * CELL + Math.floor(hash2(cx, cz, 872) * CELL);
      if (gx < 3 || gz < 3 || gx >= SX - 3 || gz >= SZ - 3) continue;
      const i = I(gx, gz);
      const x = gx + x0, z = gz + z0;
      const aval = z < zBarrage(x) - 9;
      if (surBarrage(x, z)) continue;
      if (aval && z > zBarrage(x) - 30 && Math.abs(x) < 26) continue; // marais dégagé derrière le barrage : on voit le ciel et les sommets
      if (sol[i] < (aval ? -2 : 2)) continue;
      if (g.get(gx, sol[i] + Y, gz) !== B.air) continue;
      if (hash2(cx, cz, 873) > (aval && sol[i] < 0 ? 0.3 : 0.8)) continue;
      const r = hash2(cx, cz, 874), r2 = hash2(cx, cz, 875);
      if (r < 0.5) epinette(g, gx, sol[i] + Y, gz, r2);
      else if (r < 0.76) epinette(g, gx, sol[i] + Y, gz, r2, true);
      else if (r < 0.9) pin(g, gx, sol[i] + Y, gz, r2);
      else tremble(g, gx, sol[i] + Y, gz, r2);
    }
  // quelques rochers sur les rives
  for (let n = 0; n < 40; n++) {
    const gx = 4 + Math.floor(hash2(n, 1, 876) * (SX - 8)), gz = 4 + Math.floor(hash2(n, 2, 876) * (SZ - 8));
    const i = I(gx, gz);
    if (sol[i] < 1 || sol[i] > 4 || g.get(gx, sol[i] + Y, gz) !== B.air || surBarrage(gx + x0, gz + z0)) continue;
    rocher(g, gx, sol[i] + Y, gz, 1 + hash2(n, 3, 876) * 1.4, n);
  }

  // eau : tout ce qui communique avec le lac et dont le dessus est ≤ 0, rempli jusqu'au bloc [0, 1]
  {
    const sx0 = 0 - x0, sz0 = 30 - z0;
    const vu = new Uint8Array(SX * SZ);
    const file = [sx0, sz0];
    vu[I(sx0, sz0)] = 1;
    for (let q = 0; q < file.length; q += 2) {
      const gx = file[q], gz = file[q + 1];
      for (let y = Y; y >= 0 && g.get(gx, y, gz) === B.air; y--) g.set(gx, y, gz, B.water);
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = gx + dx, nz = gz + dz;
        if (nx < 0 || nz < 0 || nx >= SX || nz >= SZ || vu[I(nx, nz)]) continue;
        if (g.get(nx, Y, nz) !== B.air) continue;
        vu[I(nx, nz)] = 1;
        file.push(nx, nz);
      }
    }
  }
  // roseaux le long des rives (dans l'eau peu profonde)
  for (let gz = 1; gz < SZ - 1; gz++)
    for (let gx = 1; gx < SX - 1; gx++) {
      if (g.get(gx, Y, gz) !== B.water || sol[I(gx, gz)] !== 0) continue;
      const x = gx + x0, z = gz + z0;
      if (Math.abs(x + 2) < 26) continue; // seulement le long des rives est et ouest
      const bord = [[1, 0], [-1, 0], [0, 1], [0, -1], [2, 0], [-2, 0], [0, 2], [0, -2]].some(([dx, dz]) => hAt(gx + dx, gz + dz) >= 1);
      if (bord && hash2(gx, gz, 877) > 0.5) g.fill(gx, Y, gz, gx, Y + (hash2(gx, gz, 878) > 0.6 ? 1 : 0), gz, B.reeds);
    }
  cache = { grille: g, sol };
  return cache;
}
