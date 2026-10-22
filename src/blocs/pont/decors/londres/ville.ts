import * as THREE from 'three';
import { hash2 } from '../../../kit/noise';
import { Cube, geometrieCubes } from '../../../parachute/decors/nature/outils';
import { geometriesPaves, Matiere, Pave } from './paves';

// LA VILLE : tout ce qui ne bouge pas à Londres. Le fleuve coule le long de Z (largeur 40, de x = −20 à +20), le
// pont le franchit le long de X. De chaque côté : un QUAI bas (y = 1,5, 14 de profondeur), puis la VILLE HAUTE
// (y = 6, le niveau de la chaussée du pont) derrière un mur de soutènement. « d » = distance à l'eau.
// Rive est = x > 0 (s = +1), rive ouest = x < 0 (s = −1).
// ATTENTION : ce fichier est écrit en coordonnées INTERNES, z interne = −z du monde (<Londres> pose le tout dans un
// groupe retourné). Les monuments sont du côté z interne négatif, donc au SUD du monde : c'est le fond des plans.

export const RIVE = 20;
export const Y_QUAI = 1.5;
export const Y_VILLE = 6;
export const L_QUAI = 14;
export const Z_MAX = 220;
/** demi-largeur de la culée (le massif qui porte la route entre le pont et la ville haute) */
export const DEMI_CULEE = 2.8;

/** zone de quai DÉGAGÉE pour les piles de blocs de S05 (rive ouest, côté sud) : 12 × 8 utiles */
export const ZONE_PILES = { x0: -33, x1: -21, z0: 6, z1: 14 };
export const CABINES: [number, number, number][] = [[-33.35, Y_QUAI, 16.2], [35.3, Y_VILLE, 4.9], [-35.3, Y_VILLE, -4.9], [22.2, Y_QUAI, -7.5], [38.2, Y_VILLE, -12]];
export const GRUES: { s: 1 | -1; z: number }[] = [{ s: -1, z: -13 }, { s: 1, z: -15 }, { s: 1, z: 17 }, { s: 1, z: -84 }, { s: -1, z: 58 }, { s: -1, z: -60 }];
/** cheminées d'usine (sommets) : d'où part la fumée */
export const CHEMINEES: [number, number, number][] = [];

const X = (s: number, d: number) => s * (RIVE + d);
const h = (a: number, b: number) => hash2(a * 13.7 + 3.1, b * 7.3 + 1.7, 900);
const pick = <T,>(l: T[], r: number): T => l[Math.min(l.length - 1, Math.floor(r * l.length))];

function construire() {
  const P: Pave[] = [];
  const L: Cube[] = [];
  const bx = (xa: number, xb: number, y0: number, y1: number, za: number, zb: number, m: Matiere, t?: string, haut?: Matiere, tHaut?: string, dessous?: boolean) => {
    P.push({ b: [Math.min(xa, xb), Math.max(xa, xb), y0, y1, Math.min(za, zb), Math.max(za, zb)], m, t, haut, tHaut, dessous });
  };
  const uni = (xa: number, xb: number, y0: number, y1: number, za: number, zb: number, t: string, dessous?: boolean) => bx(xa, xb, y0, y1, za, zb, 'uni', t, undefined, undefined, dessous);
  const lum = (x: number, y: number, z: number, s: [number, number, number], col = '#ffd27a') => L.push({ c: [x, y, z], s, col });

  // ——— disque plein (tambour, dôme) : rangées de pavés d'une unité ———
  const disque = (cx: number, cz: number, r: number, y0: number, y1: number, m: Matiere, t?: string) => {
    for (let iz = -Math.ceil(r); iz < Math.ceil(r); iz++) {
      const q = r * r - (iz + 0.5) ** 2;
      if (q <= 0) continue;
      const demi = Math.max(0.5, Math.round(Math.sqrt(q)));
      bx(cx - demi, cx + demi, y0, y1, cz + iz, cz + iz + 1, m, t);
    }
  };
  /** pyramide à degrés (flèche, toit en pavillon) */
  const fleche = (cx: number, cz: number, demi: number, y0: number, pas: number, retrait: number, m: Matiere, t?: string) => {
    let y = y0;
    for (let d = demi; d > 0.12; d -= retrait) {
      bx(cx - d, cx + d, y, y + pas, cz - d, cz + d, m, t);
      y += pas;
    }
    return y;
  };

  // ——— réverbère (lanterne allumée : un point chaud dans la brume) ———
  const reverbere = (x: number, y: number, z: number, haut = 3) => {
    uni(x - 0.14, x + 0.14, y, y + 0.35, z - 0.14, z + 0.14, '#242b2a');
    uni(x - 0.07, x + 0.07, y + 0.35, y + haut, z - 0.07, z + 0.07, '#2c3533');
    uni(x - 0.24, x + 0.24, y + haut, y + haut + 0.06, z - 0.24, z + 0.24, '#242b2a');
    uni(x - 0.22, x + 0.22, y + haut + 0.42, y + haut + 0.52, z - 0.22, z + 0.22, '#242b2a');
    uni(x - 0.07, x + 0.07, y + haut + 0.52, y + haut + 0.66, z - 0.07, z + 0.07, '#242b2a');
    lum(x, y + haut + 0.24, z, [0.3, 0.36, 0.3], '#ffdc96');
  };

  // ——— cabine téléphonique rouge ———
  const cabine = (x: number, y: number, z: number) => {
    const R = '#c9281f', V = '#33424e';
    uni(x - 0.45, x + 0.45, y, y + 2.3, z - 0.45, z + 0.45, R);
    uni(x - 0.49, x + 0.49, y + 2.3, y + 2.42, z - 0.49, z + 0.49, '#a81f18');
    uni(x - 0.3, x + 0.3, y + 2.42, y + 2.52, z - 0.3, z + 0.3, '#a81f18');
    // vitrages (un panneau par face, barres rouges) et bandeau crème
    uni(x - 0.32, x + 0.32, y + 0.5, y + 1.88, z - 0.465, z + 0.465, V);
    uni(x - 0.465, x + 0.465, y + 0.5, y + 1.88, z - 0.32, z + 0.32, V);
    for (const yy of [0.94, 1.4]) {
      uni(x - 0.33, x + 0.33, y + yy, y + yy + 0.05, z - 0.475, z + 0.475, R);
      uni(x - 0.475, x + 0.475, y + yy, y + yy + 0.05, z - 0.33, z + 0.33, R);
    }
    uni(x - 0.3, x + 0.3, y + 2.0, y + 2.16, z - 0.47, z + 0.47, '#eee6cf');
    uni(x - 0.47, x + 0.47, y + 2.0, y + 2.16, z - 0.3, z + 0.3, '#eee6cf');
    lum(x, y + 1.66, z, [0.5, 0.2, 0.5], '#ffe7ad');
  };
  /** boîte aux lettres rouge */
  const boite = (x: number, y: number, z: number) => {
    uni(x - 0.27, x + 0.27, y, y + 0.16, z - 0.27, z + 0.27, '#1d1f20');
    uni(x - 0.24, x + 0.24, y + 0.16, y + 1.2, z - 0.24, z + 0.24, '#c9281f');
    uni(x - 0.28, x + 0.28, y + 1.2, y + 1.3, z - 0.28, z + 0.28, '#a81f18');
    uni(x - 0.16, x + 0.16, y + 1.3, y + 1.38, z - 0.16, z + 0.16, '#a81f18');
    uni(x - 0.14, x + 0.14, y + 0.92, y + 0.98, z - 0.25, z + 0.25, '#1d1f20');
  };

  // ——— grue de quai (portique, cabine, flèche en escalier au-dessus de l'eau) ———
  const grue = (s: number, z: number) => {
    const y = Y_QUAI, C = '#44575b', F = '#394a4e';
    for (const d of [1.2, 3.8]) for (const dz of [-1.3, 1.3]) uni(X(s, d - 0.18), X(s, d + 0.18), y, y + 4.2, z + dz - 0.18, z + dz + 0.18, F);
    uni(X(s, 0.8), X(s, 4.2), y + 4.2, y + 4.6, z - 1.7, z + 1.7, F, true);
    uni(X(s, 1.3), X(s, 3.9), y + 4.6, y + 7.0, z - 1.25, z + 1.25, C);
    uni(X(s, 1.28), X(s, 2.2), y + 5.6, y + 6.5, z - 1.0, z + 1.0, '#2a3640');
    lum(X(s, 1.26), y + 6.05, z, [0.04, 0.5, 1.2], '#ffd27a');
    uni(X(s, 1.1), X(s, 4.1), y + 7.0, y + 7.25, z - 1.45, z + 1.45, '#56696c');
    uni(X(s, 2.2), X(s, 2.8), y + 7.25, y + 10.2, z - 0.3, z + 0.3, F);
    for (let k = 0; k < 10; k++) {
      const d = 2.5 - 1.2 * k, yy = y + 9.4 + 0.72 * k;
      uni(X(s, d - 0.75), X(s, d + 0.75), yy - 0.5, yy + 0.42, z - 0.2, z + 0.2, k % 2 ? C : F, true);
    }
    uni(X(s, 2.8), X(s, 6.2), y + 9.2, y + 9.7, z - 0.22, z + 0.22, F, true);
    uni(X(s, 5.2), X(s, 6.6), y + 8.2, y + 9.2, z - 0.7, z + 0.7, '#2f3b3e', true);
    // câble, moufle et caisse suspendue
    const dT = 2.5 - 1.2 * 9, yT = y + 9.4 + 0.72 * 9;
    uni(X(s, dT - 0.04), X(s, dT + 0.04), y + 5.2, yT, z - 0.04, z + 0.04, '#1c2224');
    uni(X(s, dT - 0.2), X(s, dT + 0.2), y + 4.8, y + 5.2, z - 0.2, z + 0.2, '#1c2224', true);
    uni(X(s, dT - 0.6), X(s, dT + 0.6), y + 3.6, y + 4.8, z - 0.6, z + 0.6, '#7b5a3a', true);
  };

  // ——— immeuble de la ville haute ———
  const immeuble = (s: number, d0: number, d1: number, z0: number, z1: number, y0: number, H: number, g: number, allume = 0.14) => {
    const st = pick<[Matiere, Matiere]>([['briqueFen', 'brique'], ['rougeFen', 'rouge'], ['pierreFen', 'pierre'], ['briqueFen', 'brique'], ['rougeFen', 'rouge']], h(g, 5));
    const t = pick(['#ffffff', '#e4dfd8', '#d2ccc4', '#f0e8d8', '#c9c6c4'], h(g, 6));
    const xa = X(s, d0), xb = X(s, d1), top = y0 + H;
    bx(xa, xb, y0, top, z0, z1, st[0], t, 'ardoise');
    bx(xa - s * 0.15, xb + s * 0.15, top, top + 0.3, z0 - 0.15, z1 + 0.15, 'pierre', '#cdc6b8');
    const lz = z1 - z0, ld = d1 - d0;
    bx(X(s, d0 + 0.7), X(s, d1 - 0.7), top + 0.3, top + 1.3, z0 + 0.7, z1 - 0.7, 'ardoise');
    if (lz > 5 && ld > 5) bx(X(s, d0 + 1.9), X(s, d1 - 1.9), top + 1.3, top + 2.2, z0 + 1.9, z1 - 1.9, 'ardoise', '#e6e6ea');
    const nc = 1 + Math.floor(h(g, 7) * 3);
    for (let k = 0; k < nc; k++) {
      const z = z0 + ((k + 0.5) / nc) * lz, d = d0 + 1.4 + h(g, 8 + k) * (ld - 2.8);
      bx(X(s, d - 0.45), X(s, d + 0.45), top + 0.3, top + 3.0, z - 0.45, z + 0.45, st[1], '#b8aea4');
      uni(X(s, d - 0.2), X(s, d + 0.2), top + 3.0, top + 3.5, z - 0.2, z + 0.2, '#9a5d44');
    }
    // fenêtres allumées sur la façade du fleuve
    for (let j = 0; j < Math.floor(H / 3); j++)
      for (let i = 0; i < Math.floor(lz / 2); i++)
        if (h(g * 31 + i, j * 17 + 3) < allume) lum(xa - s * 0.02, y0 + j * 3 + 1.56, z0 + i * 2 + 1, [0.05, 1.3, 0.7], pick(['#ffd27a', '#ffc56a', '#ffe2a0'], h(i + g, j)));
  };

  // ——— entrepôt de quai (les pieds presque dans l'eau, porte de chargement en colonne, potence) ———
  const entrepot = (s: number, z0: number, z1: number, H: number, g: number) => {
    const y0 = Y_QUAI, d0 = 1.4, d1 = 13.6, top = y0 + H;
    const rouge = h(g, 1) < 0.6;
    const t = pick(['#ffffff', '#ddd6d0', '#efe6da'], h(g, 2));
    bx(X(s, d0), X(s, d1), y0, top, z0, z1, rouge ? 'rougeFen' : 'briqueFen', t, 'ardoise');
    // bandeau peint en haut de la façade (le nom du quai)
    uni(X(s, d0 - 0.04), X(s, d0), top - 1.15, top - 0.2, z0 + 0.6, z1 - 0.6, pick(['#d9cfb4', '#cfc9b9', '#e2d6b4'], h(g, 3)));
    const zc = (z0 + z1) / 2;
    uni(X(s, d0 - 0.06), X(s, d0), y0, top - 1.5, zc - 0.9, zc + 0.9, pick(['#2f4a3c', '#3b3f52', '#4a3a2e'], h(g, 4)));
    for (let yy = y0 + 2.9; yy < top - 1.6; yy += 3) uni(X(s, d0 - 0.09), X(s, d0), yy, yy + 0.14, zc - 1.0, zc + 1.0, '#c9c0aa');
    uni(X(s, d0 - 1.5), X(s, d0 + 0.5), top - 0.1, top + 0.22, zc - 0.12, zc + 0.12, '#2b3232', true);
    uni(X(s, d0 - 1.38), X(s, d0 - 1.3), top - 2.2, top - 0.1, zc - 0.04, zc + 0.04, '#1c2224');
    // toit à deux pans, en gradins
    bx(X(s, d0 + 1.2), X(s, d1 - 1.2), top, top + 1.0, z0, z1, rouge ? 'rouge' : 'brique', t, 'ardoise');
    bx(X(s, d0 + 3.2), X(s, d1 - 3.2), top + 1.0, top + 1.9, z0, z1, 'ardoise');
    bx(X(s, d0 + 5.0), X(s, d1 - 5.0), top + 1.9, top + 2.6, z0, z1, 'ardoise', '#e6e6ea');
    for (let j = 0; j < Math.floor((H - 1.5) / 3); j++)
      for (let i = 0; i < Math.floor((z1 - z0) / 2); i++)
        if (Math.abs(z0 + i * 2 + 1 - zc) > 1.2 && h(g * 37 + i, j * 13 + 5) < 0.1) lum(X(s, d0) - s * 0.02, y0 + j * 3 + 1.56, z0 + i * 2 + 1, [0.05, 1.3, 0.7], '#ffcf7a');
  };

  // ——— clocher à flèche ———
  const clocher = (cx: number, cz: number, y0: number, ht: number, t = '#e2ddd0') => {
    bx(cx - 2.5, cx + 2.5, y0, y0 + ht, cz - 2.5, cz + 2.5, 'pierre', t);
    uni(cx - 2.54, cx + 2.54, y0 + ht - 4, y0 + ht - 1.2, cz - 0.8, cz + 0.8, '#3a4048');
    uni(cx - 0.8, cx + 0.8, y0 + ht - 4, y0 + ht - 1.2, cz - 2.54, cz + 2.54, '#3a4048');
    bx(cx - 2.8, cx + 2.8, y0 + ht, y0 + ht + 0.5, cz - 2.8, cz + 2.8, 'pierre', '#d2ccbd');
    bx(cx - 1.9, cx + 1.9, y0 + ht + 0.5, y0 + ht + 4.5, cz - 1.9, cz + 1.9, 'pierre', t);
    const y = fleche(cx, cz, 1.6, y0 + ht + 4.5, 1.6, 0.3, 'ardoise', '#dfe3ea');
    uni(cx - 0.08, cx + 0.08, y, y + 1.6, cz - 0.08, cz + 0.08, '#c9a85a');
    // nef basse accolée
    bx(cx + 2.5, cx + 13.5, y0, y0 + 9, cz - 3, cz + 3, 'pierreFen', t, 'ardoise');
    bx(cx + 2.5, cx + 13.5, y0 + 9, y0 + 10.2, cz - 1.8, cz + 1.8, 'ardoise');
  };

  for (const s of [1, -1] as const) {
    // ——— le quai bas, sa margelle, la laisse d'algues ———
    bx(X(s, 0), X(s, L_QUAI), 0, Y_QUAI, -Z_MAX, Z_MAX, 'granit', undefined, 'paves');
    bx(X(s, -0.08), X(s, 0.7), Y_QUAI, Y_QUAI + 0.12, -Z_MAX, Z_MAX, 'pierre', '#d6d2c6');
    uni(X(s, -0.05), X(s, 0), 0, 0.55, -Z_MAX, Z_MAX, '#47513f');
    // ——— la ville haute et son mur de soutènement ———
    bx(X(s, L_QUAI), X(s, 260), 0, Y_VILLE, -Z_MAX, Z_MAX, 'brique', '#b5aca2', 'paves', '#d9d6d0');
    bx(X(s, L_QUAI - 0.12), X(s, L_QUAI), Y_QUAI, Y_QUAI + 1.0, -Z_MAX, Z_MAX, 'granit', '#c9c9c4');
    bx(X(s, L_QUAI), X(s, L_QUAI + 0.4), Y_VILLE, Y_VILLE + 0.7, -Z_MAX, -DEMI_CULEE, 'pierre', '#d9d5c9');
    bx(X(s, L_QUAI), X(s, L_QUAI + 0.4), Y_VILLE, Y_VILLE + 0.7, 4.8, Z_MAX, 'pierre', '#d9d5c9');
    bx(X(s, L_QUAI), X(s, 260), Y_VILLE, Y_VILLE + 0.03, -2.1, 2.1, 'route');
    // ——— la culée : elle porte la route du pont jusqu'à la ville haute ; un passage voûté laisse filer le quai ———
    bx(X(s, 0), X(s, 4.5), Y_QUAI, Y_VILLE, -DEMI_CULEE, DEMI_CULEE, 'granit', undefined, 'route');
    bx(X(s, 4.5), X(s, 8), Y_QUAI + 3.2, Y_VILLE, -DEMI_CULEE, DEMI_CULEE, 'granit', undefined, 'route', undefined, true);
    bx(X(s, 8), X(s, L_QUAI), Y_QUAI, Y_VILLE, -DEMI_CULEE, DEMI_CULEE, 'granit', undefined, 'route');
    for (const k of [-1, 1]) {
      bx(X(s, 0), X(s, L_QUAI + 0.4), Y_VILLE, Y_VILLE + 0.6, k * 2.1, k * 2.5, 'granit', '#e3e3de');
      bx(X(s, 0), X(s, L_QUAI), Y_VILLE - 0.3, Y_VILLE + 0.02, k * 2.5, k * (DEMI_CULEE + 0.12), 'pierre', '#d6d2c6', undefined, undefined, true);
      // piles d'entrée et leur lanterne
      bx(X(s, L_QUAI - 0.5), X(s, L_QUAI + 0.5), Y_VILLE, Y_VILLE + 1.5, k * 2.0, k * 2.9, 'granit', '#e3e3de');
      reverbere(X(s, L_QUAI), Y_VILLE + 1.5, k * 2.45, 1.6);
    }
    // ——— escalier du quai vers la ville haute (côté sud, le long du mur) ———
    for (let i = 0; i < 8; i++) bx(X(s, L_QUAI - 1.5), X(s, L_QUAI), Y_QUAI, Y_VILLE - 0.5 * (i + 1), DEMI_CULEE + i, DEMI_CULEE + i + 1, 'granit', '#d0d0cb');

    // ——— rails de grue le long du bord, plaques humides sur les pavés ———
    for (const d of [1.2, 3.8]) uni(X(s, d - 0.07), X(s, d + 0.07), Y_QUAI, Y_QUAI + 0.035, -Z_MAX, Z_MAX, '#3a4144');
    for (let i = 0; i < 46; i++) {
      const z = -Z_MAX + 12 + i * 9.3 + h(i, s) * 5, d = 4.6 + h(i, 21) * 6.5, l = 1.2 + h(i, 22) * 2.2, p = 0.8 + h(i, 23) * 1.6;
      if (Math.abs(z) < DEMI_CULEE + 3) continue;
      bx(X(s, d), X(s, d + l), Y_QUAI, Y_QUAI + 0.012, z, z + p, 'paves', '#8f98a6');
      bx(X(s, d + 0.25), X(s, d + l - 0.2), Y_QUAI, Y_QUAI + 0.02, z + 0.2, z + p - 0.25, 'uni', '#8ea0b4');
    }
    // ——— mobilier du quai : bollards, réverbères ———
    for (let z = -Z_MAX + 3; z < Z_MAX; z += 5) {
      if (Math.abs(z) < DEMI_CULEE + 0.6) continue;
      uni(X(s, 0.28), X(s, 0.62), Y_QUAI + 0.12, Y_QUAI + 0.6, z - 0.17, z + 0.17, '#2b3031');
      uni(X(s, 0.22), X(s, 0.68), Y_QUAI + 0.6, Y_QUAI + 0.72, z - 0.23, z + 0.23, '#2b3031');
    }
    for (let z = -Z_MAX + 8; z < Z_MAX; z += 11) if (Math.abs(z) > DEMI_CULEE + 1.5) reverbere(X(s, 1.0), Y_QUAI, z + 0.5);
    for (let z = -Z_MAX + 6; z < Z_MAX; z += 13) if (Math.abs(z) > 6) reverbere(X(s, L_QUAI + 0.2), Y_VILLE + 0.7, z, 2.4);

    // ——— zones réservées aux monuments (pas d'immeubles ordinaires) ———
    const reserve: [number, number, number][] = s > 0 ? [[-76, -30, 24], [-134, -92, 24], [-50, -4.2, 14]] : [[14, 30, 14]];
    const libre = (z0: number, z1: number, d0: number) => !reserve.some(([a, b, dMin]) => z1 > a && z0 < b && d0 + 10 > dMin);

    // ——— rangs d'immeubles de la ville haute ———
    const rang = (d0: number, lMin: number, lVar: number, hMin: number, hVar: number, prof: number, graine: number, allume: number, silhouette?: string) => {
      let z = -Z_MAX + 2 + h(graine, s) * 6, i = 0;
      while (z < Z_MAX - lMin) {
        const g = graine * 1000 + i * 7 + (s > 0 ? 0 : 500);
        i++;
        const w = lMin + 2 * Math.floor(h(g, 1) * lVar);
        if (z < 4.2 && z + w > -4.2) {
          z = 4.2;
          continue;
        }
        const H = hMin + 3 * Math.floor(h(g, 3) * hVar);
        const p = prof + 2 * Math.floor(h(g, 4) * 3);
        if (libre(z, z + w, d0)) {
          if (silhouette) {
            const t = pick([silhouette, '#7d8894', '#8a8f96', '#6f7b8a'], h(g, 9));
            uni(X(s, d0), X(s, d0 + p), Y_VILLE, Y_VILLE + H, z, z + w, t);
            if (h(g, 10) < 0.3) uni(X(s, d0 + 2), X(s, d0 + p - 2), Y_VILLE + H, Y_VILLE + H + 3 + h(g, 11) * 5, z + 2, z + w - 2, t);
            if (h(g, 12) < 0.12) fleche(X(s, d0 + p / 2), z + w / 2, 1.6, Y_VILLE + H, 2.2, 0.28, 'uni', t);
          } else immeuble(s, d0, d0 + p, z, z + w, Y_VILLE, H, g, allume);
        }
        z += w + (h(g, 2) < 0.22 ? 3 : 0);
      }
    };
    rang(16, 6, 4, 9, 4, 8, 1, 0.16);
    rang(31, 8, 4, 15, 5, 10, 2, 0.08);
    rang(48, 10, 6, 21, 6, 12, 3, 0, '#77828f');
    rang(68, 12, 6, 27, 7, 14, 4, 0, '#838d99');

    // ——— entrepôts de quai, dès |z| = 26 ; dès 40 sur le quai de S05 (ouest, z interne > 0) et sur le quai est côté monuments (la trouée du soleil) ———
    for (const sens of [-1, 1]) {
      let z = (sens < 0) === (s > 0) ? 40 : 26, i = 0;
      while (z < Z_MAX - 18) {
        const g = 7000 + i * 11 + (s > 0 ? 0 : 300) + (sens > 0 ? 0 : 150);
        const w = 10 + 2 * Math.floor(h(g, 1) * 4);
        const H = 9 + 3 * Math.floor(h(g, 2) * 3);
        const za = sens * z, zb = sens * (z + w);
        const grueIci = GRUES.some((q) => q.s === s && q.z > Math.min(za, zb) - 3 && q.z < Math.max(za, zb) + 3);
        if (!grueIci) entrepot(s, Math.min(za, zb), Math.max(za, zb), H, g);
        z += w + (h(g, 3) < 0.3 ? 8 : 3);
        i++;
      }
    }
  }

  // ——— mobilier remarquable ———
  for (const c of CABINES) cabine(c[0], c[1], c[2]);
  boite(-33.45, Y_QUAI, 18.4);
  boite(35.4, Y_VILLE, -4.6);
  for (const g of GRUES) grue(g.s, g.z);
  // caisses et tonneaux au bord de la zone des piles (hors de la zone dégagée)
  const caisses: [number, number, number, number][] = [[-22.6, 17.2, 1.0, 0], [-23.8, 17.6, 0.8, 1], [-22.9, 18.5, 0.7, 2], [-29.4, 31.2, 1.1, 3], [-28.1, 31.8, 0.8, 4], [-29.2, 31.3, 0.7, 5], [23.2, 9.5, 1.0, 6], [24.4, 10.2, 0.8, 7], [29.5, -9.0, 1.1, 8]];
  for (const [x, z, c, k] of caisses) {
    const y0 = k === 5 ? Y_QUAI + 1.1 : Y_QUAI;
    uni(x - c / 2, x + c / 2, y0, y0 + c, z - c / 2, z + c / 2, pick(['#8a6844', '#7a5a3a', '#96744c'], h(k, 77)));
    uni(x - c / 2 - 0.02, x + c / 2 + 0.02, y0 + c * 0.42, y0 + c * 0.58, z - c / 2 - 0.02, z + c / 2 + 0.02, '#5d4630');
  }

  // ——— LA CATHÉDRALE À DÔME (rive est, au nord) ———
  {
    const t = '#e6e2d6', cx = 62, cz = -53;
    bx(48, 76, Y_VILLE, Y_VILLE + 15, -72, -34, 'pierreFen', t, 'ardoise');
    bx(47.7, 76.3, Y_VILLE + 15, Y_VILLE + 15.6, -72.3, -33.7, 'pierre', '#d2ccbd');
    disque(cx, cz, 8, Y_VILLE + 15.6, Y_VILLE + 23, 'pierre', t);
    disque(cx, cz, 8.6, Y_VILLE + 23, Y_VILLE + 23.6, 'pierre', '#d2ccbd');
    for (let k = 0; k < 8; k++) disque(cx, cz, Math.sqrt(64 - k * k), Y_VILLE + 23.6 + k, Y_VILLE + 24.6 + k, 'uni', k % 2 ? '#8996a3' : '#94a1ad');
    bx(cx - 1.2, cx + 1.2, Y_VILLE + 31.6, Y_VILLE + 36, cz - 1.2, cz + 1.2, 'pierre', t);
    disque(cx, cz, 1.7, Y_VILLE + 36, Y_VILLE + 37, 'uni', '#8996a3');
    uni(cx - 0.35, cx + 0.35, Y_VILLE + 37, Y_VILLE + 38, cz - 0.35, cz + 0.35, '#d0ad58');
    uni(cx - 0.1, cx + 0.1, Y_VILLE + 38, Y_VILLE + 40.4, cz - 0.1, cz + 0.1, '#d0ad58');
    uni(cx - 0.1, cx + 0.1, Y_VILLE + 39.3, Y_VILLE + 39.6, cz - 0.7, cz + 0.7, '#d0ad58');
    for (const z0 of [-72, -39]) {
      bx(48, 53, Y_VILLE + 15.6, Y_VILLE + 27.6, z0, z0 + 5, 'pierreFen', t);
      bx(47.7, 53.3, Y_VILLE + 27.6, Y_VILLE + 28.2, z0 - 0.3, z0 + 5.3, 'pierre', '#d2ccbd');
      const y = fleche(50.5, z0 + 2.5, 2.0, Y_VILLE + 28.2, 1.0, 0.4, 'uni', '#8996a3');
      uni(50.4, 50.6, y, y + 1.4, z0 + 2.4, z0 + 2.6, '#d0ad58');
    }
  }

  // ——— LE PALAIS ET SA TOUR D'HORLOGE : au bout du pont, rive est, juste au sud de la rue (le fond de S01) ———
  // Devant eux, un parvis dégagé (pas d'immeubles de x = 34 à 72) : la tour se voit du pont, de la base au cadran.
  {
    const t = '#ead9b2';
    bx(78, 92, Y_VILLE, Y_VILLE + 15, -42, -14, 'pierreFen', t, 'ardoise');
    for (let z = -41.6; z < -14; z += 4) {
      bx(77.4, 78, Y_VILLE, Y_VILLE + 17.5, z - 0.3, z + 0.3, 'pierre', t);
      fleche(77.7, z, 0.42, Y_VILLE + 17.5, 0.7, 0.14, 'uni', '#b7a67e');
    }
    for (const z0 of [-40, -32]) {
      bx(82, 88, Y_VILLE + 15, Y_VILLE + 24, z0, z0 + 6, 'pierreFen', t);
      fleche(85, z0 + 3, 3.3, Y_VILLE + 24, 1.2, 0.55, 'ardoise', '#dfe3ea');
    }
    // le parvis : une colonne, un bus à l'arrêt, des réverbères
    bx(51, 55, Y_VILLE, Y_VILLE + 1.6, -15, -11, 'pierre', '#d9d5c9');
    bx(52.2, 53.8, Y_VILLE + 1.6, Y_VILLE + 13, -13.8, -12.2, 'pierre', '#e2ddd0');
    bx(51.8, 54.2, Y_VILLE + 13, Y_VILLE + 13.6, -14.2, -11.8, 'pierre', '#d2ccbd');
    uni(52.6, 53.4, Y_VILLE + 13.6, Y_VILLE + 15.6, -13.4, -12.6, '#5f6a70');
    uni(42, 48, Y_VILLE + 0.4, Y_VILLE + 3.5, -10.5, -8.5, '#c4241c');
    uni(41.98, 48.02, Y_VILLE + 1.85, Y_VILLE + 2.0, -10.52, -8.48, '#efe6c8');
    for (const yy of [1.1, 2.5]) uni(42.4, 47.6, Y_VILLE + yy, Y_VILLE + yy + 0.6, -10.53, -8.47, '#28323e');
    for (const [x, z] of [[40, -16], [48, -24], [58, -8], [62, -22], [68, -12], [44, -30]]) reverbere(x, Y_VILLE, z, 3);
    // la tour : fût, étage des cadrans (allumés), flèche
    const cx = 75, cz = -22;
    bx(cx - 3, cx + 3, Y_VILLE, Y_VILLE + 36, cz - 3, cz + 3, 'pierre', t);
    for (let yy = Y_VILLE + 4; yy < Y_VILLE + 34; yy += 5) {
      uni(cx - 3.05, cx + 3.05, yy, yy + 2.6, cz - 0.45, cz + 0.45, '#5b5647');
      uni(cx - 0.45, cx + 0.45, yy, yy + 2.6, cz - 3.05, cz + 3.05, '#5b5647');
    }
    bx(cx - 3.7, cx + 3.7, Y_VILLE + 36, Y_VILLE + 43.4, cz - 3.7, cz + 3.7, 'pierre', '#e2cf9f');
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const c: [number, number, number] = [cx + dx * 3.74, Y_VILLE + 39.7, cz + dz * 3.74];
      lum(c[0], c[1], c[2], dx ? [0.06, 4.6, 4.6] : [4.6, 4.6, 0.06], '#fff2cf');
      // aiguilles
      if (dx) {
        uni(c[0] - 0.06 * dx - 0.05, c[0] + 0.1 * dx + 0.05, c[1] - 0.15, c[1] + 1.9, c[2] - 0.15, c[2] + 0.15, '#22231f');
        uni(c[0] - 0.06 * dx - 0.05, c[0] + 0.1 * dx + 0.05, c[1] - 0.15, c[1] + 0.15, c[2] - 0.15, c[2] + 1.4, '#22231f');
      } else {
        uni(c[0] - 0.15, c[0] + 0.15, c[1] - 0.15, c[1] + 1.9, c[2] - 0.06 * dz - 0.05, c[2] + 0.1 * dz + 0.05, '#22231f');
        uni(c[0] - 0.15, c[0] + 1.4, c[1] - 0.15, c[1] + 0.15, c[2] - 0.06 * dz - 0.05, c[2] + 0.1 * dz + 0.05, '#22231f');
      }
    }
    bx(cx - 4.0, cx + 4.0, Y_VILLE + 43.4, Y_VILLE + 44.2, cz - 4.0, cz + 4.0, 'pierre', '#cdbb8c');
    const y = fleche(cx, cz, 3.4, Y_VILLE + 44.2, 1.5, 0.42, 'ardoise', '#dfe3ea');
    uni(cx - 0.12, cx + 0.12, y, y + 2.4, cz - 0.12, cz + 0.12, '#d0ad58');
  }

  // ——— L'USINE ET SES QUATRE CHEMINÉES (rive est, loin au nord) ———
  {
    bx(50, 82, Y_VILLE, Y_VILLE + 20, -130, -96, 'brique', '#b9aea2', 'ardoise');
    bx(56, 76, Y_VILLE + 20, Y_VILLE + 26, -124, -102, 'brique', '#a99e92', 'ardoise');
    for (const [x, z] of [[53, -127], [79, -127], [53, -99], [79, -99]]) {
      bx(x - 2, x + 2, Y_VILLE + 20, Y_VILLE + 50, z - 2, z + 2, 'pierre', '#e4dccb');
      uni(x - 2.2, x + 2.2, Y_VILLE + 48.5, Y_VILLE + 50.4, z - 2.2, z + 2.2, '#8d8577');
      CHEMINEES.push([x, Y_VILLE + 50.6, z]);
    }
  }
  // cheminées d'usine isolées (rive ouest)
  for (const [x, z, ht] of [[-66, 52, 34], [-74, -128, 38], [-58, 108, 30]]) {
    bx(x - 1.5, x + 1.5, Y_VILLE, Y_VILLE + ht, z - 1.5, z + 1.5, 'rouge', '#d8cfc6');
    uni(x - 1.7, x + 1.7, Y_VILLE + ht - 1.2, Y_VILLE + ht + 0.3, z - 1.7, z + 1.7, '#5c4038');
    CHEMINEES.push([x, Y_VILLE + ht + 0.5, z]);
  }

  // ——— clochers ———
  clocher(-52, 22, Y_VILLE, 18, '#dcd6c6');
  clocher(58, 44, Y_VILLE, 22);
  clocher(-64, -118, Y_VILLE, 24);
  clocher(72, -160, Y_VILLE, 26);

  // ——— LE PONT À DEUX TOURS, loin en aval (z = −150) : une silhouette dans la brume ———
  {
    const T = '#8c96a1', Bl = '#7389a0', zc = -150;
    uni(-RIVE, RIVE, 5.6, 7.0, zc - 3, zc + 3, T, true);
    uni(-RIVE, RIVE, 7.0, 7.7, zc - 3, zc - 2.7, Bl);
    uni(-RIVE, RIVE, 7.0, 7.7, zc + 2.7, zc + 3, Bl);
    for (const k of [-1, 1]) {
      const cx = k * 8;
      uni(cx - 4.6, cx + 4.6, 0, 6.2, zc - 5.5, zc + 5.5, '#7f8992');
      uni(cx - 3.5, cx + 3.5, 6.2, 31, zc - 3.5, zc + 3.5, T);
      uni(cx - 1.3, cx + 1.3, 8, 13, zc - 3.56, zc + 3.56, '#59626c');
      for (const [dx, dz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
        uni(cx + dx * 3.5 - 0.8, cx + dx * 3.5 + 0.8, 6.2, 34, zc + dz * 3.5 - 0.8, zc + dz * 3.5 + 0.8, '#98a2ac');
        fleche(cx + dx * 3.5, zc + dz * 3.5, 0.8, 34, 1.0, 0.2, 'uni', Bl);
      }
      const y = fleche(cx, zc, 3.2, 31, 1.3, 0.45, 'uni', '#6f7f90');
      uni(cx - 0.1, cx + 0.1, y, y + 2, zc - 0.1, zc + 0.1, '#c9a85a');
      // chaînes de suspension vers la rive, en escalier
      for (let i = 0; i < 6; i++) {
        const xa = cx + k * (3.5 + i * 1.45), yy = 27 - i * 3.4 + (i > 3 ? (i - 3) * 1.2 : 0);
        uni(xa, xa + k * 1.5, yy, yy + 0.7, zc - 2.9, zc - 2.5, Bl, true);
        uni(xa, xa + k * 1.5, yy, yy + 0.7, zc + 2.5, zc + 2.9, Bl, true);
      }
      uni(k * 17.5, k * 22, 0, 15, zc - 3.6, zc + 3.6, T);
    }
    for (const dz of [-2.2, 1.4]) uni(-4.6, 4.6, 25, 27.4, zc + dz, zc + dz + 0.8, Bl, true);
    // un bus rouge minuscule sur son tablier
    uni(2.4, 4.9, 7.0, 8.5, zc - 1.6, zc - 0.5, '#b8322a');
  }

  // ——— rubans d'horizon : la ville qui ferme le fleuve, au nord et au sud ———
  for (const zr of [-214, 206]) {
    let x = -190, i = 0;
    while (x < 190) {
      const w = 8 + Math.floor(h(i, zr) * 14), ht = 9 + h(i + 5, zr) * 24;
      uni(x, x + w, 0, ht, zr, zr + 12, pick(['#8792a0', '#7d8996', '#8f98a4'], h(i, 3)));
      if (h(i, 44) < 0.16) fleche(x + w / 2, zr + 6, 1.8, ht, 2.4, 0.3, 'uni', '#8792a0');
      x += w + (h(i, 9) < 0.2 ? 3 : 0);
      i++;
    }
  }

  return { P, L };
}

export type Ville = { geos: Partial<Record<Matiere, THREE.BufferGeometry>>; lumieres: THREE.BufferGeometry };
let ville: Ville | null = null;
/** les géométries de la ville, construites une fois par onglet */
export function getVille(): Ville {
  if (!ville) {
    const { P, L } = construire();
    ville = { geos: geometriesPaves(P), lumieres: geometrieCubes(L, false) };
  }
  return ville;
}
