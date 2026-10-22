import * as THREE from 'three';
import { fbm, hash2 } from '../../../kit/noise';
import type { V3 } from '../../../kit/camera';
import { Colonne, construireChamp } from './sable';

// Géométrie du cercle du poisson-globe, AUX COTES DU CONTRAT (repère local, 1 unité = 10 cm) :
// diamètre 20 ; couronne r 4 → 10 en 28 sillons rayonnants (creux −0,35, crêtes jusqu'à +0,35, la plus haute au bord) ;
// centre r < 4 en labyrinthe de petits sillons (0,1), sable plus clair. Construit une seule fois (module).

export const NB_SILLONS = 28;
export const R_CENTRE = 4;
export const R_BORD = 10;
export const R_MAILLE = 11.8;
const COTE = 0.18;
/** part de `progres` consacrée aux rayons (le labyrinthe vient ensuite) */
export const PART_RAYONS = 0.84;

const TAU = Math.PI * 2;
const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** Hauteur d'une crête de sillon au rayon r (monte vers le bord). */
export const hauteurCrete = (r: number) => 0.16 + 0.14 * Math.min(1, Math.max(0, (r - R_CENTRE) / 6));
/** Hauteur de base (sable presque lisse, petites rides) au point local (x, z). */
export const hauteurBase = (x: number, z: number) => 0.022 * Math.sin(x * 1.9 + Math.sin(z * 0.6) * 1.4);

function colonne(x: number, z: number): Colonne | null {
  const r = Math.hypot(x, z);
  if (r > R_MAILLE) return null;
  const hB = hauteurBase(x, z);
  const th = (Math.atan2(z, x) + TAU) % TAU;
  const ks = (th / TAU) * NB_SILLONS;
  const k = Math.floor(ks), s = ks - k;
  const tint = 0.97 + 0.05 * hash2(Math.floor(x * 3), Math.floor(z * 3), 7);
  const tRayon = (u: number) => ((k + 0.08 + 0.84 * u) / NB_SILLONS) * PART_RAYONS;
  if (r < 3.7) {
    // labyrinthe : lignes de niveau d'un champ tortueux qui monte avec r (méandres presque concentriques)
    const n = fbm(x * 0.32 + 7.3, z * 0.32 - 2.1, 3, 3) * 2.6 + r * 0.95;
    const fr = n - Math.floor(n);
    const creux = Math.abs(fr - 0.5) < 0.13;
    const hF = creux ? -0.1 : 0.035;
    const ordre = PART_RAYONS + 0.02 + 0.11 * (1 - r / 3.7) + 0.02 * hash2(Math.floor(x * 2), Math.floor(z * 2), 3);
    return { hF, ordre, genre: 2, hB, teinte: tint * 1.0 };
  }
  // profil d'un sillon rayonnant : creux au milieu de la part angulaire, crêtes sur les limites
  const d = Math.abs(s - 0.5) * 2;
  const prof = smooth(0.18, 0.92, d);
  const fondRayon = r < 4.4 ? smooth(3.7, 4.4, r) : 1;
  const finRayon = 1 - smooth(9.7, 10.5, r);
  let hR = (-0.35 + (hauteurCrete(r) + 0.35) * prof) * fondRayon * finRayon;
  // petit anneau au bord du centre
  const anneau = 0.13 * Math.exp(-(((r - 3.95) / 0.28) ** 2));
  // grande crête du bord
  const bord = 0.36 * Math.exp(-(((r - 10.25) / 0.42) ** 2));
  // talus de sable rejeté à l'extérieur
  const talus = r > 10.25 ? 0.07 * (1 - smooth(10.6, R_MAILLE - 0.1, r)) : 0;
  let hF = Math.max(hR, anneau, bord, talus);
  if (hR < 0 && bord < 0.2) hF = hR + bord + anneau;
  hF = Math.round(hF * 1000) / 1000;
  const u = Math.min(1, Math.max(0, (r - R_CENTRE) / 6.6));
  const ordre = r > 10 ? tRayon(1) : r < 4.2 ? tRayon(0) : tRayon(u);
  return { hF, ordre, genre: 1, hB, teinte: tint };
}

let geoCache: THREE.BufferGeometry | null = null;
/** Géométrie partagée du cercle (construite à la première demande). */
export function geometrieCercle(): THREE.BufferGeometry {
  if (geoCache) return geoCache;
  const n = Math.ceil((R_MAILLE * 2) / COTE) + 1;
  const x0 = -(n * COTE) / 2;
  geoCache = construireChamp({
    x0,
    z0: x0,
    nx: n,
    nz: n,
    c: COTE,
    parTuile: 4,
    tuiles: ['sableFin', 'sableFinB'],
    pied: -0.35,
    col: (i, j) => colonne(x0 + (i + 0.5) * COTE, x0 + (j + 0.5) * COTE),
    graine: 9,
  });
  return geoCache;
}

// ——— Coquillages (sur les crêtes) ———
export type Coquillage = { r: number; th: number; h: number; seuil: number; taille: number; rot: number; roule: number; teinte: string };
let coqCache: Coquillage[] | null = null;
export function coquillages(): Coquillage[] {
  if (coqCache) return coqCache;
  const l: Coquillage[] = [];
  const teintes = ['#e8e3d6', '#e2dccd', '#ead9cf', '#dfe2da'];
  let n = 0;
  for (let k = 0; k < NB_SILLONS; k++) {
    for (const r of [5.3, 6.7, 8.1, 9.3]) {
      const th = (k / NB_SILLONS) * TAU + (hash2(k, r * 10, 1) - 0.5) * 0.02;
      l.push({ r, th, h: hauteurCrete(r), seuil: 0, taille: 0.8 + 0.5 * hash2(k, r * 10, 2), rot: hash2(k, r * 10, 3) * 3, roule: hash2(k, r * 10, 4), teinte: teintes[n++ % 4] });
    }
    for (const dt of [0.25, 0.75]) {
      const th = ((k + dt) / NB_SILLONS) * TAU;
      l.push({ r: 10.25, th, h: 0.36, seuil: 0, taille: 0.9 + 0.5 * hash2(k, dt * 10, 5), rot: hash2(k, dt * 10, 6) * 3, roule: hash2(k, dt * 10, 7), teinte: teintes[n++ % 4] });
    }
  }
  // ordre d'apparition : sillon après sillon, avec un peu de désordre
  l.forEach((c, i) => (c.seuil = Math.min(0.97, (c.th / TAU) * 0.85 + 0.12 * hash2(i, 0, 11))));
  coqCache = l;
  return l;
}

// ——— Repères ———
export type PlaceCercle = { at?: V3; yaw?: number; echelle?: number };
/** Point local (x, y, z) du cercle → monde, selon at / yaw (degrés) / echelle. */
export function versMonde(p: V3, o: PlaceCercle): V3 {
  const a = ((o.yaw ?? 0) * Math.PI) / 180, e = o.echelle ?? 1, at = o.at ?? [0, 0, 0];
  const x = p[0] * Math.cos(a) + p[2] * Math.sin(a), z = -p[0] * Math.sin(a) + p[2] * Math.cos(a);
  return [at[0] + x * e, at[1] + p[1] * e, at[2] + z * e];
}
const polaire = (r: number, th: number, y: number): V3 => [r * Math.cos(th), y, r * Math.sin(th)];

export type ReperesCercle = {
  centre: V3;
  /** place des œufs (centre, sur le sable du labyrinthe) */
  oeufs: V3;
  /** sommet de chaque crête à r = 7 (28 points) */
  cretes: V3[];
  /** point de la grande crête du bord pour chaque sillon */
  bord: V3[];
  /** rayon du cercle dans le monde (10 × echelle) */
  rayon: number;
  /** sillon en cours selon `progres` : index, départ (r = 4), pointe de labour, yaw (degrés) pour regarder vers l'extérieur, phase locale 0…1 ; null au labyrinthe ou fini */
  sillon: { k: number; depart: V3; pointe: V3; yaw: number; u: number } | null;
};

export function reperesCercle(o: PlaceCercle & { progres?: number }): ReperesCercle {
  const p = o.progres ?? 1;
  const cretes = Array.from({ length: NB_SILLONS }, (_, k) => versMonde(polaire(7, (k / NB_SILLONS) * TAU, hauteurCrete(7)), o));
  const bord = Array.from({ length: NB_SILLONS }, (_, k) => versMonde(polaire(10.25, ((k + 0.5) / NB_SILLONS) * TAU, 0.36), o));
  let sillon: ReperesCercle['sillon'] = null;
  if (p < PART_RAYONS) {
    const ks = (p / PART_RAYONS) * NB_SILLONS;
    const k = Math.floor(ks);
    const u = Math.min(1, Math.max(0, (ks - k - 0.08) / 0.84));
    const th = ((k + 0.5) / NB_SILLONS) * TAU;
    const r = R_CENTRE + 6.6 * u;
    // yaw : un personnage regarde +Z à yaw 0 ; direction (cos th, sin th) en local, puis yaw du cercle
    const yaw = (Math.atan2(Math.cos(th), Math.sin(th)) * 180) / Math.PI + (o.yaw ?? 0);
    sillon = { k, depart: versMonde(polaire(R_CENTRE, th, -0.3), o), pointe: versMonde(polaire(r, th, -0.3 * Math.min(1, u * 4)), o), yaw, u };
  }
  return { centre: versMonde([0, 0, 0], o), oeufs: versMonde([0, 0.04, 0], o), cretes, bord, rayon: R_BORD * (o.echelle ?? 1), sillon };
}
