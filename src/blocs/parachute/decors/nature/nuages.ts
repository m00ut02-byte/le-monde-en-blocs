import React from 'react';
import * as THREE from 'three';
import { hash2 } from '../../../kit/noise';
import type { V3 } from '../../../kit/camera';

// NUAGES EN BLOCS : cumulus faits de cubes (base plate, dessus bourgeonnant), une géométrie par « graine »
// (mémorisée au niveau du module), posée autant de fois qu'on veut à des tailles de bloc différentes.
// La couleur est dans les sommets (dessus blanc, flancs à peine gris, dessous bleuté, plus sombre vers la base) ;
// la matière réagit au soleil du Stage (flanc au soleil doré, flanc à l'ombre bleu) et à la brume (profondeur).

const geos = new Map<string, THREE.BufferGeometry>();
const c = new THREE.Color();
const BLANC = new THREE.Color('#ffffff'), GRIS = new THREE.Color('#e6ebf4'), DESSOUS = new THREE.Color('#8fa0c0');

/**
 * Géométrie d'un nuage (en unités de bloc, centrée en x et z, base à y = 0). `petit` = lambeau de quelques blocs.
 * Largeur : environ 18 blocs (grand) ou 7 (petit).
 */
export function geometrieNuage(graine: number, petit = false): THREE.BufferGeometry {
  const cle = `${graine}:${petit ? 1 : 0}`;
  const deja = geos.get(cle);
  if (deja) return deja;
  const SX = petit ? 9 : 24, SY = petit ? 5 : 10, SZ = petit ? 6 : 12;
  const h = (n: number) => hash2(graine * 31 + n, graine * 7 - n, 601);
  const nb = petit ? 2 : 4 + Math.floor(h(0) * 3);
  const boules: number[][] = [];
  for (let n = 0; n < nb; n++) {
    const rx = petit ? 1.8 + h(n * 5 + 1) * 1.4 : 3.2 + h(n * 5 + 1) * 3.2;
    const ry = petit ? 1.2 + h(n * 5 + 2) * 0.9 : 2.2 + h(n * 5 + 2) * 3.4;
    const rz = petit ? 1.5 + h(n * 5 + 3) : 2.6 + h(n * 5 + 3) * 2.2;
    const cx = rx + 0.5 + h(n * 5 + 4) * (SX - 2 * rx - 1);
    const cz = SZ / 2 + (h(n * 5 + 5) - 0.5) * (SZ - 2 * rz - 1);
    boules.push([cx, petit ? 1.4 : 2.2, cz, rx, ry, rz]);
  }
  const plein = new Uint8Array(SX * SY * SZ);
  const I = (x: number, y: number, z: number) => x + SX * (z + SZ * y);
  let yMax = 1;
  for (let y = 0; y < SY; y++)
    for (let z = 0; z < SZ; z++)
      for (let x = 0; x < SX; x++)
        for (const [cx, cy, cz, rx, ry, rz] of boules) {
          const dy = y + 0.5 < cy ? (cy - y - 0.5) / (ry * 0.4) : (y + 0.5 - cy) / ry;
          if (((x + 0.5 - cx) / rx) ** 2 + dy * dy + ((z + 0.5 - cz) / rz) ** 2 < 1) {
            plein[I(x, y, z)] = 1;
            if (y > yMax) yMax = y;
            break;
          }
        }
  const at = (x: number, y: number, z: number) => (x < 0 || y < 0 || z < 0 || x >= SX || y >= SY || z >= SZ ? 0 : plein[I(x, y, z)]);
  const pos: number[] = [], nor: number[] = [], col: number[] = [], idx: number[] = [];
  let nv = 0;
  const F: { n: V3; q: V3[] }[] = [
    { n: [0, 1, 0], q: [[0, 1, 0], [0, 1, 1], [1, 1, 1], [1, 1, 0]] },
    { n: [0, -1, 0], q: [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]] },
    { n: [1, 0, 0], q: [[1, 0, 1], [1, 0, 0], [1, 1, 0], [1, 1, 1]] },
    { n: [-1, 0, 0], q: [[0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 0]] },
    { n: [0, 0, 1], q: [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]] },
    { n: [0, 0, -1], q: [[1, 0, 0], [0, 0, 0], [0, 1, 0], [1, 1, 0]] },
  ];
  for (let y = 0; y < SY; y++)
    for (let z = 0; z < SZ; z++)
      for (let x = 0; x < SX; x++) {
        if (!plein[I(x, y, z)]) continue;
        for (let fi = 0; fi < 6; fi++) {
          const f = F[fi];
          if (at(x + f.n[0], y + f.n[1], z + f.n[2])) continue;
          for (const q of f.q) {
            pos.push(x + q[0] - SX / 2, y + q[1], z + q[2] - SZ / 2);
            nor.push(f.n[0], f.n[1], f.n[2]);
            const haut = (y + q[1]) / (yMax + 1);
            if (fi === 0) c.copy(BLANC);
            else if (fi === 1) c.copy(DESSOUS);
            else c.copy(DESSOUS).lerp(GRIS, Math.min(1, haut * 1.5));
            col.push(c.r, c.g, c.b);
          }
          idx.push(nv, nv + 1, nv + 2, nv, nv + 2, nv + 3);
          nv += 4;
        }
      }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeBoundingSphere();
  geos.set(cle, g);
  return g;
}

let mat: THREE.MeshStandardMaterial | null = null;
/** Matière des nuages : mate, un peu lumineuse par elle-même (un nuage n'a jamais de face noire). */
export function matiereNuage(): THREE.MeshStandardMaterial {
  mat ??= new THREE.MeshStandardMaterial({ vertexColors: true, color: '#b2b2b2', roughness: 1, metalness: 0, envMapIntensity: 0, emissive: '#7f93b8', emissiveIntensity: 0.5 });
  return mat;
}

export type PoseNuage = {
  graine: number;
  /** centre de la base */
  at: V3;
  /** taille d'un bloc du nuage (unités) */
  bloc: number;
  /** étirement en largeur (défaut 1) */
  etire?: number;
  petit?: boolean;
};

/** Pose une liste de nuages (aucune ombre portée : ils sont trop loin ou trop légers). */
export const Nuages: React.FC<{ liste: PoseNuage[] }> = ({ liste }) =>
  React.createElement(
    'group',
    null,
    liste.map((n, i) =>
      React.createElement('mesh', {
        key: i,
        geometry: geometrieNuage(n.graine, n.petit),
        material: matiereNuage(),
        position: n.at,
        scale: [n.bloc * (n.etire ?? 1), n.bloc, n.bloc],
      }),
    ),
  );

/**
 * Nuages lointains d'un décor au sol : un anneau de cumulus à plusieurs distances (350 à 1500 unités) et plusieurs
 * altitudes, autour du point `centre`. Déterministe ; `graine` change le tirage.
 */
export function anneauNuages(centre: V3, graine = 0, nombre = 22, altitude = 300): PoseNuage[] {
  const out: PoseNuage[] = [];
  for (let n = 0; n < nombre; n++) {
    const h = (k: number) => hash2(n * 13 + k, graine * 17 + k * 3, 611);
    const ang = ((n + h(1) * 0.8) / nombre) * Math.PI * 2;
    const loin = h(2);
    const d = 380 + loin * loin * 1150;
    out.push({
      graine: 1 + Math.floor(h(3) * 7),
      at: [centre[0] + Math.sin(ang) * d, centre[1] + altitude * (0.75 + h(4) * 0.9) + d * 0.1, centre[2] - Math.cos(ang) * d],
      bloc: (6 + h(5) * 6) * (0.6 + d / 1300),
      etire: 1 + h(6) * 0.8,
    });
  }
  return out;
}
