import React from 'react';
import * as THREE from 'three';
import { GOLDEN_HOUR, Look } from '../../kit/Stage';
import { soleil } from '../../kit/saisons';
import type { Cam, V3 } from '../../kit/camera';
import { hash2 } from '../../kit/noise';
import { pixelTexture } from '../../kit/textures';
import { Boite, Boites, caisse, clamp, construireBoites, construireNappes, cube, fut, jerrican, lisse, matLumiere, matRais, memo, Nappe } from './interieurs/outils';

// LE HANGAR DE SURPLUS (S06), 1948 : un grand hangar de planches vu de l'intérieur, sombre, traversé de rais de
// soleil poussiéreux. Le soleil est DERRIÈRE le mur du fond : il entre par les fentes entre les planches, par une
// lucarne du pignon et par la grande porte (prop `porte`, 0 → 1 : la lumière entre avec elle, de vraies ombres portées).
// Contenu de scène, à poser dans un <Stage look={LOOK_HANGAR} {...REPERES_HANGAR.ombres}> :
//   <Stage cam={REPERES_HANGAR.cameras.plan} look={LOOK_HANGAR} {...REPERES_HANGAR.ombres}>
//     <Hangar f={f} porte={p} />
//     <TasParachutes position={REPERES_HANGAR.tas.centre} … />
//   </Stage>
// Repère : sol à y = 0, 1 unité = 1 m. Le mur du fond est à z = −7 (la porte y est percée), la caméra regarde vers −Z
// depuis z ≈ +9 ; le hangar est large de 16 (x de −8 à +8). Un personnage à lacet 0 regarde +Z, donc la caméra.

const LX = 8, Z_FOND = -7, Z_AVANT = 14, H_MUR = 5.5, H_FAITE = 8.5;
/** La porte : baie de x = 0,4 à 3,2, haute de 3,8 ; le battant est articulé à DROITE (x = 3,2) et s'ouvre vers l'extérieur. */
const PX0 = 0.4, PX1 = 3.2, PH = 3.8;
/** Lucarne du pignon (au-dessus du tas). */
const LUC = { x0: -0.9, x1: 0.9, y0: 5.9, y1: 7.3 };
const ANGLE_PORTE = 104;

const AZIMUT = -172, HAUTEUR = 22;
const SOLEIL = soleil(AZIMUT, HAUTEUR);
/** Direction de propagation de la lumière (du soleil vers le sol). */
const VERS: V3 = [-SOLEIL[0], -SOLEIL[1], -SOLEIL[2]];

/**
 * Look du hangar : soleil bas et chaud dans le dos du mur du fond (contre-jour), très peu de lumière d'ambiance
 * (l'intérieur reste sombre, les rais et la porte portent l'image), voile de poussière brun, halo généreux.
 */
export const LOOK_HANGAR: Look = {
  ...GOLDEN_HOUR,
  sunDir: SOLEIL,
  sunColor: '#ffd29a',
  sunIntensity: 5.2,
  skyLight: '#8fa2c8',
  groundLight: '#4a3826',
  hemiIntensity: 0.17,
  horizon: '#ffe6bd',
  zenith: '#9cc0ea',
  fog: '#3b2c1e',
  fogNear: 12,
  fogFar: 78,
  exposure: 0.95,
  bloom: 0.6,
  vignette: 0.5,
  saturation: 0.1,
  contrast: 0.1,
  feuillage: 0,
  neige: 0,
  glace: 0,
  etoiles: 0,
};

const hautMur = (x: number) => H_MUR + (H_FAITE - H_MUR) * (1 - Math.abs(x) / LX);
const BOIS_MUR = ['#5f452e', '#523c28', '#684b31', '#5a4838', '#4b3826', '#6a5238'];
const BOIS_SOL = ['#8d7658', '#806a4e', '#977f60', '#877257'];
const POUTRE = '#4d3a28';

/** Largeur de la fente à gauche de la planche i du mur du fond (0 = planches jointives) : le soleil passe par là. */
const fenteFond = (i: number) => (hash2(i, 7, 37) > 0.7 ? 0.035 + 0.075 * hash2(i, 8, 37) : 0);
const xPlanche = (i: number) => -LX + i * 0.5;
/** z des fentes du mur de gauche. */
const FENTES_GAUCHE = [-5.5, -3, -0.5, 2.5];
const LARGEUR_FENTE = 0.09;
/** Centres (x) des fentes du mur du fond, pour les repères. */
const FENTES_X = Array.from({ length: 32 }, (_, i) => (fenteFond(i) ? xPlanche(i) + fenteFond(i) / 2 : null)).filter((x): x is number => x !== null);

const lotHangar = memo(() => {
  const B: Boite[] = [];
  // ——— plancher : larges planches dans le sens de la profondeur, joints décalés ———
  for (let x = -LX; x < LX; x++) {
    const coupe = Z_FOND + 4 + hash2(x, 1, 31) * 12;
    const c = (k: number) => BOIS_SOL[Math.floor(hash2(x, k, 32) * BOIS_SOL.length)];
    B.push({ at: [x + 0.5, -0.06, (Z_FOND - 0.4 + coupe) / 2], size: [0.97, 0.12, coupe - Z_FOND + 0.4 - 0.02], c: c(1), fil: 2, pied: 1 });
    B.push({ at: [x + 0.5, -0.06, (coupe + Z_AVANT) / 2], size: [0.97, 0.12, Z_AVANT - coupe - 0.02], c: c(2), fil: 2, pied: 1 });
  }
  // dessous sombre (les joints du plancher restent noirs)
  B.push({ at: [0, -0.2, (Z_FOND + Z_AVANT) / 2], size: [2 * LX, 0.1, Z_AVANT - Z_FOND + 1], c: '#1c140d', grain: 'uni', ecart: 0 });

  // ——— mur du fond : planches verticales, pignon, baie de la porte, lucarne, fentes ———
  for (let i = 0; i < 32; i++) {
    const x0 = xPlanche(i);
    const xa = x0 + (fenteFond(i) || 0.012), xb = x0 + 0.5;
    const xm = (xa + xb) / 2, l = xb - xa;
    const h = hautMur(x0 + 0.25) + 0.25;
    const c = BOIS_MUR[Math.floor(hash2(i, 2, 33) * BOIS_MUR.length)];
    const ep = 0.1 + 0.03 * hash2(i, 3, 34);
    const planche = (y0: number, y1: number) => B.push({ at: [xm, (y0 + y1) / 2, Z_FOND - 0.02], size: [l, y1 - y0, ep], c, fil: 1, pied: y0 === 0 ? 0.7 : 1, ecart: 0.14 });
    const dansPorte = xm > PX0 && xm < PX1;
    const dansLuc = xm > LUC.x0 && xm < LUC.x1;
    if (dansPorte) planche(PH, h);
    else if (dansLuc) {
      planche(0, LUC.y0);
      planche(LUC.y1, h);
    } else planche(0, h);
  }
  // lisses horizontales, poteaux, encadrement de la porte et de la lucarne (côté intérieur)
  const zi = Z_FOND + 0.12;
  for (const [xa, xb] of [[-LX, PX0 - 0.16], [PX1 + 0.16, LX]] as const) {
    for (const y of [1.5, 3.3]) B.push({ at: [(xa + xb) / 2, y, zi], size: [xb - xa, 0.16, 0.14], c: POUTRE, fil: 0 });
  }
  B.push({ at: [0, 5.3, zi], size: [2 * LX, 0.2, 0.16], c: POUTRE, fil: 0 });
  for (const x of [-7.85, -4, 7.85, 5.6]) B.push({ at: [x, H_MUR / 2, zi + 0.02], size: [0.22, H_MUR, 0.2], c: POUTRE, fil: 1 });
  for (const x of [PX0 - 0.13, PX1 + 0.13]) B.push({ at: [x, (PH + 0.2) / 2, zi + 0.03], size: [0.26, PH + 0.2, 0.26], c: '#3f2f20', fil: 1 });
  B.push({ at: [(PX0 + PX1) / 2, PH + 0.14, zi + 0.03], size: [PX1 - PX0 + 0.52, 0.28, 0.26], c: '#3f2f20', fil: 0 });
  // lucarne : cadre et croisillon (le soleil dessine quatre carreaux)
  const lcx = (LUC.x0 + LUC.x1) / 2, lcy = (LUC.y0 + LUC.y1) / 2;
  B.push({ at: [lcx, LUC.y0 - 0.06, zi], size: [LUC.x1 - LUC.x0 + 0.3, 0.12, 0.18], c: POUTRE, fil: 0 });
  B.push({ at: [lcx, LUC.y1 + 0.06, zi], size: [LUC.x1 - LUC.x0 + 0.3, 0.12, 0.18], c: POUTRE, fil: 0 });
  for (const x of [LUC.x0 - 0.06, LUC.x1 + 0.06]) B.push({ at: [x, lcy, zi], size: [0.12, LUC.y1 - LUC.y0, 0.18], c: POUTRE, fil: 1 });
  B.push({ at: [lcx, lcy, Z_FOND], size: [0.08, LUC.y1 - LUC.y0, 0.08], c: POUTRE, fil: 1 });
  B.push({ at: [lcx, lcy, Z_FOND], size: [LUC.x1 - LUC.x0, 0.08, 0.08], c: POUTRE, fil: 0 });

  // ——— murs de côté ———
  for (const sx of [-1, 1]) {
    for (let k = 0; k < 42; k++) {
      const z0 = Z_FOND + k * 0.5;
      const fente = sx < 0 && FENTES_GAUCHE.includes(z0);
      const za = z0 + (fente ? LARGEUR_FENTE : 0.012), zb = z0 + 0.5;
      const c = BOIS_MUR[Math.floor(hash2(k, sx + 5, 35) * BOIS_MUR.length)];
      B.push({ at: [sx * (LX + 0.02), (H_MUR + 0.4) / 2, (za + zb) / 2], size: [0.1 + 0.03 * hash2(k, sx, 36), H_MUR + 0.4, zb - za], c, fil: 1, pied: 0.7, ecart: 0.14 });
    }
    for (const y of [1.5, 3.3, 5.2]) B.push({ at: [sx * (LX - 0.12), y, (Z_FOND + Z_AVANT) / 2], size: [0.14, 0.16, Z_AVANT - Z_FOND], c: POUTRE, fil: 2 });
  }

  // ——— charpente : fermes (entrait, poinçon, arbalétriers, contrefiches), pannes, voliges du toit ———
  const pente = (Math.atan2(H_FAITE - H_MUR, LX) * 180) / Math.PI;
  const rampant = Math.hypot(LX, H_FAITE - H_MUR);
  const FERMES = [-3.4, 0.6, 4.6, 8.6, 12.6];
  for (const z of FERMES) {
    B.push({ at: [0, H_MUR + 0.02, z], size: [2 * LX, 0.3, 0.26], c: POUTRE, fil: 0 });
    B.push({ at: [0, (H_MUR + H_FAITE) / 2 - 0.05, z], size: [0.24, H_FAITE - H_MUR - 0.1, 0.24], c: POUTRE, fil: 1 });
    for (const sx of [-1, 1]) {
      B.push({ at: [sx * LX / 2, (H_MUR + H_FAITE) / 2 - 0.12, z], size: [rampant, 0.26, 0.22], c: POUTRE, fil: 0, rot: [0, 0, -sx * pente] });
      // contrefiche : du pied du poinçon vers le milieu de l'arbalétrier
      B.push({ at: [sx * 2.1, H_MUR + 0.92, z], size: [4.3, 0.16, 0.16], c: '#5a4430', fil: 0, rot: [0, 0, sx * 22] });
      // poteau et jambe de force contre le mur
      B.push({ at: [sx * (LX - 0.2), H_MUR / 2, z], size: [0.26, H_MUR, 0.26], c: POUTRE, fil: 1, pied: 0.7 });
      B.push({ at: [sx * (LX - 0.85), H_MUR - 0.75, z], size: [1.9, 0.16, 0.16], c: '#5a4430', fil: 0, rot: [0, 0, sx * 45] });
    }
  }
  for (const sx of [-1, 1]) {
    // voliges : un grand pan par versant + pannes dessous
    B.push({ at: [sx * LX / 2, (H_MUR + H_FAITE) / 2 + 0.2, (Z_FOND + Z_AVANT) / 2 - 0.3], size: [rampant + 0.8, 0.1, Z_AVANT - Z_FOND + 1.6], c: '#4a3929', fil: 2, rot: [0, 0, -sx * pente], ecart: 0 });
    for (const u of [0.22, 0.5, 0.78]) {
      B.push({ at: [sx * LX * (1 - u), H_MUR + (H_FAITE - H_MUR) * u + 0.06, (Z_FOND + Z_AVANT) / 2], size: [0.16, 0.18, Z_AVANT - Z_FOND], c: '#5a4430', fil: 2, rot: [0, 0, -sx * pente] });
    }
  }
  B.push({ at: [0, H_FAITE + 0.05, (Z_FOND + Z_AVANT) / 2], size: [0.22, 0.24, Z_AVANT - Z_FOND], c: POUTRE, fil: 2 });
  return construireBoites(B);
});

/** Le battant : repère local, charnière à l'origine, le battant s'étend vers −X. */
const lotBattant = memo(() => {
  const B: Boite[] = [];
  const w = PX1 - PX0;
  for (let i = 0; i < 7; i++) {
    const l = w / 7;
    B.push({ at: [-(i + 0.5) * l, PH / 2, 0], size: [l - 0.015, PH - 0.04, 0.09], c: BOIS_MUR[(i * 3 + 1) % BOIS_MUR.length], fil: 1, ecart: 0.16, pied: 0.75 });
  }
  // barres et écharpe (le « Z » des portes de grange), côté intérieur ; poignée de fer
  for (const y of [0.45, PH - 0.45]) B.push({ at: [-w / 2, y, 0.07], size: [w - 0.1, 0.2, 0.07], c: '#4a3828', fil: 0 });
  B.push({ at: [-w / 2, PH / 2, 0.07], size: [Math.hypot(w, PH - 0.9) - 0.3, 0.2, 0.06], c: '#4a3828', fil: 0, rot: [0, 0, -(Math.atan2(PH - 0.9, w) * 180) / Math.PI] });
  B.push({ at: [-w + 0.22, 1.25, 0.14], size: [0.07, 0.34, 0.07], c: '#22201d', grain: 'uni' });
  for (const y of [0.5, PH - 0.5]) B.push({ at: [-0.2, y, 0.08], size: [0.5, 0.09, 0.05], c: '#22201d', grain: 'uni' });
  return construireBoites(B);
});

const lotAccessoires = memo(() => {
  const B: Boite[] = [];
  // ——— côté gauche : caisses d'expédition empilées, caisses militaires, bidons, échelle ———
  caisse(B, [-6.6, 0, -5.6], 1.7, 1.2, 1.3, 0);
  caisse(B, [-6.9, 1.2, -5.5], 1.2, 0.9, 1.1, 1);
  caisse(B, [-5.0, 0, -6.0], 1.3, 0.9, 1.0, 2);
  caisse(B, [-6.8, 0, -3.6], 1.3, 1.0, 1.5, 3, true);
  caisse(B, [-6.8, 1.0, -3.5], 1.2, 0.7, 1.3, 1, true);
  caisse(B, [-6.9, 0, -1.4], 1.1, 1.3, 1.2, 2);
  fut(B, [-6.9, 0, 0.6], '#59603a', 1);
  fut(B, [-5.9, 0, 0.9], '#7a3f2a', 2);
  fut(B, [-6.8, 0, 1.7], '#4c5c66', 3);
  caisse(B, [-6.6, 0, 3.6], 1.8, 1.1, 1.4, 1, true);
  caisse(B, [-6.7, 1.1, 3.7], 1.3, 0.8, 1.1, 0);
  caisse(B, [-6.7, 0, 6.2], 1.5, 1.5, 1.5, 3);
  // échelle appuyée contre le mur de gauche
  for (const dz of [-0.28, 0.28]) B.push({ at: [-6.6, 2.4, -2.4 + dz], size: [0.09, 4.8, 0.09], c: '#a5855a', fil: 1, rot: [0, 0, 11], pivot: [-6.6, 0, -2.4] });
  for (let k = 0; k < 9; k++) B.push({ at: [-6.6, 0.45 + k * 0.5, -2.4], size: [0.07, 0.07, 0.56], c: '#a5855a', fil: 2, rot: [0, 0, 11], pivot: [-6.6, 0, -2.4] });

  // ——— côté droit : rayonnage chargé de sacs de parachute pliés, caisses, bidons ———
  for (const z of [-6.4, -4.2, -2.0]) for (const x of [6.2, 7.6]) B.push({ at: [x, 2.2, z], size: [0.14, 4.4, 0.14], c: POUTRE, fil: 1, pied: 0.7 });
  for (const y of [0.9, 2.1, 3.3, 4.4]) B.push({ at: [6.9, y, -4.2], size: [1.6, 0.1, 4.6], c: '#7b6144', fil: 2 });
  const TOILES = ['#cfc7ae', '#b9b08f', '#8f8a5c', '#d9d2bd', '#a39b78'];
  let n = 0;
  for (const y of [0.95, 2.15, 3.35]) {
    for (let z = -6.2; z < -2.3; ) {
      const l = 0.55 + 0.35 * hash2(n, 1, 41), h = 0.42 + 0.3 * hash2(n, 2, 41);
      if (hash2(n, 3, 41) > 0.14) {
        B.push({ at: [6.85 + 0.1 * (hash2(n, 4, 41) - 0.5), y + h / 2, z + l / 2], size: [1.0 + 0.3 * hash2(n, 5, 41), h, l], c: TOILES[n % TOILES.length], grain: 'uni', ecart: 0.1 });
        // sangle sombre autour du sac
        B.push({ at: [6.85, y + h / 2, z + l / 2], size: [1.34, h + 0.03, 0.09], c: '#5b5a3c', grain: 'uni' });
      }
      z += l + 0.08;
      n++;
    }
  }
  caisse(B, [6.6, 0, -0.2], 1.6, 1.2, 1.4, 2, true);
  caisse(B, [6.8, 1.2, -0.1], 1.1, 0.8, 1.0, 3);
  fut(B, [6.9, 0, 1.9], '#59603a', 4);
  fut(B, [6.0, 0, 2.5], '#8a7a3a', 5);
  caisse(B, [6.5, 0, 4.6], 1.7, 1.0, 1.5, 0);
  caisse(B, [6.7, 1.0, 4.5], 1.2, 1.0, 1.2, 1, true);
  caisse(B, [6.6, 0, 7.4], 1.5, 1.6, 1.4, 2);

  // ——— contre le mur du fond, à gauche de la porte : étagère à bidons, rouleaux de corde pendus, affiche ———
  B.push({ at: [-5.6, 2.55, Z_FOND + 0.42], size: [2.2, 0.08, 0.5], c: '#7b6144', fil: 0 });
  jerrican(B, [-6.3, 2.59, Z_FOND + 0.42], 8);
  jerrican(B, [-5.7, 2.59, Z_FOND + 0.42], -6, '#6a5a2c');
  B.push({ at: [-5.0, 2.82, Z_FOND + 0.42], size: [0.34, 0.46, 0.3], c: '#7a3f2a', grain: 'uni' });
  for (const [x, y] of [[-4.9, 3.95], [5.0, 3.6]] as const) {
    // rouleau de corde : un anneau de pavés
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2;
      B.push({ at: [x + Math.cos(a) * 0.36, y + Math.sin(a) * 0.36, Z_FOND + 0.26], size: [0.3, 0.17, 0.16], c: k % 2 ? '#c9a868' : '#b89658', grain: 'uni', rot: [0, 0, (a * 180) / Math.PI + 90] });
    }
    B.push({ at: [x, y + 0.42, Z_FOND + 0.22], size: [0.08, 0.14, 0.12], c: '#22201d', grain: 'uni' });
  }
  // au-dessus de la porte : une tringle où pendent des sacs de parachute (toile claire, sangles kaki)
  B.push({ at: [1.8, 5.0, Z_FOND + 0.3], size: [3.4, 0.09, 0.09], c: '#22201d', grain: 'uni' });
  for (let k = 0; k < 5; k++) {
    const x = 0.55 + k * 0.62 + 0.12 * (hash2(k, 3, 42) - 0.5), h = 0.5 + 0.45 * hash2(k, 1, 42);
    B.push({ at: [x, 4.9 - h / 2 - 0.16, Z_FOND + 0.36], size: [0.5, h, 0.3], c: ['#a8a088', '#6f6b47', '#b3ac96', '#7f795c', '#958d70'][k], grain: 'uni', rot: [0, 0, (hash2(k, 2, 42) - 0.5) * 8], ecart: 0.1 });
    B.push({ at: [x, 4.9 - h / 2 - 0.16, Z_FOND + 0.52], size: [0.54, 0.09, 0.03], c: '#5b5a3c', grain: 'uni' });
    B.push({ at: [x, 4.92, Z_FOND + 0.32], size: [0.05, 0.22, 0.05], c: '#5b5a3c', grain: 'uni' });
  }
  // pelle et fourche contre le mur, à droite de la porte
  B.push({ at: [4.1, 1.05, Z_FOND + 0.3], size: [0.07, 2.1, 0.07], c: '#a5855a', fil: 1, rot: [7, 0, 4] });
  B.push({ at: [4.0, 0.2, Z_FOND + 0.42], size: [0.3, 0.42, 0.05], c: '#3a3a38', grain: 'uni', rot: [7, 0, 4] });

  // ——— premier plan, au bord de la tache de soleil : petites caisses, jerricans, sangles roulées ———
  caisse(B, [-1.55, 0, 1.4], 1.0, 0.72, 0.8, 1, false, 14);
  jerrican(B, [-0.75, 0, 1.7], -25);
  caisse(B, [3.0, 0, 0.9], 0.8, 0.55, 0.7, 2, true, -18);
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * Math.PI * 2;
    B.push({ at: [2.5 + Math.cos(a) * 0.3, 0.07, -0.6 + Math.sin(a) * 0.3], size: [0.3, 0.14, 0.16], c: k % 2 ? '#c9a868' : '#b89658', grain: 'uni', rot: [0, (-a * 180) / Math.PI + 90, 0] });
  }
  // lanterne-tempête pendue à l'entrait de la ferme, à gauche
  B.push({ at: [-4.6, 4.95, 0.6], size: [0.03, 0.9, 0.03], c: '#22201d', grain: 'uni' });
  B.push({ at: [-4.6, 4.42, 0.6], size: [0.3, 0.07, 0.3], c: '#2b2925', grain: 'uni' });
  B.push({ at: [-4.6, 4.0, 0.6], size: [0.34, 0.1, 0.34], c: '#2b2925', grain: 'uni' });
  return construireBoites(B);
});

// ——— rais de lumière ———
const nappesFixes = memo(() => {
  const N: Nappe[] = [];
  // fentes du mur du fond : une nappe verticale par fente (deux pour l'épaisseur)
  for (let i = 0; i < 32; i++) {
    const l = fenteFond(i), x = xPlanche(i);
    if (!l) continue;
    const dansPorte = x > PX0 - 0.3 && x < PX1 + 0.3;
    const dansLuc = x > LUC.x0 - 0.2 && x < LUC.x1 + 0.2;
    N.push({ a: [x + l / 2, dansPorte ? PH + 0.3 : 0.05, Z_FOND], b: [x + l / 2, dansLuc ? LUC.y0 - 0.15 : hautMur(x), Z_FOND], force: 4 * l + 0.5 * hash2(i, 1, 51) });
  }
  // fentes du mur de gauche
  for (const z of FENTES_GAUCHE) N.push({ a: [-LX, 0.05, z + LARGEUR_FENTE / 2], b: [-LX, H_MUR, z + LARGEUR_FENTE / 2], force: 0.6 });
  return construireNappes(N, VERS, 0, 20);
});
const nappesLucarne = memo(() => {
  const N: Nappe[] = [];
  const mx = (LUC.x0 + LUC.x1) / 2, my = (LUC.y0 + LUC.y1) / 2;
  // quatre carreaux : nappes verticales et horizontales (le faisceau a du volume sous tous les angles)
  for (const [xa, xb] of [[LUC.x0, mx - 0.04], [mx + 0.04, LUC.x1]] as const)
    for (const [ya, yb] of [[LUC.y0, my - 0.04], [my + 0.04, LUC.y1]] as const) {
      for (let k = 0; k <= 4; k++) {
        const x = xa + ((xb - xa) * k) / 4;
        N.push({ a: [x, ya, Z_FOND], b: [x, yb, Z_FOND], force: 0.55 });
      }
    }
  return construireNappes(N, VERS, 0, 13);
});
/** Porte : 8 tranches verticales (de gauche à droite : le jour entre d'abord par le bord libre du battant). */
const TRANCHES = 8;
const nappesPorte = memo(() =>
  Array.from({ length: TRANCHES }, (_, k) => {
    const xa = PX0 + ((PX1 - PX0) * k) / TRANCHES, xb = PX0 + ((PX1 - PX0) * (k + 1)) / TRANCHES;
    const N: Nappe[] = [
      { a: [xa + (xb - xa) * 0.25, 0.02, Z_FOND], b: [xa + (xb - xa) * 0.25, PH, Z_FOND], force: 0.5 },
      { a: [xa + (xb - xa) * 0.75, 0.02, Z_FOND], b: [xa + (xb - xa) * 0.75, PH, Z_FOND], force: 0.5 },
    ];
    if (k === 0) N.push({ a: [xa, 0.02, Z_FOND], b: [xa, PH, Z_FOND], force: 0.8 });
    if (k === TRANCHES - 1) N.push({ a: [xb, 0.02, Z_FOND], b: [xb, PH, Z_FOND], force: 0.8 });
    return construireNappes(N, VERS, 0, 16);
  }),
);

/** Poussières : chacune vit dans un faisceau (0 = porte, 1 = lucarne). [faisceau, u, v, phase, vitesse, taille] */
const POUSSIERES: [number, number, number, number, number, number][] = Array.from({ length: 84 }, (_, k) => [
  k % 2 === 0 ? 1 : 0, hash2(k, 1, 61), hash2(k, 2, 61), hash2(k, 3, 61), 0.5 + hash2(k, 4, 61), 0.018 + 0.03 * hash2(k, 5, 61),
]);

const matsDehors = memo(() => ({
  herbe: new THREE.MeshBasicMaterial({ color: '#c2cf7e', fog: false }),
  terre: new THREE.MeshBasicMaterial({ color: '#e3cfa0', fog: false }),
  foret: new THREE.MeshBasicMaterial({ color: '#8fae84', fog: false }),
  cloture: new THREE.MeshBasicMaterial({ color: '#a58a66', fog: false }),
  mont: new THREE.MeshBasicMaterial({ color: '#9db3d2', fog: false }),
  mont2: new THREE.MeshBasicMaterial({ color: '#b9cbe2', fog: false }),
  verre: new THREE.MeshBasicMaterial({ color: '#ffb35c', fog: false }),
  fente: new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffe7c0').multiplyScalar(1.5), fog: false }),
}));

/** Traits de jour dans les fentes du mur du fond (un quad lumineux par fente, posé dans l'épaisseur des planches). */
const lueurs = memo(() => {
  const L: Boite[] = [];
  for (let i = 0; i < 32; i++) {
    const l = fenteFond(i), x = xPlanche(i);
    if (!l) continue;
    const dansPorte = x + l / 2 > PX0 - 0.2 && x + l / 2 < PX1 + 0.2;
    const y0 = dansPorte ? PH + 0.3 : 0, y1 = hautMur(x) + 0.1;
    L.push({ at: [x + l / 2, (y0 + y1) / 2, Z_FOND - 0.06], size: [l, y1 - y0, 0.01], c: '#ffffff', grain: 'uni' });
  }
  return construireBoites(L).uni;
});

/** Cocarde de l'aviation (étoile blanche sur disque bleu), peinte sur les planches et à moitié effacée. */
const matCocarde = memo(() => {
  const n = 32;
  const dansEtoile = (x: number, y: number) => {
    // étoile à cinq branches : test par secteur angulaire
    const a = Math.atan2(x, -y), r = Math.hypot(x, y);
    const s = ((a + Math.PI * 2) % ((Math.PI * 2) / 5)) / ((Math.PI * 2) / 5);
    const bord = 0.38 + 0.62 * Math.abs(s - 0.5) * 2;
    return r < 11.5 * bord * bord + 1.5;
  };
  const t = pixelTexture(n, n, (x, y) => {
    const cx = x - 15.5, cy = y - 15.5, r = Math.hypot(cx, cy);
    if (r > 15.5) return null;
    // peinture écaillée : des manques laissent voir le bois (surtout le long des joints des planches)
    if (hash2(x, y, 43) > 0.86 || (x % 9 === 4 && hash2(x, y, 44) > 0.35)) return null;
    if (dansEtoile(cx, cy)) return hash2(x, y, 45) > 0.5 ? '#d9d3c0' : '#c9c3b0';
    return hash2(x, y, 46) > 0.5 ? '#2f4470' : '#293c64';
  });
  return new THREE.MeshStandardMaterial({ map: t, transparent: true, alphaTest: 0.5, roughness: 0.95, metalness: 0 });
});
/** Silhouettes du dehors (vues par la porte et la lucarne) : [x, largeur, hauteur]. */
const MONTS: [number, number, number][] = [[-60, 46, 30], [-26, 30, 44], [-6, 26, 36], [14, 34, 52], [40, 30, 38], [64, 44, 46], [-90, 40, 40], [92, 40, 34]];
const SAPINS: [number, number][] = Array.from({ length: 26 }, (_, k) => [-38 + k * 3.1 + hash2(k, 1, 71) * 1.6, 6 + hash2(k, 2, 71) * 6]);

export type PropsHangar = {
  /** image courante (poussières qui dérivent dans les rais) ; défaut 0 */
  f?: number;
  /** ouverture de la grande porte, 0 (fermée) → 1 (grande ouverte, vers l'extérieur). La lumière entre avec elle. Défaut 0 */
  porte?: number;
  /** force des rais de lumière et de la poussière, 0 → 1 (défaut 1) */
  rais?: number;
  /** caisses, bidons, rayonnage, échelle… (défaut true) */
  accessoires?: boolean;
  /** paysage du dehors, vu par la porte (défaut true) */
  dehors?: boolean;
  /** lampes d'appoint de l'intérieur (défaut true : sans elles l'intérieur est presque noir) */
  appoint?: boolean;
};

export const Hangar: React.FC<PropsHangar> = ({ f = 0, porte = 0, rais = 1, accessoires = true, dehors = true, appoint = true }) => {
  const p = clamp(porte);
  const jour = lisse(0.02, 0.9, p);
  const md = matsDehors();
  const poussiere = matLumiere('#ffd9a0', 0.7, true);
  const tranches = nappesPorte();
  const grains: React.ReactNode[] = [];
  if (rais > 0)
    POUSSIERES.forEach(([faisceau, u, v, phase, vit, taille], k) => {
      if (faisceau === 0 && u > jour) return;
      const x0 = faisceau ? LUC.x0 + u * (LUC.x1 - LUC.x0) : PX0 + u * (PX1 - PX0);
      const y0 = faisceau ? LUC.y0 + v * (LUC.y1 - LUC.y0) : 0.3 + v * (PH - 0.4);
      const tMax = Math.min(faisceau ? 14 : 13, y0 / -VERS[1]);
      // la poussière remonte lentement le faisceau et flotte de travers
      const t = (((phase + f * 0.0012 * vit) % 1) + 1) % 1 * tMax;
      const dx = 0.12 * Math.sin(f * 0.03 * vit + k), dy = 0.1 * Math.sin(f * 0.021 * vit + k * 1.7);
      const eclat = 0.55 + 0.45 * Math.sin(f * 0.09 * vit + k * 2.3);
      grains.push(
        <mesh key={k} geometry={cube()} material={poussiere} position={[x0 + VERS[0] * t + dx, y0 + VERS[1] * t + dy, Z_FOND + VERS[2] * t]} scale={taille * (0.6 + 0.4 * eclat) * (faisceau ? 1 : 0.4 + 0.6 * jour)} rotation={[k, f * 0.01 + k, 0]} />,
      );
    });
  return (
    <group>
      <Boites lot={lotHangar()} />
      {/* le battant : articulé à droite de la baie, il s'ouvre vers le dehors */}
      <group position={[PX1, 0, Z_FOND - 0.02]} rotation={[0, (-p * ANGLE_PORTE * Math.PI) / 180, 0]}>
        <Boites lot={lotBattant()} />
      </group>
      {accessoires ? <Boites lot={lotAccessoires()} /> : null}
      {/* le jour dans les fentes du mur du fond (traits de lumière) et la cocarde peinte, à moitié effacée */}
      <mesh geometry={lueurs()} material={md.fente} />
      {accessoires ? (
        <mesh position={[-2.3, 4.45, Z_FOND + 0.07]} material={matCocarde()}>
          <planeGeometry args={[1.45, 1.45]} />
        </mesh>
      ) : null}
      {accessoires ? <mesh geometry={cube()} material={md.verre} position={[-4.6, 4.2, 0.6]} scale={[0.2, 0.34, 0.2]} /> : null}

      {dehors ? (
        <group>
          {/* le dehors est surexposé (on le regarde depuis l'ombre) : matières non éclairées, sans brume */}
          <mesh geometry={cube()} material={md.herbe} position={[0, -0.6, Z_FOND - 200]} scale={[900, 1, 400]} />
          <mesh geometry={cube()} material={md.terre} position={[(PX0 + PX1) / 2 - 1, -0.57, Z_FOND - 14]} scale={[6, 1, 28]} />
          {/* lisière de sapins (trois étages de pavés), clôture */}
          {SAPINS.map(([x, h], k) => {
            const z = Z_FOND - 62 - (k % 3) * 7;
            return (
              <React.Fragment key={k}>
                <mesh geometry={cube()} material={md.foret} position={[x * 1.5, h * 0.3, z]} scale={[3.4, h * 0.6, 3.4]} />
                <mesh geometry={cube()} material={md.foret} position={[x * 1.5, h * 0.75, z]} scale={[2.2, h * 0.5, 2.2]} />
                <mesh geometry={cube()} material={md.foret} position={[x * 1.5, h * 1.1, z]} scale={[1.0, h * 0.4, 1.0]} />
              </React.Fragment>
            );
          })}
          {Array.from({ length: 16 }, (_, k) => (
            <mesh key={`c${k}`} geometry={cube()} material={md.cloture} position={[-18 + k * 2.6, 0.6, Z_FOND - 24]} scale={[0.22, 1.3, 0.22]} />
          ))}
          <mesh geometry={cube()} material={md.cloture} position={[1.5, 0.95, Z_FOND - 24]} scale={[42, 0.13, 0.1]} />
          <mesh geometry={cube()} material={md.cloture} position={[1.5, 0.5, Z_FOND - 24]} scale={[42, 0.13, 0.1]} />
          {MONTS.map(([x, l, h], k) => (
            <React.Fragment key={k}>
              <mesh geometry={cube()} material={k % 2 ? md.mont : md.mont2} position={[x * 2.2, h * 1.1 - 6, Z_FOND - 230 - (k % 3) * 30]} scale={[l * 2.4, h * 2.2, 20]} />
              <mesh geometry={cube()} material={k % 2 ? md.mont2 : md.mont} position={[x * 2.2 + l * 0.3, h * 1.5 - 6, Z_FOND - 250 - (k % 3) * 30]} scale={[l * 1.1, h * 3, 20]} />
            </React.Fragment>
          ))}
        </group>
      ) : null}

      {appoint ? (
        <>
          {/* appoint froid venu de la caméra (les volumes se lisent dans l'ombre), lueur chaude de la lanterne,
              et rebond du soleil sur le plancher quand la porte est ouverte */}
          <directionalLight position={[3, 5, 16]} color="#8fa6da" intensity={0.3} />
          <pointLight position={[-4.6, 4.0, 0.9]} color="#ffb060" intensity={16} distance={11} decay={2} />
          <pointLight position={[(PX0 + PX1) / 2 + 0.3, 1.0, Z_FOND + 3.2]} color="#ffcf96" intensity={34 * jour} distance={13} decay={2} />
        </>
      ) : null}

      {rais > 0 ? (
        <group>
          <mesh geometry={nappesFixes()} material={matRais('#ffcf8e', 0.15 * rais)} renderOrder={4} />
          <mesh geometry={nappesLucarne()} material={matRais('#ffd9a0', 0.07 * rais)} renderOrder={4} />
          {tranches.map((g, k) => {
            // chaque tranche s'allume quand le bord du battant l'a dépassée
            const a = clamp(jour * TRANCHES - k);
            return a > 0 ? <mesh key={k} geometry={g} material={matRais('#ffdcaa', 0.045 * a * rais)} renderOrder={4} /> : null;
          })}
          {grains}
        </group>
      ) : null}
    </group>
  );
};

/** Pose du battant pour une ouverture donnée : angle (degrés) et position de la poignée (monde). */
function poseBattant(porte: number): { angle: number; poignee: V3 } {
  const a = (clamp(porte) * ANGLE_PORTE * Math.PI) / 180;
  const w = PX1 - PX0 - 0.22;
  return { angle: clamp(porte) * ANGLE_PORTE, poignee: [PX1 - w * Math.cos(a), 1.25, Z_FOND - 0.02 - w * Math.sin(a)] };
}

export const REPERES_HANGAR = {
  /** emprise intérieure : x de −8 à 8, z de −7 (mur du fond) à 14 (ouvert derrière la caméra), murs de 5,5, faîte à 8,5 */
  salle: { x0: -LX, x1: LX, zFond: Z_FOND, zAvant: Z_AVANT, hMur: H_MUR, hFaite: H_FAITE },
  /**
   * place LIBRE pour le tas de parachutes (construit par l'agent « objets ») : centre au sol, rayon et hauteur conseillés.
   * Le tas est à gauche de la porte et la masque un peu : il penche vers elle (direction `versPorte`).
   */
  tas: { centre: [-1.5, 0, -4.4] as V3, rayon: 2.1, hauteur: 3.6, versPorte: [0.86, 0, -0.5] as V3, etiquette: [-1.5, 2.4, -2.4] as V3 },
  /** la porte : baie, seuil, charnière (à droite), sens d'ouverture (vers −Z, le dehors) */
  porte: {
    x0: PX0, x1: PX1, hauteur: PH, z: Z_FOND,
    seuil: [(PX0 + PX1) / 2, 0, Z_FOND] as V3,
    charniere: [PX1, 0, Z_FOND] as V3,
    angleMax: ANGLE_PORTE,
    pose: poseBattant,
  },
  /** le garde : dehors avant d'ouvrir, dans l'embrasure, puis là où le tas l'ensevelit (un pas à l'intérieur) ; lacet 0 = face caméra */
  garde: { dehors: [1.5, 0, -8.2] as V3, embrasure: [1.7, 0, -6.6] as V3, enseveli: [0.9, 0, -5.4] as V3, lacet: 0 },
  /** au-dessus de la tête du garde enseveli : place de l'ampoule (idée) */
  ampoule: [0.9, 3.0, -5.4] as V3,
  /** lucarne du pignon (son faisceau passe au-dessus du tas et de la porte) et fentes éclairées du mur du fond (x) */
  lucarne: { x0: LUC.x0, x1: LUC.x1, y0: LUC.y0, y1: LUC.y1 },
  fentes: FENTES_X,
  /** direction VERS le soleil (il est derrière le mur du fond, un peu à gauche) et tache de soleil de la porte au sol */
  soleil: SOLEIL,
  tacheSoleil: { debut: [(PX0 + PX1) / 2, 0, Z_FOND] as V3, fin: [(PX0 + PX1) / 2 + 1.3, 0, Z_FOND + 9.3] as V3 },
  cameras: {
    /** LE plan fixe de S06 : le tas à gauche, la porte à droite derrière lui, charpente et lucarne en haut, tache de soleil en bas */
    plan: { pos: [0.5, 2.3, 9.6], target: [0.3, 2.75, -7], fov: 40 } as Cam,
    /** variante plus serrée sur la porte et la tête du garde (ampoule) */
    serre: { pos: [1.0, 2.0, 3.6], target: [0.7, 2.25, -7], fov: 38 } as Cam,
    /** tout le hangar (plan d'ensemble, non prévu au storyboard) */
    large: { pos: [0.8, 2.6, 13.4], target: [0.2, 3.2, -7], fov: 50 } as Cam,
  },
  /** ombres du Stage : la zone couvre tout le hangar (les fentes de 9 cm restent nettes) */
  ombres: { shadowSize: 12, shadowCenter: [0, 2.5, 1] as V3 },
};
