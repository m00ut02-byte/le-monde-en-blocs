import * as THREE from 'three';
import { pixelTexture, rnd } from '../../kit/textures';
import type { FaceKey } from '../../kit/rig';
import type { V3 } from '../../kit/camera';
import type { Tons } from './palette';
import { EtatVisage, VH, VW, cleVisage, pixelsVisage } from './visage';

// Le corps de la mascotte : une petite planète en blocs, mesurée en PIXELS-PLANÈTE (diamètre 24).
// C'est une boule en tranches : de face, un vrai cercle en pixels ; le devant est tronqué par une plaque
// ronde de 20 pixels (le visage, 83 % du diamètre) et le bord descend en 3 paliers en retrait d'un pixel
// (20 → 22 → 24), si bien que le pourtour se lit comme la courbure d'une sphère et non comme une tranche.
// Le dos est arrondi de la même façon. Chaque tranche est un jeu de pavés du kit emboîtés.
//
// La couleur de chaque pixel est une fonction de sa position 3D (carte des continents + modelé peint :
// anneaux plus sombres sur le pourtour, croissant d'ombre en bas à droite). La même fonction colore
// la 3D et la version à plat : les deux dessins sont identiques au pixel près.

/** Diamètre et rayon de la planète en pixels-planète. */
export const DIAMETRE = 24;
export const RAYON = DIAMETRE / 2;
/** Plan z de la plaque du visage. */
export const Z_VISAGE = 7;

export type Pave = { taille: V3; centre: V3 };
type Tranche = { d: number; z0: number; z1: number };

/** Les tranches, de l'avant vers l'arrière : diamètre du disque et épaisseur. */
const TRANCHES: Tranche[] = [
  { d: 20, z0: 5, z1: 7 }, // la plaque du visage
  { d: 22, z0: 3, z1: 5 }, // 1er palier
  { d: 24, z0: -3, z1: 3 }, // le plus grand cercle
  { d: 22, z0: -5, z1: -3 },
  { d: 20, z0: -7, z1: -5 },
  { d: 16, z0: -9, z1: -7 },
  { d: 12, z0: -10, z1: -9 },
];

/** Largeur (en pixels) de chaque rangée d'un disque en pixels de diamètre d. */
export function rangees(d: number): number[] {
  const r2 = (d / 2) ** 2 + 0.6;
  return Array.from({ length: d }, (_, j) => {
    const y = j + 0.5 - d / 2;
    let w = 0;
    for (let i = 0; i < d; i++) if ((i + 0.5 - d / 2) ** 2 + y * y <= r2) w++;
    return w;
  });
}

const dansDisque = (d: number, x: number, y: number) => x * x + y * y <= (d / 2) ** 2 + 0.6;

/** Un disque en pixels = quelques pavés emboîtés (un par largeur de rangée), centrés. */
function pavesTranche(t: Tranche): Pave[] {
  const r = rangees(t.d);
  const largeurs = [...new Set(r)].sort((a, b) => a - b);
  return largeurs.map((w) => ({ taille: [w, r.filter((x) => x >= w).length, t.z1 - t.z0] as V3, centre: [0, 0, (t.z0 + t.z1) / 2] as V3 }));
}

/** Tous les pavés du corps (une quarantaine), centrés sur le centre de la planète. */
export const PAVES: Pave[] = TRANCHES.flatMap(pavesTranche);

// ---------------------------------------------------------------------------------------------
// La carte : deux continents dessinés à la main (vue de face, 24 × 24), une petite calotte de glace.
// Le continent du nord-ouest mord de 2-3 pixels sur le visage en haut à gauche, celui du sud-est en bas
// à droite : la silhouette « planète » reste lisible même quand on ne voit que le visage.
// ---------------------------------------------------------------------------------------------

const CARTE = [
  '........TTT.GGGG........',
  '......TTTTT.GGG.........',
  '.....TTTTTTT............',
  '....TTTTTTTT............',
  '...TTTTTT...............',
  '..TTTTT.................',
  '.TTTTT..................',
  '.TTTTTT.................',
  'TTTT....................',
  'TTTT....................',
  'TTT.....................',
  'TTT.....................',
  'TT......................',
  'T......................T',
  '.....................TTT',
  '....................TTTT',
  '...................TTTT.',
  '.................TTTTTT.',
  '................TTTTTT..',
  '...............TTTTTT...',
  '.............TTTTTTT....',
  '............TTTTTTT.....',
  '............TTTTTT......',
  '............TTTT........',
];

export type Matiere = 'mer' | 'terre' | 'glace';

/** Matière au point (x, y) de la vue de face (pixels-planète, centre au milieu). dos = carte retournée. */
export function matiereXY(x: number, y: number, dos = false): Matiere {
  const col = Math.max(0, Math.min(DIAMETRE - 1, Math.floor((dos ? -x : x) + RAYON)));
  const lig = Math.max(0, Math.min(DIAMETRE - 1, Math.floor(RAYON - y)));
  const c = CARTE[lig][col];
  return c === 'T' ? 'terre' : c === 'G' ? 'glace' : 'mer';
}

// ---------------------------------------------------------------------------------------------
// Le modelé peint
// ---------------------------------------------------------------------------------------------

/** Direction de la lumière peinte (haut-gauche, vers nous) : la même que la lumière principale du studio. */
const LUM: V3 = (() => {
  const v: V3 = [-0.35, 0.45, 0.82];
  const l = Math.hypot(...v);
  return [v[0] / l, v[1] / l, v[2] / l];
})();

const hex2 = (v: number) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0');
/** Multiplie la luminosité d'une couleur (grain léger par bloc). */
const nuancer = (c: string, k: number) => `#${hex2(parseInt(c.slice(1, 3), 16) * k)}${hex2(parseInt(c.slice(3, 5), 16) * k)}${hex2(parseInt(c.slice(5, 7), 16) * k)}`;

/**
 * Couleur du pixel de surface situé en p (pixels-planète), de normale n.
 * - palier : 0 sur la plaque du visage, 1 sur le 1er palier, 2 au-delà (pourtour, flancs, dos) ;
 * - ombre : 0, 1 ou 2 selon l'orientation de la « sphère » par rapport à la lumière peinte (par bloc de 2 px).
 */
export function couleurSurface(p: V3, n: V3, tons: Tons): string {
  // le point juste sous la surface, et son bloc de 2 pixels
  const q: V3 = [p[0] - 0.5 * n[0], p[1] - 0.5 * n[1], p[2] - 0.5 * n[2]];
  const b: V3 = [Math.floor(q[0] / 2), Math.floor(q[1] / 2), Math.floor(q[2] / 2)];
  const face = n[2] > 0.5;
  const dos = q[2] < -4;
  const palier = !face ? 2 : p[2] >= Z_VISAGE - 0.01 ? 0 : p[2] >= Z_VISAGE - 2.01 ? 1 : 2;
  // éclairement de la sphère au centre du bloc
  const c: V3 = [b[0] * 2 + 1, b[1] * 2 + 1, face ? p[2] : b[2] * 2 + 1];
  const l = Math.hypot(...c) || 1;
  const hb = rnd('mondo', b[0] + 40, b[1] + 40, b[2] + 40);
  const lambert = (c[0] * LUM[0] + c[1] * LUM[1] + c[2] * LUM[2]) / l + (hb - 0.5) * 0.06;
  const ombre = lambert < 0 ? 2 : lambert < 0.27 ? 1 : 0;
  const m = matiereXY(q[0], q[1], dos);
  let couleur: string;
  if (m === 'glace') couleur = tons.glace[ombre > 0 || palier === 2 ? 1 : 0];
  else if (m === 'terre') couleur = tons.terre[Math.min(3, (palier === 0 ? 0 : 1) + ombre)];
  else couleur = tons.mer[Math.min(4, palier + ombre)];
  // grain très léger (± grain) par bloc, jamais sur la plaque du visage
  if (tons.grain && palier > 0) couleur = nuancer(couleur, 1 + (rnd('grain', b[0] + 40, b[1] + 40, b[2] + 40) - 0.5) * 2 * tons.grain);
  return couleur;
}

/** Point 3D et normale d'un pixel (i, j) d'une face de pavé — orientation des UV de BoxGeometry. */
function pointFace(pave: Pave, k: FaceKey, i: number, j: number, w: number, h: number): { p: V3; n: V3 } {
  const [sx, sy, sz] = pave.taille, [cx, cy, cz] = pave.centre;
  const a = (i + 0.5) / w - 0.5, b = 0.5 - (j + 0.5) / h;
  switch (k) {
    case 'pz':
      return { p: [cx + a * sx, cy + b * sy, cz + sz / 2], n: [0, 0, 1] };
    case 'nz':
      return { p: [cx - a * sx, cy + b * sy, cz - sz / 2], n: [0, 0, -1] };
    case 'px':
      return { p: [cx + sx / 2, cy + b * sy, cz - a * sz], n: [1, 0, 0] };
    case 'nx':
      return { p: [cx - sx / 2, cy + b * sy, cz + a * sz], n: [-1, 0, 0] };
    case 'py':
      return { p: [cx + a * sx, cy + sy / 2, cz - b * sz], n: [0, 1, 0] };
    default:
      return { p: [cx + a * sx, cy - sy / 2, cz + b * sz], n: [0, -1, 0] };
  }
}

const tailleFace = (pave: Pave, k: FaceKey): [number, number] => {
  const [sx, sy, sz] = pave.taille;
  return k === 'pz' || k === 'nz' ? [sx, sy] : k === 'px' || k === 'nx' ? [sz, sy] : [sx, sz];
};

const cache = new Map<string, THREE.CanvasTexture>();
const memo = (cle: string, faire: () => THREE.CanvasTexture) => {
  let t = cache.get(cle);
  if (!t) cache.set(cle, (t = faire()));
  return t;
};

const FACES: FaceKey[] = ['px', 'nx', 'py', 'ny', 'pz', 'nz'];
let numeroTons = 0;
const idTons = new WeakMap<Tons, number>();
const cleTons = (t: Tons) => {
  if (!idTons.has(t)) idTons.set(t, numeroTons++);
  return idTons.get(t)!;
};

/** Ce pavé porte-t-il un morceau du visage sur sa face avant ? */
const porteVisage = (i: number) => PAVES[i].centre[2] + PAVES[i].taille[2] / 2 === Z_VISAGE;

function texFace(i: number, k: FaceKey, tons: Tons, etat: EtatVisage | null): THREE.CanvasTexture {
  return memo(`${cleTons(tons)}:${i}:${k}:${etat ? cleVisage(etat) : ''}`, () => {
    const pave = PAVES[i];
    const [w, h] = tailleFace(pave, k);
    const visage = etat ? pixelsVisage(etat) : null;
    return pixelTexture(w, h, (x, y) => {
      const { p, n } = pointFace(pave, k, x, y, w, h);
      if (visage) {
        const vx = Math.floor(p[0] + VW / 2), vy = Math.floor(VH / 2 - p[1]);
        if (vx >= 0 && vx < VW && vy >= 0 && vy < VH) {
          const e = visage.get(vy * VW + vx);
          if (e) return tons.visage[e];
        }
      }
      return couleurSurface(p, n, tons);
    });
  });
}

/** Habillage complet d'un pavé du corps : la planète, et le visage sur les faces avant de la plaque. */
export function peauPave(i: number, etat: EtatVisage, tons: Tons): Record<FaceKey, THREE.Texture> {
  const s = {} as Record<FaceKey, THREE.Texture>;
  for (const k of FACES) s[k] = texFace(i, k, tons, k === 'pz' && porteVisage(i) ? etat : null);
  return s;
}

/** Côté de la lune, en pixels-planète (25 % du diamètre : elle doit se compter à 40 px). */
export const LUNE = 6;

/** La lune : un cube crème à contour bleu nuit, deux petits cratères. */
export function texLune(tons: Tons): THREE.CanvasTexture {
  return memo(`${cleTons(tons)}:lune`, () =>
    pixelTexture(LUNE, LUNE, (x, y) => couleurLune(x, y, tons)),
  );
}
export function couleurLune(x: number, y: number, tons: Tons): string {
  if (x === 0 || y === 0 || x === LUNE - 1 || y === LUNE - 1) return tons.lune.bord;
  if ((x === 2 && y === 1) || (x === 3 && y === 3) || (x === 4 && y === 3)) return tons.lune.cratere;
  return tons.lune.fond;
}

/**
 * Vue de face à plat (pour la version 2D) : la couleur de chaque pixel de la grille 24 × 24
 * (surface la plus en avant), ou null hors de la silhouette. Le visage n'y est pas : il se pose par-dessus,
 * son coin haut-gauche en (2, 2).
 */
export function vueDeFace(tons: Tons): (string | null)[] {
  const pixels: (string | null)[] = [];
  for (let j = 0; j < DIAMETRE; j++)
    for (let i = 0; i < DIAMETRE; i++) {
      const x = i + 0.5 - RAYON, y = RAYON - j - 0.5;
      const t = TRANCHES.slice(0, 3).find((tr) => dansDisque(tr.d, x, y));
      pixels.push(t ? couleurSurface([x, y, t.z1], [0, 0, 1], tons) : null);
    }
  return pixels;
}

/** Le pixel (vx, vy) de la grille du visage est-il sur la plaque ronde ? */
export const surPlaque = (vx: number, vy: number) => dansDisque(VW, vx + 0.5 - VW / 2, vy + 0.5 - VH / 2);
