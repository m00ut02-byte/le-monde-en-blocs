import React, { useMemo } from 'react';
import * as THREE from 'three';
import { V3 } from '../../../kit/camera';
import { hash2 } from '../../../kit/noise';
import { COTES, DEG, cadrePan, clamp01, lerp, matricePan, pose, ressort, seg, sortie } from './cotes';
import { Pave, couperX, geoPaves } from './paves';
import {
  U_BRIQUE, matBande, matBeton, matBois, matBoisSombre, matBrique, matCadre, matCarrelage, matFissure, matLaine, matMembrane, matNeige, matPaillasson, matPan,
  matParquet, matPierre, matPlatre, matPorte, matPvc, matTuile, matVerre, matVolet, matZinc, ton,
} from './matieres';
import type { Bouffee } from './eau';

// LA MAISON : murs de briques montés assise par assise, menuiseries, fissure, bande étanche, plafond et grenier,
// toit plat puis pliage en deux pentes, tuiles, neige du toit, laine, gouttière et tuyau enterré, porte, volets,
// paillasson. Tout est écrit aux cotes FINALES (briques de 0,2 à 2,8) ; le groupe de la maison descend de 0,2 et
// penche tant que les fondations ne sont pas coulées.

const H = hash2;
const C = COTES;
const XC = C.xCoupe;
const CREME = '#dcc7a4', BLEU_SDB = '#d2cbb8';

export type EtatMaison = {
  f: number;
  murs: number; soulevement: number; fissure: number; fondations: number; humidite: number; moisissure: number; bande: number; sechage: number;
  toit: 'aucun' | 'plat' | 'pente'; poseToit: number; pente: number; tuiles: number; neige: number; fonteToit: number; isolant: number;
  coupe: number; gouttiere: number; porte: number; volets: number; paillasson: number; lumiereFenetres: number;
  lumInt: number;
};

// ————————————————— murs —————————————————
type MurDef = { axe: 'x' | 'z'; de: number; a: number; n0: number; n1: number; int: number; coupures: number[] };
const MURS: MurDef[] = [
  { axe: 'x', de: -4, a: 4, n0: 2.7, n1: 3.0, int: 5, coupures: [] },
  { axe: 'x', de: -4, a: 4, n0: -3.0, n1: -2.7, int: 4, coupures: [] },
  { axe: 'z', de: -2.7, a: 2.7, n0: -4, n1: -3.7, int: 0, coupures: [0] },
  { axe: 'z', de: -2.7, a: 2.7, n0: 3.7, n1: 4, int: 1, coupures: [0] },
];
type Trou = { a: number; b: number; y0: number; y1: number };
const trousDe = (mur: number): Trou[] => [
  ...(mur === 0 ? [{ a: C.porte.x0, b: C.porte.x1, y0: 0.2, y1: C.porte.trou }] : []),
  ...C.fenetres.filter((fe) => fe.mur === mur).map((fe) => ({ a: fe.a, b: fe.b, y0: C.fenetreY[0], y1: C.fenetreY[1] })),
];
function intervalles(de: number, a: number, retire: [number, number][], coupures: number[]): [number, number][] {
  let l: [number, number][] = [[de, a]];
  for (const [r0, r1] of retire)
    l = l.flatMap(([x0, x1]): [number, number][] => (r1 <= x0 || r0 >= x1 ? [[x0, x1]] : [...(r0 > x0 ? [[x0, r0] as [number, number]] : []), ...(r1 < x1 ? [[r1, x1] as [number, number]] : [])]));
  for (const c of coupures) l = l.flatMap(([x0, x1]): [number, number][] => (c > x0 && c < x1 ? [[x0, c], [c, x1]] : [[x0, x1]]));
  return l;
}
const paveMur = (m: MurDef, u0: number, u1: number, y0: number, y1: number): Pave =>
  m.axe === 'x' ? { a: [u0, y0, m.n0], b: [u1, y1, m.n1] } : { a: [m.n0, y0, u0], b: [m.n1, y1, u1] };

type Geos = ReturnType<typeof construire>;
let geos: Geos | null = null;
function construire() {
  const assises = Array.from({ length: C.murs.assises }, (_, k) => {
    const y0 = C.murs.bas + k * C.murs.assise, y1 = y0 + C.murs.assise;
    const l: Pave[] = [];
    MURS.forEach((m, i) => {
      const retire = trousDe(i).filter((t) => t.y0 < y1 - 1e-4 && t.y1 > y0 + 1e-4).map((t) => [t.a, t.b] as [number, number]);
      for (const [u0, u1] of intervalles(m.de, m.a, retire, m.coupures)) {
        const p = paveMur(m, u0, u1, y0, y1);
        const zc = (p.a[2] + p.b[2]) / 2;
        const faces = [0, 0, 0, 0, 0, 0];
        faces[m.int] = 1;
        l.push({ ...p, m: faces, c: zc > 0 ? CREME : BLEU_SDB });
      }
    });
    const [g, d] = couperX(l, XC);
    return { y0, main: geoPaves(g, 2), fin: geoPaves(d, 2) };
  });
  // pignons triangulaires (sous le toit en pente) : assises en escalier de 3,0 au faîte
  const tri = (x0: number, x1: number) => {
    const l: Pave[] = [];
    for (let k = 0; k < 12; k++) {
      const y0 = 3.0 + k * 0.2, hw = 2.785 - 0.238 * k - 0.1;
      if (hw < 0.1) break;
      l.push({ a: [x0, y0, -hw], b: [x1, y0 + 0.2, hw] });
    }
    return geoPaves(l);
  };
  // plafond / plancher du grenier (chaînage de béton vu de dehors) : faces [béton, planches, plâtre]
  const [plMain, plFin] = couperX([{ a: [-4, C.plafond.bas, -3], b: [4, C.plafond.haut, 3], m: [0, 0, 1, 2, 0, 0], c: '#e4d7bf' }], XC);
  // toit plat avec rebord
  const tp = C.toitPlat, dx = 4 + tp.debord, dz = 3 + tp.debord, r = 0.12, yh = tp.haut + tp.rebord;
  const [tpMain, tpFin] = couperX(
    [
      { a: [-dx, tp.bas, -dz], b: [dx, tp.haut, dz] },
      { a: [-dx, tp.haut, dz - r], b: [dx, yh, dz] },
      { a: [-dx, tp.haut, -dz], b: [dx, yh, -dz + r] },
      { a: [-dx, tp.haut, -dz + r], b: [-dx + r, yh, dz - r] },
      { a: [dx - r, tp.haut, -dz + r], b: [dx, yh, dz - r] },
    ],
    XC,
  );
  // pans du toit, en repère local (x le long, y normale, z vers l'égout ; de −L à 0)
  const L = C.toit.long, ep = C.toit.ep;
  const pan = (x0: number, x1: number) => geoPaves([{ a: [x0, -ep, -L], b: [x1, 0, 0], m: [1, 1, 0, 1, 1, 1] }], 2);
  const dxT = 4 + C.toit.debordX;
  const pans = { av: { main: pan(-dxT, XC), fin: pan(XC, dxT) }, ar: { main: pan(-XC, dxT), fin: pan(-dxT, -XC) } };
  // sols, cloison et porte intérieure
  const sols = {
    salon: geoPaves([{ a: [-3.7, 0.2, 0.05], b: [3.7, 0.205, 2.7] }]),
    sdb: geoPaves([{ a: [-3.7, 0.2, -2.7], b: [3.7, 0.205, -0.05] }]),
  };
  const cl: Pave[] = [];
  const [p0, p1] = C.cloison.porte;
  for (const [z0, z1, c] of [[0, 0.05, CREME], [-0.05, 0, BLEU_SDB]] as [number, number, string][]) {
    cl.push({ a: [-3.7, 0.2, z0], b: [p0, 2.8, z1], c }, { a: [p1, 0.2, z0], b: [3.7, 2.8, z1], c }, { a: [p0, C.cloison.hautPorte, z0], b: [p1, 2.8, z1], c });
  }
  const cloison = geoPaves(cl);
  const portInt = geoPaves([
    { a: [p0 - 0.04, 0.2, -0.07], b: [p0, 2.24, 0.07] },
    { a: [p1, 0.2, -0.07], b: [p1 + 0.04, 2.24, 0.07] },
    { a: [p0 - 0.04, 2.2, -0.07], b: [p1 + 0.04, 2.24, 0.07] },
    { a: [p0 - 0.02, 0.21, 0.06], b: [p0 + 0.02, 2.18, 0.82] },
  ]);
  // menuiseries : cadres, vitres, appuis, linteau de porte
  const cadres: Pave[] = [], vitres: Pave[] = [], appuis: Pave[] = [];
  const [fy0, fy1] = C.fenetreY;
  for (const fe of C.fenetres) {
    const m = MURS[fe.mur];
    const ext = m.int === 5 || m.int === 0 ? 1 : -1; // côté extérieur (+n ou −n)
    const nExt = ext > 0 ? Math.max(m.n0, m.n1) : Math.min(m.n0, m.n1);
    const nIn = ext > 0 ? Math.min(m.n0, m.n1) : Math.max(m.n0, m.n1);
    const nf0 = nExt - ext * 0.06, nf1 = nExt - ext * 0.16;
    const t = 0.07;
    const add = (u0: number, u1: number, y0: number, y1: number, n0: number, n1: number, liste: Pave[]) => liste.push(paveMur({ ...m, n0, n1 }, u0, u1, y0, y1));
    add(fe.a, fe.b, fy0, fy0 + t, nf0, nf1, cadres);
    add(fe.a, fe.b, fy1 - t, fy1, nf0, nf1, cadres);
    add(fe.a, fe.a + t, fy0, fy1, nf0, nf1, cadres);
    add(fe.b - t, fe.b, fy0, fy1, nf0, nf1, cadres);
    const um = (fe.a + fe.b) / 2, ym = (fy0 + fy1) / 2;
    add(um - 0.025, um + 0.025, fy0, fy1, nf0 + ext * 0.01, nf1 - ext * 0.01, cadres);
    add(fe.a, fe.b, ym - 0.025, ym + 0.025, nf0 + ext * 0.01, nf1 - ext * 0.01, cadres);
    add(fe.a + t, fe.b - t, fy0 + t, fy1 - t, (nf0 + nf1) / 2 - 0.006, (nf0 + nf1) / 2 + 0.006, vitres);
    add(fe.a - 0.06, fe.b + 0.06, fy0 - 0.06, fy0, nExt + ext * 0.1, nIn + ext * 0.12, appuis);
  }
  cadres.push({ a: [C.porte.x0 - 0.05, C.porte.haut, 2.7], b: [C.porte.x1 + 0.05, C.porte.trou, 3.0] });
  // gouttière, descente, tuyau enterré, rigole
  const g = C.gouttiere;
  const gout = geoPaves([
    { a: [-4.35, g.y - 0.08, g.z - 0.08], b: [4.35, g.y - 0.05, g.z + 0.08] },
    { a: [-4.35, g.y - 0.08, g.z + 0.05], b: [4.35, g.y + 0.05, g.z + 0.08] },
    { a: [-4.35, g.y - 0.08, g.z - 0.08], b: [4.35, g.y + 0.03, g.z - 0.05] },
    { a: [-4.38, g.y - 0.08, g.z - 0.08], b: [-4.35, g.y + 0.04, g.z + 0.08] },
    { a: [4.35, g.y - 0.08, g.z - 0.08], b: [4.38, g.y + 0.04, g.z + 0.08] },
  ]);
  const xd = g.xDescente;
  const descente = geoPaves([
    { a: [xd - 0.05, 0.02, g.z - 0.05], b: [xd + 0.05, g.y - 0.06, g.z + 0.05] },
    { a: [xd - 0.07, 0, g.z - 0.07], b: [xd + 0.07, 0.1, g.z + 0.07] },
    { a: [xd - 0.065, g.y - 0.2, g.z - 0.065], b: [xd + 0.065, g.y - 0.12, g.z + 0.065] },
  ]);
  const tu = C.tuyau;
  const tuyau = geoPaves(
    [
      { a: [3.62, tu.y - 0.1, tu.z0 - 0.1], b: [4.012, tu.y + 0.1, tu.z1 + 0.1] },
      { a: [3.62, tu.y - 0.1, tu.z0 - 0.1], b: [4.012, 0.0, tu.z0 + 0.1] },
    ],
    1,
    true,
  );
  const sortieT = geoPaves(
    [
      { a: [3.62, tu.y - 0.1, tu.z1 - 0.1], b: [4.012, 0.02, tu.z1 + 0.1] },
      { a: [3.5, 0, tu.z1 - 0.16], b: [3.98, 0.1, tu.z1 + 0.16], c: '#9c968c' },
      { a: [C.rigole.x0, 0, tu.z1 - 0.2], b: [C.rigole.x1, 0.025, tu.z1 + 0.2], c: '#6d6a66' },
      { a: [C.rigole.x0, 0, tu.z1 - 0.24], b: [C.rigole.x1, 0.075, tu.z1 - 0.18], c: '#a8a296' },
      { a: [C.rigole.x0, 0, tu.z1 + 0.18], b: [C.rigole.x1, 0.075, tu.z1 + 0.24], c: '#a8a296' },
    ],
    1,
  );
  // porte d'entrée, volets, paillasson
  const porte = geoPaves([{ a: [C.porte.x0 + 0.01, 0.2, 2.78], b: [C.porte.x1 - 0.01, C.porte.haut, 2.86] }], 1, true);
  const poignee = geoPaves([{ a: [0.28, 1.12, 2.86], b: [0.36, 1.18, 2.92], c: '#d8b45a' }]);
  const volet = geoPaves([{ a: [-0.3, C.fenetreY[0] - 0.02, 0], b: [0.3, C.fenetreY[1] + 0.02, 0.05] }], 1, true);
  const pai = C.paillasson;
  const paillasson = geoPaves([{ a: [-pai.l / 2, 0, -pai.p / 2], b: [pai.l / 2, 0.035, pai.p / 2] }], 1, true);
  // neige sur le haut des murs (sans toit)
  const capsNeige = geoPaves([
    { a: [-4.02, 0, 2.68], b: [4.02, 1, 3.02] },
    { a: [-4.02, 0, -3.02], b: [4.02, 1, -2.68] },
    { a: [-4.02, 0, -2.68], b: [-3.68, 1, 2.68] },
    { a: [3.68, 0, -2.68], b: [4.02, 1, 2.68] },
  ]);
  return {
    assises, triG: tri(-4, -3.7), triD: tri(3.7, 4), plMain: geoPaves(plMain, 3), plFin: geoPaves(plFin, 3), tpMain: geoPaves(tpMain), tpFin: geoPaves(tpFin), pans,
    sols, cloison, portInt, cadres: geoPaves(cadres), vitres: geoPaves(vitres), appuis: geoPaves(appuis), gout, descente, tuyau, sortieT, porte, poignee, volet,
    paillasson, capsNeige,
  };
}
export const geosMaison = () => (geos ??= construire());

// ————————————————— fissure en zigzag sur le pignon droit (z, y) —————————————————
const FISSURE: [number, number][] = [[2.97, 0.22], [2.62, 0.55], [2.82, 0.86], [2.34, 1.22], [2.56, 1.52], [2.04, 1.86], [2.26, 2.16], [1.74, 2.5], [1.92, 2.8]];

// ————————————————— volets (charnière au bord de la fenêtre) —————————————————
const VOLETS = C.fenetres
  .filter((fe) => fe.mur === 0)
  .flatMap((fe) => [
    { x: fe.a, sens: -1 as const },
    { x: fe.b, sens: 1 as const },
  ]);

// ————————————————— grilles instanciées : tuiles, neige du toit, laine —————————————————
const RANGS = 19, PAS_RANG = 0.24;
const TUILES_X: { x: number; w: number }[] = (() => {
  const l: { x: number; w: number }[] = [];
  for (let i = 0; i < 32; i++) l.push({ x: -4.3 + 0.25 * i + 0.125, w: 0.25 });
  l.push({ x: 3.85, w: 0.3 }, { x: 4.15, w: 0.3 });
  return l;
})();
const N_TUILES = TUILES_X.length * RANGS * 2;
const FAITIERES = 29;
const TERRES = ['#b5522f', '#a8482a', '#c0613a', '#9c4426', '#c86e45', '#b85a35', '#a14d2e', '#8f3d22', '#c2673e'];
const NEIGE_X: { x: number; w: number }[] = [...Array.from({ length: 16 }, (_, i) => ({ x: -4.3 + 0.5 * i + 0.25, w: 0.5 })), { x: 4.0, w: 0.6 }];
const NEIGE_RANGS = 9;
const LAINE: { x: number; z: number; rang: number }[] = (() => {
  const l: { x: number; z: number; rang: number }[] = [];
  for (let i = 0; i < 15; i++) for (let j = 0; j < 9; j++) l.push({ x: -3.6 + 0.48 * i + 0.24, z: -2.25 + 0.5 * j + 0.25, rang: 0 });
  const ordre = l.map((c, k) => ({ c, h: H(k, 7, 201) + (c.x + 3.6) * 0.04 })).sort((a, b) => a.h - b.h);
  ordre.forEach((o, k) => (o.c.rang = k / l.length));
  return l;
})();

const unite = new THREE.BoxGeometry(1, 1, 1);
const mT = new THREE.Matrix4(), mG = new THREE.Matrix4(), vP = new THREE.Vector3(), vS = new THREE.Vector3(), qR = new THREE.Quaternion(), cT = new THREE.Color(), eR = new THREE.Euler();

/** Déplacement du pignon droit quand la maison s'ouvre : il se soulève et part vers le haut. */
export function transfoPignon(coupe: number) {
  const anti = coupe < 0.15 ? -0.08 * Math.sin((coupe / 0.15) * Math.PI) : 0;
  const u = seg(coupe, 0.15, 1);
  return { pos: [0.9 * u * u, anti + 11 * u * u, 0] as V3, rz: -0.22 * u, vis: coupe < 0.97 };
}
const PIVOT: V3 = [4, 0.2, 0];
function matricePignon(out: THREE.Matrix4, coupe: number) {
  const t = transfoPignon(coupe);
  eR.set(0, 0, t.rz);
  qR.setFromEuler(eR);
  out.makeTranslation(-PIVOT[0], -PIVOT[1], -PIVOT[2]);
  mT.makeRotationFromQuaternion(qR);
  out.premultiply(mT);
  mT.makeTranslation(PIVOT[0] + t.pos[0], PIVOT[1] + t.pos[1], PIVOT[2] + t.pos[2]);
  return out.premultiply(mT);
}

/** Pose d'une assise de briques (k = 0…12) selon `murs`. */
export const poseAssise = (murs: number, k: number) => pose(seg(murs, k * 0.058, k * 0.058 + 0.22), 0.45);
/** Pliage du toit : 0 → 1 avec claquement */
export const plieToit = (pente: number) => ressort(seg(pente, 0, 1));

// ————————————————— composant —————————————————
export const Batisse: React.FC<EtatMaison> = (e) => {
  const g = geosMaison();
  const tuiles = useMemo(() => new THREE.InstancedMesh(unite, matTuile(), N_TUILES + FAITIERES), []);
  const neigeT = useMemo(() => new THREE.InstancedMesh(unite, matNeige(), NEIGE_X.length * NEIGE_RANGS * 2), []);
  const laine = useMemo(() => new THREE.InstancedMesh(unite, matLaine(), LAINE.length), []);

  // humidité et moisissure (shader des briques)
  U_BRIQUE.uHum.value = e.humidite > 0 ? 0.2 + 1.05 * e.humidite * (1 - e.sechage) : 0;
  U_BRIQUE.uMoi.value = e.moisissure * (1 - e.sechage);

  const sansToit = e.toit === 'aucun';
  const mursMat = sansToit ? [matBrique(), matBrique()] : [matBrique(), matPlatre()];
  const pig = transfoPignon(e.coupe);
  matricePignon(mG, e.coupe);
  const ep = plieToit(e.pente);

  // ——— tuiles et faîtières ———
  let nT = 0;
  if (e.toit === 'pente' && e.tuiles > 0) {
    for (const cote of [1, -1] as const)
      for (let r = 0; r < RANGS; r++) {
        const q = seg(e.tuiles, (r / RANGS) * 0.8, (r / RANGS) * 0.8 + 0.16);
        if (q <= 0) continue;
        const p = pose(q, 0.5);
        const s = r * PAS_RANG + 0.15;
        TUILES_X.forEach((t, i) => {
          const xw = t.x;
          if (xw > XC && !pig.vis) return;
          const k = H(i, r * 2 + (cote > 0 ? 0 : 1), 211);
          matricePan(mT, cote, ep, xw, s, 0.05 + p.h * 0.9, 7 * DEG, [t.w * 0.98, 0.06 * p.sq, 0.3]);
          if (xw > XC) mT.premultiply(mG);
          tuiles.setMatrixAt(nT, mT);
          tuiles.setColorAt(nT, cT.set(TERRES[Math.floor(k * TERRES.length)]).multiplyScalar(0.92 + 0.16 * H(i, r, 212)));
          nT++;
        });
      }
    const qf = seg(e.tuiles, 0.88, 1);
    if (qf > 0) {
      const p = pose(qf, 0.5);
      for (let i = 0; i < FAITIERES; i++) {
        const x = -4.2 + i * 0.3;
        if (x > XC && !pig.vis) continue;
        vP.set(x, C.toit.yFaite + 0.07 + p.h * 0.8, 0);
        vS.set(0.3, 0.13 * p.sq, 0.44);
        mT.compose(vP, qR.identity(), vS);
        if (x > XC) mT.premultiply(mG);
        tuiles.setMatrixAt(nT, mT);
        tuiles.setColorAt(nT, cT.set(TERRES[i % 3 === 0 ? 7 : 0]).multiplyScalar(0.9));
        nT++;
      }
    }
  }
  tuiles.count = nT;
  tuiles.instanceMatrix.needsUpdate = true;
  if (tuiles.instanceColor) tuiles.instanceColor.needsUpdate = true;

  // ——— neige du toit (fond par plaques) ———
  let nN = 0;
  if (e.toit === 'pente' && e.neige > 0 && e.tuiles > 0.5) {
    for (const cote of [1, -1] as const)
      for (let r = 0; r < NEIGE_RANGS; r++)
        NEIGE_X.forEach((c, i) => {
          const seuil = 0.12 + 0.8 * H(i, r + (cote > 0 ? 0 : 50), 221);
          const m = clamp01((seuil - e.fonteToit) / 0.14) * e.neige;
          if (m <= 0.02 || (c.x > XC && !pig.vis)) return;
          const ep2 = 0.16 * m;
          matricePan(mT, cote, ep, c.x, r * 0.5 + 0.27, 0.09 + ep2 / 2, 0, [c.w * (0.85 + 0.15 * m), ep2, 0.5 * (0.85 + 0.15 * m)]);
          if (c.x > XC) mT.premultiply(mG);
          neigeT.setMatrixAt(nN++, mT);
        });
  }
  neigeT.count = nN;
  neigeT.instanceMatrix.needsUpdate = true;

  // ——— laine du grenier ———
  let nL = 0;
  if (e.isolant > 0 && !sansToit)
    LAINE.forEach((c, k) => {
      const q = seg(e.isolant, c.rang * 0.78, c.rang * 0.78 + 0.22);
      if (q <= 0) return;
      const p = pose(q, 0.5);
      const sq = 1 - (1 - p.sq) * 1.6;
      vP.set(c.x, 3.0 + (0.42 * sq) / 2 + p.h * 1.4, c.z);
      vS.set(0.47 / Math.sqrt(sq), 0.42 * sq, 0.49 / Math.sqrt(sq));
      mT.compose(vP, qR.identity(), vS);
      laine.setMatrixAt(nL, mT);
      laine.setColorAt(nL, cT.set(['#f0c445', '#f5d36a', '#e8b93a', '#f7da7a'][k % 4]));
      nL++;
    });
  laine.count = nL;
  laine.instanceMatrix.needsUpdate = true;
  if (laine.instanceColor) laine.instanceColor.needsUpdate = true;

  // ——— pans du toit ———
  const panMat = matPan();
  panMat.color.set('#5f6367').lerp(cT.set('#c9a26b'), seg(e.pente, 0.1, 0.6));
  const matsPan = [panMat, matBoisSombre()];
  const mPan = (cote: 1 | -1) => {
    const P = cadrePan(cote, ep);
    return matricePan(new THREE.Matrix4(), cote, ep, 0, 0, 0, 0, [1, 1, P.L / C.toit.long]);
  };

  // ——— toit plat qui tombe ———
  const pt = pose(e.poseToit, 0.45);
  const yToit = pt.h * 2.2;

  // ——— fenêtres, porte, volets, paillasson ———
  const pm = pose(seg(e.murs, 0.66, 1), 0.45);
  const verre = matVerre();
  verre.emissiveIntensity = 1.8 * e.lumiereFenetres;
  const ppo = pose(e.porte, 0.45);
  const ppa = pose(e.paillasson, 0.4);

  // ——— gouttière ———
  const g1 = pose(seg(e.gouttiere, 0, 0.4), 0.5);
  const g2 = sortie(seg(e.gouttiere, 0.28, 0.6));
  const g3 = sortie(seg(e.gouttiere, 0.5, 0.88));
  const g4 = pose(seg(e.gouttiere, 0.8, 1), 0.4);

  // fissure
  const fv = e.fissure * (1 - seg(e.fondations, 0.6, 0.92));

  // neige sur les murs (pas de toit)
  const capN = sansToit && e.neige > 0 && e.murs > 0.95 ? e.neige : 0;

  return (
    <group>
      {/* murs, assise par assise */}
      {g.assises.map((a, k) => {
        const p = poseAssise(e.murs, k);
        if (!p.vis) return null;
        const dy = p.h * 0.9 + a.y0 * (1 - p.sq);
        return (
          <group key={k} position={[0, dy, 0]} scale={[1, p.sq, 1]}>
            <mesh geometry={a.main} material={mursMat} castShadow receiveShadow />
          </group>
        );
      })}
      {/* menuiseries */}
      {pm.vis ? (
        <group position={[0, pm.h * 0.5, 0]}>
          <mesh geometry={g.cadres} material={matCadre()} castShadow receiveShadow />
          <mesh geometry={g.vitres} material={verre} />
          <mesh geometry={g.appuis} material={matBeton()} castShadow receiveShadow />
        </group>
      ) : null}
      {/* bande étanche : quatre bandes qui glissent depuis l'avant-droit */}
      {e.bande > 0 ? <Bande b={e.bande} /> : null}
      {/* intérieur : sols, cloison, plafond (avec le toit) */}
      {!sansToit ? (
        <>
          <mesh geometry={g.sols.salon} material={matParquet()} receiveShadow />
          <mesh geometry={g.sols.sdb} material={matCarrelage()} receiveShadow />
          <mesh geometry={g.cloison} material={matPlatre()} castShadow receiveShadow />
          <mesh geometry={g.portInt} material={matBois()} castShadow receiveShadow />
          <group position={[0, e.toit === 'plat' ? yToit : 0, 0]}>
            <mesh geometry={g.plMain} material={[matBeton(), matBois(), matPlatre()]} castShadow receiveShadow />
          </group>
        </>
      ) : null}
      {e.toit === 'plat' && pt.vis ? (
        <group position={[0, yToit + C.toitPlat.bas * (1 - pt.sq), 0]} scale={[1, pt.sq, 1]}>
          <mesh geometry={g.tpMain} material={matMembrane()} castShadow receiveShadow />
        </group>
      ) : null}
      {e.toit === 'pente' ? (
        <>
          <mesh geometry={g.pans.av.main} material={matsPan} matrixAutoUpdate={false} matrix={mPan(1)} castShadow receiveShadow />
          <mesh geometry={g.pans.ar.main} material={matsPan} matrixAutoUpdate={false} matrix={mPan(-1)} castShadow receiveShadow />
          {ep > 0.02 ? (
            <group position={[0, 3.0 * (1 - ep), 0]} scale={[1, Math.max(0.001, ep), 1]}>
              <mesh geometry={g.triG} material={matBrique()} castShadow receiveShadow />
            </group>
          ) : null}
        </>
      ) : null}
      <primitive object={tuiles} castShadow receiveShadow />
      <primitive object={neigeT} castShadow receiveShadow />
      <primitive object={laine} castShadow receiveShadow />
      {capN > 0 ? <mesh geometry={g.capsNeige} material={matNeige()} position={[0, 2.8, 0]} scale={[1, 0.1 * capN, 1]} castShadow receiveShadow /> : null}

      {/* LE PIGNON DROIT et tout ce qui est au-delà de x = 3,7 : part quand la maison s'ouvre */}
      {pig.vis ? (
        <group position={[PIVOT[0] + pig.pos[0], PIVOT[1] + pig.pos[1], PIVOT[2]]} rotation={[0, 0, pig.rz]}>
          <group position={[-PIVOT[0], -PIVOT[1], -PIVOT[2]]}>
            {g.assises.map((a, k) => {
              const p = poseAssise(e.murs, k);
              if (!p.vis) return null;
              const dy = p.h * 0.9 + a.y0 * (1 - p.sq);
              return (
                <group key={k} position={[0, dy, 0]} scale={[1, p.sq, 1]}>
                  <mesh geometry={a.fin} material={mursMat} castShadow receiveShadow />
                </group>
              );
            })}
            {fv > 0.001 ? <Fissure v={fv} /> : null}
            {!sansToit ? (
              <group position={[0, e.toit === 'plat' ? yToit : 0, 0]}>
                <mesh geometry={g.plFin} material={[matBeton(), matBois(), matPlatre()]} castShadow receiveShadow />
              </group>
            ) : null}
            {e.toit === 'plat' && pt.vis ? (
              <group position={[0, yToit + C.toitPlat.bas * (1 - pt.sq), 0]} scale={[1, pt.sq, 1]}>
                <mesh geometry={g.tpFin} material={matMembrane()} castShadow receiveShadow />
              </group>
            ) : null}
            {e.toit === 'pente' ? (
              <>
                <mesh geometry={g.pans.av.fin} material={matsPan} matrixAutoUpdate={false} matrix={mPan(1)} castShadow receiveShadow />
                <mesh geometry={g.pans.ar.fin} material={matsPan} matrixAutoUpdate={false} matrix={mPan(-1)} castShadow receiveShadow />
                {ep > 0.02 ? (
                  <group position={[0, 3.0 * (1 - ep), 0]} scale={[1, Math.max(0.001, ep), 1]}>
                    <mesh geometry={g.triD} material={matBrique()} castShadow receiveShadow />
                  </group>
                ) : null}
              </>
            ) : null}
          </group>
        </group>
      ) : null}

      {/* gouttière, descente, tuyau enterré, sortie et rigole */}
      {g1.vis ? <mesh geometry={g.gout} material={matZinc()} position={[0, g1.h * 1.2, 0]} castShadow receiveShadow /> : null}
      {g2 > 0 ? <mesh geometry={g.descente} material={matZinc()} position={[0, (C.gouttiere.y - 0.06) * (1 - g2), 0]} scale={[1, Math.max(0.001, g2), 1]} castShadow /> : null}
      {g3 > 0 ? <mesh geometry={g.tuyau} material={matPvc()} position={[0, 0, C.tuyau.z0 * (1 - g3)]} scale={[1, 1, Math.max(0.001, g3)]} /> : null}
      {g4.vis ? (
        <group position={[0, g4.h * 0.5, 0]} scale={[1, g4.sq, 1]}>
          <mesh geometry={g.sortieT} material={[matPierre()]} receiveShadow castShadow />
        </group>
      ) : null}

      {/* porte, volets, paillasson */}
      {ppo.vis ? (
        <group position={[0, ppo.h * 1.4 + 0.2 * (1 - ppo.sq), 0]} scale={[1, ppo.sq, 1]}>
          <mesh geometry={g.porte} material={matPorte()} castShadow receiveShadow />
          <mesh geometry={g.poignee} material={matZinc()} />
        </group>
      ) : null}
      {VOLETS.map((v, i) => {
        const q = seg(e.volets, i * 0.17, i * 0.17 + 0.48);
        if (q <= 0) return null;
        const ang = 100 * DEG * Math.abs(1 - ressort(q));
        const s = Math.min(1, q / 0.12);
        return (
          <group key={i} position={[v.x, 0, 3.03]} rotation={[0, v.sens < 0 ? ang : -ang, 0]} scale={[s, s, s]}>
            <mesh geometry={g.volet} material={matVolet()} position={[v.sens * 0.3, 0, 0]} castShadow receiveShadow />
          </group>
        );
      })}
      {ppa.vis ? (
        <group position={[C.paillasson.x, ppa.h * 0.8 + 0.004, C.paillasson.z]} rotation={[0.5 * (1 - seg(e.paillasson, 0, 0.4)), 0, 0.15 * (1 - seg(e.paillasson, 0, 0.4))]} scale={[1, ppa.sq, 1]}>
          <mesh geometry={g.paillasson} material={matPaillasson()} castShadow receiveShadow />
        </group>
      ) : null}

      {/* lumière intérieure (toujours montées : pas de recompilation) */}
      <pointLight position={[2.0, 2.45, 1.4]} color="#ffcf9a" intensity={e.lumInt * 2.5} distance={6.5} decay={1.5} />
      <pointLight position={[2.0, 2.45, -1.4]} color="#ffe2c0" intensity={e.lumInt * 2} distance={6} decay={1.5} />
      <pointLight position={[1.2, 4.0, 0]} color="#ffd8a8" intensity={e.lumInt * (sansToit ? 0 : 1)} distance={5} decay={1.6} />
    </group>
  );
};

const Bande: React.FC<{ b: number }> = ({ b }) => {
  const q = sortie(seg(b, 0, 0.8));
  const y0 = C.bande.y, y1 = y0 + C.bande.ep;
  const pieces: { a: V3; b: V3 }[] = [
    { a: [lerp(4.02, -4.02, q), y0, 2.68], b: [4.02, y1, 3.02] },
    { a: [lerp(4.02, -4.02, q), y0, -3.02], b: [4.02, y1, -2.68] },
    { a: [3.68, y0, lerp(2.68, -2.68, q)], b: [4.02, y1, 2.68] },
    { a: [-4.02, y0, lerp(2.68, -2.68, q)], b: [-3.68, y1, 2.68] },
  ];
  return (
    <group>
      {pieces.map((p, i) => (
        <mesh key={i} material={matBande()} position={[(p.a[0] + p.b[0]) / 2, (p.a[1] + p.b[1]) / 2, (p.a[2] + p.b[2]) / 2]} scale={[Math.max(0.001, p.b[0] - p.a[0]), p.b[1] - p.a[1], Math.max(0.001, p.b[2] - p.a[2])]} geometry={unite} castShadow />
      ))}
    </group>
  );
};

const Fissure: React.FC<{ v: number }> = ({ v }) => {
  const n = FISSURE.length - 1;
  const larg = 0.035 + 0.035 * v;
  return (
    <group>
      {FISSURE.slice(0, n).map(([z0, y0], k) => {
        const [z1, y1] = FISSURE[k + 1];
        const part = clamp01(v * n - k);
        if (part <= 0) return null;
        const dz = z1 - z0, dy = y1 - y0, len = Math.hypot(dz, dy) * part + larg;
        const ang = Math.atan2(-dy, dz);
        return (
          <mesh key={k} geometry={unite} material={matFissure()} position={[4.008, y0 + (dy * part) / 2, z0 + (dz * part) / 2]} rotation={[ang, 0, 0]} scale={[0.02, larg, len]} />
        );
      })}
    </group>
  );
};

/** Évènements de poussière (pose des pièces), en coordonnées du monde. */
export function poussieresMaison(e: EtatMaison, ajoute: (b: Bouffee) => void) {
  for (let k = 0; k < C.murs.assises; k++) {
    const p = poseAssise(e.murs, k);
    if (p.v < 0 || p.v >= 1) continue;
    const y = C.murs.bas + k * C.murs.assise - 0.2 * (1 - sortie(seg(e.fondations, 0.62, 1)));
    const pts: [number, number][] = k === 0 ? [[-4, 3], [0, 3.05], [4, 3], [4, 0], [4, -3], [-4, -3], [-4, 0], [2, 3.05], [-2, 3.05]] : [[-2.5, 3.05], [2.5, 3.05], [4.05, 1.5], [4.05, -1.5]];
    pts.forEach(([x, z], i) => ajoute({ p: [x, y, z], v: p.v, n: k === 0 ? 7 : 3, r: k === 0 ? 0.7 : 0.4, c: k === 0 ? '#bfae94' : '#c49a80', s: k === 0 ? 0.09 : 0.05, graine: k * 20 + i }));
  }
  const pt = pose(e.poseToit, 0.45);
  if (e.toit === 'plat' && pt.v >= 0 && pt.v < 1)
    ([[-4.2, 3.2], [4.2, 3.2], [-4.2, -3.2], [4.2, -3.2], [0, 3.2], [0, -3.2]] as [number, number][]).forEach(([x, z], i) =>
      ajoute({ p: [x, 3.0, z], v: pt.v, n: 6, r: 0.8, c: '#b8b6b0', s: 0.08, graine: 300 + i }),
    );
  if (e.toit === 'pente') {
    const v = seg(e.pente, 0.32, 0.8);
    if (v > 0 && v < 1) [-3, 0, 3].forEach((x, i) => ajoute({ p: [x, C.toit.yFaite, 0], v, n: 5, r: 0.6, c: '#d8c8a8', s: 0.06, graine: 320 + i }));
  }
  const g1 = pose(seg(e.gouttiere, 0, 0.4), 0.5);
  if (g1.v >= 0 && g1.v < 1) [-4, 0, 3.6].forEach((x, i) => ajoute({ p: [x, C.gouttiere.y, C.gouttiere.z], v: g1.v, n: 3, r: 0.3, c: '#d5d8da', s: 0.04, graine: 340 + i }));
  const ppo = pose(e.porte, 0.45);
  if (ppo.v >= 0 && ppo.v < 1) ajoute({ p: [0, 0.2, 3.0], v: ppo.v, n: 8, r: 0.6, c: '#c7b79d', s: 0.06, graine: 360 });
  const ppa = pose(e.paillasson, 0.4);
  if (ppa.v >= 0 && ppa.v < 1) ajoute({ p: [0, 0.03, C.paillasson.z], v: ppa.v, n: 10, r: 0.7, c: '#bfa77e', s: 0.06, graine: 370 });
  VOLETS.forEach((vo, i) => {
    const q = seg(e.volets, i * 0.17, i * 0.17 + 0.48);
    const v = seg(q, 0.3, 0.9);
    if (v > 0 && v < 1) ajoute({ p: [vo.x + vo.sens * 0.6, 1.0, 3.1], v, n: 3, r: 0.3, c: '#c9c0ae', s: 0.035, graine: 380 + i });
  });
  if (e.isolant > 0 && e.isolant < 1) {
    const v = (e.isolant * 5) % 1;
    ajoute({ p: [lerp(-3, 3, (Math.floor(e.isolant * 5) % 5) / 4), 3.25, 0.3], v, n: 6, r: 0.6, c: '#f5d36a', s: 0.05, graine: 400 + Math.floor(e.isolant * 5) });
  }
}

export { ton };
