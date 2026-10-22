import React from 'react';
import * as THREE from 'three';
import { GOLDEN_HOUR, Look } from '../../kit/Stage';
import type { Cam, V3 } from '../../kit/camera';
import { hash2 } from '../../kit/noise';
import { pixelTexture } from '../../kit/textures';
import { Boite, Boites, caisse, clamp, construireBoites, cube, matLumiere, memo, texHalo } from './interieurs/outils';

// LA TABLE D'ATELIER (S07), look STUDIO : un établi de bois dans un studio sombre (fond en dégradé, lumière douce
// venue d'en haut à gauche), pour le plan technique de la caisse qui descend, touche la table et s'ouvre.
// Derrière : une planche à dessin avec le PLAN de la caisse punaisé (un bleu d'architecte, sans texte lisible) ;
// sur l'établi, hors de la zone de contact : marteau, scie, mètre pliant, équerre, charnières de laiton, rouleau de
// sangle ; dessous : étagère chargée, corbeille de plans froissés, copeaux.
//   <Stage cam={REPERES_TABLE.cameras.plan} look={LOOK_TABLE} {...REPERES_TABLE.ombres}>
//     <TableStudio f={f} />
//     <CaisseParachute position={[0, y, 0]} … />      // y de REPERES_TABLE.yDepart à 0
//   </Stage>
// Repère : le DESSUS de l'établi est à y = 0, le POINT DE CONTACT à l'origine ; l'établi est long de 8 (x de −4 à 4)
// et profond de 4,4 (z de −2,2 à 2,2) ; la caméra est devant (+Z), en légère plongée.

/** Look « studio d'atelier » : fond bleu nuit en dégradé, lumière douce et chaude d'en haut à gauche, ombres bleutées, peu de halo. */
export const LOOK_TABLE: Look = {
  ...GOLDEN_HOUR,
  sunDir: [-0.5, 0.78, 0.46],
  sunColor: '#ffe6c4',
  sunIntensity: 2.3,
  skyLight: '#b9c8f4',
  groundLight: '#3c3350',
  hemiIntensity: 0.7,
  horizon: '#151a2d',
  zenith: '#080a15',
  fog: '#0b0e1c',
  fogNear: 30,
  fogFar: 95,
  exposure: 1.0,
  bloom: 0.22,
  vignette: 0.52,
  saturation: 0.1,
  contrast: 0.07,
  feuillage: 0,
  neige: 0,
  glace: 0,
  etoiles: 0,
};

const LX = 4, LZ = 2.2, Y_SOL = -4.3;
const PLANCHE = { z: -3.5, y0: 0.55, y1: 4.05, l: 4.5, penche: -7 };
const ETABLI = ['#b88d58', '#ad8250', '#c29a66', '#a67c4c', '#b5895a'];

const lotTable = memo(() => {
  const L: Boite[] = [];
  // ——— plateau : 8 planches dans le sens de la longueur, un rang de chevilles, chant avant plus sombre ———
  for (let k = 0; k < 8; k++) {
    const z = -LZ + (k + 0.5) * 0.55;
    L.push({ at: [0, -0.16, z], size: [2 * LX, 0.32, 0.535], c: ETABLI[(k * 2 + 1) % ETABLI.length], fil: 0, ecart: 0.1, pied: 0.9 });
  }
  L.push({ at: [0, -0.2, LZ + 0.06], size: [2 * LX + 0.1, 0.42, 0.14], c: '#8a6238', fil: 0 });
  for (const x of [-3.4, -1.1, 1.3, 3.5]) L.push({ at: [x, 0.004, LZ - 0.2], size: [0.12, 0.012, 0.12], c: '#6b4a2a', grain: 'uni', pied: 1 });
  // ——— piétement : quatre pieds, ceinture, tiroir à bouton, traverse basse et étagère ———
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) L.push({ at: [sx * (LX - 0.35), (Y_SOL - 0.32) / 2, sz * (LZ - 0.3)], size: [0.42, -Y_SOL - 0.32, 0.42], c: '#7d5a36', fil: 1, pied: 0.6 });
  L.push({ at: [0, -0.72, LZ - 0.22], size: [2 * LX - 0.9, 0.78, 0.12], c: '#96703f', fil: 0 });
  L.push({ at: [1.5, -0.72, LZ - 0.14], size: [2.2, 0.56, 0.08], c: '#a67c4c', fil: 0 });
  L.push({ at: [1.5, -0.72, LZ - 0.07], size: [0.3, 0.16, 0.12], c: '#2b2925', grain: 'uni' });
  for (const sz of [-1, 1]) L.push({ at: [0, -3.2, sz * (LZ - 0.3)], size: [2 * LX - 0.7, 0.26, 0.2], c: '#7d5a36', fil: 0 });
  for (let k = 0; k < 6; k++) L.push({ at: [0, -3.02, -LZ + 0.55 + k * 0.66], size: [2 * LX - 0.9, 0.1, 0.62], c: ETABLI[k % ETABLI.length], fil: 0, ecart: 0.12 });
  // sur l'étagère basse : toile de parachute pliée, pots de peinture, caissette, rouleau de corde
  L.push({ at: [-2.2, -2.62, 0.9], size: [1.7, 0.34, 1.2], c: '#e4decb', grain: 'uni' });
  L.push({ at: [-2.15, -2.3, 0.85], size: [1.5, 0.3, 1.1], c: '#d6cfb8', grain: 'uni' });
  L.push({ at: [-2.2, -2.45, 1.47], size: [0.16, 0.72, 0.06], c: '#6b6a44', grain: 'uni' });
  for (const [x, c] of [[-0.5, '#7a3f2a'], [0.25, '#4c5c66'], [0.95, '#59603a']] as const) {
    L.push({ at: [x, -2.6, 1.1], size: [0.52, 0.66, 0.52], c, grain: 'uni' });
    L.push({ at: [x, -2.25, 1.1], size: [0.56, 0.05, 0.56], c: '#b9b4a6', grain: 'uni' });
  }
  caisse(L, [2.5, -2.97, 0.8], 1.3, 0.8, 1.1, 2);
  // ——— étau en bout d'établi (à gauche, devant) ———
  L.push({ at: [-3.3, -0.36, LZ + 0.3], size: [0.9, 0.7, 0.32], c: '#3d4650', grain: 'uni' });
  L.push({ at: [-3.3, -0.36, LZ + 0.62], size: [0.9, 0.7, 0.18], c: '#4a545f', grain: 'uni' });
  L.push({ at: [-3.3, -0.5, LZ + 0.86], size: [0.16, 0.16, 0.3], c: '#2b2f35', grain: 'uni' });
  L.push({ at: [-3.3, -0.5, LZ + 1.0], size: [0.08, 0.9, 0.08], c: '#b9b4a6', grain: 'uni' });

  // ——— planche à dessin sur chevalet, derrière l'établi ———
  const { z, y0, y1, l, penche } = PLANCHE;
  const pv: V3 = [0, y0, z];
  const cy = (y0 + y1) / 2;
  L.push({ at: [0, cy, z], size: [l, y1 - y0, 0.14], c: '#c9ad7c', fil: 0, rot: [penche, 0, 0], pivot: pv, ecart: 0.03 });
  for (const sx of [-1, 1]) L.push({ at: [sx * (l / 2 + 0.07), cy, z + 0.03], size: [0.14, y1 - y0 + 0.28, 0.22], c: '#7d5a36', fil: 1, rot: [penche, 0, 0], pivot: pv });
  for (const y of [y0 - 0.07, y1 + 0.07]) L.push({ at: [0, y, z + 0.03], size: [l + 0.28, 0.14, 0.22], c: '#7d5a36', fil: 0, rot: [penche, 0, 0], pivot: pv });
  // tablette porte-crayons au bas de la planche, pieds du chevalet
  L.push({ at: [0, y0 + 0.02, z + 0.22], size: [l * 0.7, 0.08, 0.3], c: '#96703f', fil: 0 });
  L.push({ at: [-0.9, y0 + 0.1, z + 0.24], size: [0.6, 0.07, 0.07], c: '#e8c23a', grain: 'uni' });
  L.push({ at: [0.4, y0 + 0.1, z + 0.26], size: [0.5, 0.07, 0.07], c: '#2f5fa8', grain: 'uni' });
  for (const sx of [-1, 1]) {
    L.push({ at: [sx * 2.1, (y0 + Y_SOL) / 2, z - 0.1], size: [0.22, y0 - Y_SOL, 0.22], c: '#6b4a2a', fil: 1, pied: 0.6 });
    L.push({ at: [sx * 2.1, (y1 + Y_SOL) / 2, z - 1.0], size: [0.18, y1 - Y_SOL, 0.18], c: '#5d4026', fil: 1, rot: [-13, 0, 0], pied: 0.6 });
  }

  // ——— sol du studio : plancher sombre, corbeille de plans froissés, tabouret, chutes de planches ———
  for (let k = -9; k < 9; k++) L.push({ at: [k * 1.6 + 0.8, Y_SOL - 0.06, 1], size: [1.56, 0.12, 22], c: k % 2 ? '#4a3a2c' : '#42342a', fil: 2, pied: 1, ecart: 0.1 });
  // corbeille
  for (const [dx, dz, sx, sz] of [[0, 0.42, 0.9, 0.06], [0, -0.42, 0.9, 0.06], [0.42, 0, 0.06, 0.9], [-0.42, 0, 0.06, 0.9]] as const) L.push({ at: [2.7 + dx, Y_SOL + 0.5, 3.4 + dz], size: [sx, 1.0, sz], c: '#8a7a5c', grain: 'uni' });
  for (let k = 0; k < 7; k++) {
    const dedans = k < 4;
    const x = dedans ? 2.7 + (hash2(k, 1, 403) - 0.5) * 0.5 : 2.0 + (hash2(k, 1, 403) - 0.5) * 2.6;
    const zz = dedans ? 3.4 + (hash2(k, 2, 403) - 0.5) * 0.5 : 4.3 + hash2(k, 2, 403) * 0.9;
    L.push({ at: [x, dedans ? Y_SOL + 0.85 + (k % 2) * 0.24 : Y_SOL + 0.17, zz], size: [0.36, 0.32, 0.36], c: k % 3 ? '#e9e4d2' : '#9fb6dc', grain: 'uni', rot: [hash2(k, 3, 403) * 40, hash2(k, 4, 403) * 90, hash2(k, 5, 403) * 40] });
  }
  // tabouret
  L.push({ at: [-2.6, Y_SOL + 1.5, 3.7], size: [1.2, 0.16, 1.2], c: '#a67c4c', fil: 0 });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) L.push({ at: [-2.6 + sx * 0.45, Y_SOL + 0.72, 3.7 + sz * 0.45], size: [0.14, 1.44, 0.14], c: '#7d5a36', fil: 1, pied: 0.6 });
  // chutes de planches et prototype raté (deux moitiés de caisse désassemblées)
  L.push({ at: [0.3, Y_SOL + 0.07, 4.4], size: [1.9, 0.12, 0.4], c: '#c29a66', fil: 0, rot: [0, 18, 0] });
  L.push({ at: [-0.4, Y_SOL + 0.16, 4.0], size: [1.4, 0.12, 0.4], c: '#b88d58', fil: 0, rot: [0, -32, 6] });
  for (let k = 0; k < 14; k++) L.push({ at: [(hash2(k, 1, 404) - 0.5) * 7, Y_SOL + 0.03, 3 + hash2(k, 2, 404) * 2.6], size: [0.2, 0.05, 0.08], c: '#e6cf9c', fil: 0, rot: [0, hash2(k, 3, 404) * 180, 0], pied: 1 });

  // ——— lampe d'atelier articulée, pincée au fond à gauche ———
  L.push({ at: [-3.7, 0.08, -1.75], size: [0.5, 0.16, 0.5], c: '#2b2f35', grain: 'uni' });
  L.push({ at: [-3.7, 1.3, -1.75], size: [0.1, 2.5, 0.1], c: '#59636e', grain: 'uni' });
  L.push({ at: [-3.2, 2.72, -1.75], size: [1.1, 0.1, 0.1], c: '#59636e', grain: 'uni', rot: [0, 0, 20] });
  L.push({ at: [-3.7, 2.55, -1.75], size: [0.2, 0.2, 0.2], c: '#2b2f35', grain: 'uni' });
  L.push({ at: [-2.6, 2.86, -1.75], size: [0.66, 0.44, 0.66], c: '#5f8a5a', grain: 'uni', rot: [0, 0, -30] });
  L.push({ at: [-2.72, 3.07, -1.75], size: [0.36, 0.2, 0.36], c: '#4a6e46', grain: 'uni', rot: [0, 0, -30] });
  return construireBoites(L);
});

const lotOutils = memo(() => {
  const L: Boite[] = [];
  // ——— outils sur le plateau (hors du cercle de contact, rayon 1,7) ———
  // marteau
  L.push({ at: [-2.75, 0.07, 0.95], size: [1.25, 0.12, 0.13], c: '#9a6a3c', fil: 0, rot: [0, 24, 0] });
  L.push({ at: [-2.2, 0.13, 0.7], size: [0.24, 0.24, 0.6], c: '#3a3d42', grain: 'uni', rot: [0, 24, 0] });
  // mètre pliant jaune (trois branches en zigzag)
  L.push({ at: [-2.9, 0.035, -0.7], size: [1.5, 0.07, 0.17], c: '#e8c23a', grain: 'uni', rot: [0, -12, 0] });
  L.push({ at: [-2.6, 0.1, -0.35], size: [1.3, 0.07, 0.17], c: '#dcb430', grain: 'uni', rot: [0, 22, 0] });
  for (let k = 0; k < 7; k++) L.push({ at: [-3.5 + k * 0.2, 0.075, -0.82 + k * 0.042], size: [0.025, 0.012, 0.1], c: '#3a2c12', grain: 'uni', rot: [0, -12, 0] });
  // crayon de charpentier rouge
  L.push({ at: [-1.95, 0.04, 1.65], size: [0.62, 0.07, 0.09], c: '#c93a28', grain: 'uni', rot: [0, -35, 0] });
  // scie égoïne : lame claire, poignée de bois
  L.push({ at: [2.85, 0.03, -0.55], size: [1.5, 0.03, 0.42], c: '#c5c9cc', grain: 'uni', rot: [0, 14, 0] });
  L.push({ at: [3.62, 0.07, -0.76], size: [0.46, 0.13, 0.5], c: '#8a5c32', fil: 2, rot: [0, 14, 0] });
  // équerre de menuisier
  L.push({ at: [2.5, 0.03, 1.25], size: [1.0, 0.04, 0.14], c: '#c5c9cc', grain: 'uni', rot: [0, -8, 0] });
  L.push({ at: [2.07, 0.06, 1.55], size: [0.2, 0.1, 0.7], c: '#8a5c32', fil: 2, rot: [0, -8, 0] });
  // deux charnières de laiton et leurs vis
  for (const [x, z, r] of [[3.2, 0.55, 20], [3.45, 1.1, -30]] as const) {
    L.push({ at: [x, 0.03, z], size: [0.42, 0.05, 0.3], c: '#d9a93c', grain: 'uni', rot: [0, r, 0] });
    L.push({ at: [x, 0.07, z], size: [0.07, 0.09, 0.34], c: '#b98a26', grain: 'uni', rot: [0, r, 0] });
  }
  for (let k = 0; k < 6; k++) L.push({ at: [2.7 + hash2(k, 1, 401) * 0.9, 0.025, 1.7 + hash2(k, 2, 401) * 0.3], size: [0.07, 0.05, 0.07], c: '#9a9a96', grain: 'uni' });
  // rouleau de sangle kaki (le parachute) et bocal de clous
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2;
    L.push({ at: [-3.15 + Math.cos(a) * 0.3, 0.17, -1.55 + Math.sin(a) * 0.3], size: [0.3, 0.34, 0.16], c: k % 2 ? '#8f8a5c' : '#7d784e', grain: 'uni', rot: [0, (-a * 180) / Math.PI + 90, 0] });
  }
  L.push({ at: [-2.45, 0.17, -1.42], size: [0.9, 0.035, 0.34], c: '#8f8a5c', grain: 'uni', rot: [0, 12, 0] });
  L.push({ at: [3.3, 0.18, -1.6], size: [0.34, 0.36, 0.34], c: '#76797c', grain: 'uni' });
  // copeaux clairs
  for (let k = 0; k < 16; k++) {
    const x = (hash2(k, 1, 402) - 0.5) * 7.4, z = (hash2(k, 2, 402) - 0.5) * 4;
    if (Math.hypot(x, z) < 1.8) continue;
    L.push({ at: [x, 0.03, z], size: [0.16 + 0.14 * hash2(k, 3, 402), 0.05, 0.07], c: '#e6cf9c', fil: 0, rot: [0, hash2(k, 4, 402) * 180, 0], pied: 1 });
  }

  return construireBoites(L);
});

// ——— le plan punaisé : un bleu d'architecte dessiné en pixels (aucun texte) ———
const texPlan = memo(() => {
  const W = 128, H = 84;
  const d = new Uint8Array(W * H); // 0 = fond, 1 = trait blanc, 2 = trait pâle
  const pt = (x: number, y: number, v = 1) => {
    const ix = Math.round(x), iy = Math.round(y);
    if (ix >= 0 && iy >= 0 && ix < W && iy < H) d[iy * W + ix] = v;
  };
  const ligne = (x0: number, y0: number, x1: number, y1: number, v = 1, tirets = 0) => {
    const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
    for (let k = 0; k <= n; k++) if (!tirets || Math.floor(k / tirets) % 2 === 0) pt(x0 + ((x1 - x0) * k) / n, y0 + ((y1 - y0) * k) / n, v);
  };
  const cadre = (x0: number, y0: number, x1: number, y1: number, v = 1) => {
    ligne(x0, y0, x1, y0, v); ligne(x1, y0, x1, y1, v); ligne(x1, y1, x0, y1, v); ligne(x0, y1, x0, y0, v);
  };
  cadre(3, 3, W - 4, H - 4);
  cadre(5, 5, W - 6, H - 6, 2);
  // à gauche : la caisse FERMÉE sous ses sangles et sa toile
  cadre(18, 44, 50, 64);
  cadre(19, 45, 49, 63, 2);
  ligne(34, 44, 34, 64);
  for (const x of [22, 26, 30, 38, 42, 46]) for (const y of [49, 54, 59]) pt(x, y, 2);
  cadre(32, 65, 36, 67);
  ligne(18, 44, 30, 22, 1); ligne(50, 44, 38, 22, 1); ligne(26, 44, 32, 22, 2, 2); ligne(42, 44, 36, 22, 2, 2);
  for (let k = 0; k <= 24; k++) pt(22 + k, 22 - Math.round(Math.sin((k / 24) * Math.PI) * 9));
  ligne(22, 22, 46, 22, 2);
  ligne(12, 68, 56, 68); // sol
  for (let k = 0; k < 11; k++) ligne(13 + k * 4, 72, 16 + k * 4, 69, 2);
  // cote sous la caisse
  ligne(18, 76, 50, 76, 2); ligne(18, 74, 18, 78, 2); ligne(50, 74, 50, 78, 2);
  // flèche « puis »
  ligne(58, 52, 70, 52); ligne(70, 52, 66, 49); ligne(70, 52, 66, 55);
  // à droite : la caisse OUVERTE, deux moitiés qui basculent autour des charnières
  ligne(76, 68, 122, 68);
  for (let k = 0; k < 11; k++) ligne(77 + k * 4, 72, 80 + k * 4, 69, 2);
  const moitie = (s: number) => {
    const cx = 99, cy = 66;
    const P = (a: number, b: number): [number, number] => [cx + s * (a * 0.87 + b * 0.5), cy - (b * 0.87 - a * 0.5)];
    const A = P(0, 0), Bq = P(16, 0), C = P(16, 20), D = P(0, 20);
    ligne(A[0], A[1], Bq[0], Bq[1]); ligne(Bq[0], Bq[1], C[0], C[1]); ligne(C[0], C[1], D[0], D[1]); ligne(D[0], D[1], A[0], A[1]);
    for (const a of [4, 8, 12]) for (const b of [5, 10, 15]) pt(P(a, b)[0], P(a, b)[1], 2);
    // flèche courbe d'ouverture
    for (let k = 0; k <= 10; k++) {
      const an = 0.5 + (k / 10) * 0.9;
      pt(cx + s * Math.cos(an) * 27, cy - Math.sin(an) * 27 - 1, 2);
    }
    const an = 0.5;
    ligne(cx + s * Math.cos(an) * 27, cy - Math.sin(an) * 27 - 1, cx + s * (Math.cos(an) * 27 - 4), cy - Math.sin(an) * 27 - 3, 2);
    ligne(cx + s * Math.cos(an) * 27, cy - Math.sin(an) * 27 - 1, cx + s * (Math.cos(an) * 27 + 1), cy - Math.sin(an) * 27 - 6, 2);
  };
  moitie(1);
  moitie(-1);
  cadre(97, 65, 101, 68);
  // sangles détendues, toile affaissée au-dessus
  ligne(86, 30, 99, 44, 2, 2); ligne(112, 30, 99, 44, 2, 2);
  for (let k = 0; k <= 26; k++) pt(86 + k, 30 - Math.round(Math.sin((k / 26) * Math.PI) * 4));
  // cartouche (lignes de faux texte) en bas à droite et repères
  cadre(92, 73, 121, 79, 2);
  ligne(95, 75, 110, 75, 2, 3); ligne(95, 77, 117, 77, 2, 2);
  ligne(8, 12, 30, 12, 1); ligne(8, 15, 22, 15, 2, 2);
  const t = pixelTexture(W, H, (x, y) => {
    const v = d[y * W + x];
    if (v === 1) return '#f4f7ff';
    if (v === 2) return '#a9c4ee';
    // papier bleu : grain et plis
    const g = hash2(x, y, 411);
    const pli = x === 64 || y === 42 ? 0.9 : 1;
    const c = Math.round((0x2c + g * 10) * pli), c2 = Math.round((0x58 + g * 12) * pli), c3 = Math.round((0xa2 + g * 14) * pli);
    return `#${c.toString(16).padStart(2, '0')}${c2.toString(16).padStart(2, '0')}${c3.toString(16).padStart(2, '0')}`;
  });
  return t;
});
/** Petite feuille de notes (croquis au crayon, sans texte). */
const texNote = memo(() =>
  pixelTexture(32, 40, (x, y) => {
    const bord = x < 1 || y < 1 || x > 30 || y > 38;
    if (bord) return '#cfc4a4';
    if (y > 5 && y < 20 && x > 5 && x < 26 && (x === 6 || x === 25 || y === 6 || y === 19 || x === 15)) return '#5a5348';
    if (y > 23 && y % 4 === 0 && x > 4 && x < 27 - ((y * 5) % 9)) return '#8a8273';
    return hash2(x, y, 412) > 0.9 ? '#e3d9bc' : '#ece3c8';
  }),
);
const matsTable = memo(() => ({
  plan: new THREE.MeshStandardMaterial({ map: texPlan(), roughness: 0.9, metalness: 0, emissive: '#16305e', emissiveIntensity: 0.35 }),
  note: new THREE.MeshStandardMaterial({ map: texNote(), roughness: 0.95, metalness: 0 }),
  punaise: new THREE.MeshStandardMaterial({ color: '#d8382c', roughness: 0.4, metalness: 0.1 }),
  halo: new THREE.MeshBasicMaterial({ map: texHalo('rgba(64,78,116,1)', 'rgba(34,42,72,0.85)', 'rgba(10,13,28,0)'), transparent: true, depthWrite: false, fog: false, toneMapped: false }),
  flaque: new THREE.MeshBasicMaterial({ map: texHalo('rgba(255,214,150,0.34)', 'rgba(255,200,130,0.14)', 'rgba(255,190,120,0)'), transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }),
}));

export type PropsTableStudio = {
  /** image courante (l'ampoule de la lampe frémit à peine) ; défaut 0 */
  f?: number;
  /** outils, charnières, sangle, copeaux sur le plateau (défaut true) */
  outils?: boolean;
  /** planche à dessin et plan punaisé (défaut true) */
  plan?: boolean;
  /** fond en dégradé du studio (défaut true) */
  studio?: boolean;
  /** lampe d'atelier allumée, 0 → 1 (défaut 1) */
  lampe?: number;
};

export const TableStudio: React.FC<PropsTableStudio> = ({ f = 0, outils = true, plan = true, studio = true, lampe = 1 }) => {
  const m = matsTable();
  const k = clamp(lampe) * (1 + 0.02 * Math.sin(f * 0.7));
  const a = (PLANCHE.penche * Math.PI) / 180;
  // la feuille suit l'inclinaison de la planche : repère local (origine au bas de la planche)
  const sur = (x: number, h: number, dz: number): V3 => [x, PLANCHE.y0 + h * Math.cos(a) - dz * Math.sin(a), PLANCHE.z + h * Math.sin(a) + dz * Math.cos(a)];
  return (
    <group>
      {studio ? (
        <mesh position={[0.8, 3.5, -30]} material={m.halo} renderOrder={-1}>
          <planeGeometry args={[100, 100]} />
        </mesh>
      ) : null}
      <Boites lot={lotTable()} />
      {outils ? <Boites lot={lotOutils()} /> : null}
      {plan ? (
        <group>
          <mesh position={sur(-0.2, 1.72, 0.085)} rotation={[a, 0, 0.012]} material={m.plan} receiveShadow>
            <planeGeometry args={[3.85, 2.53]} />
          </mesh>
          <mesh position={sur(1.72, 2.72, 0.1)} rotation={[a, 0, -0.07]} material={m.note} receiveShadow>
            <planeGeometry args={[0.76, 0.95]} />
          </mesh>
          {([[-2.02, 2.88], [1.3, 2.9], [-2.02, 0.56], [1.62, 0.56], [1.72, 3.1]] as const).map(([x, h], i) => (
            <mesh key={i} geometry={cube()} material={m.punaise} position={sur(x, h, 0.13)} scale={[0.14, 0.14, 0.08]} />
          ))}
        </group>
      ) : null}
      {/* lampe : ampoule, flaque chaude sur le plateau, lumière d'appoint */}
      <mesh geometry={cube()} material={matLumiere('#ffe2a8', 0.5 + 1.1 * k)} position={[-2.47, 2.64, -1.75]} rotation={[0, 0, -0.52]} scale={[0.34, 0.14, 0.34]} />
      {k > 0 ? (
        <>
          <mesh position={[-0.3, 0.012, -0.2]} rotation={[-Math.PI / 2, 0, 0]} material={m.flaque} renderOrder={2}>
            <planeGeometry args={[7.5, 5.2]} />
          </mesh>
          <pointLight position={[-2.2, 2.4, -1.5]} color="#ffcf8e" intensity={16 * k} distance={9} decay={2} />
        </>
      ) : null}
      {/* contre-jour froid venu du fond à droite : détache la caisse et le bord de l'établi du noir */}
      <directionalLight position={[7, 5, -9]} color="#7f9cff" intensity={0.9} />
    </group>
  );
};

export const REPERES_TABLE = {
  /** point de contact de la caisse (centre de sa base quand elle touche le plateau) */
  contact: [0, 0, 0] as V3,
  /** dessus du plateau, emprise du plateau, sol du studio */
  yPlateau: 0,
  plateau: { x0: -LX, x1: LX, z0: -LZ, z1: LZ },
  ySol: Y_SOL,
  /** zone LIBRE d'outils autour du point de contact (la caisse ouverte « en valise » tient dedans) */
  rayonLibre: 1.7,
  /** hauteur d'où la caisse commence sa descente (hors cadre de `plan`, toile comprise selon sa taille) */
  yDepart: 5.2,
  /** centre du plan punaisé (pour une flèche vers le dessin) */
  planPunaise: [-0.2, PLANCHE.y0 + 1.72, PLANCHE.z + 0.1] as V3,
  /** ampoule de la lampe d'atelier (en haut à gauche) */
  lampe: [-2.47, 2.64, -1.75] as V3,
  cameras: {
    /** LE plan de S07 : la caisse posée vers y ≈ 950-1100, le plan bleu derrière elle, l'établi et son dessous en bas */
    plan: { pos: [0.5, 4.3, 15.5], target: [0, 0.35, 0], fov: 30 } as Cam,
    /** plus serré, pour le « clac » de l'ouverture (charnières au centre) */
    serre: { pos: [0.4, 3.2, 11.2], target: [0, 0.35, 0], fov: 28, bokeh: 1.2 } as Cam,
    /** début de la descente : un peu plus haut et plus large */
    haut: { pos: [0.6, 5.4, 17], target: [0, 1.5, 0], fov: 31 } as Cam,
  },
  /** ombres du Stage : zone fine centrée sur l'établi */
  ombres: { shadowSize: 9, shadowCenter: [0, 0.5, 0] as V3 },
};
