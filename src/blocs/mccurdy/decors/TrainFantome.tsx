import React, { useMemo } from 'react';
import * as THREE from 'three';
import { useCurrentFrame } from 'remotion';
import { Look } from '../../kit/Stage';
import { Cam, V3 } from '../../kit/camera';
import { NUIT, soleil } from '../../kit/saisons';
import { hash2 } from '../../kit/noise';
import { Box, Joint } from '../../kit/rig';
import { Boite, boites, matiereBoites } from '../../tunnel/decors/commun';
import { Faisceau, Fumee, Polyligne, Tube, matiereNeon } from './trainfantome/effets';

// LE TRAIN FANTÔME (S01-S03) : intérieur de nuit d'une attraction de 1976, pendant un tournage télé.
// Voie le long de l'axe Z (elle file vers le fond), wagonnet à tête de monstre au premier plan, portiques à néons
// verts et violets, squelettes et chauves-souris de carton, toiles d'araignée, fumée basse ; équipe de tournage
// (caméra sur trépied, deux projecteurs dont les faisceaux découpent la fumée, câbles) ; potence de décor à droite
// de la voie (cotes du contrat : poutre à y = 2,9, pieds d'Elmer à y = 0,5).
// Monde : sol à y = 0, +X = est, +Z = sud (vers la caméra des plans), la voie en x = 0.

const VERT = '#3dff7a';
const VIOLET = '#b45cff';
const MAGENTA = '#ff4fd8';

/** Nuit de néons : ambiance violette, lumière d'appoint verte au sol, brume violette qui donne la profondeur. */
export const LOOK_TRAIN: Look = {
  ...NUIT,
  sunDir: soleil(200, 55),
  sunColor: '#9a7cff',
  sunIntensity: 0.25,
  skyLight: '#7a4cc8',
  groundLight: '#1f5a3a',
  hemiIntensity: 0.75,
  horizon: '#2c1350',
  zenith: '#140828',
  fog: '#3a1a66',
  fogNear: 6,
  fogFar: 36,
  exposure: 1.3,
  bloom: 0.85,
  vignette: 0.42,
  saturation: 0.18,
  contrast: 0.1,
  etoiles: 0,
};

/** Cotes du décor (contrat). */
export const POTENCE = {
  /** poutre transversale (axe X) : dessus du centre à y = 2,9 */
  poutreY: 2.9,
  /** les deux poteaux, en z = −3,2 */
  poteaux: [0.95, 3.65] as [number, number],
  z: -3.2,
  /** point d'attache de la corde sous la poutre (pivot du balancement d'Elmer) */
  attache: [2.3, 2.81, -3.2] as V3,
  /** pieds d'Elmer suspendu (il regarde +Z, vers la voie et la caméra) */
  piedsElmer: [2.3, 0.5, -3.2] as V3,
};

const PROJ1 = { pied: [-2.4, 0, -1.5] as V3, tete: [-2.4, 2.55, -1.5] as V3 };
const PROJ2 = { pied: [4.9, 0, 0.3] as V3, tete: [4.9, 2.75, 0.3] as V3 };
const CIBLE_PROJ: V3 = [2.3, 1.55, -3.2];
const CAMERA_TOURNAGE: V3 = [-1.55, 0, -0.35];

// ——— la grande géométrie fixe (sol, voie, murs, portiques, cartons) en UNE fusion, mémorisée au niveau du module ———

type Mur = { axe: 0 | 2; plan: number; sens: 1 | -1 };
const MUR_G: Mur = { axe: 0, plan: -4.55, sens: 1 };
const MUR_D: Mur = { axe: 0, plan: 6.55, sens: -1 };
const MUR_F: Mur = { axe: 2, plan: -9.95, sens: 1 };

/** plaque collée à un mur : (u, v) = position le long du mur et hauteur ; `dep` = décollement (couches) */
function pm(l: Boite[], m: Mur, u0: number, v0: number, u1: number, v1: number, c: string, dep = 0, ep = 0.03, lum = 1) {
  const p0 = m.plan + m.sens * dep, p1 = m.plan + m.sens * (dep + ep);
  const lo = Math.min(p0, p1), hi = Math.max(p0, p1);
  if (m.axe === 0) l.push({ a: [lo, v0, Math.min(u0, u1)], b: [hi, v1, Math.max(u0, u1)], c, lum });
  else l.push({ a: [Math.min(u0, u1), v0, lo], b: [Math.max(u0, u1), v1, hi], c, lum });
}

/** squelette de carton qui danse, collé au mur (u = centre, échelle s) */
function squelette(l: Boite[], m: Mur, u: number, v: number, s: number, miroir = 1) {
  const W = '#ece8d8', N = '#1a1024';
  const r = (a: number, b: number, c: number, d: number, col = W, dep = 0.04) => pm(l, m, u + a * s * miroir, v + b * s, u + c * s * miroir, v + d * s, col, dep);
  r(-0.17, 1.46, 0.17, 1.82); // crâne
  r(-0.12, 1.4, 0.12, 1.47);
  r(-0.12, 1.6, -0.03, 1.7, N, 0.075); // orbites
  r(0.03, 1.6, 0.12, 1.7, N, 0.075);
  r(-0.09, 1.45, 0.09, 1.49, N, 0.075); // dents
  r(-0.03, 0.86, 0.03, 1.4); // colonne
  for (let k = 0; k < 4; k++) r(-0.2 + k * 0.015, 1.13 + k * 0.07, 0.2 - k * 0.015, 1.16 + k * 0.07);
  r(-0.17, 0.8, 0.17, 0.9); // bassin
  r(-0.14, 0.05, -0.09, 0.82); // jambes
  r(0.09, 0.05, 0.14, 0.82);
  r(-0.24, 0.0, -0.08, 0.06); // pieds
  r(0.08, 0.0, 0.24, 0.06);
  r(0.18, 1.33, 0.48, 1.38); // bras levé
  r(0.43, 1.33, 0.48, 1.72);
  r(0.4, 1.7, 0.53, 1.8);
  r(-0.48, 1.33, -0.18, 1.38); // bras en bas
  r(-0.48, 0.98, -0.43, 1.38);
}

/** pierre tombale de carton, debout au sol devant un mur */
function tombe(l: Boite[], x: number, z: number, h: number, c = '#8d86a8') {
  l.push({ a: [x - 0.32, 0, z - 0.03], b: [x + 0.32, h, z + 0.03], c });
  l.push({ a: [x - 0.24, h, z - 0.03], b: [x + 0.24, h + 0.12, z + 0.03], c });
  l.push({ a: [x - 0.03, h - 0.42, z + 0.03], b: [x + 0.03, h - 0.08, z + 0.045], c: '#3a2f52' }); // croix gravée
  l.push({ a: [x - 0.13, h - 0.31, z + 0.03], b: [x + 0.13, h - 0.25, z + 0.045], c: '#3a2f52' });
  l.push({ a: [x - 0.08, 0, z - 0.4], b: [x + 0.08, h * 0.6, z - 0.03], c: '#5b4f72' }); // béquille
}

function portique(l: Boite[], z: number) {
  const bois = '#3b2a4f', boisC = '#4a3562';
  l.push({ a: [-3.55, 0, z - 0.2], b: [-3.2, 4.0, z + 0.2], c: bois });
  l.push({ a: [5.2, 0, z - 0.2], b: [5.55, 4.0, z + 0.2], c: bois });
  l.push({ a: [-3.6, 3.65, z - 0.22], b: [5.6, 4.05, z + 0.22], c: boisC });
  // dents de carton qui pendent (gueule de monstre stylisée)
  for (let k = 0; k < 13; k++) {
    const x = -3.0 + k * 0.66, h = 0.25 + 0.2 * hash2(k, Math.round(z * 10), 3);
    l.push({ a: [x, 3.65 - h, z + 0.12], b: [x + 0.22, 3.65, z + 0.16], c: '#e9e3cf' });
  }
}

let geoFixe: THREE.BufferGeometry | null = null;
function decorFixe(): THREE.BufferGeometry {
  if (geoFixe) return geoFixe;
  const l: Boite[] = [];
  // plancher : lattes peintes violet-noir, nuancées
  for (let i = 0; i < 28; i++) {
    const x0 = -4.55 + i * 0.4;
    for (let j = 0; j < 8; j++) {
      const z0 = -9.95 + j * 2.4 + (i % 2) * 1.2 - 1.2;
      const za = Math.max(-9.95, z0), zb = Math.min(9.5, z0 + 2.4);
      if (zb <= za) continue;
      const v = hash2(i, j, 7);
      l.push({ a: [x0 + 0.01, -0.1, za + 0.01], b: [x0 + 0.39, 0, zb - 0.01], c: v < 0.33 ? '#2e2240' : v < 0.66 ? '#33264a' : '#291e39' });
    }
  }
  // la voie : traverses, rails, rail central
  for (let k = 0; k < 36; k++) {
    const z = -9.8 + k * 0.55;
    l.push({ a: [-0.68, 0, z - 0.09], b: [0.68, 0.06, z + 0.09], c: hash2(k, 1, 2) < 0.5 ? '#4a3a2c' : '#3f3226' });
  }
  for (const x of [-0.45, 0.45]) {
    l.push({ a: [x - 0.04, 0.06, -9.95], b: [x + 0.04, 0.16, 9.5], c: '#8b8f9c' });
    l.push({ a: [x - 0.025, 0.16, -9.95], b: [x + 0.025, 0.18, 9.5], c: '#c9ccd6' });
  }
  l.push({ a: [-0.05, 0.06, -9.95], b: [0.05, 0.11, 9.5], c: '#6a5a3a' });
  // murs : panneaux de contreplaqué peints, couture verticale tous les 1,2
  const murs: [Mur, number, number][] = [[MUR_G, -9.95, 9.5], [MUR_D, -9.95, 9.5], [MUR_F, -4.55, 6.55]];
  for (const [m, u0, u1] of murs)
    for (let u = u0, k = 0; u < u1; u += 1.2, k++) {
      const v = hash2(k, m.plan * 10, 13);
      pm(l, m, u + 0.02, 0, Math.min(u1, u + 1.2) - 0.02, 4.4, v < 0.4 ? '#2a1a40' : v < 0.75 ? '#30204a' : '#261838', -0.1, 0.1);
      pm(l, m, u + 0.02, 0, Math.min(u1, u + 1.2) - 0.02, 0.35, '#1c1229', 0, 0.03); // plinthe
    }
  // poutres du plafond
  for (let z = -9; z < 9.5; z += 2.6) l.push({ a: [-4.6, 4.4, z - 0.15], b: [6.6, 4.65, z + 0.15], c: '#24183a' });
  // portiques (le premier encadre le travelling, le deuxième le wagonnet, le dernier le fond)
  [5.6, 0.6, -6.3].forEach((z) => portique(l, z));
  // fond : bouche de tunnel en tête de mort de carton, porte de lanières
  pm(l, MUR_F, -1.9, 0, 1.9, 3.5, '#d9d2bb', 0.02, 0.06);
  pm(l, MUR_F, -1.6, 3.5, 1.6, 4.1, '#d9d2bb', 0.02, 0.06);
  pm(l, MUR_F, -1.45, 2.35, -0.55, 3.25, '#160c1f', 0.08, 0.03); // orbites
  pm(l, MUR_F, 0.55, 2.35, 1.45, 3.25, '#160c1f', 0.08, 0.03);
  pm(l, MUR_F, -0.85, 0, 0.85, 1.95, '#0d0814', 0.08, 0.03); // la bouche (porte)
  for (let k = 0; k < 6; k++) pm(l, MUR_F, -0.82 + k * 0.28, 0.05, -0.58 + k * 0.28, 1.9, k % 2 ? '#5a1830' : '#47122a', 0.12, 0.02);
  for (let k = 0; k < 6; k++) pm(l, MUR_F, -1.6 + k * 0.6, 1.95, -1.32 + k * 0.6, 2.2, '#efe9d6', 0.09, 0.03); // dents
  // squelettes dansants et tombes
  squelette(l, MUR_G, 3.6, 0.6, 1.25);
  squelette(l, MUR_G, -2.4, 0.5, 1.35, -1);
  squelette(l, MUR_D, -5.6, 0.55, 1.3, -1);
  squelette(l, MUR_D, 3.4, 0.6, 1.2);
  tombe(l, 3.4, -5.0, 0.95);
  tombe(l, 5.4, -2.0, 1.0, '#7f7898');
  tombe(l, -1.6, -4.4, 0.85);
  tombe(l, -3.0, -2.6, 0.75, '#7f7898');
  // décors de carton plantés DANS le champ des caméras (les murs sont hors cadre en vertical) :
  // squelette sur panneau à gauche de la voie, fantôme sur perche derrière la potence, lune de carton
  const pg: Mur = { axe: 2, plan: -5.6, sens: 1 };
  pm(l, pg, -3.1, 0.15, -1.3, 2.75, '#3b2560', 0, 0.05);
  l.push({ a: [-2.9, 0, -5.9], b: [-2.8, 1.5, -5.6], c: '#2a1a40' });
  l.push({ a: [-1.6, 0, -5.9], b: [-1.5, 1.5, -5.6], c: '#2a1a40' });
  squelette(l, pg, -2.2, 0.35, 1.3);
  const pf: Mur = { axe: 2, plan: -6.9, sens: 1 };
  const fx = 4.0;
  pm(l, pf, fx - 0.55, 1.7, fx + 0.55, 2.75, '#f2f0ff', 0, 0.05);
  pm(l, pf, fx - 0.35, 2.75, fx + 0.35, 2.95, '#f2f0ff', 0, 0.05);
  for (let k = 0; k < 4; k++) pm(l, pf, fx - 0.55 + k * 0.3, 1.45 + (k % 2) * 0.12, fx - 0.3 + k * 0.3, 1.7, '#f2f0ff', 0, 0.05);
  pm(l, pf, fx - 0.33, 2.28, fx - 0.1, 2.55, '#120a1c', 0.05, 0.02);
  pm(l, pf, fx + 0.1, 2.28, fx + 0.33, 2.55, '#120a1c', 0.05, 0.02);
  pm(l, pf, fx - 0.12, 1.9, fx + 0.12, 2.12, '#120a1c', 0.05, 0.02);
  l.push({ a: [fx - 0.04, 0, -6.98], b: [fx + 0.04, 1.5, -6.9], c: '#2a1a40' });
  const pl: Mur = { axe: 2, plan: -8.6, sens: 1 };
  for (let k = 0; k < 7; k++) {
    const dy = (k - 3) * 0.22, w = Math.sqrt(Math.max(0, 0.75 * 0.75 - dy * dy));
    pm(l, pl, 3.3 - w, 3.0 + dy - 0.11, 3.3 + w, 3.0 + dy + 0.11, '#f6e7a8', 0, 0.05);
  }
  // la potence de décor : deux poteaux, poutre à y = 2,9, jambes de force
  const P = POTENCE, bois = '#6b4a2e', boisF = '#553a24';
  for (const x of P.poteaux) {
    l.push({ a: [x - 0.09, 0, P.z - 0.09], b: [x + 0.09, 3.05, P.z + 0.09], c: bois });
    l.push({ a: [x - 0.25, 0, P.z - 0.25], b: [x + 0.25, 0.12, P.z + 0.25], c: boisF });
  }
  l.push({ a: [P.poteaux[0] - 0.15, P.poutreY - 0.09, P.z - 0.09], b: [P.poteaux[1] + 0.15, P.poutreY + 0.09, P.z + 0.09], c: '#7a5534' });
  l.push({ a: [P.poteaux[0] + 0.08, 2.45, P.z - 0.05], b: [P.poteaux[0] + 0.48, 2.55, P.z + 0.05], c: boisF });
  l.push({ a: [P.poteaux[1] - 0.48, 2.45, P.z - 0.05], b: [P.poteaux[1] - 0.08, 2.55, P.z + 0.05], c: boisF });
  // caisse « apple box » et caisse de matériel près de la caméra
  l.push({ a: [-3.3, 0, 0.4], b: [-2.6, 0.45, 1.0], c: '#7a5b3c' });
  l.push({ a: [-3.25, 0.45, 0.45], b: [-2.85, 0.75, 0.8], c: '#2b2b30' });
  l.push({ a: [-3.22, 0.62, 0.81], b: [-2.88, 0.7, 0.82], c: '#d8d8d8' });
  geoFixe = boites(l);
  return geoFixe;
}

// ——— éléments animés ———

const Chauve: React.FC<{ at: V3; f: number; graine: number; ech?: number }> = ({ at, f, graine, ech = 1 }) => {
  const bat = Math.sin(f * 0.35 + graine) * 18;
  const tourne = 25 * Math.sin(f * 0.04 + graine * 2);
  const ficelle = 4.4 - at[1];
  return (
    <Joint at={[at[0], 4.4, at[2]]} rot={[4 * Math.sin(f * 0.07 + graine), tourne, 5 * Math.sin(f * 0.05 + graine)]}>
      <Box size={[0.012, ficelle, 0.012]} at={[0, -ficelle / 2, 0]} color="#9a92b0" />
      <Joint at={[0, -ficelle, 0]} scale={ech}>
        <Box size={[0.18, 0.2, 0.06]} color="#1e1230" />
        <Box size={[0.05, 0.05, 0.02]} at={[-0.045, 0.03, 0.035]} color="#ff2a2a" />
        <Box size={[0.05, 0.05, 0.02]} at={[0.045, 0.03, 0.035]} color="#ff2a2a" />
        <Box size={[0.05, 0.07, 0.04]} at={[-0.06, 0.12, 0]} color="#1e1230" />
        <Box size={[0.05, 0.07, 0.04]} at={[0.06, 0.12, 0]} color="#1e1230" />
        {[-1, 1].map((s) => (
          <Joint key={s} at={[s * 0.08, 0.04, 0]} rot={[0, 0, s * bat]}>
            <Box size={[0.32, 0.14, 0.02]} at={[s * 0.16, 0, 0]} color="#2a1840" />
            <Box size={[0.24, 0.12, 0.02]} at={[s * 0.4, -0.04, 0]} color="#2a1840" />
            <Box size={[0.1, 0.1, 0.02]} at={[s * 0.18, -0.1, 0]} color="#2a1840" />
            <Box size={[0.1, 0.08, 0.02]} at={[s * 0.36, -0.13, 0]} color="#2a1840" />
          </Joint>
        ))}
      </Joint>
    </Joint>
  );
};

/** Wagonnet à tête de monstre (gueule ouverte, yeux qui brillent). Regarde +Z à lacet 0 ; pieds au sol (rails). */
export const Wagonnet: React.FC<{ at: V3; lacet?: number; f: number; caisse?: string; tete?: string }> = ({ at, lacet = 0, f, caisse = '#8a1f3a', tete = '#3fae4f' }) => {
  const machoire = 8 + 6 * Math.max(0, Math.sin(f * 0.08));
  const oeil = 1.4 + 0.5 * Math.max(0, Math.sin(f * 0.21)) + 0.3 * Math.sin(f * 0.9);
  const matOeil = matiereNeon('#ffd23a', Math.min(1.2, oeil * 0.6));
  const sombre = '#245f30';
  return (
    <Joint at={at} rot={[0, lacet, 0]}>
      {/* châssis et roues */}
      <Box size={[1.1, 0.14, 1.7]} at={[0, 0.22, 0]} color="#2a2a30" />
      {[-0.5, 0.5].flatMap((x) => [-0.55, 0.55].map((z) => <Box key={`${x}${z}`} size={[0.1, 0.24, 0.24]} at={[x * 0.92, 0.14, z]} color="#3a3a42" />))}
      {/* caisse */}
      <Box size={[1.24, 0.5, 1.5]} at={[0, 0.54, -0.1]} color={caisse} />
      <Box size={[1.28, 0.08, 1.54]} at={[0, 0.82, -0.1]} color="#e2b84a" />
      <Box size={[1.1, 0.7, 0.18]} at={[0, 1.02, -0.78]} color={caisse} />
      <Box size={[1.14, 0.08, 0.22]} at={[0, 1.4, -0.78]} color="#e2b84a" />
      <Box size={[0.9, 0.12, 0.6]} at={[0, 0.84, -0.4]} color="#3a1424" />
      {/* barre de sécurité */}
      <Box size={[1.0, 0.06, 0.06]} at={[0, 1.1, 0.2]} color="#c9ccd6" />
      {[-0.5, 0.5].map((x) => <Box key={x} size={[0.06, 0.32, 0.06]} at={[x, 0.95, 0.2]} color="#c9ccd6" />)}
      {/* tête de monstre à l'avant */}
      <Joint at={[0, 0.85, 0.62]}>
        <Box size={[1.18, 0.62, 0.62]} at={[0, 0.5, 0.05]} color={tete} />
        <Box size={[1.22, 0.16, 0.66]} at={[0, 0.86, 0.05]} color={sombre} />
        {/* cornes */}
        {[-1, 1].map((s) => (
          <group key={s}>
            <Box size={[0.14, 0.24, 0.14]} at={[s * 0.48, 1.06, 0]} color="#efe7cf" />
            <Box size={[0.1, 0.18, 0.1]} at={[s * 0.54, 1.25, 0.02]} color="#efe7cf" />
          </group>
        ))}
        {/* yeux */}
        {[-1, 1].map((s) => (
          <group key={`o${s}`}>
            <Box size={[0.3, 0.12, 0.08]} at={[s * 0.27, 0.78, 0.36]} color={sombre} />
            <mesh position={[s * 0.27, 0.62, 0.37]} material={matOeil}>
              <boxGeometry args={[0.22, 0.17, 0.04]} />
            </mesh>
            <Box size={[0.06, 0.14, 0.02]} at={[s * 0.27, 0.62, 0.395]} color="#200808" />
          </group>
        ))}
        {/* mâchoire supérieure et gueule */}
        <Box size={[1.0, 0.16, 0.36]} at={[0, 0.24, 0.42]} color={tete} />
        <Box size={[0.86, 0.3, 0.1]} at={[0, 0.06, 0.32]} color="#5a0c18" />
        {[-0.36, -0.18, 0, 0.18, 0.36].map((x) => <Box key={x} size={[0.09, 0.12, 0.08]} at={[x, 0.11, 0.55]} color="#fbf6e6" />)}
        <Joint at={[0, -0.02, 0.2]} rot={[machoire, 0, 0]}>
          <Box size={[1.0, 0.14, 0.42]} at={[0, -0.06, 0.2]} color={tete} />
          <Box size={[0.5, 0.05, 0.3]} at={[0, 0.03, 0.18]} color="#e84a6a" />
          {[-0.3, -0.1, 0.1, 0.3].map((x) => <Box key={x} size={[0.09, 0.1, 0.07]} at={[x, 0.05, 0.37]} color="#fbf6e6" />)}
        </Joint>
      </Joint>
    </Joint>
  );
};

/** Caméra de télévision des années 1970 sur trépied, pointée vers `vise`. */
const CameraTele: React.FC<{ at: V3; vise: V3; f: number }> = ({ at, vise, f }) => {
  const lacet = (Math.atan2(vise[0] - at[0], vise[2] - at[2]) * 180) / Math.PI;
  const voyant = Math.floor(f / 18) % 2 === 0;
  return (
    <Joint at={at} rot={[0, lacet, 0]}>
      {[0, 120, 240].map((a) => (
        <Joint key={a} at={[0, 1.15, 0]} rot={[0, a, 0]}>
          <Joint rot={[-22, 0, 0]}>
            <Box size={[0.05, 1.22, 0.05]} at={[0, -0.6, 0]} color="#1b1b1f" />
          </Joint>
        </Joint>
      ))}
      <Box size={[0.2, 0.12, 0.2]} at={[0, 1.18, 0]} color="#2a2a2e" />
      <Joint at={[0, 1.42, 0]} rot={[-4, 0, 0]}>
        <Box size={[0.46, 0.4, 0.72]} at={[0, 0, -0.05]} color="#bfc2c8" />
        <Box size={[0.48, 0.06, 0.74]} at={[0, 0.2, -0.05]} color="#2c2c32" />
        <Box size={[0.3, 0.3, 0.42]} at={[0, -0.02, 0.5]} color="#1a1a1e" />
        <Box size={[0.36, 0.36, 0.06]} at={[0, -0.02, 0.73]} color="#2a2a30" />
        <Box size={[0.26, 0.22, 0.24]} at={[0.08, 0.32, -0.3]} color="#2c2c32" />
        <Box size={[0.07, 0.07, 0.02]} at={[0.16, 0.12, 0.31]} color={voyant ? '#ff3030' : '#4a1010'} />
        <Box size={[0.04, 0.04, 0.5]} at={[-0.2, -0.12, -0.62]} color="#1b1b1f" />
      </Joint>
    </Joint>
  );
};

/** Projecteur de tournage sur pied, à volets, tourné vers la cible. */
const Projecteur: React.FC<{ pied: V3; tete: V3; vise: V3; allume: number }> = ({ pied, tete, vise, allume }) => {
  const lacet = (Math.atan2(vise[0] - tete[0], vise[2] - tete[2]) * 180) / Math.PI;
  const dh = Math.hypot(vise[0] - tete[0], vise[2] - tete[2]);
  const tangage = (-Math.atan2(vise[1] - tete[1], dh) * 180) / Math.PI;
  const h = tete[1] - pied[1];
  const lentille = matiereNeon('#fff1d0', 0.3 + 0.9 * allume);
  return (
    <group>
      <Joint at={pied}>
        {[0, 120, 240].map((a) => (
          <Joint key={a} at={[0, 0.5, 0]} rot={[0, a, 0]}>
            <Joint rot={[-35, 0, 0]}>
              <Box size={[0.04, 0.62, 0.04]} at={[0, -0.31, 0]} color="#202024" />
            </Joint>
          </Joint>
        ))}
        <Box size={[0.05, h - 0.2, 0.05]} at={[0, (h - 0.2) / 2 + 0.2, 0]} color="#2a2a2e" />
      </Joint>
      <Joint at={tete} rot={[tangage, lacet, 0]}>
        <Box size={[0.46, 0.42, 0.42]} at={[0, 0, -0.12]} color="#1c1c20" />
        <Box size={[0.5, 0.06, 0.1]} at={[0, 0.25, 0.08]} color="#2a2a2e" />
        <mesh position={[0, 0, 0.1]} material={lentille}>
          <boxGeometry args={[0.36, 0.34, 0.03]} />
        </mesh>
        {/* volets */}
        <Joint at={[0, 0.2, 0.12]} rot={[-35, 0, 0]}>
          <Box size={[0.44, 0.02, 0.22]} at={[0, 0, 0.11]} color="#26262a" />
        </Joint>
        {[-1, 1].map((s) => (
          <Joint key={s} at={[s * 0.21, 0, 0.12]} rot={[0, s * 30, 0]}>
            <Box size={[0.02, 0.36, 0.2]} at={[0, 0, 0.1]} color="#26262a" />
          </Joint>
        ))}
      </Joint>
    </group>
  );
};

let matCable: THREE.MeshStandardMaterial | null = null;
let matToile: THREE.MeshBasicMaterial | null = null;
let matCorde: THREE.MeshStandardMaterial | null = null;

/** toile d'araignée dans un coin : rayons + deux arcs (segments) */
function toile(coin: V3, du: V3, dv: V3, r: number): [V3, V3][] {
  const P = (a: number, d: number): V3 => [coin[0] + (du[0] * Math.cos(a) + dv[0] * Math.sin(a)) * d, coin[1] + (du[1] * Math.cos(a) + dv[1] * Math.sin(a)) * d, coin[2] + (du[2] * Math.cos(a) + dv[2] * Math.sin(a)) * d];
  const s: [V3, V3][] = [];
  const n = 5;
  for (let k = 0; k < n; k++) s.push([coin, P((k / (n - 1)) * (Math.PI / 2), r)]);
  for (const d of [0.35, 0.65, 0.95])
    for (let k = 0; k < n - 1; k++) s.push([P((k / (n - 1)) * (Math.PI / 2), r * d), P(((k + 1) / (n - 1)) * (Math.PI / 2), r * d * 0.96)]);
  return s;
}

export type PropsTrainFantome = {
  /** image (néons qui vacillent, fumée, chauves-souris) ; défaut : image courante */
  f?: number;
  /** projecteurs de tournage : 0 = éteints, 1 = allumés (faisceaux, lumière sur la potence) */
  projecteurs?: number;
  /** la corde de la potence (défaut true) ; `angleCorde` = balancement en degrés autour de l'attache (axe X) */
  corde?: boolean;
  angleCorde?: number;
  /** position du wagonnet de premier plan le long de la voie (z), défaut 2,6 ; null = absent */
  wagonnetZ?: number | null;
  /** fumée basse (0…1, défaut 1) */
  fumee?: number;
};

const NAPPES: [number, number, number, number, string, number][] = [
  [1, 4.3, 11, 1.1, '#c9b4ff', 0.32],
  [1, 1.4, 11, 1.4, '#a8ffcf', 0.26],
  [1.5, -1.6, 10, 1.6, '#d6c2ff', 0.34],
  [1, -4.6, 11, 1.8, '#c4b0ff', 0.36],
  [1, -7.6, 11, 2.2, '#b9ffd8', 0.3],
];

export const TrainFantome: React.FC<PropsTrainFantome> = ({ f, projecteurs = 1, corde = true, angleCorde = 0, wagonnetZ = 2.6, fumee = 1 }) => {
  const courant = useCurrentFrame();
  const t = f ?? courant;
  const geo = decorFixe();
  matCable ??= new THREE.MeshStandardMaterial({ color: '#121216', roughness: 0.6 });
  matToile ??= new THREE.MeshBasicMaterial({ color: '#d8dcf0', transparent: true, opacity: 0.55, fog: true });
  matCorde ??= new THREE.MeshStandardMaterial({ color: '#b89a6a', roughness: 1 });
  // néons : un tube qui grésille (le vert du portique du milieu), les autres respirent à peine
  const gresille = hash2(Math.floor(t / 2), 3, 91) < 0.12 ? 0.25 : 1;
  const respire = 0.92 + 0.08 * Math.sin(t * 0.13);
  const nV = matiereNeon(VERT, respire);
  const nV2 = matiereNeon(VERT, gresille);
  const nP = matiereNeon(VIOLET, respire);
  const nM = matiereNeon(MAGENTA, 0.9);
  const segToiles = useMemo(
    () => [
      ...toile([-3.2, 3.65, 0.8], [1, 0, 0], [0, -1, 0], 0.9),
      ...toile([5.2, 3.65, 0.8], [-1, 0, 0], [0, -1, 0], 0.8),
      ...toile([-3.2, 3.65, -6.1], [1, 0, 0], [0, -1, 0], 1.0),
      ...toile([-4.5, 4.38, 4.0], [0, 0, -1], [0, -1, 0], 1.1),
      ...toile([6.5, 4.38, -2.0], [0, 0, 1], [0, -1, 0], 0.9),
    ],
    [],
  );
  const p = Math.max(0, Math.min(1, projecteurs));
  const P = POTENCE;
  const zigzag = (x: number, z0: number, z1: number, y0: number, y1: number, n: number): V3[] =>
    Array.from({ length: n + 1 }, (_, k) => [x, k % 2 ? y1 : y0, z0 + ((z1 - z0) * k) / n] as V3);
  return (
    <group>
      <mesh geometry={geo} material={matiereBoites()} castShadow receiveShadow />

      {/* ——— néons ——— */}
      {/* portiques : arêtes intérieures */}
      {([[5.6, nP], [0.6, nV2], [-6.3, nP]] as [number, THREE.Material][]).map(([z, m], i) => (
        <group key={i}>
          <Tube a={[-3.17, 0.4, z + 0.24]} b={[-3.17, 3.6, z + 0.24]} materiel={m} />
          <Tube a={[5.17, 0.4, z + 0.24]} b={[5.17, 3.6, z + 0.24]} materiel={m} />
          <Tube a={[-3.17, 3.62, z + 0.24]} b={[5.17, 3.62, z + 0.24]} materiel={m} />
        </group>
      ))}
      {/* zigzags le long des murs */}
      <Polyligne points={zigzag(-4.5, 8.5, -9.5, 2.9, 3.5, 14)} materiel={nV} />
      <Polyligne points={zigzag(6.5, 8.5, -9.5, 3.0, 3.6, 14)} materiel={nP} />
      <Tube a={[-4.5, 0.42, 9.0]} b={[-4.5, 0.42, -9.8]} materiel={nP} e={0.05} />
      <Tube a={[6.5, 0.42, 9.0]} b={[6.5, 0.42, -9.8]} materiel={nV} e={0.05} />
      {/* contour de la tête de mort du fond, magenta */}
      <Polyligne points={[[-1.95, 0.05, -9.84], [-1.95, 3.55, -9.84], [-1.65, 3.55, -9.84], [-1.65, 4.15, -9.84], [1.65, 4.15, -9.84], [1.65, 3.55, -9.84], [1.95, 3.55, -9.84], [1.95, 0.05, -9.84]]} materiel={nM} />
      {/* néon vert au-dessus de la potence (enseigne du décor) */}
      <Tube a={[P.poteaux[0] - 0.1, 3.18, P.z - 0.12]} b={[P.poteaux[1] + 0.1, 3.18, P.z - 0.12]} materiel={nV} />

      {/* ——— cartons animés, toiles ——— */}
      {([[-2.0, 3.3, 3.2, 0], [3.6, 3.5, 1.8, 1], [1.0, 3.75, -1.2, 2], [-1.2, 3.25, -4.6, 3], [4.4, 3.35, -5.2, 4], [2.9, 3.45, 4.6, 5], [-3.4, 3.6, -0.6, 6]] as [number, number, number, number][]).map(([x, y, z, g]) => (
        <Chauve key={g} at={[x, y, z]} f={t} graine={g * 1.7} ech={g % 2 ? 1.2 : 1} />
      ))}
      {segToiles.map(([a, b], i) => <Tube key={`t${i}`} a={a} b={b} e={0.012} materiel={matToile!} />)}

      {/* ——— la potence : corde ——— */}
      {corde ? (
        <group position={P.attache} rotation={[(angleCorde * Math.PI) / 180, 0, 0]}>
          <mesh position={[0, -0.45, -0.17]} material={matCorde} castShadow>
            <boxGeometry args={[0.045, 0.9, 0.045]} />
          </mesh>
          <mesh position={[0, 0.03, 0]} material={matCorde}>
            <boxGeometry args={[0.07, 0.14, 0.24]} />
          </mesh>
        </group>
      ) : null}

      {/* ——— l'équipe de tournage ——— */}
      <CameraTele at={CAMERA_TOURNAGE} vise={[2.3, 1.5, -3.2]} f={t} />
      <Projecteur pied={PROJ1.pied} tete={PROJ1.tete} vise={CIBLE_PROJ} allume={p} />
      <Projecteur pied={PROJ2.pied} tete={PROJ2.tete} vise={CIBLE_PROJ} allume={p} />
      <Faisceau de={PROJ1.tete} vers={CIBLE_PROJ} r0={0.17} r1={1.05} force={p} f={t} />
      <Faisceau de={PROJ2.tete} vers={CIBLE_PROJ} r0={0.17} r1={1.1} force={p} f={t + 40} couleur="#fff6e8" />
      {/* câbles au sol */}
      <Polyligne points={[[-2.4, 0.03, -1.4], [-2.9, 0.03, -0.6], [-3.4, 0.03, 0.2], [-3.6, 0.03, 1.8], [-4.4, 0.03, 2.6]]} e={0.05} materiel={matCable} />
      <Polyligne points={[[-1.55, 0.03, -0.3], [-1.9, 0.03, 0.6], [-2.5, 0.03, 1.4], [-3.5, 0.03, 2.2], [-4.4, 0.03, 2.8]]} e={0.05} materiel={matCable} />
      <Polyligne points={[[4.9, 0.03, 0.4], [4.4, 0.03, 1.6], [2.2, 0.03, 2.4], [0.9, 0.08, 2.9], [-0.9, 0.08, 3.4], [-2.6, 0.03, 3.6], [-4.4, 0.03, 3.4]]} e={0.05} materiel={matCable} />

      {/* ——— wagonnets ——— */}
      {wagonnetZ === null ? null : <Wagonnet at={[0, 0.16, wagonnetZ]} f={t} />}
      <Wagonnet at={[0, 0.16, -7.6]} f={t + 50} caisse="#2b4fa8" tete="#9b4fd6" />

      {/* ——— fumée basse ——— */}
      {fumee > 0 ? <Fumee nappes={NAPPES} f={t} force={fumee} /> : null}

      {/* ——— lumières ——— */}
      <pointLight position={[-3.6, 2.6, 3.0]} color={VERT} intensity={9 * respire} distance={12} decay={1.4} />
      <pointLight position={[-3.6, 2.4, -4.0]} color={VERT} intensity={8 * respire} distance={11} decay={1.4} />
      <pointLight position={[5.6, 2.8, 2.0]} color={VIOLET} intensity={10} distance={12} decay={1.4} />
      <pointLight position={[5.6, 2.6, -5.5]} color={VIOLET} intensity={9} distance={12} decay={1.4} />
      <pointLight position={[0.8, 3.3, 0.6]} color={VERT} intensity={7 * gresille} distance={8} decay={1.5} />
      <pointLight position={[0, 2.5, -9.0]} color={MAGENTA} intensity={7} distance={8} decay={1.5} />
      <pointLight position={[2.3, 3.0, -2.7]} color={VERT} intensity={2.5 * respire} distance={4} decay={1.5} />
      {wagonnetZ === null ? null : <pointLight position={[0, 1.4, wagonnetZ + 1.4]} color="#ffb03a" intensity={2.2} distance={3.5} decay={1.5} />}
      {p > 0.01 ? (
        <>
          <Spot de={PROJ1.tete} vers={CIBLE_PROJ} intensite={34 * p} ombre />
          <Spot de={PROJ2.tete} vers={CIBLE_PROJ} intensite={30 * p} />
        </>
      ) : null}
    </group>
  );
};

const Spot: React.FC<{ de: V3; vers: V3; intensite: number; ombre?: boolean }> = ({ de, vers, intensite, ombre }) => {
  const cible = useMemo(() => new THREE.Object3D(), []);
  cible.position.set(...vers);
  cible.updateMatrixWorld();
  return (
    <>
      <primitive object={cible} />
      <spotLight
        position={de}
        target={cible}
        color="#fff0d8"
        intensity={intensite}
        distance={14}
        decay={1.5}
        angle={0.24}
        penumbra={0.5}
        castShadow={ombre}
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
        shadow-bias={-0.0006}
      />
    </>
  );
};

const cam = (pos: V3, target: V3, fov: number, bokeh?: number): Cam => ({ pos, target, fov, ...(bokeh ? { bokeh } : {}) });

/** Repères du train fantôme (sol à y = 0, voie en x = 0 le long de Z, +Z = vers la caméra). */
export const REPERES_TRAIN = {
  potence: POTENCE,
  /** Elmer suspendu : pieds, lacet (0 = il regarde +Z, la voie et la caméra) ; pivot du balancement = `potence.attache` */
  elmer: { pieds: POTENCE.piedsElmer, lacet: 0 },
  /** technicien : à la droite d'Elmer (côté −X), tourné vers lui (lacet 90 = regarde +X), à portée de son poignet droit */
  technicien: { at: [1.45, 0, -2.85] as V3, lacet: 90 },
  /** caméra de tournage (pied du trépied) et projecteurs (tête de lampe) */
  cameraTournage: CAMERA_TOURNAGE,
  projecteurs: [PROJ1.tete, PROJ2.tete] as V3[],
  cibleProjecteurs: CIBLE_PROJ,
  wagonnet: [0, 0.16, 2.6] as V3,
  cameras: {
    /** S01 début : depuis le bout de la voie, wagonnet monstre en bas à gauche, potence éclairée au fond à droite */
    s01: cam([0.35, 1.55, 8.4], [1.25, 1.55, -3.2], 52),
    /** S01 fin du travelling avant (passer de s01 à s01Fin sur tout le plan) */
    s01Fin: cam([0.75, 1.62, 6.7], [1.75, 1.5, -3.2], 46),
    /** S02 : plan moyen, Elmer suspendu et le technicien à sa droite, faisceaux derrière */
    s02: cam([0.55, 1.6, 0.95], [1.95, 1.45, -3.0], 44),
    /** S03 (début) : gros plan du bras tenu par le technicien (vers la main droite d'Elmer, x ≈ 1,9) */
    s03: cam([0.85, 1.5, -1.0], [1.85, 1.3, -2.85], 40, 1.6),
    /** S03 (« homme ») : lent zoom sur le visage d'Elmer (y ≈ 2,15) ; passer de s03Visage à s03VisageFin */
    s03Visage: cam([1.6, 2.0, -0.5], [2.3, 2.12, -3.2], 34, 1.8),
    s03VisageFin: cam([1.9, 2.08, -1.15], [2.3, 2.14, -3.2], 32, 2.2),
  },
};
