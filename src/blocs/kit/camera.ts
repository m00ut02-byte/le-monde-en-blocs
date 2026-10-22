import * as THREE from 'three';
import { E, EaseFn, wobble } from '../../anim/motion';

// Caméra décrite comme une donnée pure (position, cible, focale) : la même fonction sert
// au rendu 3D et aux calques 2D (textes, mesures) qui doivent suivre un point du monde.

export type V3 = [number, number, number];
export type Cam = {
  pos: V3;
  target: V3;
  /** champ vertical en degrés */
  fov: number;
  /** roulis en degrés */
  roll?: number;
  /** distance de mise au point (unités monde) ; sinon distance pos → cible */
  focus?: number;
  /** flou d'arrière-plan (0 = net partout) */
  bokeh?: number;
  /** vecteur « haut » (à préciser pour une vue de dessus pure, ex. [0, 0, -1]) */
  up?: V3;
  /** plan proche en unités monde (défaut 0,05 ; `nearAuto(cam)` = 2 % de la distance caméra → cible, à passer à la main si utile) */
  near?: number;
  /** plan lointain (défaut 4000) */
  far?: number;
};

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const lerp3 = (a: V3, b: V3, t: number): V3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

export function mixCam(a: Cam, b: Cam, t: number): Cam {
  return {
    pos: lerp3(a.pos, b.pos, t),
    target: lerp3(a.target, b.target, t),
    fov: lerp(a.fov, b.fov, t),
    roll: lerp(a.roll ?? 0, b.roll ?? 0, t),
    focus: lerp(a.focus ?? dist(a.pos, a.target), b.focus ?? dist(b.pos, b.target), t),
    bokeh: lerp(a.bokeh ?? 0, b.bokeh ?? 0, t),
    up: lerp3(a.up ?? [0, 1, 0], b.up ?? [0, 1, 0], t),
  };
}

export const dist = (a: V3, b: V3) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

/** Clés de caméra : chaque segment utilise l'easing de sa clé d'arrivée. */
export function camKeys(f: number, keys: [number, Cam, EaseFn?][]): Cam {
  if (f <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) {
    const [t1, c1, ease] = keys[i];
    const [t0, c0] = keys[i - 1];
    if (f <= t1) return mixCam(c0, c1, (ease ?? E.inOut)(t1 === t0 ? 1 : (f - t0) / (t1 - t0)));
  }
  return keys[keys.length - 1][1];
}

/** Secousse amortie (impact) ajoutée à la position et à la cible. */
export function shake(cam: Cam, f: number, t0: number, amp: number, freq = 9, decay = 9): Cam {
  const dx = wobble(f, t0, amp, freq, decay), dy = wobble(f, t0 + 1.3, amp * 0.8, freq * 1.1, decay);
  return { ...cam, pos: [cam.pos[0] + dx, cam.pos[1] + dy, cam.pos[2]], target: [cam.target[0] + dx, cam.target[1] + dy, cam.target[2]] };
}

/** Applique un état de caméra à une PerspectiveCamera three. */
/**
 * Plan proche conseillé (testé le 20/10/2026 : AUCUN effet mesurable sur les clignotements de la vidéo 15, qui viennent
 * de faces coplanaires ; laissé en option, pas par défaut, car il couperait Mondo quand il est collé à la caméra). La précision de profondeur dépend surtout de `near` :
 * l'erreur vaut à peu près distance² / (near × 16,7 millions). Avec l'ancien near fixe de 0,05, deux faces écartées de
 * moins d'un millimètre à 20 m se confondaient et clignotaient. On prend 2 % de la distance caméra → cible
 * (0,4 m pour une caméra à 20 m : 8 fois plus précis), borné entre 0,05 et 1. Rien de ce qui est plus près de la
 * caméra que `near` n'est dessiné : pour un premier plan très proche, passer `near` à la main dans la caméra.
 */
export function nearAuto(cam: Cam): number {
  const d = Math.hypot(cam.target[0] - cam.pos[0], cam.target[1] - cam.pos[1], cam.target[2] - cam.pos[2]);
  return Math.min(1, Math.max(0.05, d * 0.02));
}

export function applyCam(c: THREE.PerspectiveCamera, cam: Cam, aspect: number) {
  c.position.set(...cam.pos);
  c.up.set(...(cam.up ?? ([0, 1, 0] as V3)));
  c.lookAt(...cam.target);
  if (cam.roll) c.rotateZ((cam.roll * Math.PI) / 180);
  c.fov = cam.fov;
  c.aspect = aspect;
  c.near = cam.near ?? 0.05;
  c.far = cam.far ?? 4000;
  c.updateProjectionMatrix();
  c.updateMatrixWorld(true);
}

const scratch = new THREE.PerspectiveCamera();
/** Projette un point du monde en pixels écran (x, y) ; visible = devant la caméra. */
export function project(cam: Cam, p: V3, width: number, height: number): { x: number; y: number; visible: boolean } {
  applyCam(scratch, cam, width / height);
  const v = new THREE.Vector3(...p).project(scratch);
  return { x: ((v.x + 1) / 2) * width, y: ((1 - v.y) / 2) * height, visible: v.z < 1 && v.z > -1 };
}
