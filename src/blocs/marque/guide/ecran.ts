import { applyCam, Cam, dist, V3 } from '../../kit/camera';
import * as THREE from 'three';

// Conversion ÉCRAN → MONDE pour Mondo guide : « je veux Mondo à tel pixel, large de tant de pixels ; où le poser
// dans le monde ? ». Tout est une fonction pure de la caméra du plan (type Cam du kit).
//
// Convention : (x, y) en pixels depuis le coin haut-gauche de l'image (1080 × 1920 par défaut) ; la « distance »
// est la PROFONDEUR le long de l'axe de la caméra (pas la longueur du rayon) : à profondeur égale, un objet garde
// la même taille à l'écran où qu'il soit dans le cadre, et il est net en même temps que le sujet (cam.focus).

export const ECRAN_L = 1080;
export const ECRAN_H = 1920;
/** Diamètre de Mondo en blocs pour une taille de 1. */
export const DIAMETRE_MONDO = 1.5;

export const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const mul = (a: V3, k: number): V3 => [a[0] * k, a[1] * k, a[2] * k];
export const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const long = (a: V3) => Math.hypot(a[0], a[1], a[2]);
export const unit = (a: V3): V3 => {
  const l = long(a) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};
export const mix3 = (a: V3, b: V3, t: number): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

const scratch = new THREE.PerspectiveCamera();

export type RepereCam = {
  /** vecteurs unitaires du monde : droite et haut de l'IMAGE, avant = vers la scène */
  droite: V3;
  haut: V3;
  avant: V3;
  /** focale en pixels : un bloc à la profondeur d mesure focale / d pixels */
  focale: number;
};

/** Repère de la caméra (roulis compris) et focale en pixels. */
export function repereCam(cam: Cam, W = ECRAN_L, H = ECRAN_H): RepereCam {
  applyCam(scratch, cam, W / H);
  const e = scratch.matrixWorld.elements;
  return {
    droite: [e[0], e[1], e[2]],
    haut: [e[4], e[5], e[6]],
    avant: [-e[8], -e[9], -e[10]],
    focale: H / 2 / Math.tan((cam.fov * Math.PI) / 360),
  };
}

/** Profondeur de mise au point de la caméra (là où l'image est nette). */
export const profondeurNette = (cam: Cam) => cam.focus ?? dist(cam.pos, cam.target);

/**
 * Ce qu'on demande à l'ancre : un nombre = la profondeur (blocs) ; ou un objet :
 *  - { largeur, taille }   : diamètre voulu à l'écran (px) et taille de Mondo (1 = 1,5 bloc) → la profondeur en découle ;
 *  - { largeur, distance } : diamètre à l'écran et profondeur → la taille en découle ;
 *  - { largeur }           : profondeur = mise au point de la caméra (Mondo net comme le sujet) → la taille en découle ;
 *  - { distance }          : comme le nombre.
 */
export type MesureEcran = number | { distance?: number; largeur?: number; taille?: number };

export type AncreEcran = {
  /** point du monde vu au pixel (x, y), à la profondeur retenue : le CENTRE de Mondo */
  centre: V3;
  /** profondeur le long de l'axe de la caméra, en blocs */
  distance: number;
  /** pixels par bloc à cette profondeur */
  pxParBloc: number;
  /** taille de Mondo (prop `taille` de la mascotte) qui donne `largeur` px de diamètre ; 1 si aucune largeur n'est demandée */
  taille: number;
  /** diamètre à l'écran, en px, pour cette taille */
  largeur: number;
  /** lacet (degrés) qui tourne un personnage du kit (face +Z à 0°) vers la caméra */
  lacet: number;
  /** élévation de la caméra vue depuis ce point, en degrés (positive = caméra plus haute) */
  elevation: number;
  repere: RepereCam;
};

/**
 * Écran → monde : le point du monde qui apparaît au pixel (x, y) pour la caméra `cam`, à une profondeur donnée
 * ou à la profondeur qui donne à Mondo la largeur voulue (voir MesureEcran).
 *   ancreEcran(cam, 230, 860, { largeur: 216 })            // 20 % de la largeur, net comme le sujet
 *   ancreEcran(cam, 230, 860, { largeur: 216, taille: 1 }) // Mondo de 1,5 bloc, placé à la bonne profondeur
 *   ancreEcran(cam, 540, 960, 12).centre                   // le point à 12 blocs devant la caméra, au centre
 */
export function ancreEcran(cam: Cam, x: number, y: number, mesure: MesureEcran = {}, W = ECRAN_L, H = ECRAN_H): AncreEcran {
  const repere = repereCam(cam, W, H);
  const m = typeof mesure === 'number' ? { distance: mesure } : mesure;
  const F = repere.focale;
  let distance: number, taille: number;
  if (m.largeur !== undefined && m.taille !== undefined && m.distance === undefined) {
    taille = m.taille;
    distance = (DIAMETRE_MONDO * taille * F) / m.largeur;
  } else {
    distance = m.distance ?? profondeurNette(cam);
    taille = m.largeur !== undefined ? (m.largeur * distance) / (F * DIAMETRE_MONDO) : m.taille ?? 1;
  }
  distance = Math.max(0.2, distance);
  const k = distance / F;
  const dx = (x - W / 2) * k, dy = (H / 2 - y) * k;
  const centre: V3 = [
    cam.pos[0] + repere.avant[0] * distance + repere.droite[0] * dx + repere.haut[0] * dy,
    cam.pos[1] + repere.avant[1] * distance + repere.droite[1] * dx + repere.haut[1] * dy,
    cam.pos[2] + repere.avant[2] * distance + repere.droite[2] * dx + repere.haut[2] * dy,
  ];
  const vers = sub(cam.pos, centre);
  return {
    centre,
    distance,
    pxParBloc: F / distance,
    taille,
    largeur: (DIAMETRE_MONDO * taille * F) / distance,
    lacet: (Math.atan2(vers[0], vers[2]) * 180) / Math.PI,
    elevation: (Math.atan2(vers[1], Math.hypot(vers[0], vers[2])) * 180) / Math.PI,
    repere,
  };
}

/** Monde → écran : pixel (x, y) où apparaît le point p, et sa profondeur (négative = derrière la caméra). */
export function versEcran(cam: Cam, p: V3, W = ECRAN_L, H = ECRAN_H, repere: RepereCam = repereCam(cam, W, H)): { x: number; y: number; profondeur: number } {
  const r = sub(p, cam.pos);
  const z = dot(r, repere.avant);
  const zz = Math.abs(z) < 1e-6 ? 1e-6 : z;
  return { x: W / 2 + (repere.focale * dot(r, repere.droite)) / zz, y: H / 2 - (repere.focale * dot(r, repere.haut)) / zz, profondeur: z };
}

// ---------------------------------------------------------------------------------------------
// L'accroche élastique : Mondo reste au même pixel pendant un mouvement de caméra, avec un léger retard
// ---------------------------------------------------------------------------------------------

/** Nombre d'images de passé regardées par le retard élastique. */
const MEMOIRE = 36;
/** Réponse du ressort (par image) : amortissement et période, en images. */
const AMORTI = 5.5;
const PERIODE = 17;
/** Glissement maximal pris en compte pour UNE image, en px (plafond doux). */
const GLISSE_MAX = 110;
/** Fondu 0 → 1 (3t² − 2t³), borné. */
const lisse = (t: number) => {
  const u = Math.max(0, Math.min(1, t));
  return u * u * (3 - 2 * u);
};

export type Retard = {
  /** décalage à l'écran, en px (à ajouter à la position demandée) */
  dx: number;
  dy: number;
  /** variation relative de la profondeur (0,05 = 5 % plus loin : Mondo paraît un peu plus petit) */
  dz: number;
};

/**
 * Retard élastique d'un objet accroché à l'écran au pixel (x, y), profondeur `distance`, quand la caméra bouge.
 * À chaque image passée on mesure de combien un objet FIXE dans le monde aurait glissé à l'écran ; Mondo se laisse
 * entraîner d'une fraction de ce glissement, puis revient en dépassant un peu (ressort amorti). Caméra immobile :
 * retard nul. Une coupe (glissement énorme d'une image à l'autre) est ignorée.
 * `gain` : 0 = collé à l'écran, 1 = réglage par défaut ; `max` : décalage maximal en px ; `depuis` : première image du plan.
 */
export function retardEcran(f: number, cam: (f: number) => Cam, x: number, y: number, distance: (c: Cam) => number, gain = 1, max = 60, depuis = -Infinity, W = ECRAN_L, H = ECRAN_H): Retard {
  if (gain <= 0) return { dx: 0, dy: 0, dz: 0 };
  let dx = 0, dy = 0, dz = 0;
  const debut = Math.max(depuis + 1, f - MEMOIRE);
  let avant = cam(debut - 1);
  for (let j = debut; j <= f; j++) {
    const c = cam(j);
    if (c !== avant) {
      const p = ancreEcran(avant, x, y, distance(avant), W, H).centre;
      const d = distance(c);
      const q = versEcran(c, p, W, H);
      const gx = q.x - x, gy = q.y - y, gz = q.profondeur / d - 1;
      const g = Math.hypot(gx, gy);
      // Un panoramique vif fait glisser le décor de plusieurs centaines de px par image : on le suit, mais le
      // glissement d'UNE image est plafonné en douceur (GLISSE_MAX), sans seuil brutal (un seuil faisait sauter
      // Mondo de 60 px au moment où le panoramique repassait dessous). Une vraie coupe (le point passe derrière
      // la caméra, ou glisse de plus de 70 % de la largeur en une image) est ignorée, avec un fondu entre 45 et 70 %.
      const coupe = q.profondeur > 0 && Math.abs(gz) < 0.6 ? 1 - lisse((g / W - 0.45) / 0.25) : 0;
      if (coupe > 0) {
        const k = f - j;
        const h = coupe * Math.exp(-k / AMORTI) * Math.cos((2 * Math.PI * k) / PERIODE);
        const s = g > 1e-6 ? (GLISSE_MAX * Math.tanh(g / GLISSE_MAX)) / g : 1;
        dx += h * gx * s;
        dy += h * gy * s;
        dz += h * 0.3 * Math.tanh(gz / 0.3);
      }
    }
    avant = c;
  }
  // gain : à vitesse constante, Mondo traîne d'environ 2 images de glissement
  const g = 0.62 * gain;
  dx *= g;
  dy *= g;
  dz *= g * 0.6;
  // plafond doux
  const l = Math.hypot(dx, dy);
  if (l > 1e-6) {
    const k = (max * Math.tanh(l / max)) / l;
    dx *= k;
    dy *= k;
  }
  dz = 0.1 * Math.tanh(dz / 0.1);
  return { dx, dy, dz };
}
