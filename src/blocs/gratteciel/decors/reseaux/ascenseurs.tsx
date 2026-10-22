import React from 'react';
import * as THREE from 'three';
import type { V3 } from '../../../kit/camera';
import { Humain } from '../../../persos/Humain';
import { MARCHE_VITESSE } from '../../../persos/humain/ouvrier';
import { EtatDeformation, SuitTour } from '../deformation';
import { ASC, yDalle } from './cotes';
import { clamp01, lin, lisse, pave, Piece, Pieces, rebond } from './pieces';

// Ascenseurs du gratte-ciel (S11) : état « unique » (une gaine de 392 m, un câble qui s'étire, s'amincit et lâche une
// fibre) puis « relais » (la moitié haute glisse à côté, palier de correspondance de l'étage 50, un employé change de
// cabine, flèches lumineuses). Tout est modélisé au repos et suit la tour (Pieces, SuitTour).

const BETON = '#aca79d';
const FOND = '#87827a';
const RAIL = '#4a4f55';
const CABLE = '#3a3f45';
const Z = -8; // axe des cabines et des câbles

const ease = (t: number) => {
  const u = clamp01(t);
  return u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2;
};
const mixHex = (a: string, b: string, t: number) => '#' + new THREE.Color(a).lerp(new THREE.Color(b), clamp01(t)).getHexString();

function murs(o: Piece[], x0: number, x1: number, y0: number, y1: number) {
  if (y1 - y0 < 0.01) return;
  o.push(pave(x0, x1, y0, y1, -10, -9.8, FOND));
  o.push(pave(x0, x0 + 0.2, y0, y1, -9.8, -6, BETON));
  o.push(pave(x1 - 0.2, x1, y0, y1, -9.8, -6, BETON));
  o.push(pave(x0 + 0.28, x0 + 0.42, y0, y1, Z - 0.1, Z + 0.1, RAIL));
  o.push(pave(x1 - 0.42, x1 - 0.28, y0, y1, Z - 0.1, Z + 0.1, RAIL));
}

function cabine(o: Piece[], cx: number, cy: number, ouv: number) {
  const a = cy + 1.5;
  const P = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, c: string, k?: Piece['k']) => o.push(pave(x0, x1, cy + y0, cy + y1, z0, z1, c, k, a));
  P(cx - 1.4, cx + 1.4, 0, 0.15, -9.6, -6.4, '#6b5a48');
  P(cx - 1.4, cx + 1.4, 2.85, 3.0, -9.6, -6.4, '#8a6d3f');
  P(cx - 1.4, cx + 1.4, 0.15, 2.85, -9.6, -9.45, '#c79a52');
  P(cx - 1.4, cx - 1.25, 0.15, 2.85, -9.45, -6.4, '#b5854a');
  P(cx + 1.25, cx + 1.4, 0.15, 2.85, -9.45, -6.4, '#b5854a');
  P(cx - 0.5, cx + 0.5, 2.77, 2.83, Z - 0.3, Z + 0.3, '#ffe2a6', 'lum');
  const d = 1.15 * clamp01(ouv);
  P(cx - 1.25 - d, cx - d, 0.15, 2.85, -6.38, -6.32, '#9aa1a8');
  P(cx + d, cx + 1.25 + d, 0.15, 2.85, -6.38, -6.32, '#9aa1a8');
  P(cx - 1.2 - d, cx - 0.05 - d, 1.9, 2.5, -6.32, -6.29, '#6d8aa0');
  P(cx + 0.05 + d, cx + 1.2 + d, 1.9, 2.5, -6.32, -6.29, '#6d8aa0');
  P(cx - 0.15, cx + 0.15, 3.0, 3.2, Z - 0.15, Z + 0.15, CABLE);
}

/** Treuil posé sur une dalle (y0), câble qui descend en x = cx. `m` = échelle d'apparition. */
function treuil(o: Piece[], cx: number, y0: number, m: number, tour: number) {
  if (m < 0.01) return;
  const a = y0 + 1;
  const Q = (dx0: number, dx1: number, dy0: number, dy1: number, z0: number, z1: number, c: string) =>
    o.push(pave(cx + dx0 * m, cx + dx1 * m, y0 + dy0 * m, y0 + dy1 * m, Z + z0 * m, Z + z1 * m, c, undefined, a));
  Q(-1.8, 1.8, 0.02, 0.2, -1.8, 1.8, '#5b6066');
  Q(-1.7, -0.3, 0.2, 1.3, -1.3, 1.1, '#4a535c');
  Q(0.1, 1.1, 0.2, 0.9, -1.2, -0.9, '#5b6066');
  Q(0.1, 1.1, 0.2, 0.9, 0.9, 1.2, '#5b6066');
  Q(0, 1.2, 0.9, 2.1, -0.9, 0.9, '#7a4b2b');
  for (let j = 0; j < 2; j++) {
    o.push({ p: [cx + 0.6 * m, y0 + 1.5 * m, Z + 0.95 * m], s: [1.1 * m, 0.12 * m, j ? 0.04 * m : 0.06 * m], c: '#d8a23a', r: [0, 0, tour + (j * Math.PI) / 2], a });
  }
}

type Fil = { cx: number; y0: number; y1: number; w: number; e?: number; f: number };
/** Câble vertical de y0 (bas) à y1 (haut), torons clairs espacés ; avec `e` : s'étire, s'amincit, une fibre lâche. */
function cable(o: Piece[], { cx, y0, y1, w, e = 0, f }: Fil) {
  if (y1 - y0 < 0.02) return;
  const es = lisse(0.78, 0.84, e);
  const yR = 386;
  const c = mixHex(CABLE, '#5d4038', lisse(0.35, 0.8, e));
  const ww = w * (1 - 0.6 * lisse(0, 0.7, e));
  const casse = es > 0 && yR > y0 + 0.5 && yR < y1 - 0.5;
  if (casse) {
    o.push(pave(cx - ww / 2, cx + ww / 2, y0, yR - 0.25, Z - ww / 2, Z + ww / 2, c));
    o.push(pave(cx - ww * 0.3, cx + ww * 0.2, yR - 0.25, yR + 0.25, Z - ww * 0.3, Z + ww * 0.3, c));
    o.push(pave(cx - ww / 2, cx + ww / 2, yR + 0.25, y1, Z - ww / 2, Z + ww / 2, c));
  } else o.push(pave(cx - ww / 2, cx + ww / 2, y0, y1, Z - ww / 2, Z + ww / 2, c));
  const pas = 0.9 * (1 + 1.8 * lisse(0, 0.75, e));
  for (let y = y1 - 0.4; y > y0 + 0.1; y -= pas) {
    if (casse && Math.abs(y - yR) < 0.35) continue;
    o.push({ p: [cx, y, Z], s: [ww + 0.03, 0.1, ww + 0.03], c: '#7d858d', r: [0, 0, 0.35] });
  }
  if (casse) {
    // la fibre : deux brins qui s'enroulent vers l'extérieur et vibrent
    const vib = 1 + 0.25 * Math.sin(f * 0.9) * (1 - lisse(0.86, 1, e));
    const tmax = es * 2.3 * vib;
    const rho = 0.35;
    const xc = cx + ww / 2 + rho;
    for (let side = -1; side <= 1; side += 2) {
      for (let i = 0; i < 9; i++) {
        const t = (i / 8) * tmax;
        o.push(pave(xc - rho * Math.cos(t) - 0.025, xc - rho * Math.cos(t) + 0.025, yR + side * (0.05 + rho * Math.sin(t)) - 0.025, yR + side * (0.05 + rho * Math.sin(t)) + 0.025, Z + ww / 2 + 0.015, Z + ww / 2 + 0.065, '#bcc3c9', undefined, yR));
      }
    }
    const tt = lin(0.78, 0.88, e);
    if (tt > 0 && tt < 1) {
      for (let j = 0; j < 8; j++) {
        const ph = (j / 8) * Math.PI * 2 + 0.3;
        const s = 0.1 * (1 - tt) + 0.02;
        const px = cx + ww / 2 + Math.cos(ph) * tt * 0.9;
        const py = yR + Math.sin(ph) * tt * 0.9;
        o.push(pave(px - s, px + s, py - s, py + s, Z + ww / 2 + 0.1, Z + ww / 2 + 0.1 + 2 * s, '#ffcf4a', 'lum', yR));
      }
    }
  }
}

/** Positions des cabines (y du plancher, au repos) et du personnage, pour placer étiquettes et caméras. */
export function etatAscenseurs(etat: 'unique' | 'relais', cabine: number, relais: number, cableEtire = 0) {
  const c = clamp01(cabine);
  const r = etat === 'relais' ? clamp01(relais) : 0;
  const yP = ASC.yPalier + 0.02;
  if (etat === 'unique') {
    const base = 0.42 + c * (yDalle(97) + 0.02 - 0.42);
    const es = lisse(0.78, 0.84, cableEtire);
    const sag = base > 2 ? 3 * lisse(0, 0.75, cableEtire) + 1.2 * es * (1 + 0.4 * Math.sin((cableEtire - 0.78) * 80) * (1 - lisse(0.84, 1, cableEtire))) : 0;
    return { r, yA: Math.max(0.42, base - sag), yB: null as number | null };
  }
  const yA = c < 0.38 ? 0.42 + (yP - 0.42) * ease(c / 0.38) : yP;
  let yB: number | null = null;
  if (r >= 0.45) {
    const d = ease(lin(0.5, 0.8, r));
    yB = yDalle(97) + 0.02 - (yDalle(97) - ASC.yPalier) * d + 0.35 * Math.sin(Math.PI * lin(0.8, 0.9, r));
    if (c > 0.62) yB = yP + (yDalle(97) - ASC.yPalier) * ease(lin(0.62, 1, c));
  }
  return { r, yA, yB };
}

export const Ascenseurs: React.FC<{
  /** image globale */
  f: number;
  deformation: EtatDeformation;
  etat: 'unique' | 'relais';
  /** 0…1 (état unique) : le câble s'étire (la cabine descend un peu), s'amincit et rougit ; vers 0,8 une fibre lâche (étincelles, brins qui s'enroulent) */
  cableEtire?: number;
  /** 0…1 : unique = montée de la cabine du rez-de-chaussée au 97e ; relais = cabine basse jusqu'au palier (0 → 0,38), portes, l'employé change de cabine (0,43 → 0,57), cabine haute jusqu'au 97e (0,62 → 1) */
  cabine?: number;
  /** 0…1 (état relais) : le long câble remonte, la moitié haute de la gaine glisse à gauche (clac), treuil du bas, palier qui se pose, cabine haute qui descend au 50e, flèches allumées */
  relais?: number;
}> = ({ f, deformation, etat, cableEtire = 0, cabine: cab = 0, relais = 1 }) => {
  const o: Piece[] = [];
  const c = clamp01(cab);
  const e = etat === 'unique' ? clamp01(cableEtire) : 0;
  const { r, yA, yB } = etatAscenseurs(etat, c, relais, e);
  const yP = ASC.yPalier;
  const dx = r <= 0.15 ? 0 : ASC.decalageHaute * rebond(lin(0.15, 0.45, r));
  // gaines : basse (jusqu'au plafond du 50e), haute (au-dessus) qui glisse, tronçon haut du 50e qui se pose
  const yCoupe = 4 * (ASC.palier + 1);
  murs(o, ASC.x0, ASC.x1, 0, yCoupe);
  murs(o, ASC.x0 + dx, ASC.x1 + dx, yCoupe, ASC.haut);
  const pop50 = rebond(lin(0.45, 0.55, r));
  if (r > 0.45) murs(o, ASC.x0 + ASC.decalageHaute, ASC.x1 + ASC.decalageHaute, yP, yP + (yCoupe - yP) * Math.min(1, pop50));
  // treuil du haut, long câble
  const cxA = (ASC.x0 + ASC.x1) / 2;
  const cxT = cxA + dx;
  const yTreuil = yDalle(98);
  treuil(o, cxT, yTreuil, 1, (yB ?? yA) * 0.6);
  const yHautCable = yTreuil + 1.5;
  if (etat === 'unique') {
    cable(o, { cx: cxA, y0: yA + 3.2, y1: yHautCable, w: 0.34, e, f });
  } else {
    const bas = yB !== null ? yB + 3.2 : yA + 3.2 + (yHautCable - 1 - (yA + 3.2)) * lisse(0, 0.15, r);
    cable(o, { cx: cxT, y0: bas, y1: yHautCable, w: 0.3, f });
    // treuil du bas (sur la dalle du 51e) et son câble
    const yT2 = yDalle(ASC.palier + 1);
    treuil(o, cxA, yT2, rebond(lin(0.05, 0.2, r)), yA * 0.6);
    const g = lisse(0.12, 0.25, r);
    if (g > 0) cable(o, { cx: cxA, y0: yT2 + 1.5 - (yT2 + 1.5 - (yA + 3.2)) * g, y1: yT2 + 1.5, w: 0.3, f });
  }
  // cabines
  const ouvA = etat === 'relais' ? lisse(0.38, 0.43, c) - lisse(0.52, 0.57, c) : 0;
  const ouvB = lisse(0.4, 0.45, c) - lisse(0.57, 0.62, c);
  cabine(o, cxA, yA, ouvA);
  const cxB = cxA + ASC.decalageHaute;
  if (yB !== null) cabine(o, cxB, yB, ouvB);
  // palier de correspondance : carrelage qui se pose en vague, banc, plante, linteaux à flèches, chevrons au sol
  const lobby = lin(0.3, 0.62, r);
  if (lobby > 0) {
    const zs = [-5.9, -4.9, -3.9, -2.9, -1.9, -0.9, -0.05];
    for (let i = 0; i < 14; i++) {
      const q = rebond(lin(i / 14 * 0.6, i / 14 * 0.6 + 0.4, lobby));
      if (q <= 0.001) continue;
      for (let j = 0; j < 6; j++) {
        const y0 = yP + 0.02 + (1 - q) * 1.2;
        o.push(pave(4 + i, 5 + i, y0, y0 + 0.04, zs[j], zs[j + 1], (i + j) % 2 ? '#b9ac97' : '#968b7b', undefined, yP + 1));
      }
    }
    const m = rebond(lin(0.75, 1, lobby));
    if (m > 0.01) {
      const yb = yP + 0.08;
      const B = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, col: string) => o.push(pave(x0, x1, yb + (y0 - 0.0) * m, yb + y1 * m, z0, z1, col, undefined, yP + 1));
      B(15, 17, 0.4, 0.5, -3.3, -2.7, '#7a5a3c');
      B(15.1, 15.25, 0, 0.4, -3.2, -2.8, '#3a3f45');
      B(16.75, 16.9, 0, 0.4, -3.2, -2.8, '#3a3f45');
      B(16.9, 17.5, 0, 0.5, -5.5, -4.9, '#a65a3a');
      B(16.95, 17.45, 0.5, 1.1, -5.45, -4.95, '#4c8a3c');
      B(17.05, 17.35, 1.1, 1.45, -5.35, -5.05, '#5fa04a');
    }
  }
  const fl = lisse(0.62, 0.7, r);
  if (etat === 'relais' && r > 0.3) {
    for (const [x0, x1, cligne] of [[ASC.x0, ASC.x1, false], [ASC.x0 + ASC.decalageHaute, ASC.x1 + ASC.decalageHaute, true]] as [number, number, boolean][]) {
      const a = yP + 3.7;
      o.push(pave(x0 + 0.2, x1 - 0.2, yP + 2.95, yP + 3.45, -5.98, -5.82, '#3a3f45', undefined, a));
      const on = fl > 0.5 && !(cligne && c > 0.38 && c < 0.62 && f % 10 >= 5);
      const col = on ? '#4dff8a' : '#24402c';
      const k: Piece['k'] = on ? 'lum' : undefined;
      const xc = (x0 + x1) / 2;
      o.push(pave(xc - 0.04, xc + 0.04, yP + 3.04, yP + 3.32, -5.8, -5.77, col, k, a));
      o.push({ p: [xc - 0.075, yP + 3.28, -5.77], s: [0.22, 0.07, 0.04], c: col, k, r: [0, 0, Math.PI / 4], a });
      o.push({ p: [xc + 0.075, yP + 3.28, -5.77], s: [0.22, 0.07, 0.04], c: col, k, r: [0, 0, -Math.PI / 4], a });
    }
    for (let j = 0; j < 3; j++) {
      const xt = 11 - j * 1.1;
      const on = fl > 0.5 && Math.floor(f / 5) % 4 === j;
      const col = on ? '#4dff8a' : '#6f6a5f';
      const k: Piece['k'] = on ? 'lum' : undefined;
      const s = 0.24;
      o.push({ p: [xt + s, yP + 0.08, -4.6 - s], s: [0.7, 0.02, 0.14], c: col, k, r: [0, Math.PI / 4, 0], a: yP + 1 });
      o.push({ p: [xt + s, yP + 0.0825, -4.6 + s], s: [0.7, 0.025, 0.14], c: col, k, r: [0, -Math.PI / 4, 0], a: yP + 1 });
    }
  }
  // l'employé (état relais) : dans la cabine basse, traverse le palier, entre dans la cabine haute et se retourne
  let perso: React.ReactNode = null;
  if (etat === 'relais' && r > 0.6) {
    const L1 = 3.4;
    const L2 = 4;
    const L = 2 * L1 + L2;
    const s = L * lin(0.43, 0.57, c);
    let at: V3;
    let yaw = 0;
    let action: 'idle' | 'marche' = 'idle';
    let fh = f;
    if (c < 0.43) at = [cxA, yA + 0.15, Z];
    else if (c < 0.57) {
      action = 'marche';
      fh = s / MARCHE_VITESSE;
      const yaws = [0, -90, -180];
      const coins = [L1, L1 + L2];
      yaw = yaws[0] + (yaws[1] - yaws[0]) * lisse(coins[0] - 0.4, coins[0] + 0.4, s) + (yaws[2] - yaws[1]) * lisse(coins[1] - 0.4, coins[1] + 0.4, s);
      let px: number;
      let pz: number;
      if (s < L1) [px, pz] = [cxA, Z + s];
      else if (s < L1 + L2) [px, pz] = [cxA - (s - L1), Z + L1];
      else [px, pz] = [cxB, Z + L1 - (s - L1 - L2)];
      const rad = (yaw * Math.PI) / 180;
      at = [px - s * Math.sin(rad), yP + 0.08, pz - s * Math.cos(rad)];
    } else {
      at = [cxB, (yB ?? yP) + 0.15, Z];
      yaw = -180 + 180 * lisse(0.57, 0.61, c);
    }
    perso = (
      <SuitTour y={at[1] + 1} etat={deformation}>
        <Humain f={fh} action={action} tenue="acheteur" at={at} yaw={yaw} graine="employeGC" />
      </SuitTour>
    );
  }
  return (
    <group>
      <Pieces pieces={o} etat={deformation} />
      {perso}
    </group>
  );
};
