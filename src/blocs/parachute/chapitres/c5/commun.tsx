import React from 'react';
import { getInputProps } from 'remotion';
import type { Cam, V3 } from '../../../kit/camera';
import { kf } from '../../../../anim/motion';
import { deplacementCastor } from '../../../castor/Castor';
import type { ActionCastor } from '../../../castor/Castor';
import { poseMondoGuide } from '../../../marque';
import type { Geste, MondoGuideProps } from '../../../marque';
import { Segment } from '../../objets';
import * as THREE from 'three';
import { hash2 } from '../../../kit/noise';
import { geometrieCubes, matiereCubes, touffe } from '../../decors/nature/outils';
import type { Cube } from '../../decors/nature/outils';

// Outils communs aux plans S10 et S11 (chapitre C5 des castors parachutés).

export const sat = (v: number) => Math.max(0, Math.min(1, v));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const mix3 = (a: V3, b: V3, t: number): V3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
export const rad = (d: number) => (d * Math.PI) / 180;
/** vecteur unitaire (x, z) d'un cap en degrés (0 = +Z, 90 = +X) */
export const versCap = (cap: number): [number, number] => [Math.sin(rad(cap)), Math.cos(rad(cap))];
/** cap (degrés) pour aller de a vers b */
export const capVers = (a: V3, b: V3) => (Math.atan2(b[0] - a[0], b[2] - a[2]) * 180) / Math.PI;
export const distXZ = (a: V3, b: V3) => Math.hypot(a[0] - b[0], a[2] - b[2]);

/**
 * Le <Castor> avance tout seul le long de son +Z local (deplacementCastor). Pour le poser en `pos` (monde) à
 * l'image locale `l`, on recule son pivot d'autant.
 */
export function pivotPour(pos: V3, cap: number, action: ActionCastor, l: number, taille = 1): V3 {
  const a = deplacementCastor(action, l, taille);
  const [sx, sz] = versCap(cap);
  return [pos[0] - sx * a, pos[1], pos[2] - sz * a];
}

/** Première image locale où l'action a parcouru `distance` (recherche simple, faite une fois au niveau du module). */
export function imagesPour(action: ActionCastor, distance: number, taille = 1, vitesse = 1): number {
  for (let l = 0; l < 2000; l++) if (deplacementCastor(action, l * vitesse, taille) >= distance) return l;
  return 2000;
}

/** Caméra d'essai : --props='{"c5cam":{"pos":[..],"target":[..],"fov":50}}' remplace la caméra du plan rendu. */
export const CAM_ESSAI = ((typeof window === 'undefined' ? {} : getInputProps()) as { c5cam?: Cam }).c5cam;

/**
 * Mondo SUSPENDU à sa lune : la lune se tient à plat au-dessus de lui, grossie, comme une petite toile de
 * parachute ; il se balance dessous. Se défait en 9 images après `fin` (la lune revient à sa place).
 */
export const suspendu =
  (o: { fin: number; periode?: number; amplitude?: number }): Geste =>
  (c) => {
    if (c.f > o.fin + 10) return null;
    const w = kf(c.f, [[o.fin, 1], [o.fin + 9, 0]]);
    const bal = Math.sin((2 * Math.PI * c.f) / (o.periode ?? 54));
    const A = o.amplitude ?? 6;
    return {
      lune: { local: [0, 23, 0], poids: w, rot: [0, 0, 0], grossit: 1 + 0.9 * w },
      luneDecal: [0, 0.03 * Math.sin((2 * Math.PI * c.f) / 23) * w, 0],
      roulis: A * bal * w,
      dep: [-0.05 * bal * w, 0, 0],
      ecrase: 0.06 * w,
    };
  };

/** Les deux suspentes entre la lune et Mondo (à dessiner tant qu'il est suspendu ; `force` 0 → 1 les fait disparaître). */
export const SuspentesMondo: React.FC<{ props: MondoGuideProps; force?: number }> = ({ props, force = 1 }) => {
  if (force <= 0.02) return null;
  const p = poseMondoGuide(props);
  if (!p.visible) return null;
  const r = p.diametre / 2;
  const cl = (p.luneCote * p.luneEchelle[0]) / 2;
  const pt = (o: V3, x: number, y: number): V3 => [o[0] + p.X[0] * x + p.Y[0] * y, o[1] + p.X[1] * x + p.Y[1] * y, o[2] + p.X[2] * x + p.Y[2] * y];
  const ep = 0.045 * p.diametre * force;
  return (
    <>
      {[-1, 1].map((s) => (
        <Segment key={s} a={pt(p.lune, s * cl * 0.85, (-p.luneCote * p.luneEchelle[1]) / 2)} b={pt(p.centre, s * r * 0.78, r * 0.92)} ep={ep} couleur="#e9e4d2" ombre={false} />
      ))}
    </>
  );
};

// ——— parterre de premier plan : fleurs et touffes d'herbe devant la caméra (le bas du cadre ne reste pas un aplat vert) ———
const PARTERRES = new Map<string, THREE.BufferGeometry>();
const TETES = ['#f6f4ea', '#f3cf3c', '#f6f4ea', '#a58be0', '#f3cf3c', '#f08a6a'];
/**
 * Fleurs et touffes semées entre `d0` et `d1` unités devant le point `origine` (x, z), le long de l'axe `axe`
 * (vecteur unitaire x, z), dans un éventail de demi-ouverture `ouverture` (tangente). Mémorisé par `cle`.
 */
export const Parterre: React.FC<{ cle: string; origine: [number, number]; axe: [number, number]; d0: number; d1: number; ouverture: number; nombre: number; y?: number; libre?: (x: number, z: number) => boolean }> = ({ cle, origine, axe, d0, d1, ouverture, nombre, y = 0, libre }) => {
  let g = PARTERRES.get(cle);
  if (!g) {
    const cubes: Cube[] = [];
    const droite: [number, number] = [-axe[1], axe[0]];
    for (let n = 0; n < nombre; n++) {
      const d = d0 + (d1 - d0) * Math.pow(hash2(n, 1, 811), 0.75);
      const l = (hash2(n, 2, 812) * 2 - 1) * d * ouverture;
      const x = origine[0] + axe[0] * d + droite[0] * l, z = origine[1] + axe[1] * d + droite[1] * l;
      if (libre && !libre(x, z)) continue;
      const h = 0.22 + 0.34 * hash2(n, 3, 813);
      if (hash2(n, 4, 814) < 0.42) touffe(cubes, x, y, z, h * 1.15, hash2(n, 5, 815) < 0.5 ? '#3f9a2c' : '#55ad33', '#7cc948', n);
      else {
        cubes.push({ c: [x, y + h / 2, z], s: [0.05, h, 0.05], col: '#3f8f2a' });
        cubes.push({ c: [x, y + h + 0.06, z], s: 0.15, col: TETES[Math.floor(hash2(n, 6, 816) * TETES.length)] });
      }
    }
    g = geometrieCubes(cubes);
    PARTERRES.set(cle, g);
  }
  return <mesh geometry={g} material={matiereCubes()} castShadow receiveShadow />;
};
