import React from 'react';
import { B } from '../../../kit/voxel';
import { fbm, hash2, vnoise } from '../../../kit/noise';
import { VoxelWorld } from '../../../kit/World';
import type { V3 } from '../../../kit/camera';
import { clamp, GrillePlancher, nuanceNature, sm, teinteNature } from './outils';

// LE RELIEF de la vallée de l'Idaho (coordonnées MONDE de la vallée : centre de la prairie à l'origine, dessus de
// la prairie à y = 0, +X = est, +Z = sud) et les MONTAGNES LOINTAINES en gros blocs (1 cellule = 8 unités) qui
// ferment l'horizon. La même fonction `relief` sert à la zone détaillée (nature/terrainVallee.ts) et au lointain :
// les deux se raccordent.
//   - la vallée court du nord (elle remonte et se referme sur un massif) au sud (elle reste ouverte) ;
//   - les grands sommets rocheux sont au nord, à l'est et à l'ouest ; le sud-est et le sud-ouest restent bas :
//     c'est par là que passe le soleil rasant du matin et du soir (sinon toute la prairie serait à l'ombre).

/** x de l'axe de la vallée pour un z. */
export const axeVallee = (z: number) => 10 * Math.sin(z / 90);
/** demi-largeur du fond plat (50 à la prairie, 26 plus au nord, 0 quand la vallée se referme). */
export const demiLargeur = (z: number) => (26 + 24 * sm(-150, -70, z)) * sm(-340, -236, z);
/** altitude du fond de vallée (0 à la prairie ; il remonte vers le nord). */
export const plancher = (z: number) => (z > -120 ? 0 : (-120 - z) * 0.07 + 0);

/** Altitude continue du terrain au point (x, z) (sans les arbres). */
export function relief(x: number, z: number): number {
  const d = Math.abs(x - axeVallee(z));
  const w = demiLargeur(z);
  const b = plancher(z);
  const e = Math.max(0, d - w);
  // hauteur des sommets : des cimes isolées séparées par de larges cols, plus haut au nord, bas au sud-est et au sud-ouest
  const a = fbm(x / 170 + 7.1, z / 170 - 2.3, 311, 4);
  const cime = sm(0.4, 0.74, a);
  const dist = Math.hypot(x, z) || 1;
  const versNord = -z / dist;
  const ouverture = 0.3 + 0.7 * sm(-0.55, 0.35, versNord);
  const crete = (38 + 250 * Math.pow(cime, 1.5)) * ouverture;
  // profil en travers : pied de versant doux, pente qui se redresse jusqu'à la crête (e ≈ 380), puis redescend
  const u = clamp(e / 380, 0, 1);
  const travers = Math.pow(u, 1.55) * (1 - 0.5 * sm(430, 760, e));
  // la vallée se referme au nord sur un massif
  const fermeture = Math.pow(sm(-250, -610, z), 1.25) * (1 - 0.35 * sm(-760, -1050, z));
  let h = crete * Math.max(travers, fermeture);
  // ravines et épaules à moyenne échelle (nulles au bord du fond de vallée)
  h += (fbm(x / 70, z / 70, 301, 3) - 0.5) * 34 * Math.max(sm(0, 130, e), sm(-250, -400, z));
  if (d <= w) return b;
  return b + Math.max(0, h);
}

/** Limite supérieure de la forêt (altitude au-dessus du fond de vallée). */
export const limiteForet = (x: number, z: number) => 88 + 50 * (fbm(x / 120, z / 120, 321, 2) - 0.5);

// ——— Montagnes lointaines (gros blocs) ———
/** emprise (monde) des montagnes lointaines et altitude de leur plancher */
export const LOINTAIN = { x0: -920, z0: -1120, y0: -24, etendue: 1840 };

export type Sommet = { at: V3; hauteur: number };
export type Trou = { x0: number; x1: number; z0: number; z1: number };
type Montagnes = { grille: GrillePlancher; sommets: Sommet[]; ech: number };
const cache = new Map<string, Montagnes>();

/**
 * Grille des montagnes lointaines (mémorisée). `ech` = taille d'un gros bloc (unités). `trou` = emprise (monde) à
 * laisser vide au centre : la zone détaillée de la vallée ; sans trou, le fond de vallée est rempli (herbe, ruban
 * d'eau de `riviere`) : c'est le paysage vu du ciel.
 */
export function getMontagnes(ech: number, trou?: Trou, riviere?: (z: number) => number): Montagnes {
  const cle = `${ech}:` + (trou ? `${trou.x0},${trou.x1},${trou.z0},${trou.z1}` : 'plein');
  const deja = cache.get(cle);
  if (deja) return deja;
  const ECH = ech;
  const NX = Math.ceil(LOINTAIN.etendue / ECH), NZ = NX, NY = Math.ceil(350 / ECH) + 3;
  const g = new GrillePlancher(NX, NY, NZ);
  const H = new Int16Array(NX * NZ);
  const haut = (i: number, k: number) => H[clamp(i, 0, NX - 1) + NX * clamp(k, 0, NZ - 1)];
  for (let k = 0; k < NZ; k++)
    for (let i = 0; i < NX; i++) {
      const x = LOINTAIN.x0 + (i + 0.5) * ECH, z = LOINTAIN.z0 + (k + 0.5) * ECH;
      H[i + NX * k] = clamp(Math.round((relief(x, z) - LOINTAIN.y0) / ECH) - 1, 0, NY - 4);
    }
  const raide = Math.max(2, Math.round(20 / ECH));
  for (let k = 0; k < NZ; k++)
    for (let i = 0; i < NX; i++) {
      const x = LOINTAIN.x0 + (i + 0.5) * ECH, z = LOINTAIN.z0 + (k + 0.5) * ECH;
      if (trou && x > trou.x0 + ECH && x < trou.x1 - ECH && z > trou.z0 + ECH && z < trou.z1 - ECH) continue;
      let h = H[i + NX * k];
      // contre la zone détaillée : un cran plus bas, pour ne jamais dépasser du terrain fin
      if (trou && x > trou.x0 && x < trou.x1 && z > trou.z0 && z < trou.z1) h = Math.max(0, h - 1);
      const alt = relief(x, z) - plancher(z);
      const pente = Math.max(Math.abs(haut(i + 1, k) - haut(i - 1, k)), Math.abs(haut(i, k + 1) - haut(i, k - 1)));
      const lim = limiteForet(x, z);
      const fond = z > -232 && Math.abs(x - axeVallee(z)) <= demiLargeur(z);
      let id: number;
      if (fond) id = B.grass;
      else if (alt < lim && pente <= raide * 2) id = B.spruce;
      else if (alt < lim + 26 && pente <= raide) id = hash2(i, k, 331) > 0.5 ? B.grass : B.coarse;
      else id = vnoise((i * ECH) / 40, (k * ECH) / 40, 332) > 0.74 ? B.gravel : B.stone;
      const bas = Math.max(0, Math.min(h, haut(i - 1, k), haut(i + 1, k), haut(i, k - 1), haut(i, k + 1)) - 1);
      g.plancher[i + NX * k] = bas;
      for (let y = bas; y <= h; y++) g.set(i, y, k, y === h ? id : id === B.spruce ? B.spruce : B.stone);
      // forêt : canopée hérissée (un ou deux blocs de plus ici et là : chaque gros bloc est une cime)
      if (id === B.spruce) {
        const r = hash2(i * 3, k * 7, 333);
        if (r > 0.45) g.set(i, h + 1, k, B.spruce);
        if (r > 0.86) g.set(i, h + 2, k, B.spruce);
      }
      // rivière au fond de la vallée (seulement dans la version sans trou)
      if (fond && riviere && !trou && Math.abs(x - riviere(z)) < Math.max(ECH * 0.75, 5)) g.set(i, h, k, B.water);
    }
  // sommets : les plus hauts points, espacés d'au moins 160 unités
  const cand: Sommet[] = [];
  for (let k = 2; k < NZ - 2; k++)
    for (let i = 2; i < NX - 2; i++) {
      const h = H[i + NX * k];
      if (h * ECH < 150) continue;
      if (h < haut(i + 1, k) || h < haut(i - 1, k) || h < haut(i, k + 1) || h < haut(i, k - 1)) continue;
      cand.push({ at: [LOINTAIN.x0 + (i + 0.5) * ECH, LOINTAIN.y0 + (h + 1) * ECH, LOINTAIN.z0 + (k + 0.5) * ECH], hauteur: LOINTAIN.y0 + (h + 1) * ECH });
    }
  cand.sort((p, q) => q.hauteur - p.hauteur);
  const sommets: Sommet[] = [];
  for (const c of cand) {
    if (sommets.length >= 8) break;
    if (sommets.every((s) => Math.hypot(s.at[0] - c.at[0], s.at[2] - c.at[2]) > 160)) sommets.push(c);
  }
  const m = { grille: g, sommets, ech };
  cache.set(cle, m);
  return m;
}

// Teinte des gros blocs lointains : mêmes règles que le terrain fin, sans détail bloc par bloc (une fonction par échelle, mémorisée).
const teintes = new Map<number, { t: (x: number, y: number, z: number, id: number) => number; n: (x: number, y: number, z: number, id: number) => readonly [number, number, number] }>();
function teintesLoin(ech: number) {
  let v = teintes.get(ech);
  if (!v) {
    const k = ech / 4;
    v = { t: (x, y, z, id) => teinteNature(x * k, y, z * k, id), n: (x, y, z, id) => nuanceNature(x * k, y, z * k, id) };
    teintes.set(ech, v);
  }
  return v;
}

/**
 * Les montagnes lointaines, posées en coordonnées de la vallée. `ech` : taille des gros blocs (défaut 5 autour de la
 * zone détaillée, 8 pour le paysage vu du ciel). `trou`, `riviere` : voir getMontagnes.
 */
export const Montagnes: React.FC<{ ech?: number; trou?: Trou; riviere?: (z: number) => number }> = ({ ech = 5, trou, riviere }) => {
  const m = getMontagnes(ech, trou, riviere);
  const tn = teintesLoin(ech);
  return React.createElement(
    'group',
    { position: [LOINTAIN.x0, LOINTAIN.y0, LOINTAIN.z0], scale: ech },
    React.createElement(VoxelWorld, { grid: m.grille, tint: tn.t, nuance: tn.n }),
  );
};
