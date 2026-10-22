import * as THREE from 'three';
import { hash2, vnoise } from '../../../kit/noise';
import { champ, Matiere, pave, Tampon, Teinte } from '../../../pont/decors/arizona/mailleur';

// LE BLACK CANYON (vidéo 10) : un champ de hauteurs en colonnes de 5 m (mailleur de l'Arizona, atlas de l'Arizona
// assombri par les teintes : roche volcanique brun sombre à rouille). Construit une fois par onglet, jamais remaillé.
// Cotes du contrat : lit à y = 0, eau à y = 5, falaises de 250 m, ≈ 110 m de large au fond, ≈ 300 m en haut.
// Le fleuve coule vers +Z ; le barrage barre le canyon autour de z = 0…270 (voir barrage.ts).

export const CANYON = {
  /** fond du lit */
  yLit: 0,
  /** surface du fleuve plein */
  yEau: 5,
  /** rebord du plateau */
  yRebord: 250,
  /** demi-largeur du lit en eau */
  demiLit: 32,
  /** demi-largeur au pied des falaises */
  demiFond: 55,
  /** demi-largeur en haut */
  demiHaut: 150,
  /** zone maillée (colonnes de 5 m) */
  x0: -450,
  nx: 180,
  z0: -900,
  nz: 320,
  c: 5,
  /** zones où la falaise est un mur droit à |x| = 60 (bouches des tunnels, amont et sorties aval) */
  zonesTunnels: [
    [-200, -105],
    [295, 370],
  ] as [number, number][],
  /** zone de la falaise ouest à pic pour les acrobates (S04) : mur vertical à x = −105 de y = 60 à 250 */
  zoneS04: { z0: 150, z1: 270, x: -105, yPied: 60 },
} as const;

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const lisse = (a: number, b: number, v: number) => {
  const t = clamp((v - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

/** axe du fleuve (léger méandre, droit aux tunnels et au barrage) */
export const axeFleuve = (z: number) => {
  const droit = lisse(-260, -200, z) * (1 - lisse(380, 440, z));
  return 7 * Math.sin(z / 150 + 1.2) * (1 - droit);
};

const dansTunnels = (z: number) => CANYON.zonesTunnels.some(([a, b]) => z >= a && z <= b);

/** hauteur du terrain (dessus de la colonne de 5 m qui contient x, z) */
export function hauteurCanyon(x: number, z: number): number {
  const c = CANYON.c;
  const cx = Math.floor(x / c) * c + c / 2, cz = Math.floor(z / c) * c + c / 2;
  return hauteurColonne(cx, cz);
}

function hauteurColonne(x: number, z: number): number {
  const dx = x - axeFleuve(z);
  const d0 = Math.abs(dx);
  const ouest = dx < 0;
  // relief : contreforts et ravines (bruit sur la distance à l'axe)
  const n1 = (vnoise(x / 38 + 3.1, z / 52, 701) - 0.5) * 2;
  const n2 = (vnoise(x / 12, z / 14 + 7.7, 702) - 0.5) * 2;
  const d = d0 + 13 * n1 + 4.5 * n2;
  const plateau = 250 + 16 * vnoise(x / 120, z / 140, 703) + 30 * lisse(260, 480, d0) * vnoise(x / 90 + 5, z / 90, 704);
  // profil courant : falaises raides en bas, un peu moins en haut
  let h: number;
  if (d0 < CANYON.demiLit) h = 0;
  else if (d < CANYON.demiFond) h = 6 + 4 * clamp((d - CANYON.demiLit) / (CANYON.demiFond - CANYON.demiLit), 0, 1);
  else if (d < CANYON.demiHaut) h = 10 + 240 * Math.pow((d - CANYON.demiFond) / (CANYON.demiHaut - CANYON.demiFond), 1 / 1.15);
  else h = plateau;
  h = Math.min(h, plateau);
  // bouches des tunnels : baie d'eau jusqu'au pied d'un mur droit à |x| = 60
  if (dansTunnels(z)) {
    if (d0 < 60) h = 0;
    else h = Math.max(h, 48 + 6 * n2);
  }
  // S04 : falaise ouest à pic (mur droit de 60 à 250)
  const Z = CANYON.zoneS04;
  const w = lisse(Z.z0 - 30, Z.z0, z) * (1 - lisse(Z.z1, Z.z1 + 30, z));
  if (ouest && w > 0 && d0 >= CANYON.demiLit) {
    // contreforts verticaux : la paroi avance ou recule de 5 m par bandes de 10 à 20 m
    const dv = -Z.x + 5 * (Math.round(vnoise(0.5, z / 16, 705) * 2.4) - 1);
    const hv = d0 < CANYON.demiFond ? 8 : d0 < dv ? 10 + (Z.yPied - 10) * Math.pow((d0 - CANYON.demiFond) / (dv - CANYON.demiFond), 0.7) + 3 * n2 : plateau;
    h = h + (hv - h) * w;
  }
  // rampe de chantier taillée dans la falaise ouest (corniche qui descend vers le sud)
  if (ouest && z > -60 && z < 140) {
    const yR = 125 - (z + 60) * 0.42;
    const dR = CANYON.demiFond + (CANYON.demiHaut - CANYON.demiFond) * Math.pow((yR - 10) / 240, 1.15);
    if (d > dR - 1 && d < dR + 9 && h > yR) h = yR;
  }
  return Math.round(h / 2.5) * 2.5;
}

/** y de la rampe de chantier (corniche de la falaise ouest, z de −60 à 140) */
export const yRampe = (z: number) => Math.round((125 - (z + 60) * 0.42) / 2.5) * 2.5;
/** point au bord de la rampe (côté vide, 1,5 m en retrait) au plan z : pieds d'un ouvrier « au bord » */
export function bordRampe(z: number): [number, number, number] {
  const c = CANYON.c, cz = Math.floor(z / c) * c + c / 2, y = yRampe(z);
  for (let k = 0; k < 60; k++) if (Math.abs(hauteurColonne(-(c / 2 + k * c), cz) - y) < 0.1) return [-(k * c) - 1.5, y, cz];
  return [-100, y, cz];
}

/** x de la face d'une falaise à la hauteur y au plan z (côté −1 = ouest, +1 = est) : bord de la première colonne ≥ y */
export function faceFalaise(y: number, z: number, cote: -1 | 1): number {
  const c = CANYON.c;
  const cz = Math.floor(z / c) * c + c / 2;
  for (let k = 0; k < 120; k++) {
    const cx = cote * (c / 2 + k * c);
    if (hauteurColonne(cx, cz) >= y) return cote * k * c;
  }
  return cote * 600;
}

// ——— matières et teintes ———
const M_LIT: Matiere = { haut: ['fond', 'fondTraces', 'fond', 'fondBoue'], cote: ['paroi'] };
const M_BERGE: Matiere = { haut: ['cailloux', 'fond', 'deblai'], cote: ['paroi', 'strate'] };
const M_FALAISE: Matiere = { haut: ['rocheFissure', 'roche', 'cailloux'], cote: ['strate', 'paroi', 'strate', 'paroi'] };
const M_PLATEAU: Matiere = { haut: ['roche', 'cailloux', 'sable', 'rocheFissure', 'sableRide'], cote: ['strate', 'paroi'] };

/** roche volcanique : brun sombre à rouille, lits sombres et clairs irréguliers, plus sombre au pied (patine) */
function teinteRoche(x: number, y: number, z: number, face: 0 | 1): Teinte {
  const lit = vnoise(y / 16 + vnoise(x / 70, z / 90, 711) * 2, z / 160, 712);
  const tache = vnoise(x / 26, z / 30 + y / 40, 713);
  const k = (0.5 + 0.36 * lit + 0.16 * tache) * (face === 0 ? 1.06 : 1) * (0.86 + 0.14 * lisse(0, 70, y));
  // rouille (rouge) ou brun froid selon les bandes
  const rouille = vnoise(x / 55 + 9, y / 30 + z / 80, 714);
  // l'atlas de l'Arizona est rouge-orangé : on le ramène au brun sombre (désaturé), avec des plages de rouille
  // (les teintes multiplient la texture en espace linéaire : il faut beaucoup baisser le rouge pour obtenir du brun)
  return [k * (0.22 + 0.1 * rouille), k * (0.5 - 0.06 * rouille), k * (0.7 - 0.2 * rouille)];
}

function teinteSol(x: number, y: number, z: number, face: 0 | 1): Teinte {
  if (y > 200) {
    const k = 0.78 + 0.14 * vnoise(x / 40, z / 40, 715);
    return [k * 0.42, k * 0.78, k * 1.15];
  }
  if (y < 11) {
    const k = 0.7 + 0.12 * vnoise(x / 18, z / 25, 716);
    // lit et berges : boue et roche sombres
    return [k * 0.27, k * 0.5, k * 0.8];
  }
  return teinteRoche(x, y, z, face);
}

let geoTerrain: THREE.BufferGeometry | null = null;
/** maillage du canyon (une fois par onglet) */
export function getTerrainCanyon(): THREE.BufferGeometry {
  if (geoTerrain) return geoTerrain;
  const C = CANYON;
  const H = new Map<number, number>();
  const hc = (i: number, j: number) => {
    const k = i + 1000 * j;
    let v = H.get(k);
    if (v === undefined) H.set(k, (v = hauteurColonne(C.x0 + (i + 0.5) * C.c, C.z0 + (j + 0.5) * C.c)));
    return v;
  };
  const t = champ(new Tampon(), {
    x0: C.x0, z0: C.z0, nx: C.nx, nz: C.nz, c: C.c, graine: 17,
    h: (i, j) => hc(clamp(i, 0, C.nx - 1), clamp(j, 0, C.nz - 1)),
    mat: (i, j, h) => (h < 0.5 ? M_LIT : h < 12 ? M_BERGE : h >= 245 && hc(i + 1, j) >= 240 && hc(i - 1, j) >= 240 ? M_PLATEAU : M_FALAISE),
    teinte: teinteSol,
  });
  // sol lointain autour de la zone maillée (même niveau que le plateau, pris dans la brume)
  const xa = C.x0, xb = C.x0 + C.nx * C.c, za = C.z0, zb = C.z0 + C.nz * C.c, L = 3000;
  const o = { px: 0.08, teinte: [0.66, 0.57, 0.5] as Teinte };
  pave(t, [xa - L, 0, za - L], [xa, 258, zb + L], 'roche', o);
  pave(t, [xb, 0, za - L], [xb + L, 258, zb + L], 'roche', o);
  pave(t, [xa, 0, za - L], [xb, 252, za], 'roche', o);
  pave(t, [xa, 0, zb], [xb, 252, zb + L], 'roche', o);
  geoTerrain = t.geometrie();
  return geoTerrain;
}

// ——— chantier sur les rebords : tours du câble, cabanes, tas ———
export const CABLE = {
  /** z du câble porteur (au-dessus du barrage, vers l'aval) */
  z: 60,
  /** x des deux tours de tête, sur les rebords */
  xTours: [-205, 205] as const,
  /** y des points d'accroche en haut des tours */
  yAccroche: 284,
  /** flèche au milieu */
  fleche: 26,
};
/** y du câble porteur à l'abscisse x */
export const yCable = (x: number) => CABLE.yAccroche - CABLE.fleche * (1 - (x / CABLE.xTours[1]) ** 2);

let geoChantier: THREE.BufferGeometry | null = null;
/** tours du câble, cabanes de tôle et de planches, tas de matériaux sur les deux rebords (une fois par onglet) */
export function getChantierRebords(): THREE.BufferGeometry {
  if (geoChantier) return geoChantier;
  const t = new Tampon();
  const bois = { px: 4, teinte: [0.62, 0.5, 0.42] as Teinte };
  const tole = { px: 4, teinte: [0.55, 0.58, 0.6] as Teinte };
  for (const xt of CABLE.xTours) {
    const s = Math.sign(xt);
    const ys = hauteurCanyon(xt, CABLE.z);
    // tour en treillis simplifiée : 4 montants, traverses, tête
    for (const [dx, dz] of [[-4, -4], [4, -4], [-4, 4], [4, 4]])
      pave(t, [xt + dx - 0.8, ys - 2, CABLE.z + dz - 0.8], [xt + dx + 0.8, CABLE.yAccroche, CABLE.z + dz + 0.8], 'asphalte', bois);
    for (let y = ys + 6; y < CABLE.yAccroche - 2; y += 8) {
      pave(t, [xt - 4.8, y, CABLE.z - 4.8], [xt + 4.8, y + 0.9, CABLE.z - 3.2], 'asphalte', bois);
      pave(t, [xt - 4.8, y + 4, CABLE.z + 3.2], [xt + 4.8, y + 4.9, CABLE.z + 4.8], 'asphalte', bois);
    }
    pave(t, [xt - 6, CABLE.yAccroche, CABLE.z - 16], [xt + 6, CABLE.yAccroche + 2.5, CABLE.z + 16], 'asphalte', bois);
    // treuil (cabane derrière la tour)
    const xc = xt + s * 22;
    const yc = hauteurCanyon(xc, CABLE.z);
    pave(t, [xc - 8, yc - 1, CABLE.z - 7], [xc + 8, yc + 8, CABLE.z + 7], 'paroi', tole);
    pave(t, [xc - 9, yc + 8, CABLE.z - 8], [xc + 9, yc + 9.2, CABLE.z + 8], 'asphalte', tole);
    // cabanes et tas le long du rebord
    for (let k = 0; k < 7; k++) {
      const z = -140 + k * 62 + 18 * hash2(k, s, 721);
      const x = s * (175 + 40 * hash2(k, s, 722));
      const y = hauteurCanyon(x, z);
      if (y < 240) continue;
      const lx = 6 + 6 * hash2(k, s, 723), lz = 5 + 5 * hash2(k, s, 724), hy = 4 + 2 * hash2(k, s, 725);
      pave(t, [x - lx, y - 1, z - lz], [x + lx, y + hy, z + lz], k % 2 ? 'paroi' : 'stipe', k % 2 ? tole : bois);
      pave(t, [x - lx - 0.8, y + hy, z - lz - 0.8], [x + lx + 0.8, y + hy + 0.9, z + lz + 0.8], 'asphalte', tole);
      const xd = x + s * 22, zd = z + 10, yd = hauteurCanyon(xd, zd);
      if (yd > 240) pave(t, [xd - 5, yd - 1, zd - 4], [xd + 5, yd + 2.5, zd + 4], 'deblai', { px: 4, teinte: 0.8 });
    }
  }
  geoChantier = t.geometrie();
  return geoChantier;
}

// ——— bouches des tunnels ———
export type Bouche = { x: number; y: number; z: number; cote: -1 | 1 };
/** 4 bouches d'entrée (amont, 2 par rive) et 4 sorties (aval) ; centre de l'ouverture, sur la face du mur droit */
export const BOUCHES: Bouche[] = [
  { x: -60, y: 12, z: -175, cote: -1 },
  { x: -60, y: 12, z: -132, cote: -1 },
  { x: 60, y: 12, z: -168, cote: 1 },
  { x: 60, y: 12, z: -126, cote: 1 },
];
export const SORTIES: Bouche[] = [
  { x: -60, y: 10, z: 318, cote: -1 },
  { x: -60, y: 10, z: 350, cote: -1 },
  { x: 60, y: 10, z: 322, cote: 1 },
  { x: 60, y: 10, z: 352, cote: 1 },
];

let geoBouches: { cadre: THREE.BufferGeometry; trou: THREE.BufferGeometry } | null = null;
/** portails de béton (cadre clair) et trous noirs des 8 bouches */
export function getBouches() {
  if (geoBouches) return geoBouches;
  const cadre = new Tampon(), trou = new Tampon();
  const o = { px: 4, teinte: [0.98, 0.95, 0.9] as Teinte };
  for (const b of [...BOUCHES, ...SORTIES]) {
    const s = b.cote, xf = b.x; // face du mur
    const xo = xf - s * 2.5; // le portail dépasse de 2,5 m
    const r = 7.5, e = 3.5;
    const [xa, xb] = s < 0 ? [xf - 3, xo] : [xo, xf + 3];
    // cadre : linteau, piédroits, coins arrondis en marches
    pave(cadre, [Math.min(xa, xb), b.y + r, b.z - r - e], [Math.max(xa, xb), b.y + r + e, b.z + r + e], 'dalle', o);
    pave(cadre, [Math.min(xa, xb), b.y - r - 2, b.z - r - e], [Math.max(xa, xb), b.y + r, b.z - r], 'dalle', o);
    pave(cadre, [Math.min(xa, xb), b.y - r - 2, b.z + r], [Math.max(xa, xb), b.y + r, b.z + r + e], 'dalle', o);
    for (const [dy, dz, l] of [[r - 2.5, -r, 2.5], [r - 2.5, r - 2.5, 2.5], [r - 1.2, -r + 2.5, 1.2], [r - 1.2, r - 3.7, 1.2]] as const)
      pave(cadre, [Math.min(xa, xb), b.y + dy, b.z + dz], [Math.max(xa, xb), b.y + dy + (dy === r - 2.5 ? 2.5 : 1.2), b.z + dz + l], 'dalle', o);
    // trou noir, en retrait
    const [ta, tb] = s < 0 ? [xf - 6, xo + 0.8] : [xo - 0.8, xf + 6];
    pave(trou, [Math.min(ta, tb), b.y - r - 1, b.z - r], [Math.max(ta, tb), b.y + r, b.z + r], 'blanc', { teinte: 0.03 });
  }
  geoBouches = { cadre: cadre.geometrie(), trou: trou.geometrie() };
  return geoBouches;
}

/** batardeau amont (digue de roches qui renvoie le fleuve dans les tunnels) : boîte de 120 × 16, z ≈ −100 */
export const BATARDEAU = { z0: -104, z1: -86, demi: 62, hauteur: 13 };
let geoBatardeau: THREE.BufferGeometry | null = null;
export function getBatardeau(): THREE.BufferGeometry {
  if (geoBatardeau) return geoBatardeau;
  const t = new Tampon();
  const B = BATARDEAU;
  champ(t, {
    x0: -B.demi, z0: B.z0, nx: Math.round((2 * B.demi) / 2), nz: Math.round((B.z1 - B.z0) / 2), c: 2, base: -1, graine: 5,
    h: (i, j) => {
      const nz = (B.z1 - B.z0) / 2;
      const bord = Math.min(j, nz - 1 - j);
      return Math.min(B.hauteur, 4 + bord * 3.5) - 2 * hash2(i, j, 731) + 0;
    },
    mat: () => ({ haut: ['deblai', 'cailloux', 'deblai'], cote: ['deblai', 'paroi'] }),
    teinte: (x, y, z) => {
      const k = 0.62 + 0.18 * hash2(Math.floor(x / 2), Math.floor(z / 2), 732);
      return [k * 0.86, k * 0.72, k * 0.62];
    },
  });
  geoBatardeau = t.geometrie();
  return geoBatardeau;
}

// ——— relief de la falaise des acrobates (S04) : corniches, blocs en saillie, fissures sombres ———
let geoRelief: THREE.BufferGeometry | null = null;
/** places à garder libres (cordes et baudriers des acrobates de S04) : [y, z] */
const LIBRES_S04: [number, number][] = [[150, 204], [140, 192], [157, 217]];
export function getReliefS04(): THREE.BufferGeometry {
  if (geoRelief) return geoRelief;
  const t = new Tampon();
  const Z = CANYON.zoneS04;
  const roche = (x: number, y: number, z: number) => teinteRoche(x, y, z, 1);
  const libre = (y0: number, y1: number, z0: number, z1: number) =>
    LIBRES_S04.every(([ya, za]) => z1 < za - 3 || z0 > za + 3 || y1 < ya - 4);
  for (let z = Z.z0; z < Z.z1; z += 5) {
    const zc = z + 2.5;
    for (let y = Z.yPied + 5; y < 245; y += 5) {
      const xf = faceFalaise(y + 2.5, zc, -1);
      if (faceFalaise(y + 4.9, zc, -1) !== xf || faceFalaise(y + 0.1, zc, -1) !== xf) continue;
      const hz = hash2(Math.floor(z / 5), Math.floor(y / 5), 791);
      // corniches : lits durs tous les ≈ 20 m, qui avancent de 1,5 à 3,5 m
      const lit = Math.floor((y + 7 * vnoise(z / 30, 0, 792)) / 20);
      const yl = lit * 20 + 6 * hash2(lit, 3, 793);
      if (yl >= y && yl < y + 5 && hash2(Math.floor(z / 15), lit, 794) > 0.25) {
        const d = 1.5 + 2 * hash2(Math.floor(z / 5), lit, 795), e = 1 + 1.2 * hash2(lit, Math.floor(z / 10), 796);
        if (libre(yl - 1, yl + e, z, z + 5))
          pave(t, [xf - 0.5, yl, z], [xf + d, yl + e, z + 5], { cote: ['strate', 'paroi'], haut: ['rocheFissure', 'roche'] }, { px: 8, teinte: roche, lumBas: 0.5, graine: lit });
      } else if (hz > 0.86) {
        // bloc en saillie
        const sz = 2 + 2.5 * hash2(Math.floor(z / 5), Math.floor(y / 5), 797), d = 1 + 2 * hash2(Math.floor(y / 5), Math.floor(z / 5), 798);
        const y0 = y + (5 - sz) * hash2(z, y, 799);
        if (libre(y0, y0 + sz, z, z + 5))
          pave(t, [xf - 0.5, y0, z + 0.5], [xf + d, y0 + sz, z + 0.5 + Math.min(4.5, sz)], { cote: ['paroi', 'strate'], haut: ['roche'] }, { px: 8, teinte: roche, lumBas: 0.55, graine: y });
      } else if (hz < 0.1) {
        // fissure : trait sombre vertical, légèrement en saillie pour ne pas clignoter
        const zf = z + 1 + 3 * hash2(y, z, 800), lf = 4 + 9 * hash2(z, y, 801);
        pave(t, [xf, y, zf], [xf + 0.12, Math.min(y + lf, 248), zf + 0.35], 'blanc', { teinte: 0.05 });
      }
    }
  }
  geoRelief = t.geometrie();
  return geoRelief;
}
