import * as THREE from 'three';
import type { V3 } from '../../../kit/camera';
import { poseSurHoule } from '../houle';
import { GABARIT_CHALOUPE, GabaritCoque } from './coque';
import type { Place } from './places';

// Pose d'un bateau sur la houle (fonction pure de l'image) et passage repère du bateau → monde.

export type ReglagePose = {
  /** position du milieu du bateau sur la mer (m) */
  x?: number;
  z?: number;
  /** cap en degrés (0 = proue vers +X, 90 = proue vers −Z) */
  lacet?: number;
  /** image (t = f / 30) */
  f?: number;
  /** force de la houle 0…1 (même valeur que la Mer) */
  force?: number;
  /** enfoncement 0 (vide : plat-bord 0,6 m au-dessus de l'eau) … 1 (41 personnes : 0,08 m) */
  charge?: number;
  /** amplitude des mouvements (1 = suit la houle ; 0 = immobile) */
  suivi?: number;
};

export type PoseBateau = {
  /** position du repère du bateau (plancher, milieu) dans le monde */
  position: V3;
  /** rotation (radians), ordre 'YZX' : lacet, tangage (proue qui monte > 0), roulis */
  rotation: V3;
  matrice: THREE.Matrix4;
  /** franc-bord au repos (m) */
  francBord: number;
};

/** Franc-bord (plat-bord au-dessus de l'eau au repos) selon la charge, pour un gabarit de hauteur H. */
export const francBord = (charge: number, H = 1) => (0.6 - 0.52 * Math.max(0, Math.min(1, charge))) * H;

export function poseBateau(r: ReglagePose = {}, g: GabaritCoque = GABARIT_CHALOUPE): PoseBateau {
  const { x = 0, z = 0, lacet = 0, f = 0, force = 0.6, charge = 0, suivi = 1 } = r;
  const phi = (lacet * Math.PI) / 180;
  const c = Math.cos(phi), s = Math.sin(phi);
  // longueurs d'échantillonnage le long des axes du monde (bateau tourné)
  const Lx = Math.abs(c) * g.L + Math.abs(s) * g.l;
  const Lz = Math.abs(s) * g.L + Math.abs(c) * g.l;
  const h = poseSurHoule(x, z, f / 30, force, Lx, Lz);
  // pentes du monde (tangage selon X, roulis selon Z) → axes du bateau
  const tangage = suivi * (h.tangage * c - h.roulis * s);
  const roulis = suivi * (h.tangage * s + h.roulis * c);
  // la charge amortit un peu les mouvements (bateau lourd) ; légère gîte qui traîne derrière la houle
  const lourd = 1 - 0.25 * Math.max(0, Math.min(1, charge));
  const fb = francBord(charge, g.H);
  const position: V3 = [x, suivi * h.y + fb - g.H, z];
  const rotation: V3 = [-roulis * lourd, phi, tangage * lourd];
  const matrice = new THREE.Matrix4().compose(
    new THREE.Vector3(...position),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(rotation[0], rotation[1], rotation[2], 'YZX')),
    new THREE.Vector3(1, 1, 1),
  );
  return { position, rotation, matrice, francBord: fb };
}

/** Pose de la chaloupe (raccourci de poseBateau avec son gabarit). */
export const poseChaloupe = (r: ReglagePose = {}) => poseBateau(r, GABARIT_CHALOUPE);

/** Point du repère du bateau → monde. */
export function pointMonde(p: V3, pose: PoseBateau): V3 {
  const v = new THREE.Vector3(...p).applyMatrix4(pose.matrice);
  return [v.x, v.y, v.z];
}

/**
 * Place → monde. Rend la position de l'appui (dessus du banc ou plancher) et l'orientation complète du
 * personnage (ordre 'YZX' comme la chaloupe, le yaw de la place inclus dans le lacet).
 * Plus simple : poser les personnages en ENFANTS de <Chaloupe> (repère local), sans conversion.
 */
export function placeMonde(place: Place, pose: PoseBateau): { position: V3; rotation: V3; tete: V3 } {
  const position = pointMonde([place.x, place.y, place.z], pose);
  const haut = place.pose === 'debout' ? 1.75 : place.pose === 'assis' ? 0.85 : 0.75;
  const tete = pointMonde([place.x, place.y + haut, place.z], pose);
  return { position, rotation: [pose.rotation[0], pose.rotation[1] + place.yaw, pose.rotation[2]], tete };
}

// ——— MASQUE : la mer ne traverse jamais la coque ———
// Uniforms PARTAGÉS, mis à jour par <Chaloupe> à chaque image (fonction pure de f).
export const MASQUE_CHALOUPE = {
  uMasqueCh: { value: new THREE.Matrix4() },
  /** 1 = une chaloupe est à l'écran */
  uMasqueOn: { value: 0 },
  /** demi-longueur, demi-largeur, hauteur du plat-bord, demi-largeur relative du tableau arrière */
  uMasqueDim: { value: new THREE.Vector4(GABARIT_CHALOUPE.L / 2, GABARIT_CHALOUPE.l / 2, GABARIT_CHALOUPE.H, GABARIT_CHALOUPE.tableau) },
};

/** Ordre de rendu du couvercle de profondeur posé dans la chaloupe (l'eau doit être dessinée APRÈS). */
export const ORDRE_MASQUE_CHALOUPE = 100;

/**
 * À appeler UNE fois sur le matériau de la mer (après le shader d'eau, ex. après brancherEau) :
 * la mer est découpée à l'intérieur de la coque, quelle que soit la caméra (même dans la chaloupe).
 */
export function brancherMasqueChaloupe(mat: THREE.Material) {
  const avant = mat.onBeforeCompile.bind(mat);
  const cle = mat.customProgramCacheKey.bind(mat);
  mat.onBeforeCompile = (shader, renderer) => {
    avant(shader, renderer);
    Object.assign(shader.uniforms, MASQUE_CHALOUPE);
    shader.vertexShader = shader.vertexShader
      .replace('void main() {', 'varying vec3 vMasqueW;\nvoid main() {')
      .replace('#include <project_vertex>', '#include <project_vertex>\n  vMasqueW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    shader.fragmentShader = shader.fragmentShader.replace(
      'void main() {',
      `varying vec3 vMasqueW;
uniform mat4 uMasqueCh;
uniform float uMasqueOn;
uniform vec4 uMasqueDim;
void main() {
  if (uMasqueOn > 0.5) {
    vec3 q = (uMasqueCh * vec4(vMasqueW, 1.0)).xyz;
    float t = q.x / uMasqueDim.x;
    float w = q.x >= 0.0 ? uMasqueDim.y * sqrt(max(0.0, 1.0 - pow(min(1.0, t), 4.0)))
                         : uMasqueDim.y * (1.0 - (1.0 - uMasqueDim.w) * pow(min(1.0, -t), 4.0));
    w *= 0.78 + 0.22 * pow(clamp(q.y / uMasqueDim.z, 0.0, 1.0), 0.7);
    if (abs(t) < 0.995 && abs(q.z) < w - 0.05 && q.y < uMasqueDim.z + 0.6 && q.y > -0.6) discard;
  }`,
    );
  };
  mat.customProgramCacheKey = () => cle() + '-masque-chaloupe';
  mat.needsUpdate = true;
}
