import * as THREE from 'three';
import { getInputProps } from 'remotion';
import type { Cam, V3 } from '../../../kit/camera';
import { squash } from '../../../kit/rig';
import { hash2 } from '../../../kit/noise';
import { echelleTorse } from '../../../persos/humain/ouvrier';
import { G as GABARIT } from '../../../persos/humain/poses';
import type { Pose } from '../../../persos/humain/poses';
import type { Cube } from '../../../pyramide/objets';

// Outils communs aux plans S10 et S11 (chapitre C5 du wombat).

export const sat = (v: number) => Math.max(0, Math.min(1, v));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const mix3 = (a: V3, b: V3, t: number): V3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
export const rad = (d: number) => (d * Math.PI) / 180;
/** tirage déterministe 0…1 */
export const tir = (i: number, k: number, graine = 0) => hash2(i * 7 + 3, k * 13 + 5, 4100 + graine);

/** Caméra d'essai : --props='{"c5cam":{"pos":[..],"target":[..],"fov":40}}' remplace la caméra du plan rendu. */
export const CAM_ESSAI = ((typeof window === 'undefined' ? {} : getInputProps()) as { c5cam?: Cam }).c5cam;

const euler = (r: V3) => new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rad(r[0]), rad(r[1]), rad(r[2]), 'YXZ'));
const trans = (v: V3) => new THREE.Matrix4().makeTranslation(v[0], v[1], v[2]);
const ech = (s: V3) => new THREE.Matrix4().makeScale(s[0], s[1], s[2]);

/**
 * Centre de la main d'un <Humain> dans le MONDE, à partir de sa pose (poseSequence / poseHumain) : la même chaîne
 * d'articulations que le composant (pivot, écrasement, buste, épaule, coude). `bras` : 0 = +X (sa gauche), 1 = −X.
 * Sert à lui mettre un objet dans la main (la brique n'a pas de repère « main » général).
 */
export function mainHumain(p: Pose, bras: 0 | 1, place: { at: V3; yaw?: number; taille?: number }): V3 {
  const sx = bras === 0 ? 1 : -1;
  const b = p.bras[bras];
  const m = trans(place.at)
    .multiply(euler([0, place.yaw ?? 0, 0]))
    .multiply(ech([place.taille ?? 1, place.taille ?? 1, place.taille ?? 1]))
    .multiply(trans(p.pos))
    .multiply(euler(p.rot))
    .multiply(ech(squash(p.s)))
    .multiply(trans([0, p.hanche, 0]))
    .multiply(euler(p.torse))
    .multiply(ech(echelleTorse(p)))
    .multiply(trans([sx * GABARIT.epaule[0], GABARIT.epaule[1], GABARIT.epaule[2]]))
    .multiply(new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion(b.q[0], b.q[1], b.q[2], b.q[3])))
    .multiply(trans([0, -GABARIT.bras1, 0]))
    .multiply(euler([b.coude, 0, 0]));
  return new THREE.Vector3(0, -GABARIT.bras2, 0).applyMatrix4(m).toArray() as V3;
}

/** Vecteur local tourné par une rotation en degrés (ordre YXZ, comme <Joint>). */
export function tourner(v: V3, rot: V3): V3 {
  return new THREE.Vector3(...v).applyMatrix4(euler(rot)).toArray() as V3;
}

/**
 * Touffes d'herbe sèche blonde en petits pavés (premier plan : le bas du cadre ne reste pas un aplat).
 * `places` : [x, z, hauteur]. Géométrie fixe, à mémoriser au niveau du module.
 */
export function touffesBlondes(places: [number, number, number][], graine = 0): Cube[] {
  const out: Cube[] = [];
  const TONS = ['#d9c07a', '#c9ad63', '#e6d291', '#b99a52', '#cdb672'];
  places.forEach(([x, z, h], n) => {
    const brins = 7 + Math.floor(tir(n, 1, graine) * 5);
    for (let i = 0; i < brins; i++) {
      const a = tir(n * 31 + i, 2, graine) * Math.PI * 2, r = 0.02 + 0.11 * tir(n * 31 + i, 3, graine);
      const hh = h * (0.5 + 0.6 * tir(n * 31 + i, 4, graine));
      const ep = 0.028 + 0.02 * tir(n * 31 + i, 5, graine);
      out.push({ p: [x + Math.cos(a) * r, hh / 2, z + Math.sin(a) * r], t: [ep, hh, ep], r: [(tir(n * 31 + i, 6, graine) - 0.5) * 22, a * 57, (tir(n * 31 + i, 7, graine) - 0.5) * 22], couleur: TONS[Math.floor(tir(n * 31 + i, 8, graine) * TONS.length)] });
    }
  });
  return out;
}
