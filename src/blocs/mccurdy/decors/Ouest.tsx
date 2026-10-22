import React, { useMemo } from 'react';
import { useCurrentFrame } from 'remotion';
import { Look } from '../../kit/Stage';
import { Cam, V3 } from '../../kit/camera';
import { VoxelWorld } from '../../kit/World';
import { B, Grid } from '../../kit/voxel';
import { soleil } from '../../kit/saisons';
import { fbm, hash2 } from '../../kit/noise';
import { Boite, boites, Couronne, matiereBoites, matiereNue } from '../../tunnel/decors/commun';
import { TRAIN } from '../objets/TrainVapeur';
import { CHARRETTE } from '../objets/Charrette';
import { Cercueil } from '../objets/Cercueil';
import { matLumiere } from '../objets/ouest/bois';
import { Corbeau, Corbeaux, Lanterne, Poussiere } from './ouest/elements';
import { BOUTIQUE, CAMERAS_BOUTIQUE, LOOK_BOUTIQUE } from './Boutique';

// L'OUEST DE 1911 (S04, S05, S08) : prairie de l'Oklahoma au couchant (herbes hautes dorées, collines douces), voie
// ferrée le long de X (le train se pose à part : <TrainVapeur at={REPERES_OUEST.train.at} />), poteaux télégraphiques ;
// au nord-est, la GRANGE de bois rouge délavé (porte au sud, lanternes de shérifs, corbeaux sur le faîte, éclair à la
// porte) ; au nord-ouest, la façade de la boutique du croque-mort sur un chemin de terre (S08, la charrette).
// Monde : sol à y = 0 près de la voie, +X = est, +Z = sud ; soleil couchant à l'ouest-sud-ouest.

/** Flash-back : couchant chaud et sépia, soleil bas à l'OSO, poussière dorée, ciel ambre. */
export const LOOK_SEPIA_COUCHANT: Look = {
  sunDir: soleil(-64, 8),
  sunColor: '#ffaa5c',
  sunIntensity: 3.4,
  skyLight: '#d8a070',
  groundLight: '#7a5532',
  hemiIntensity: 0.66,
  horizon: '#ffa85a',
  zenith: '#7e5a5c',
  fog: '#eaa66c',
  fogNear: 35,
  fogFar: 460,
  exposure: 0.98,
  bloom: 0.55,
  vignette: 0.62,
  saturation: -0.18,
  contrast: 0.12,
  brumeCiel: 0.07,
};
/** Crépuscule de la grange : soleil couché, ciel orange en bas et indigo en haut, lanternes qui découpent. */
export const LOOK_GRANGE: Look = {
  sunDir: soleil(-78, 3),
  sunColor: '#ff8a52',
  sunIntensity: 1.25,
  skyLight: '#7d78b0',
  groundLight: '#3c2c26',
  hemiIntensity: 0.75,
  horizon: '#ff9c62',
  zenith: '#2c3062',
  fog: '#7a5c76',
  fogNear: 30,
  fogFar: 320,
  exposure: 1.18,
  bloom: 0.75,
  vignette: 0.55,
  saturation: -0.08,
  contrast: 0.1,
  etoiles: 0.18,
  brumeCiel: 0.06,
};
export { LOOK_BOUTIQUE };
/** Filtre CSS à poser sur le conteneur du Stage pour le flash-back (lecture « autrefois » immédiate). */
export const FILTRE_SEPIA = 'sepia(0.42) saturate(1.12) contrast(1.05)';

// —————————————————————————————— terrain ——————————————————————————————
const N = 161, C = 80, Y0 = 4, SY = 26;
const GRANGE: V3 = [30, 0, -52];
const FACADE: V3 = [-40, 0, -14];
const lisse = (a: number, b: number, x: number) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
/** hauteur (entière) du sol en (x, z) monde */
export function hauteurOuest(x: number, z: number): number {
  const dGr = Math.hypot((x - GRANGE[0]) * 0.8, z - GRANGE[2] - 2) - 15;
  const dFa = Math.hypot(x - FACADE[0], (z - FACADE[2]) * 1.2) - 14;
  const d = Math.min(Math.abs(z) - 22, dGr, dFa);
  return Math.round(lisse(0, 38, d) * (1 + 7.5 * fbm(x / 34, z / 34, 17, 3)));
}
const surChemin = (x: number, z: number) => z > -12.6 && z < -6.6 && x < 14 && x > -78;

let grille: Grid | null = null;
function terrain(): Grid {
  if (grille) return grille;
  const g = new Grid(N, SY, N);
  for (let gz = 0; gz < N; gz++)
    for (let gx = 0; gx < N; gx++) {
      const x = gx - C, z = gz - C;
      const h = hauteurOuest(x, z);
      const top = Y0 - 1 + h;
      g.fill(gx, 0, gz, gx, top - 3, gz, B.stone);
      g.fill(gx, Math.max(0, top - 2), gz, gx, top - 1, gz, B.dirt);
      const ballast = Math.abs(z) <= 1;
      const chemin = surChemin(x, z) && hash2(x, z, 3) > 0.08;
      g.set(gx, top, gz, ballast ? B.gravel : chemin ? B.piste : hash2(x, z, 5) < 0.03 ? B.coarse : B.sableDesert);
    }
  grille = g;
  return g;
}
const tintOuest = (x: number, _y: number, z: number) => 0.74 + 0.3 * fbm(x / 9, z / 9, 23, 2);
const nuanceOuest = (_x: number, _y: number, _z: number, id: number): [number, number, number] =>
  id === B.grass ? [1.55, 1.08, 0.38] : id === B.sableDesert ? [0.98, 0.74, 0.4] : id === B.piste ? [1.0, 0.86, 0.7] : [1, 1, 1];

// —————————————————————————————— herbes, voie, poteaux ——————————————————————————————
const HERBES = ['#d9b25c', '#c99a48', '#e8cc80', '#b4863e', '#a87a3a', '#e2bd6a'];
function herbes(): Boite[] {
  const l: Boite[] = [];
  for (let i = 0; i < 8000; i++) {
    const a = hash2(i, 1, 71) * Math.PI * 2, r = 2 + 70 * Math.pow(hash2(i, 2, 71), 1.25);
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (Math.abs(z) < 2.3 || surChemin(x, z)) continue;
    if (x > 22 && x < 38 && z > -60 && z < -44) continue; // grange
    if (x > -47 && x < -33 && z > -26 && z < -11) continue; // boutique
    const y = hauteurOuest(Math.round(x), Math.round(z));
    const h = 0.25 + 0.75 * Math.pow(hash2(i, 3, 71), 1.5) * (Math.abs(z) < 6 ? 0.6 : 1);
    for (let k = 0; k < 4; k++) {
      const dx = (hash2(i, k + 4, 71) - 0.5) * 0.4, dz = (hash2(i, k + 7, 71) - 0.5) * 0.4, hk = h * (0.55 + 0.45 * hash2(i, k + 9, 71));
      const c = HERBES[Math.floor(hash2(i, k + 12, 71) * HERBES.length)];
      const e = 0.012 + 0.008 * hash2(i, k + 15, 71);
      l.push({ a: [x + dx - e, y, z + dz - e], b: [x + dx + e, y + hk, z + dz + e], c, lum: 1.05 });
      if (k === 0 && hk > 0.55) l.push({ a: [x + dx - 0.03, y + hk, z + dz - 0.03], b: [x + dx + 0.03, y + hk + 0.14, z + dz + 0.03], c: '#f0d890', lum: 1.12 });
    }
  }
  return l;
}
function voie(): Boite[] {
  const l: Boite[] = [];
  for (let x = -79.5; x < 80; x += 0.62) {
    const d = (hash2(Math.round(x * 10), 1, 81) - 0.5) * 0.06;
    l.push({ a: [x - 0.12, 0, -1.25 + d], b: [x + 0.12, 0.14, 1.25 + d], c: hash2(Math.round(x * 10), 2, 81) < 0.5 ? '#5a4232' : '#4c382a' });
  }
  for (const s of [1, -1]) {
    l.push({ a: [-80, 0.14, s * 0.72 - 0.05], b: [80, 0.22, s * 0.72 + 0.05], c: '#4a4442' });
    l.push({ a: [-80, 0.22, s * 0.72 - 0.035], b: [80, TRAIN.railY, s * 0.72 + 0.035], c: '#b8aca0', lum: 1.1 });
  }
  // poteaux télégraphiques (côté nord) et fils
  const xs: number[] = [];
  for (let x = -70; x <= 80; x += 22) xs.push(x);
  xs.forEach((x, i) => {
    const y0 = hauteurOuest(x, -4);
    l.push({ a: [x - 0.12, y0, -4.12], b: [x + 0.12, y0 + 7, -3.88], c: '#5e4632' });
    l.push({ a: [x - 0.08, y0 + 6.4, -4.9], b: [x + 0.08, y0 + 6.55, -3.1], c: '#4e3a28' });
    for (const zz of [-4.7, -3.3]) l.push({ a: [x - 0.05, y0 + 6.55, zz - 0.05], b: [x + 0.05, y0 + 6.7, zz + 0.05], c: '#9ab0a8' });
    if (i < xs.length - 1) for (const zz of [-4.7, -3.3]) l.push({ a: [x, y0 + 6.62, zz - 0.015], b: [xs[i + 1], y0 + 6.65, zz + 0.015], c: '#2a2624' });
  });
  return l;
}

// —————————————————————————————— la grange ——————————————————————————————
const ROUGE_GR = ['#9c4a3a', '#8e4134', '#a8574a', '#93463a', '#b06656'];
function grange(): Boite[] {
  const l: Boite[] = [];
  const [gx, , gz] = GRANGE;
  const x0 = gx - 5, x1 = gx + 5, z0 = gz - 6, z1 = gz + 6, H = 5;
  const planche = (i: number) => ROUGE_GR[Math.floor(hash2(i, 0, 91) * ROUGE_GR.length)];
  // soubassement de pierre
  l.push({ a: [x0 - 0.1, -0.5, z0 - 0.1], b: [x1 + 0.1, 0.4, z1 + 0.1], c: '#8a8278' });
  // murs en planches verticales ; ouverture de porte au sud (x gx−1,8 … gx+1,8, y 0,4 … 3,8)
  for (let x = x0; x < x1 - 0.01; x += 0.4) {
    const i = Math.round(x * 10), c = planche(i);
    l.push({ a: [x, 0.4, z0], b: [x + 0.4, H, z0 + 0.15], c });
    if (x + 0.2 > gx - 1.8 && x + 0.2 < gx + 1.8) l.push({ a: [x, 3.8, z1 - 0.15], b: [x + 0.4, H, z1], c });
    else l.push({ a: [x, 0.4, z1 - 0.15], b: [x + 0.4, H, z1], c });
  }
  for (let z = z0; z < z1 - 0.01; z += 0.4) {
    const c = planche(Math.round(z * 10) + 7);
    for (const xx of [x0, x1 - 0.15]) l.push({ a: [xx, 0.4, z], b: [xx + 0.15, H, z + 0.4], c });
  }
  // pignons en gradins (sud et nord) et toit en gradins, faîte le long de Z
  const marches = 7;
  for (let k = 0; k < marches; k++) {
    const y = H + k * 0.5, hw = 5 * (1 - (k + 1) / (marches + 0.6));
    for (const zz of [z0, z1 - 0.15]) l.push({ a: [gx - hw, y, zz], b: [gx + hw, y + 0.5, zz + 0.15], c: planche(k * 13 + zz) });
    const hwT = 5.5 * (1 - k / (marches + 0.6));
    l.push({ a: [gx - hwT, y, z0 - 0.5], b: [gx - hwT + 0.9, y + 0.5, z1 + 0.5], c: k % 2 ? '#4a3c36' : '#544640' });
    l.push({ a: [gx + hwT - 0.9, y, z0 - 0.5], b: [gx + hwT, y + 0.5, z1 + 0.5], c: k % 2 ? '#4a3c36' : '#544640' });
  }
  l.push({ a: [gx - 0.8, H + marches * 0.5, z0 - 0.5], b: [gx + 0.8, H + marches * 0.5 + 0.3, z1 + 0.5], c: '#3e322e' });
  // encadrements blancs délavés, porte du fenil, croix blanches sur les vantaux
  const B_ = '#e2d6c0';
  l.push({ a: [gx - 1.95, 0.4, z1], b: [gx - 1.8, 3.95, z1 + 0.06], c: B_ });
  l.push({ a: [gx + 1.8, 0.4, z1], b: [gx + 1.95, 3.95, z1 + 0.06], c: B_ });
  l.push({ a: [gx - 1.95, 3.8, z1], b: [gx + 1.95, 3.95, z1 + 0.06], c: B_ });
  for (const xx of [x0, x1 - 0.12]) for (const zz of [z0 - 0.02, z1 - 0.1]) l.push({ a: [xx, 0.4, zz], b: [xx + 0.12, H, zz + 0.12], c: B_ });
  l.push({ a: [gx - 0.8, 5.4, z1], b: [gx + 0.8, 6.9, z1 + 0.05], c: '#6e3428' });
  l.push({ a: [gx - 0.9, 5.3, z1 + 0.05], b: [gx + 0.9, 5.4, z1 + 0.09], c: B_ });
  l.push({ a: [gx - 0.9, 6.9, z1 + 0.05], b: [gx + 0.9, 7.0, z1 + 0.09], c: B_ });
  l.push({ a: [gx - 0.08, 7.0, z1 + 0.1], b: [gx + 0.08, 7.5, z1 + 0.9], c: '#4a3a2e' }); // poutre du palan
  // vantail droit fermé (planches + croix) ; vantail gauche grand ouvert, plaqué contre la façade
  l.push({ a: [gx, 0.42, z1 - 0.1], b: [gx + 1.8, 3.78, z1 - 0.02], c: '#8a3c30' });
  for (let k = 0; k < 9; k++) {
    const t = k / 8;
    l.push({ a: [gx + 0.1 + t * 1.5, 0.6 + t * 2.9, z1 - 0.02], b: [gx + 0.3 + t * 1.5, 0.8 + t * 2.9, z1 + 0.03], c: B_ });
    l.push({ a: [gx + 0.1 + t * 1.5, 3.4 - t * 2.9, z1 - 0.02], b: [gx + 0.3 + t * 1.5, 3.6 - t * 2.9, z1 + 0.03], c: B_ });
  }
  l.push({ a: [gx - 3.8, 0.42, z1 + 0.02], b: [gx - 2.0, 3.78, z1 + 0.1], c: '#8a3c30' });
  // intérieur sombre : paille au sol, balles de foin
  l.push({ a: [x0 + 0.2, 0.4, z0 + 0.2], b: [x1 - 0.2, 0.5, z1 - 0.2], c: '#7a6234' });
  l.push({ a: [gx - 4.6, 0.5, z0 + 0.3], b: [gx - 1.5, 2.1, z0 + 3.3], c: '#b8963e' });
  // meules de foin dehors et clôture
  for (const [mx, mz, s] of [[gx + 8.5, gz + 3, 1.3], [gx - 8, gz - 1, 1.1]] as [number, number, number][])
    for (let k = 0; k < 4; k++) l.push({ a: [mx - s * (1 - k * 0.22), k * 0.55 * s, mz - s * (1 - k * 0.22)], b: [mx + s * (1 - k * 0.22), (k + 1) * 0.55 * s, mz + s * (1 - k * 0.22)], c: k % 2 ? '#c9a24a' : '#d6b25a' });
  for (let k = 0; k < 9; k++) {
    const x = gx + 7 + k * 2.2;
    l.push({ a: [x - 0.08, 0, gz + 9 - 0.08], b: [x + 0.08, 1.3, gz + 9 + 0.08], c: '#6a5038' });
    if (k < 8) for (const y of [0.55, 1.05]) l.push({ a: [x, y, gz + 9 - 0.04], b: [x + 2.2, y + 0.1, gz + 9 + 0.04], c: '#7a5c40' });
  }
  return l;
}
const LANTERNES: V3[] = Array.from({ length: 7 }, (_, i) => {
  const a = Math.PI * (0.12 + (0.76 * i) / 6);
  return [GRANGE[0] - Math.cos(a) * 10.5, 0, GRANGE[2] + 6 + Math.sin(a) * 7 + 1.5] as V3;
});
const CORBEAUX: Corbeau[] = Array.from({ length: 9 }, (_, i) => ({
  at: [GRANGE[0] + (hash2(i, 1, 33) - 0.5) * 0.6, 5 + 7 * 0.5 + 0.3, GRANGE[2] - 5.4 + i * 1.3 + hash2(i, 2, 33) * 0.4] as V3,
  yaw: hash2(i, 3, 33) < 0.5 ? 90 : -90,
}));

// —————————————————————————————— façade de la boutique (S08) ——————————————————————————————
function facade(): Boite[] {
  const l: Boite[] = [];
  const [fx, , fz] = FACADE;
  const x0 = fx - 5, x1 = fx + 5;
  const BO = ['#5a3a26', '#4e321f', '#62402a'];
  // corps du bâtiment
  l.push({ a: [x0, 0, fz - 10], b: [x1, 4.2, fz - 0.2], c: '#4a3020' });
  l.push({ a: [x0 - 0.2, 4.2, fz - 10.3], b: [x1 + 0.2, 4.45, fz], c: '#3a2c26' });
  // façade à fronton droit (planches horizontales), ouvertures porte et vitrines
  for (let y = 0.3; y < 6.6; y += 0.3) {
    const c = BO[Math.floor(hash2(Math.round(y * 10), 1, 95) * 3)];
    const trous: [number, number][] = [];
    if (y < 2.7) trous.push([fx - 0.6, fx + 0.6]);
    if (y >= 1.0 && y < 2.6) trous.push([fx - 4.2, fx - 1.6], [fx + 1.6, fx + 4.2]);
    let xa = y > 5.7 ? x0 + 0.6 : x0;
    const xb = y > 5.7 ? x1 - 0.6 : x1;
    for (const [ta, tb] of trous.sort((p, q) => p[0] - q[0])) {
      l.push({ a: [xa, y, fz - 0.2], b: [ta, y + 0.3, fz], c });
      xa = tb;
    }
    l.push({ a: [xa, y, fz - 0.2], b: [xb, y + 0.3, fz], c });
  }
  // enseigne vierge (crème, cadre sombre), corniche
  l.push({ a: [fx - 3.6, 4.5, fz], b: [fx + 3.6, 5.6, fz + 0.06], c: '#2a1c14' });
  l.push({ a: [fx - 3.45, 4.6, fz + 0.06], b: [fx + 3.45, 5.5, fz + 0.1], c: '#e6d6b0' });
  l.push({ a: [x0 + 0.4, 6.6, fz - 0.3], b: [x1 - 0.4, 6.8, fz + 0.2], c: '#2e2018' });
  // encadrements, croisillons des vitrines, seuil
  for (const [a, b] of [[fx - 4.2, fx - 1.6], [fx + 1.6, fx + 4.2]] as [number, number][]) {
    l.push({ a: [a - 0.1, 0.9, fz], b: [b + 0.1, 1.0, fz + 0.12], c: '#2a1c14' });
    l.push({ a: [a - 0.1, 2.6, fz], b: [b + 0.1, 2.7, fz + 0.1], c: '#2a1c14' });
    l.push({ a: [(a + b) / 2 - 0.04, 1.0, fz - 0.1], b: [(a + b) / 2 + 0.04, 2.6, fz - 0.04], c: '#2a1c14' });
    l.push({ a: [a, 1.78, fz - 0.1], b: [b, 1.84, fz - 0.04], c: '#2a1c14' });
  }
  l.push({ a: [fx - 0.7, 2.7, fz], b: [fx + 0.7, 2.82, fz + 0.1], c: '#2a1c14' });
  // trottoir de planches et auvent sur 4 poteaux
  for (let x = x0 - 0.5; x < x1 + 0.5; x += 0.35) l.push({ a: [x, 0, fz], b: [x + 0.33, 0.3, fz + 2.6], c: hash2(Math.round(x * 10), 2, 95) < 0.5 ? '#7a5a3c' : '#6c4e34' });
  for (const x of [x0 - 0.3, fx - 2.2, fx + 2.2, x1 + 0.2]) l.push({ a: [x - 0.08, 0.3, fz + 2.4], b: [x + 0.08, 3.2, fz + 2.56], c: '#5a3e28' });
  l.push({ a: [x0 - 0.6, 3.2, fz], b: [x1 + 0.6, 3.34, fz + 2.8], c: '#4a3a32' });
  // intérieur deviné : fond chaud
  l.push({ a: [x0 + 0.2, 0.3, fz - 3], b: [x1 - 0.2, 3.8, fz - 2.8], c: '#3a2416' });
  // tonneau et poteau d'attache
  l.push({ a: [fx + 5.6, 0, fz + 3.2], b: [fx + 6.3, 0.95, fz + 3.9], c: '#6a4a30' });
  l.push({ a: [fx - 7, 0, fz + 4.4], b: [fx - 6.85, 1.1, fz + 4.55], c: '#5a4030' });
  l.push({ a: [fx - 7.6, 0.95, fz + 4.42], b: [fx - 4.6, 1.05, fz + 4.53], c: '#5a4030' });
  return l;
}

// —————————————————————————————— lointain et nuages ——————————————————————————————
function lointain(): Boite[] {
  const l: Boite[] = [];
  for (let i = 0; i < 46; i++) {
    const a = (i / 46) * Math.PI * 2, r = 190 + 140 * hash2(i, 1, 41);
    const x = Math.cos(a) * r, z = Math.sin(a) * r, h = 8 + 26 * hash2(i, 2, 41), w = 30 + 40 * hash2(i, 3, 41);
    l.push({ a: [x - w, -2, z - w * 0.6], b: [x + w, h, z + w * 0.6], c: '#9a7656' });
    l.push({ a: [x - w * 0.6, h, z - w * 0.35], b: [x + w * 0.5, h + 6, z + w * 0.35], c: '#8e6c50' });
  }
  return l;
}
function nuages(): Boite[] {
  const l: Boite[] = [];
  for (let i = 0; i < 22; i++) {
    const a = Math.PI * (0.62 + 0.76 * hash2(i, 0, 43)), r = 520 + 260 * hash2(i, 1, 43);
    const x = Math.cos(a) * r, z = Math.sin(a) * r * 0.9 + 60, y = 40 + 90 * hash2(i, 2, 43), L = 40 + 60 * hash2(i, 3, 43);
    const c = y < 55 ? '#ffbe84' : '#e8a084';
    l.push({ a: [x - L * 0.3, y, z - L], b: [x + L * 0.3, y + 1.6, z + L], c });
    l.push({ a: [x - L * 0.2, y + 1.6, z - L * 0.6], b: [x + L * 0.25, y + 2.6, z + L * 0.5], c: '#ffd6a6' });
  }
  return l;
}

export type PropsOuest = {
  /** image (poussière, lanternes, corbeaux) ; défaut : image courante */
  f?: number;
  /** corbeaux de la grange : 0 = posés, 1 = tous envolés et loin */
  envol?: number;
  /** éclair de lumière à la porte de la grange 0…1 (pic de lumière, rien de montré) */
  eclair?: number;
  /** lanternes des shérifs autour de la grange (défaut true) */
  lanternes?: boolean;
  /** poussière dorée en suspension (défaut true) */
  poussiere?: boolean;
  /** façade de la boutique et sa vitrine (défaut true) */
  facade?: boolean;
  /** herbes hautes (défaut true) */
  herbes?: boolean;
};

export const Ouest: React.FC<PropsOuest> = ({ f, envol = 0, eclair = 0, lanternes = true, poussiere = true, facade: avecFacade = true, herbes: avecHerbes = true }) => {
  const courant = useCurrentFrame();
  const t = f ?? courant;
  const g = terrain();
  const geo = useMemo(
    () => ({ herbes: boites(herbes()), voie: boites(voie()), grange: boites(grange()), facade: boites(facade()), loin: boites(lointain()), nuages: boites(nuages()) }),
    [],
  );
  const [gx, , gz] = GRANGE;
  const e = Math.max(0, Math.min(1, eclair));
  return (
    <group>
      <VoxelWorld grid={g} position={[-C - 0.5, -Y0, -C - 0.5]} tint={tintOuest} nuance={nuanceOuest} />
      <Couronne demi={C + 0.4} y={-0.4} couleur="#b08a4c" />
      <mesh geometry={geo.voie} material={matiereBoites()} castShadow receiveShadow />
      {avecHerbes ? <mesh geometry={geo.herbes} material={matiereBoites()} castShadow receiveShadow /> : null}
      <mesh geometry={geo.grange} material={matiereBoites()} castShadow receiveShadow />
      <mesh geometry={geo.loin} material={matiereBoites()} />
      <mesh geometry={geo.nuages} material={matiereNue()} />
      {/* éclair : lumière blanche-jaune qui jaillit de la porte ouverte */}
      {e > 0.001 ? (
        <>
          <mesh position={[gx - 0.9, 2.1, gz + 5.7]} material={matLumiere('#fff4d0')}>
            <boxGeometry args={[1.75, 3.3, 0.05]} />
          </mesh>
          <pointLight position={[gx - 0.9, 2, gz + 7]} color="#ffeec0" intensity={140 * e} distance={30} decay={1.5} />
          <pointLight position={[gx, 3, gz]} color="#fff0c8" intensity={60 * e} distance={14} decay={1.5} />
        </>
      ) : null}
      {lanternes ? LANTERNES.map((p, i) => <Lanterne key={i} at={[p[0], hauteurOuest(Math.round(p[0]), Math.round(p[2])), p[2]]} f={t} graine={i} />) : null}
      <Corbeaux liste={CORBEAUX} envol={envol} f={t} fuite={[0.25, 0.9, 0.55]} taille={2.2} />
      {avecFacade ? (
        <>
          <mesh geometry={geo.facade} material={matiereBoites()} castShadow receiveShadow />
          {/* vitrines éclairées et cercueil exposé derrière la vitre de gauche */}
          {[-2.9, 2.9].map((dx) => (
            <mesh key={dx} position={[FACADE[0] + dx, 1.8, FACADE[2] - 0.6]} material={matLumiere('#d89858')}>
              <boxGeometry args={[2.5, 1.55, 0.04]} />
            </mesh>
          ))}
          <mesh position={[FACADE[0], 1.5, FACADE[2] - 1.2]} material={matLumiere('#7a4a2a')}>
            <boxGeometry args={[1.2, 2.4, 0.04]} />
          </mesh>
          <Cercueil debout at={[FACADE[0] + 3.3, 0.3, FACADE[2] - 0.45]} yaw={0} f={t} />
          <pointLight position={[FACADE[0], 2.2, FACADE[2] + 1.2]} color="#ffb060" intensity={5} distance={8} decay={1.8} />
        </>
      ) : null}
      {poussiere ? (
        <>
          <Poussiere centre={[0, 1.8, 4]} etendue={[7, 1.6, 3.5]} f={t} n={110} />
          <Poussiere centre={[FACADE[0] + 1.5, 1.4, FACADE[2] + 4.5]} etendue={[5, 1.2, 3]} f={t} n={60} />
          <Poussiere centre={[gx, 1.5, gz + 9]} etendue={[8, 1.3, 4]} f={t} n={50} couleur="#ffc890" />
        </>
      ) : null}
    </group>
  );
};

// —————————————————————————————— repères et caméras ——————————————————————————————
const cam = (pos: V3, target: V3, fov: number, extra: Partial<Cam> = {}): Cam => ({ pos, target, fov, ...extra });

export const REPERES_OUEST = {
  ySol: 0,
  hauteurSol: hauteurOuest,
  voie: { z: 0, railY: TRAIN.railY, ecartement: TRAIN.ecartement },
  /** le train se pose à l'origine (wagon-poste centré en x = 0, porte au sud) */
  train: { at: [0, 0, 0] as V3, ...TRAIN },
  /** Elmer en S04 : arrive de l'ouest le long du train, prend son élan devant la porte, marchepied, plancher */
  elmer: { depart: [-4.5, 0, 3.2] as V3, devantPorte: TRAIN.devantPorte, marchepied: TRAIN.marchepied, dansWagon: TRAIN.interieur, ressortie: [0.4, 0, 2.9] as V3 },
  grange: {
    at: GRANGE,
    /** milieu du seuil de la porte ouverte (sud) */
    porte: [GRANGE[0] - 0.9, 0.4, GRANGE[2] + 6] as V3,
    lanternes: LANTERNES,
    /** trois places de shérifs (silhouettes) entre les lanternes, tournés vers la grange */
    sherifs: [[GRANGE[0] - 6, 0, GRANGE[2] + 12], [GRANGE[0] + 1.5, 0, GRANGE[2] + 14.5], [GRANGE[0] + 7.5, 0, GRANGE[2] + 12]] as V3[],
    sherifsYaw: 180,
    corbeaux: CORBEAUX,
  },
  facade: {
    at: FACADE,
    /** seuil de la porte de la boutique (sur le trottoir à y = 0,3) */
    porte: [FACADE[0], 0.3, FACADE[2] + 0.5] as V3,
    trottoirY: 0.3,
    croqueMort: [FACADE[0] - 1.1, 0.3, FACADE[2] + 1.2] as V3,
    forains: [[FACADE[0] - 3, 0, FACADE[2] + 3.6], [FACADE[0] - 2, 0, FACADE[2] + 3.0]] as V3[],
    /** charrette garée devant, avant vers +X (mule attelée à l'est) */
    charrette: { at: [FACADE[0] + 0.5, 0, FACADE[2] + 5.4] as V3, yaw: 0 },
    /** point où la charrette a disparu (roule ≈ 14) */
    sortie: [FACADE[0] + 16, 0, FACADE[2] + 5.4] as V3,
  },
  charrette: CHARRETTE,
  boutique: BOUTIQUE,
  looks: { couchant: LOOK_SEPIA_COUCHANT, grange: LOOK_GRANGE, boutique: LOOK_BOUTIQUE },
  cameras: {
    /** plan d'ouverture du flash-back, depuis le NORD : contre-jour, soleil couchant derrière le train, panache doré */
    s04Large: cam([30, 2, -16], [0, 3.5, 6], 54),
    /** Elmer monte dans le wagon, revolver au ciel (trois quarts face, porte au centre) */
    s04: cam([-3.8, 1.25, 7.8], [0.4, 2.0, 1.2], 44),
    /** Elmer ressort déçu (plan rapproché sur la porte) */
    s05Wagon: cam([1.6, 1.55, 6.2], [0, 1.85, 1.4], 40),
    /** la grange au crépuscule, lanternes au premier plan */
    s05Grange: cam([GRANGE[0] - 3, 1.9, GRANGE[2] + 26], [GRANGE[0] - 0.5, 3.4, GRANGE[2] + 2], 46),
    /** « de loin » : éclair à la porte et corbeaux */
    s05Loin: cam([GRANGE[0] - 9, 3.2, GRANGE[2] + 40], [GRANGE[0], 4.2, GRANGE[2]], 38),
    ...CAMERAS_BOUTIQUE,
    /** devant la boutique : croque-mort sur le seuil, forains, charrette et mule */
    s08: cam([FACADE[0] - 0.5, 2.0, FACADE[2] + 16.5], [FACADE[0] + 2.6, 1.5, FACADE[2] + 3.5], 50),
    /** la charrette file vers l'est */
    s08Depart: cam([FACADE[0] + 6, 1.6, FACADE[2] + 16], [FACADE[0] + 8, 1.4, FACADE[2] + 5], 48),
  },
  /** look conseillé et zone d'ombres selon la caméra */
  ombres: (c: Cam) => ({ shadowSize: Math.max(14, Math.min(60, Math.hypot(c.pos[0] - c.target[0], c.pos[2] - c.target[2]) * 1.4)), shadowCenter: c.target }),
};
