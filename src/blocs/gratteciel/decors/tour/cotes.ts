// Cotes de la tour (vidéo 17) : emprise par étage (angles arrondis en escalier, sommet en gradins), gaines réservées
// aux autres briques, découpe des dalles en rectangles (cellules de 1 m fusionnées) et contour du mur-rideau.
// 1 unité = 1 m ; étage n de y = 4n à 4n + 4 ; coupe au plan z = 0 (moitié arrière z < 0, moitié avant z > 0).

export const COTES_TOUR = {
  hEtage: 4,
  nb: 100,
  dalle: 0.4,
  demi: 20,
  toit: 400.4,
  noyau: { x0: -5, x1: 5, z0: -5, z1: 5, yHaut: 344 },
  atrium: { x0: -6, x1: 6, z0: -6, z1: 6, n0: 87, n1: 92 },
  eau: { x0: -17, x1: -13, z0: -12, z1: -8, nMax: 95 },
  ascenseurs: { x0: 10, x1: 14, z0: -10, z1: -6, nMax: 97 },
  lobby: { n: 50, x0: 4, x1: 18, z0: -14, z1: 0 },
  bureau: { n0: 93, n1: 96, x0: -20, x1: 8 },
  evier: { n: 95, x0: -20, x1: -10, z0: -20, z1: -12 },
  /** mât du paratonnerre : pied (sur le toit) et longueur */
  paratonnerre: { x: 0, z: -1.5, socle: 1.2, longueur: 16 },
};

export type Rect = { x0: number; x1: number; z0: number; z1: number };
export type Emprise = { x0: number; x1: number; zb: number; zf: number; r: number };

const cl = (v: number) => Math.max(0, Math.min(1, v));

/** Avancement local de la prop `forme` pour l'étage n (du bas vers le haut). */
export const formeEtage = (forme: number, n: number) => cl((forme - 0.45 * (n / 99)) / 0.55);

/** Emprise de l'étage n (fk = avancement local de `forme`). Le dos (z = −20) et les côtés restent pleins jusqu'à
 * l'étage 96 (bureau, gaines) ; la façade avant recule en gradins dès l'étage 80 ; couronne 97-99 plus étroite. */
export function emprise(n: number, fk: number): Emprise {
  const zfT = n < 80 ? 20 : n < 87 ? 16 : n < 93 ? 13 : n < 97 ? 10 : 7;
  const xT = n < 97 ? 20 : n === 97 ? 17 : n === 98 ? 14 : 11;
  const rT = n < 80 ? 5 : 7;
  const xh = Math.round(20 + (xT - 20) * fk);
  const zf = Math.round(20 + (zfT - 20) * fk);
  const r = Math.min(Math.round(rT * fk), zf);
  return { x0: -xh, x1: xh, zb: n < 97 ? -20 : -xh, zf, r };
}

export function dansEmprise(e: Emprise, cx: number, cz: number): boolean {
  if (cx <= e.x0 || cx >= e.x1 || cz <= e.zb || cz >= e.zf) return false;
  const r = e.r;
  if (r <= 0) return true;
  const ax = cx < e.x0 + r ? e.x0 + r : cx > e.x1 - r ? e.x1 - r : cx;
  const az = cz < e.zb + r ? e.zb + r : cz > e.zf - r ? e.zf - r : cz;
  return (cx - ax) ** 2 + (cz - az) ** 2 <= r * r;
}

/** Vides réservés dans les dalles de l'étage n (gaines d'eau et d'ascenseurs, atrium du pendule). */
export function trous(n: number): Rect[] {
  const c = COTES_TOUR;
  const t: Rect[] = [];
  if (n <= c.eau.nMax) t.push(c.eau);
  if (n <= c.ascenseurs.nMax) t.push(c.ascenseurs);
  if (n >= c.atrium.n0 && n <= c.atrium.n1) t.push(c.atrium);
  return t;
}

const dansRect = (r: Rect, x: number, z: number) => x > r.x0 && x < r.x1 && z > r.z0 && z < r.z1;
export const coupeRect = (a: Rect, b: Rect) => a.x0 < b.x1 && a.x1 > b.x0 && a.z0 < b.z1 && a.z1 > b.z0;

const cleE = (e: Emprise) => `${e.x0},${e.x1},${e.zb},${e.zf},${e.r}`;
const cacheRects = new Map<string, Rect[]>();

/** Rectangles pleins de l'emprise entre z = zLo et zHi, moins les trous (cellules de 1 m fusionnées). */
export function rectangles(e: Emprise, zLo: number, zHi: number, t: Rect[], cleTrous: string): Rect[] {
  const cle = `${cleE(e)}|${zLo},${zHi}|${cleTrous}`;
  const deja = cacheRects.get(cle);
  if (deja) return deja;
  const res: Rect[] = [];
  let ouverts = new Map<string, Rect>();
  for (let z = zLo; z < zHi; z++) {
    const suivants = new Map<string, Rect>();
    let x = e.x0;
    while (x < e.x1) {
      const ok = (xx: number) => dansEmprise(e, xx + 0.5, z + 0.5) && !t.some((r) => dansRect(r, xx + 0.5, z + 0.5));
      if (!ok(x)) {
        x++;
        continue;
      }
      let x2 = x;
      while (x2 < e.x1 && ok(x2)) x2++;
      const k = `${x},${x2}`;
      const o = ouverts.get(k);
      if (o) {
        o.z1 = z + 1;
        suivants.set(k, o);
        ouverts.delete(k);
      } else {
        const r = { x0: x, x1: x2, z0: z, z1: z + 1 };
        res.push(r);
        suivants.set(k, r);
      }
      x = x2;
    }
    ouverts = suivants;
  }
  cacheRects.set(cle, res);
  return res;
}

/** Arête du mur-rideau : axe 'x' = court le long de x à z = pos (normale ±z) ; axe 'z' = le long de z à x = pos. */
export type Arete = { axe: 'x' | 'z'; pos: number; a0: number; a1: number; dehors: 1 | -1; avant: boolean };
const cacheAretes = new Map<string, Arete[]>();

export function contour(e: Emprise): Arete[] {
  const cle = cleE(e);
  const deja = cacheAretes.get(cle);
  if (deja) return deja;
  const brutes: Arete[] = [];
  const dans = (x: number, z: number) => dansEmprise(e, x + 0.5, z + 0.5);
  for (let z = e.zb; z < e.zf; z++)
    for (let x = e.x0; x < e.x1; x++) {
      if (!dans(x, z)) continue;
      const avant = z >= 0;
      if (!dans(x, z - 1)) brutes.push({ axe: 'x', pos: z, a0: x, a1: x + 1, dehors: -1, avant });
      if (!dans(x, z + 1)) brutes.push({ axe: 'x', pos: z + 1, a0: x, a1: x + 1, dehors: 1, avant });
      if (!dans(x - 1, z)) brutes.push({ axe: 'z', pos: x, a0: z, a1: z + 1, dehors: -1, avant });
      if (!dans(x + 1, z)) brutes.push({ axe: 'z', pos: x + 1, a0: z, a1: z + 1, dehors: 1, avant });
    }
  brutes.sort((a, b) => (a.axe + a.pos + a.dehors + a.avant).localeCompare(b.axe + b.pos + b.dehors + b.avant) || a.a0 - b.a0);
  const res: Arete[] = [];
  for (const a of brutes) {
    const d = res[res.length - 1];
    if (d && d.axe === a.axe && d.pos === a.pos && d.dehors === a.dehors && d.avant === a.avant && d.a1 === a.a0) d.a1 = a.a1;
    else res.push({ ...a });
  }
  cacheAretes.set(cle, res);
  return res;
}

/** Poteaux de l'étage n : grille de 9 m, ceux du plan de coupe en z = −0,48 (moitié arrière). */
export const XS_POTEAUX = [-18, -9, 0, 9, 18];
export const ZS_POTEAUX = [-18, -9, -0.48, 9, 18];

export function poteauValide(n: number, e: Emprise, x: number, z: number): boolean {
  const c = COTES_TOUR;
  const m = 0.6;
  for (const [dx, dz] of [[-m, -m], [m, -m], [-m, m], [m, m]]) if (!dansEmprise(e, x + dx, z + dz)) return false;
  const box: Rect = { x0: x - m, x1: x + m, z0: z - m, z1: z + m };
  if (Math.abs(x) < 5.7 && Math.abs(z) < 5.7) return false; // noyau
  if (trous(n).some((t) => coupeRect(t, box))) return false;
  if (n === c.lobby.n && x > 3.4 && x < 18.7 && z > -14.7 && z < 0) return false;
  if (n >= c.bureau.n0 && n <= c.bureau.n1 && z < 0) {
    if (x < 8.7 && x > -17 && z > -17) return false; // plateau ouvert du bureau
    if (n === c.evier.n && x < -9.4 && z < -11.4) return false;
  }
  return true;
}
