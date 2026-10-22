import React from 'react';
import * as THREE from 'three';
import type { Cam, V3 } from '../../../kit/camera';
import type { Look } from '../../../kit/Stage';
import { Box, Joint } from '../../../kit/rig';
import { hash2 } from '../../../kit/noise';
import { dalle } from '../../decors/bush/pierres';
import { matiereBush } from '../../decors/bush/mailleur';

// Chapitre C1 « l'animal aux cubes » : petits outils partagés par S01 et S02 (aucun état, tout est pur).

/**
 * Le crépuscule du bush, soleil un peu moins orangé : sous le soleil d'origine (#ffb672) le brun des cubes vire à
 * l'orange vif dès qu'ils sont gros à l'image. Ici ils restent chocolat ; le doré vient du ciel, de la brume et du sol.
 */
export const crepusculeCubes = (look: Look): Look => ({ ...look, sunColor: '#ffd2a6', sunIntensity: 3.0, saturation: 0.07 });

export const sat = (t: number) => Math.min(1, Math.max(0, t));
export const mel = (a: number, b: number, t: number) => a + (b - a) * t;
export const mel3 = (a: V3, b: V3, t: number): V3 => [mel(a[0], b[0], t), mel(a[1], b[1], t), mel(a[2], b[2], t)];
/** départ et arrivée doux */
export const doux = (t: number) => {
  const x = sat(t);
  return x * x * (3 - 2 * x);
};
/** part vite, se pose en douceur */
export const pose = (t: number, p = 3) => 1 - Math.pow(1 - sat(t), p);
/** secondes du catalogue de sons → images */
export const im = (s: number) => Math.round(s * 30);

/**
 * Caméra placée pour qu'un point du monde tombe à un pixel donné de l'écran (1080 × 1920).
 * `cap` : 0 = elle regarde le nord (−Z), positif = vers l'est ; `plongee` en degrés vers le bas ;
 * `distance` = profondeur du point le long de l'axe (c'est aussi la mise au point : le point est net).
 */
export function cadrer(point: V3, ecran: [number, number], cap: number, plongee: number, distance: number, fov: number, bokeh = 0): Cam {
  const c = (cap * Math.PI) / 180, p = (plongee * Math.PI) / 180;
  const F: V3 = [Math.sin(c) * Math.cos(p), -Math.sin(p), -Math.cos(c) * Math.cos(p)];
  const D: V3 = [Math.cos(c), 0, Math.sin(c)];
  const U: V3 = [-D[2] * F[1], D[2] * F[0] - D[0] * F[2], D[0] * F[1]];
  const tv = Math.tan((fov * Math.PI) / 360);
  const nx = ((ecran[0] - 540) / 960) * tv, ny = ((960 - ecran[1]) / 960) * tv;
  const pos: V3 = [0, 1, 2].map((i) => point[i] - distance * (F[i] + nx * D[i] + ny * U[i])) as V3;
  return { pos, target: [pos[0] + F[0] * distance, pos[1] + F[1] * distance, pos[2] + F[2] * distance], fov, bokeh, focus: distance };
}

/** Point du sol (y = 0) situé à `loin` unités devant la caméra et `cote` unités à sa droite (pour meubler le premier plan). */
export function devant(cam: Cam, loin: number, cote: number): V3 {
  const d = Math.hypot(cam.target[0] - cam.pos[0], cam.target[2] - cam.pos[2]) || 1;
  const av: [number, number] = [(cam.target[0] - cam.pos[0]) / d, (cam.target[2] - cam.pos[2]) / d];
  return [cam.pos[0] + av[0] * loin - av[1] * cote, 0, cam.pos[2] + av[1] * loin + av[0] * cote];
}

// ——— herbe sèche du premier plan : une gerbe de brins qui ploient au vent (jamais figée) ———
const PAILLES: [string, string][] = [['#c4ad6c', '#e8dba8'], ['#bca465', '#e0d09a'], ['#cfba7c', '#f0e4b6'], ['#b39a5c', '#d8c68e'], ['#c9b67c', '#ece0b0']];
export type PropsTouffe = {
  f: number;
  /** pied de la touffe, au sol */
  at: V3;
  /** hauteur des plus grands brins */
  h?: number;
  /** nombre de brins */
  n?: number;
  graine?: number;
  /** étalement du pied (rayon) */
  rayon?: number;
  /** épaisseur d'un brin */
  brin?: number;
  /** force du vent (1 = brise) */
  vent?: number;
  /** coup de vent ponctuel : degrés ajoutés à l'inclinaison (souffle d'un passage, d'un « pop ») */
  souffle?: number;
};
export const Touffe: React.FC<PropsTouffe> = ({ f, at, h = 0.22, n = 11, graine = 0, rayon = 0.07, brin = 0.02, vent = 1, souffle = 0 }) => (
  <group position={at}>
    {Array.from({ length: n }, (_, k) => {
      const r = (i: number) => hash2(graine * 7 + k, i * 3 + 1, 1310);
      const a = r(1) * Math.PI * 2, d = Math.sqrt(r(2)) * rayon;
      const hh = h * (1 - (d / Math.max(0.001, rayon)) * 0.45) * (0.6 + 0.4 * r(3));
      const e = brin * (0.75 + 0.5 * r(4));
      const [col, haut] = PAILLES[Math.floor(r(5) * PAILLES.length)];
      const ph = r(6) * 6.28;
      // le brin s'écarte du cœur de la touffe, et ploie : une houle lente commune + un frisson propre à chaque brin
      const ecarte = 6 + 16 * (d / Math.max(0.001, rayon));
      const houle = vent * (5.5 * Math.sin(f * 0.105 + at[0] * 1.7 + at[2] * 0.9) + 2.2 * Math.sin(f * 0.27 + ph));
      return (
        <Joint key={k} at={[Math.cos(a) * d, 0, Math.sin(a) * d]} rot={[Math.sin(a) * ecarte + houle * 0.35, 0, -Math.cos(a) * ecarte + houle + souffle]}>
          <Box size={[e, hh * 0.62, e]} at={[0, hh * 0.31, 0]} color={col} />
          <Joint at={[0, hh * 0.62, 0]} rot={[houle * 0.3, 0, houle * 0.7 + souffle * 0.6]}>
            <Box size={[e * 0.7, hh * 0.4, e * 0.7]} at={[0, hh * 0.2, 0]} color={haut} />
          </Joint>
        </Joint>
      );
    })}
  </group>
);

// ——— petite pierre de granit du premier plan (même taille de grain et même matière que les pierres du bush) ———
const pierres = new Map<string, THREE.BufferGeometry>();
function geoPierre(lx: number, lz: number, haut: number, graine: number): THREE.BufferGeometry {
  const cle = `${lx}/${lz}/${haut}/${graine}`;
  let g = pierres.get(cle);
  if (!g) {
    g = dalle({ lx, lz, haut, c: 0.05, graine });
    pierres.set(cle, g);
  }
  return g;
}
export const Caillou: React.FC<{ at: V3; lx?: number; lz?: number; haut?: number; graine?: number; lacet?: number }> = ({ at, lx = 0.4, lz = 0.25, haut = 0.1, graine = 31, lacet = 0 }) => (
  <mesh geometry={geoPierre(lx, lz, haut, graine)} material={matiereBush()} position={at} rotation={[0, (lacet * Math.PI) / 180, 0]} castShadow receiveShadow />
);

// ——— éclats du « pop » : quelques traits clairs qui giclent en étoile autour du cube (propres : ni fumée ni poussière) ———
const matEclat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 1.45, 0.95), toneMapped: false });
const geoEclat = new THREE.BoxGeometry(1, 1, 1);
export const DUREE_ECLATS = 10;
export const EclatsPop: React.FC<{ f: number; depart: number; at: V3; taille?: number; n?: number; graine?: number }> = ({ f, depart, at, taille = 1, n = 7, graine = 0 }) => {
  const t = f - depart;
  if (t < 0 || t > DUREE_ECLATS) return null;
  const u = t / DUREE_ECLATS;
  const parcours = pose(u, 2.4);
  const longueur = 0.07 * taille * (1 - u) * (u < 0.15 ? u / 0.15 : 1);
  return (
    <group position={at}>
      {Array.from({ length: n }, (_, k) => {
        // en éventail au-dessus du cube, face à la caméra du sud (plan XY), légèrement de travers
        const ang = -80 + (160 * (k + 0.5)) / n + (hash2(k, graine, 1320) - 0.5) * 14;
        const r = (0.11 + 0.13 * parcours * (0.75 + 0.5 * hash2(k, graine, 1321))) * taille;
        return (
          <Joint key={k} rot={[0, 0, -ang]}>
            <mesh geometry={geoEclat} material={matEclat} position={[0, r, 0]} scale={[0.016 * taille, Math.max(0.001, longueur), 0.016 * taille]} />
          </Joint>
        );
      })}
    </group>
  );
};

// ——— étincelle 2D (calque) : une étoile à quatre branches en pixels, qui s'allume et s'éteint (brillance de vitrine) ———
export const Etincelle: React.FC<{ f: number; depart: number; x: number; y: number; taille?: number; duree?: number }> = ({ f, depart, x, y, taille = 70, duree = 12 }) => {
  const t = f - depart;
  if (t < 0 || t > duree) return null;
  const k = Math.sin((Math.PI * t) / duree);
  const L = taille * k, e = Math.max(4, Math.round(taille * 0.11));
  const rot = 12 * (t / duree);
  const bras = (l: number, ep: number, couleur: string): React.CSSProperties => ({ position: 'absolute', left: -l, top: -ep / 2, width: 2 * l, height: ep, background: couleur });
  return (
    <div style={{ position: 'absolute', left: x, top: y, transform: `rotate(${rot}deg)`, filter: 'drop-shadow(0 0 10px rgba(255,236,170,0.9))' }}>
      <div style={bras(L, e, '#fff6d2')} />
      <div style={{ ...bras(L, e, '#fff6d2'), transform: 'rotate(90deg)' }} />
      <div style={{ ...bras(L * 0.42, e, '#ffffff'), transform: 'rotate(45deg)' }} />
      <div style={{ ...bras(L * 0.42, e, '#ffffff'), transform: 'rotate(-45deg)' }} />
    </div>
  );
};
