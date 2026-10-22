import { B, Grid, melangeBarrage } from '../../kit/voxel';
import { fbm, hash2 } from '../../kit/noise';

// Le monde de la bannière : un panorama en blocs vu d'une caméra fixe (voir CAM_* ci-dessous), pensé
// « en éventail » depuis elle. Au centre, un bras de mer qui file jusqu'à l'horizon (le soleil s'y lève) ;
// à gauche la nature (montagne enneigée, forêt, barrage de castors) ; à droite les humains et la Terre
// qui gronde (pyramide dans le sable, ville et sa grue, volcan). Seules les colonnes dans le champ de la
// caméra sont construites.
//
// Repères : `a` = écart horizontal vu de la caméra (dx / dz ; −0,476 = bord gauche de l'image, +0,476 =
// bord droit), `dz` = distance devant la caméra.

export const SX = 420, SY = 64, SZ = 392;
/** Dernier bloc d'eau (la surface est à MER + 0,875). */
export const MER = 5;
export const SURFACE = MER + 0.875;
export const CAM_X = 210, CAM_Y = 29, CAM_Z = 440;

export type Immeuble = { x: number; z: number; l: number; p: number; h: number; y: number; graine: number; chantier?: boolean; sansBalise?: boolean };
export type MondeBanniere = {
  grid: Grid;
  immeubles: Immeuble[];
  /** cellules de lave (coin bas du bloc) */
  lave: [number, number, number][];
  /** centre du cratère (dessus du bord) */
  cratere: [number, number, number];
  /** pied de la grue */
  grue: [number, number, number];
};

/** Rives du bras de mer, en écart horizontal `a` (la mer passe sous le soleil, à gauche du centre), et l'îlot [a, dz]. */
const COTE: { g: number; d: number; ilot: [number, number] | null } = { g: -0.375, d: 0.085, ilot: [-0.075, 262] };

const PICS = [
  { x: 100, z: 172, H: 58, R: 46 },
  { x: 56, z: 96, H: 54, R: 56 },
  { x: 78, z: 138, H: 46, R: 40 },
  { x: 136, z: 150, H: 30, R: 30 },
  { x: 118, z: 257, H: 25, R: 40 },
];
/** Volcan : cône aux flancs creusés (`pente` > 1), sommet tronqué. Son cratère tombe vers x = 2457 dans l'image, à droite de la ville. */
const VOLCAN = { x: 340, z: 142, H: 58, R: 60, bouche: 7, pente: 1.5 };
const PYRAMIDE = { x: 245, z: 235, demi: 13 };
// La ville est décalée vers la droite : aucune tour dans le recadrage téléphone (x ≤ 2053), la grande tour
// tient entière dans le recadrage tablette (x ≤ 2208) et les suivantes commencent après ce bord.
const VILLE = { x0: 267, x1: 312, z0: 199, z1: 250 };

const IMMEUBLES: Omit<Immeuble, 'y' | 'graine'>[] = [
  { x: 270, z: 226, l: 5, p: 5, h: 12 },
  { x: 274, z: 240, l: 6, p: 6, h: 17 },
  { x: 277.5, z: 213, l: 7, p: 7, h: 38, sansBalise: true },
  { x: 284, z: 229, l: 7, p: 7, h: 27 },
  { x: 289, z: 216, l: 6, p: 7, h: 31 },
  { x: 292, z: 238, l: 6, p: 6, h: 20 },
  { x: 297, z: 204, l: 7, p: 6, h: 27, chantier: true },
  { x: 298, z: 225, l: 6, p: 6, h: 23 },
  { x: 301, z: 241, l: 5, p: 6, h: 13 },
  { x: 305, z: 212, l: 6, p: 6, h: 15 },
];
/** Grue du chantier : pied, hauteur du mât, flèche (vers la gauche de l'image) et contre-flèche. */
export const GRUE = { at: [296, MER + 3, 207] as [number, number, number], h: 43, fleche: 11, contre: 4 };

let cache: MondeBanniere | null = null;

export function getMondeBanniere(): MondeBanniere {
  return (cache ??= construire());
}

function construire(): MondeBanniere {
  const g = new Grid(SX, SY, SZ);
  const cote = COTE;
  const haut = new Int16Array(SX * SZ).fill(-1);
  /** 0 = hors champ / eau, sinon type de sol : 1 herbe, 2 sable, 3 roche, 4 neige, 5 volcan, 6 ville */
  const sol = new Uint8Array(SX * SZ);
  /** part de montagne (0 → 1) : sert à choisir les arbres */
  const mont = new Float32Array(SX * SZ);
  const I = (x: number, z: number) => x + SX * z;
  const yCrat = MER + 1 + Math.round(VOLCAN.H * Math.pow(1 - VOLCAN.bouche / VOLCAN.R, VOLCAN.pente));

  for (let z = 0; z < SZ; z++) {
    for (let x = 0; x < SX; x++) {
      const dz = CAM_Z - z, dx = x + 0.5 - CAM_X, a = dx / dz;
      if (Math.abs(a) > 0.5 + 5 / dz) continue;
      const n1 = fbm(x / 42, z / 42, 5) - 0.5, n2 = fbm(x / 36, z / 36, 8) - 0.5;
      // distance signée à la rive (blocs) : > 0 = terre
      let s = Math.max((cote.g + n1 * 0.13 - a) * dz, (a - (cote.d - n2 * 0.11)) * dz);
      let hIlot = 0;
      if (cote.ilot) {
        const ix = CAM_X + cote.ilot[0] * cote.ilot[1], iz = CAM_Z - cote.ilot[1];
        const di = Math.hypot((x - ix) * 0.7, (z - iz) * 1.5);
        s = Math.max(s, 8 + n1 * 9 - di);
        hIlot = Math.max(0, 5.5 - di * 0.8) * (0.7 + 0.6 * hash2(x >> 1, z >> 1, 61));
      }
      // la pyramide et la ville sont toujours sur la terre ferme
      const dPyr = Math.hypot(x - PYRAMIDE.x, z - PYRAMIDE.z);
      s = Math.max(s, 20 + n2 * 8 - dPyr);
      // montagnes
      // montagnes : une chaîne de pics déformés par le bruit, arêtes déchiquetées ; elles s'arrêtent avant la mer du soleil
      let hm = 0;
      const deforme = 0.62 + 0.76 * fbm(x / 28, z / 28, 21);
      for (const p of PICS) {
        const t = Math.max(0, 1 - (Math.hypot(x - p.x, z - p.z) * deforme) / p.R);
        hm = Math.max(hm, p.H * Math.pow(t, 1.45));
      }
      if (hm > 0) {
        hm += (fbm(x / 8, z / 8, 23) - 0.5) * 10 * Math.min(1, hm / 14);
        const bord = Math.min(1, Math.max(0, (cote.g + 0.16 - a) / 0.08));
        hm = Math.min(57, Math.max(0, hm) * bord * bord * (3 - 2 * bord));
      }
      // volcan : cône aux flancs creusés, sommet tronqué, bouche creusée
      const dv = Math.hypot(x - VOLCAN.x, z - VOLCAN.z);
      const dvn = dv * (0.93 + 0.14 * fbm(x / 13, z / 13, 31));
      const tv = Math.max(0, 1 - dvn / VOLCAN.R);
      let hv = VOLCAN.H * Math.pow(tv, VOLCAN.pente);
      const plafond = yCrat - MER - 1;
      if (hv > plafond) hv = plafond - Math.max(0, VOLCAN.bouche - 1.5 - dv) * 1.4;
      if (hm > 1.5 || hv > 1.5) s = Math.max(s, 6);

      const k = I(x, z);
      if (s <= 0) {
        // fond de l'eau : de plus en plus profond loin des rives
        const fond = Math.max(0, MER - 1 - Math.min(4, Math.floor(-s * 0.3)));
        for (let y = 0; y <= fond; y++) g.set(x, y, z, y === fond ? (fond >= MER - 2 ? B.sand : B.mud) : B.stone);
        for (let y = fond + 1; y <= MER; y++) g.set(x, y, z, B.water);
        continue;
      }
      const enVille = x >= VILLE.x0 - 3 && x <= VILLE.x1 + 3 && z >= VILLE.z0 - 3 && z <= VILLE.z1 + 3;
      const desert = (dPyr < 36 + n1 * 16 || (a > cote.d - 0.06 && (dz < 178 + n1 * 50 || (dz < 222 && a < 0.3 + n2 * 0.12)))) && tv < 0.12 && hm < 1;
      let h = 1 + Math.min(s, 14) * 0.2 + fbm(x / 34, z / 34, 9) * 8 * Math.min(1, s / 12);
      if (desert) h = 2 + (fbm(x / 16, z / 16, 14) * 2.2 + Math.max(0, fbm(x / 34, z / 34, 15) - 0.45) * 9) * Math.min(1, s / 8);
      h = Math.max(h, hm, hv, hIlot);
      if (enVille) h = 2;
      const y = Math.min(SY - 2, MER + Math.round(h));
      // nature du sol
      let type = 1;
      const bruit = hash2(x, z, 41);
      if (enVille) type = 6;
      else if (hv >= hm && hv > 3 + bruit * 5) type = 5;
      else if (hm > 3 && y > MER + 33 + n2 * 10) type = 4;
      else if (hm > 3 && y > MER + 19 + n1 * 12 + bruit * 3) type = 3;
      else if (desert || (s < 2.4 && y <= MER + 2)) type = 2;
      haut[k] = y;
      sol[k] = type;
      mont[k] = Math.min(1, hm / 12);
      const dessus = type === 2 ? B.sand : type === 3 ? B.stone : type === 4 ? B.snow : type === 5 ? (bruit > 0.7 ? B.gravel : B.stone) : type === 6 ? (bruit > 0.5 ? B.gravel : B.stone) : B.grass;
      const dessous = type === 2 ? B.sand : type === 1 ? B.dirt : B.stone;
      for (let yy = 0; yy <= y; yy++) g.set(x, yy, z, yy === y ? dessus : yy >= y - 3 ? dessous : B.stone);
    }
  }

  // ——— pyramide à degrés ———
  {
    const y0 = MER + 3;
    for (let k = 0; k <= PYRAMIDE.demi; k++) {
      const r = PYRAMIDE.demi - k;
      g.fill(PYRAMIDE.x - r, y0 + k, PYRAMIDE.z - r, PYRAMIDE.x + r, y0 + k, PYRAMIDE.z + r, B.sand);
    }
    for (let z = PYRAMIDE.z - PYRAMIDE.demi; z <= PYRAMIDE.z + PYRAMIDE.demi; z++)
      for (let x = PYRAMIDE.x - PYRAMIDE.demi; x <= PYRAMIDE.x + PYRAMIDE.demi; x++) sol[I(x, z)] = 7;
  }

  // ——— barrage de castors et hutte, dans une anse de la rive gauche ———
  {
    const z0 = 268;
    let xw = -1;
    for (let x = 4; x < CAM_X; x++) if (g.get(x, MER, z0) === B.water && sol[I(x - 1, z0)] > 0) { xw = x; break; }
    if (xw > 0) {
      for (let t = -2; t < 22; t++) {
        const x = xw + t, z = z0 + Math.round(4 * Math.sin(t / 6));
        for (let e = 0; e < 2; e++)
          for (let y = MER - 1; y <= MER + (hash2(x, z + e, 3) > 0.45 ? 1 : 0); y++) if (g.get(x, MER, z + e) === B.water || y > MER) g.set(x, y, z + e, melangeBarrage(x, y, z + e));
      }
      const hx = xw + 12, hz = z0 - 9;
      for (let dy = -2; dy <= 3; dy++)
        for (let dzz = -4; dzz <= 4; dzz++)
          for (let dxx = -4; dxx <= 4; dxx++) if (Math.hypot(dxx, dzz, dy * 1.25 + 0.6) <= 4.1) g.set(hx + dxx, MER + dy, hz + dzz, melangeBarrage(hx + dxx, MER + dy, hz + dzz));
    }
  }

  // ——— arbres ———
  const epinette = (x: number, y0: number, z: number, n: number) => {
    for (let i = 0; i < n - 1; i++) g.set(x, y0 + i, z, B.log);
    const m = n - 2;
    for (let k = 0; k < m; k++) {
      let r = Math.round((1 - k / m) * 2.3);
      if (k % 2 === 1) r = Math.max(1, r - 1);
      for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) if (Math.abs(dx) + Math.abs(dz) <= r && (dx || dz)) g.set(x + dx, y0 + 2 + k, z + dz, B.spruce);
    }
    g.set(x, y0 + n - 1, z, B.spruce);
    g.set(x, y0 + n, z, B.spruce);
  };
  const feuillu = (x: number, y0: number, z: number, n: number) => {
    for (let i = 0; i < n; i++) g.set(x, y0 + i, z, B.birch);
    for (let dy = -1; dy <= 2; dy++) {
      const r = dy >= 1 ? 1 : 2;
      for (let dz = -r; dz <= r; dz++)
        for (let dx = -r; dx <= r; dx++) {
          if (r === 2 && Math.abs(dx) === 2 && Math.abs(dz) === 2 && hash2(x + dx, z + dz, dy + 9) > 0.35) continue;
          if (dy < 1 && !dx && !dz) continue;
          g.set(x + dx, y0 + n - 1 + dy, z + dz, B.aspen);
        }
    }
  };
  for (let z = 3; z < SZ - 3; z++) {
    for (let x = 3; x < SX - 3; x++) {
      const k = I(x, z);
      if (sol[k] !== 1) continue;
      const y = haut[k];
      const dz = CAM_Z - z, a = (x + 0.5 - CAM_X) / dz;
      const gauche = a < (cote.g + cote.d) / 2;
      const taches = fbm(x / 26, z / 26, 51);
      // forêt dense à gauche, bosquets à droite ; rien près de la ville ni du désert
      let densite = gauche ? 0.03 + 0.07 * taches : taches > 0.56 ? 0.05 : 0.004;
      if (y <= MER + 1) densite *= 0.25;
      if (cote.ilot && Math.hypot(x - (CAM_X + cote.ilot[0] * cote.ilot[1]), z - (CAM_Z - cote.ilot[1])) < 9) densite = 0.22;
      if (hash2(x, z, 77) > densite) continue;
      // pas deux troncs collés
      if (g.get(x - 1, y + 1, z) === B.log || g.get(x, y + 1, z - 1) === B.log || g.get(x - 1, y + 1, z) === B.birch || g.get(x, y + 1, z - 1) === B.birch) continue;
      const r = hash2(x, z, 78);
      const conifere = gauche ? r < 0.55 + 0.4 * mont[k] : r < 0.2;
      if (conifere) epinette(x, y + 1, z, 7 + Math.floor(hash2(x, z, 79) * 6));
      else feuillu(x, y + 1, z, 4 + Math.floor(hash2(x, z, 80) * 3));
    }
  }

  // ——— volcan : coulées de lave sur le flanc tourné vers nous ———
  const lave: [number, number, number][] = [];
  const vu = new Set<number>();
  const coulee = (x0: number, n: number, large: number, phase: number, derive: number) => {
    let avant = x0;
    for (let i = 0; i < n; i++) {
      const z = VOLCAN.z + VOLCAN.bouche - 2 + i;
      const cx = x0 + Math.round(2.6 * Math.sin(i / 4.5 + phase) + i * derive);
      const l = i < n * 0.55 ? large : Math.max(1, large - 1);
      // la coulée reste continue : on relie la colonne précédente à la nouvelle
      const xa = Math.min(avant, cx), xb = Math.max(avant, cx) + l - 1;
      avant = cx;
      for (let x = i ? xa : cx; x <= xb; x++) {
        const y = g.top(x, z);
        if (y < MER + 4 || vu.has(I(x, z))) continue;
        vu.add(I(x, z));
        g.set(x, y, z, B.air);
        lave.push([x, y, z]);
      }
    }
  };
  // la coulée descend presque droit dans l'image, loin de la grue et de la ville
  coulee(VOLCAN.x, 50, 3, 0.6, -0.3);

  // ——— ville ———
  const immeubles: Immeuble[] = IMMEUBLES.map((b, i) => ({ ...b, y: MER + 3, graine: i * 13 + 5 }));

  return { grid: g, immeubles, lave, cratere: [VOLCAN.x + 0.5, yCrat, VOLCAN.z + 0.5], grue: GRUE.at };
}

// ---------------------------------------------------------------------------------------------
// Premier plan : un bout de barrage tout près de la caméra (coin bas-gauche), où se tient un castor
// ---------------------------------------------------------------------------------------------

/** Petite grille posée hors du monde (à 20 blocs de la caméra) ; `castor` = où poser l'animal (monde). */
export type Perchoir = { grid: Grid; position: [number, number, number]; castor: [number, number, number] };
let cachePerchoir: Perchoir | null = null;

export function getPerchoir(): Perchoir {
  if (cachePerchoir) return cachePerchoir;
  const sx = 16, sy = 10, sz = 11;
  const g = new Grid(sx, sy, sz);
  const position: [number, number, number] = [CAM_X - 13.5, CAM_Y - 12, CAM_Z - 25.5];
  for (let z = 0; z < sz; z++)
    for (let x = 0; x < sx; x++) {
      // un tas de branches : un replat (dessus à y = 9, soit 3 blocs sous la caméra) où se tient le castor, au bord
      // irrégulier, qui descend en marches vers la droite, vers le fond et vers nous
      const bord = 10 + (z >= 3 && z <= 5 ? 1 : 0) - (z >= 8 ? 2 : 0) + (hash2(z, 3, 95) > 0.6 ? 1 : 0);
      let h = 8;
      if (x >= bord) h -= (x - bord + 1) * 1.5;
      if (z <= 0) h -= 1 + (hash2(x, 5, 94) > 0.5 ? 1 : 0);
      if (z <= 1 && x >= 6 && x <= 8) h -= 1;
      if (x <= 1 && z >= 1 && z <= 4) h += 1;
      const top = Math.round(h);
      for (let y = 0; y <= Math.min(sy - 1, top); y++) g.set(x, y, z, y > 8 ? B.branches : melangeBarrage(x + 40, y, z + 7, y >= top - 1));
    }
  cachePerchoir = { grid: g, position, castor: [position[0] + 7.1, position[1] + 9, position[2] + 5.4] };
  return cachePerchoir;
}
