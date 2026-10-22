import { V3 } from '../../../kit/camera';
import { pose, ressort } from '../../../maison/decors/maison/cotes';
import { Add, CJ, COUL, Genre, H, angleTuyau, clamp01, douce, lerp, longueurTuyau, melange, pointTuyau, seg, sortie, surX, surZ } from './outils';

// Tout ce qui se lit EN COUPE : tuyau enterré et son eau, fosse septique (couches, bactéries), tranchées d'épandage,
// filtration jusqu'à la nappe. Chaque fonction pousse des petits blocs (fonction pure de l'image f).

const T = CJ.tuyau;

// ————————————————— tuyau enterré —————————————————
type Etat = { a: number; b: number; hw: number; cubes: number[] };
const N_CUBES = 6;
/** modèle d'écoulement le long de la partie visible (0 = charnière, 1 = bout) */
function modele(pente: number, e: number): { etat: Etat; sortie: number } {
  // trop plat : l'eau avance un peu et stagne, flaque plate avec les cubes
  const bp = 0.58 * sortie(e);
  const plat: Etat = { a: 0, b: bp, hw: 0.085, cubes: Array.from({ length: N_CUBES }, (_, k) => bp * (0.12 + 0.14 * k)) };
  // bonne pente : un bouchon d'eau qui emporte tout ensemble
  const hd = -0.05 + 1.5 * e;
  const douceE: Etat = { a: hd - 0.4, b: hd, hw: 0.06, cubes: Array.from({ length: N_CUBES }, (_, k) => hd - 0.07 - 0.05 * k) };
  // trop penché : l'eau file seule, les cubes restent en route
  const hr = -0.05 + 3.2 * e;
  const raide: Etat = { a: hr - 0.5, b: hr, hw: 0.035, cubes: Array.from({ length: N_CUBES }, (_, k) => Math.min(-0.04 + 1.1 * e - 0.05 * k, 0.1 + 0.1 * k)) };
  const [A, B, w] = pente < 0 ? [douceE, plat, -pente] : [douceE, raide, pente];
  const m = (x: number, y: number) => lerp(x, y, w);
  const etat: Etat = { a: m(A.a, B.a), b: m(A.b, B.b), hw: m(A.hw, B.hw), cubes: A.cubes.map((c, k) => m(c, B.cubes[k])) };
  const sortieEau = etat.b > 1 && etat.a < 1 && e > 0 && e < 1 ? 1 : 0;
  return { etat, sortie: sortieEau };
}

export type EtatTuyau = { tuyau: number; pente: number; ecoulement: number; deborde: number };

/** Le tuyau dans la face x = +4 : colonne → sous la dalle (devant la semelle) → jardin (pente réglable). Renvoie le débit sortant (0/1). */
export function tuyauCoupe(add: Add, f: number, { tuyau, pente, ecoulement, deborde }: EtatTuyau) {
  if (tuyau <= 0.001) return 0;
  // sous la maison : même plan de dessin que le tuyau de la plomberie (x ≈ 4,05), départ au raccord [4,05 ; −0,7 ; −0,3]
  const kM = 0.044;
  const g2 = seg(tuyau, 0, 0.55), g3 = sortie(seg(tuyau, 0.55, 1));
  const y0 = T.yCharniere;
  if (g2 > 0) {
    const L = (T.zCharniere - T.zDepart) * g2, zc = T.zDepart + L / 2;
    surX(add, 'mat', zc, y0, L, 0.2, COUL.pvc, kM, 0.012);
    surX(add, 'mat', zc, y0, L, 0.13, COUL.interieurTuyau, kM, 0.014);
    surX(add, 'mat', zc, y0 + 0.094, L, 0.008, '#f3efe6', kM, 0.016);
  }
  if (g3 <= 0) return 0;
  // partie jardin : bandes inclinées
  const th = angleTuyau(pente), Ltot = longueurTuyau(pente);
  const bande = (g: Genre, s0: number, s1: number, h: number, t: number, c: string, k: number, d: number) => {
    if (s1 - s0 <= 1e-4) return;
    const p = pointTuyau(pente, (s0 + s1) / 2, h, k + d / 2);
    add(g, p, [d, t, (s1 - s0) * Ltot], c, th);
  };
  bande('mat', 0, g3, 0, 0.13, COUL.interieurTuyau, 0.003, 0.004);
  bande('mat', 0, g3, 0.083, 0.035, COUL.pvc, 0.003, 0.012);
  bande('mat', 0, g3, -0.083, 0.035, COUL.pvcOmbre, 0.003, 0.012);
  bande('mat', 0, g3, 0.094, 0.008, '#f3efe6', 0.003, 0.014);
  // manchons tous les 1 m
  for (let s = 0.3; s < g3; s += 0.32) bande('mat', s, s + 0.025, 0, 0.21, COUL.pvcOmbre, 0.003, 0.016);
  // l'eau
  const { etat, sortie: sortieEau } = modele(pente, clamp01(ecoulement));
  const db = sortie(seg(deborde, 0.25, 1));
  let a = Math.max(0, etat.a), b = Math.min(g3, etat.b), hw = etat.hw;
  if (db > 0) (a = lerp(a, 0, db)), (b = lerp(b, g3, db)), (hw = lerp(b > a ? hw : 0, 0.125, db));
  if (b > a && hw > 0.003 && ecoulement + db > 0) {
    const n = 14;
    for (let i = 0; i < n; i++) {
      const s0 = a + ((b - a) * i) / n, s1 = a + ((b - a) * (i + 1)) / n;
      const vague = 0.006 * Math.sin(f * 0.35 + i * 1.3) * (pente > 0.5 ? 0.3 : 1);
      const hh = Math.max(0.004, hw + vague);
      bande('eau', s0, s1, -0.065 + hh / 2, hh, '#8c7652', 0.006, 0.004);
      bande('lum', s0, s1, -0.065 + hh, 0.007, '#cbbf9f', 0.006, 0.0045);
    }
    // traits de vitesse quand ça file
    if (pente > 0.3)
      for (let j = 0; j < 4; j++) {
        const s = a + (b - a) * (((f * 0.09 * pente + j / 4) % 1) + 1) % 1;
        bande('lum', s, Math.min(b, s + 0.06), -0.065 + hw * 0.6, 0.008, '#efe6cc', 0.006, 0.005);
      }
  }
  // les petits cubes (discrets)
  etat.cubes.forEach((s, k) => {
    if (s < 0.01 || s > Math.min(0.99, g3) || ecoulement <= 0) return;
    const sw = 0.034 + 0.01 * H(k, 1, 81);
    const roule = s * Ltot * 9 * (pente > 0.5 ? 0.2 : 1);
    const p = pointTuyau(pente, s, -0.065 + sw / 2 + 0.003, 0.011);
    add('mat', p, [0.008, sw, sw], k % 2 ? COUL.cube : '#6b5640', th + roule);
  });
  return sortieEau;
}

/** milieu de la partie visible du tuyau (pour l'étiquette de pente) */
export const milieuTuyau = (pente: number): V3 => pointTuyau(pente, 0.5, 0, 0.02);

// ————————————————— fosse septique en coupe —————————————————
const F = CJ.fosse;
export type EtatFosse = { apparition: number; remplissage: number; couches: number; bacteries: number; arrivee: number; sortie?: number };
const BACT = ['#8fdc5a', '#f08ad6', '#ffb347', '#6fdcd4', '#b892ff', '#9be36a', '#ff8f8f'];
const BACT_POS: { zone: 0 | 1 | 2; z: number; amp: number; w: number; ph: number }[] = [
  { zone: 0, z: 6.45, amp: 0.12, w: 0.05, ph: 0 },
  { zone: 0, z: 6.85, amp: 0.15, w: 0.04, ph: 2 },
  { zone: 0, z: 7.18, amp: 0.1, w: 0.06, ph: 4 },
  { zone: 1, z: 6.55, amp: 0.14, w: 0.045, ph: 1 },
  { zone: 1, z: 7.05, amp: 0.16, w: 0.035, ph: 3 },
  { zone: 2, z: 6.7, amp: 0.3, w: 0.03, ph: 5 },
  { zone: 2, z: 7.0, amp: 0.25, w: 0.04, ph: 0.5 },
];

export function fosseCoupe(add0: Add, f: number, s: EtatFosse) {
  if (s.apparition <= 0.001) return;
  // apparition : écrasement / rebond autour du dessus de la cuve
  const zc = (F.z0 + F.z1) / 2;
  const r = ressort(s.apparition);
  const sy = r, sz = 1 + 0.12 * Math.sin(Math.PI * clamp01(s.apparition)) * (1 - s.apparition);
  const add: Add = (g, p, sz3, c, rx, ry) => add0(g, [p[0], F.haut + (p[1] - F.haut) * sy, zc + (p[2] - zc) * sz], [sz3[0], sz3[1] * sy, sz3[2] * sz], c, rx, ry);
  const zi0 = F.z0 + F.ep, zi1 = F.z1 - F.ep, yi0 = F.bas + F.ep, yi1 = F.haut - F.ep;
  // béton coupé
  surX(add, 'mat', F.z0 + F.ep / 2, (F.haut + F.bas) / 2, F.ep, F.haut - F.bas, COUL.beton, 0.003, 0.02);
  surX(add, 'mat', F.z1 - F.ep / 2, (F.haut + F.bas) / 2, F.ep, F.haut - F.bas, COUL.beton, 0.003, 0.02);
  surX(add, 'mat', zc, F.bas + F.ep / 2, F.z1 - F.z0, F.ep, COUL.beton, 0.003, 0.02);
  surX(add, 'mat', zc, F.haut - F.ep / 2, F.z1 - F.z0, F.ep, COUL.beton, 0.003, 0.02);
  // fond de cuve (paroi du fond, plus sombre en haut : profondeur)
  surX(add, 'mat', zc, (yi0 + yi1) / 2, zi1 - zi0, yi1 - yi0, COUL.fondCuve, 0.003, 0.004);
  for (let k = 1; k < 4; k++) surX(add, 'mat', zi0 + (k * (zi1 - zi0)) / 4, (yi0 + yi1) / 2, 0.012, yi1 - yi0, '#45413c', 0.003, 0.005);
  // tuyau de sortie en T (prend l'eau sous la croûte) → vers les drains
  surX(add, 'mat', 7.26, -1.02, 0.1, 0.6, COUL.pvc, 0.003, 0.016);
  surX(add, 'mat', 7.26, -1.0, 0.06, 0.6, COUL.interieurTuyau, 0.003, 0.018);
  surX(add, 'mat', (7.26 + CJ.drains.z[0]) / 2, CJ.drains.yTuyau, CJ.drains.z[0] - 7.26, 0.12, COUL.pvc, 0.003, 0.016);
  surX(add, 'mat', (7.26 + CJ.drains.z[0]) / 2, CJ.drains.yTuyau, CJ.drains.z[0] - 7.26, 0.07, COUL.interieurTuyau, 0.003, 0.018);
  // eau gris-brun qui sort de la fosse vers les drains (vidéo 15, S13) : bouchons qui défilent DANS le tuyau,
  // dessinés 6 mm devant l'intérieur du tuyau (jamais dans le même plan : anti-clignotement)
  const so = clamp01(s.sortie ?? 0);
  if (so > 0.01)
    for (let k = 0; k < 5; k++) {
      const ph = (f * 0.035 + k / 5) % 1;
      const yv = lerp(-1.28, CJ.drains.yTuyau, Math.min(1, ph * 2));
      const zv = lerp(7.26, CJ.drains.z[0], Math.max(0, ph * 2 - 1));
      surX(add, 'mat', zv, yv, 0.05, 0.05 * so, k % 2 ? '#6b5a45' : '#7a6852', 0.003, 0.024);
    }

  // niveaux
  const c = clamp01(s.couches), bct = clamp01(s.bacteries);
  const mange = seg(bct, 0.3, 1);
  const yL = lerp(yi0, F.eau, sortie(s.remplissage));
  if (yL <= yi0 + 0.01) return;
  const hd = 0.28 * seg(c, 0, 0.4) * (1 - 0.35 * mange);
  const hc = 0.13 * seg(c, 0.55, 0.95) * (1 - 0.3 * mange);
  const eauCoul = melange('#5e5545', '#7a7563', seg(c, 0.2, 0.7));
  // eau
  const yEau0 = yi0 + hd * 0.6;
  surX(add, 'mat', zc, (yEau0 + yL) / 2, zi1 - zi0, yL - yEau0, eauCoul, 0.005, 0.004);
  for (let i = 0; i < 12; i++) {
    const z0 = zi0 + ((zi1 - zi0) * i) / 12, w = (zi1 - zi0) / 12;
    surX(add, 'lum', z0 + w / 2, yL - 0.004 + 0.006 * Math.sin(f * 0.3 + i), w, 0.008, '#d6cfb5', 0.005, 0.0045);
  }
  // dépôt (colonnes en blocs) et croûte (bosses) : 20 colonnes
  const nC = 20, wC = (zi1 - zi0) / nC, cel = 0.055;
  for (let i = 0; i < nC; i++) {
    const z = zi0 + (i + 0.5) * wC;
    if (hd > 0.004) {
      const hcol = Math.max(cel, Math.round((hd * (0.75 + 0.5 * H(i, 1, 91))) / cel) * cel * Math.min(1, hd / 0.08));
      for (let y = 0; y < hcol - 1e-6; y += cel) surX(add, 'mat', z, yi0 + y + cel / 2, wC, cel, COUL.depot[Math.floor(H(i, Math.round(y / cel), 92) * 3)], 0.006, 0.008);
    }
    if (hc > 0.004) {
      const hcol = hc * (0.7 + 0.6 * H(i, 2, 93));
      surX(add, 'mat', z, yL - hcol / 2 + 0.02, wC, hcol, COUL.croute[Math.floor(H(i, 3, 94) * 3)], 0.006, 0.008);
    }
  }
  // cubes en suspension qui coulent au fond
  const desc = seg(c, 0, 0.4);
  for (let k = 0; k < 16; k++) {
    const z = zi0 + 0.08 + H(k, 1, 95) * (zi1 - zi0 - 0.16);
    const ySus = yEau0 + 0.06 + H(k, 2, 95) * (yL - yEau0 - 0.18) + 0.02 * Math.sin(f * 0.12 + k);
    const y = lerp(ySus, yi0 + hd + 0.02, douce(desc * 1.2 - H(k, 3, 95) * 0.2));
    const t = 0.035 * (1 - seg(desc, 0.85, 1));
    if (t > 0.003) surX(add, 'mat', z, y, t, t, COUL.cube, 0.006, 0.01);
  }
  // le gras qui monte former la croûte
  const monte = seg(c, 0.45, 0.85);
  if (monte > 0 && monte < 1)
    for (let k = 0; k < 8; k++) {
      const z = zi0 + 0.1 + H(k, 4, 96) * (zi1 - zi0 - 0.2), y = lerp(yEau0 + 0.1, yL - 0.04, douce(monte * 1.3 - H(k, 5, 96) * 0.3));
      surX(add, 'mat', z, y, 0.05, 0.04, COUL.croute[k % 3], 0.006, 0.01);
    }
  // bulles
  if (c > 0.3)
    for (let k = 0; k < 6; k++) {
      const t = (((f / 50 + H(k, 6, 97)) % 1) + 1) % 1;
      const y = lerp(yi0 + hd, yL - hc, t);
      surX(add, 'lum', zi0 + 0.1 + H(k, 7, 97) * (zi1 - zi0 - 0.2) + 0.02 * Math.sin(f * 0.4 + k), y, 0.022, 0.022, '#e4dfcb', 0.006, 0.01);
    }
  // filet d'arrivée (le tuyau verse dans la cuve)
  if (s.arrivee > 0) {
    const yTop = T.yCharniere - 0.24, haut = yTop - yL;
    if (haut > 0) surX(add, 'mat', 6.3, yL + haut / 2, 0.035, haut, COUL.grisBrun, 0.007, 0.006);
    for (let k = 0; k < 3; k++) surX(add, 'lum', 6.3 + 0.06 * Math.sin(f * 0.8 + k * 2), yL + 0.02, 0.03, 0.03, '#e0d6bb', 0.007, 0.008);
  }
  // bactéries pixel qui grignotent
  if (bct > 0)
    BACT_POS.forEach((b, i) => {
      const app = ressort(seg(bct, i * 0.05, i * 0.05 + 0.25));
      if (app <= 0.01) return;
      const zz = Math.max(zi0 + 0.08, Math.min(zi1 - 0.08, b.z + b.amp * Math.sin(f * b.w + b.ph)));
      const dir = Math.cos(f * b.w + b.ph) >= 0 ? 1 : -1; // +1 : va vers +z (à gauche à l'écran)
      const yb = b.zone === 0 ? yi0 + hd + 0.045 : b.zone === 1 ? yL - hc - 0.05 : (yEau0 + yL) / 2 + 0.08 * Math.sin(f * 0.07 + i);
      const sq = 1 + 0.15 * Math.sin(f * 0.5 + i);
      const w = 0.1 * app / Math.sqrt(sq), h = 0.075 * app * sq;
      const col = BACT[i % BACT.length];
      surX(add, 'mat', zz, yb, w, h, col, 0.008, 0.03);
      surX(add, 'mat', zz, yb + h * 0.55, w * 0.6, h * 0.25, melange(col, '#ffffff', 0.25), 0.008, 0.03);
      // yeux
      const ze = zz + dir * w * 0.18;
      for (const o of [-0.022, 0.022]) {
        surX(add, 'lum', ze + o * app, yb + h * 0.18, 0.024 * app, 0.026 * app, '#ffffff', 0.008, 0.033);
        surX(add, 'lum', ze + o * app + dir * 0.006 * app, yb + h * 0.18, 0.011 * app, 0.013 * app * (((f + i * 7) % 47) < 3 ? 0.2 : 1), '#111111', 0.008, 0.036);
      }
      // bouche qui croque, miettes
      const ouvre = Math.abs(Math.sin(f * 0.32 + i * 1.7));
      surX(add, 'lum', zz + dir * w * 0.42, yb - h * 0.18, 0.03 * app, 0.006 + 0.024 * ouvre * app, '#3a1020', 0.008, 0.034);
      for (let m = 0; m < 2; m++) {
        const t = (((f / 12 + m / 2 + i * 0.13) % 1) + 1) % 1;
        surX(add, 'mat', zz + dir * (w * 0.55 + 0.05 * t), yb - h * 0.2 + 0.05 * t - 0.09 * t * t, 0.014 * (1 - t), 0.014 * (1 - t), b.zone === 1 ? COUL.croute[0] : COUL.depot[2], 0.008, 0.03);
      }
      // cils
      surX(add, 'mat', zz - 0.02, yb + h * 0.5 + 0.02 * app, 0.01, 0.035 * app, col, 0.008, 0.02);
      surX(add, 'mat', zz + 0.02, yb + h * 0.5 + 0.02 * app, 0.01, 0.035 * app, col, 0.008, 0.02);
    });
}

// ————————————————— tranchées d'épandage —————————————————
const D = CJ.drains;
export type EtatDrains = { drains: number; suintement: number };
const HY = D.haut - D.bas;

export function drainsCoupe(add: Add, f: number, { drains, suintement }: EtatDrains) {
  if (drains <= 0.001) return;
  const cel = 0.064, nY = 7;
  D.z.forEach((zt, k) => {
    const g = seg(drains, 0.04 + 0.1 * k, 0.42 + 0.1 * k);
    const pp = pose(seg(drains, 0.42 + 0.08 * k, 0.8 + 0.08 * k), 0.5);
    // section dans la face x = +4 : gravier en blocs
    const nZ = 5;
    for (let j = 0; j < nY; j++) {
      const loc = clamp01(g * (nY + 1) - j);
      if (loc <= 0) continue;
      const y = D.bas + (j + 0.5) * (HY / nY) + 0.08 * (1 - sortie(loc));
      const mouille = suintement * (j < 4 ? 1 : 0.5);
      for (let i = 0; i < nZ; i++) {
        const q = Math.floor(H(i + k * 7, j, 101) * 5);
        const col = melange(COUL.gravier[q], COUL.gravierMouille[q], mouille);
        surX(add, 'mat', zt - D.demi + (i + 0.5) * ((2 * D.demi) / nZ), y, (2 * D.demi) / nZ - 0.006, HY / nY - 0.006, col, 0.003, 0.006 + 0.008 * H(i, j + k * 9, 102));
      }
    }
    // bout du tuyau percé (anneau carré) qui tombe dans la tranchée
    if (pp.vis) {
      const y = D.yTuyau + pp.h * 0.5;
      surX(add, 'mat', zt, y, 0.13 * pp.sq ** -0.5, 0.13 * pp.sq, COUL.pvc, 0.016, 0.008);
      surX(add, 'mat', zt, y, 0.085, 0.085 * pp.sq, COUL.interieurTuyau, 0.016, 0.01);
      if (suintement > 0) surX(add, 'mat', zt, y - 0.042 + 0.02 * suintement, 0.085, 0.04 * suintement, COUL.grisBrun, 0.016, 0.012);
      // gouttes qui suintent sous le tuyau
      if (suintement > 0 && pp.v >= 0)
        for (let m = 0; m < 3; m++) {
          const t = (((f / 16 + m / 3 + k * 0.21) % 1) + 1) % 1;
          if (H(m, k, 103) > suintement * 1.3) continue;
          surX(add, 'lum', zt + 0.03 * (m - 1), y - 0.07 - t * 0.17, 0.022, 0.03, COUL.grisBrunClair, 0.016, 0.014);
        }
    }
  });
  // la dernière tranchée, coupée EN LONG par la face z = +9
  {
    const k = 2, g = seg(drains, 0.24, 0.62), pp = pose(seg(drains, 0.58, 0.96), 0.5);
    const nX = Math.round((D.x1 - D.x0) / 0.08), wX = (D.x1 - D.x0) / nX;
    for (let j = 0; j < nY; j++) {
      const loc = clamp01(g * (nY + 1) - j);
      if (loc <= 0) continue;
      const y = D.bas + (j + 0.5) * (HY / nY) + 0.08 * (1 - sortie(loc));
      const mouille = suintement * (j < 4 ? 1 : 0.5);
      for (let i = 0; i < nX; i++) {
        const q = Math.floor(H(i, j + 40, 104) * 5);
        surZ(add, 'mat', D.x0 + (i + 0.5) * wX, y, wX - 0.006, HY / nY - 0.006, melange(COUL.gravier[q], COUL.gravierMouille[q], mouille), 0.003, 0.006 + 0.008 * H(i, j, 105));
      }
    }
    if (pp.vis) {
      const y = D.yTuyau + pp.h * 0.5, xm = (D.x0 + D.x1) / 2, L = D.x1 - D.x0;
      surZ(add, 'mat', xm, y, L, 0.12 * pp.sq, COUL.interieurTuyau, 0.016, 0.008);
      surZ(add, 'mat', xm, y + 0.05 * pp.sq, L, 0.025, COUL.pvc, 0.016, 0.012);
      surZ(add, 'mat', xm, y - 0.05 * pp.sq, L, 0.025, COUL.pvcOmbre, 0.016, 0.012);
      surZ(add, 'mat', xm, y + 0.059, L, 0.006, '#f3efe6', 0.016, 0.013);
      if (suintement > 0) surZ(add, 'mat', xm, y - 0.035 + 0.015 * suintement, L, 0.03 * suintement, COUL.grisBrun, 0.016, 0.009);
      // trous (sous le tuyau) et gouttes qui en suintent
      for (let i = 0, x = D.x1 - 0.2; x > D.x0 + 0.1; x -= 0.3, i++) {
        surZ(add, 'mat', x, y - 0.05, 0.035, 0.027, '#1e1915', 0.016, 0.0135);
        if (suintement <= 0 || pp.v < 0 || H(i, 7, 106) > suintement * 1.3) continue;
        const t = (((f / 18 + H(i, 8, 106)) % 1) + 1) % 1;
        surZ(add, 'lum', x, y - 0.075 - t * 0.17, 0.022, 0.03 * (1 - 0.3 * t), COUL.grisBrunClair, 0.016, 0.014);
      }
    }
  }
}

/** Bandes de gravier vues d'en haut (le peigne) : collecteur + 3 dents ; la dent du milieu passe sous la rigole. */
export function peigneDessus(add: Add, drains: number) {
  if (drains <= 0.001) return;
  const cel = 0.16;
  const bande = (x0: number, x1: number, z0: number, z1: number, g: number, graine: number) => {
    const nX = Math.max(1, Math.round((x1 - x0) / cel)), nZ = Math.max(1, Math.round((z1 - z0) / cel));
    for (let i = 0; i < nX; i++)
      for (let j = 0; j < nZ; j++) {
        // le gravier s'étale depuis le collecteur
        const dist = Math.abs(x0 + (i + 0.5) * ((x1 - x0) / nX) - D.xCollecteur) / 9;
        if (dist > g * 1.1) continue;
        const q = Math.floor(H(i + graine, j, 107) * 5);
        add('mat', [x0 + (i + 0.5) * ((x1 - x0) / nX), 0.012, z0 + (j + 0.5) * ((z1 - z0) / nZ)], [(x1 - x0) / nX - 0.01, 0.022 + 0.012 * H(i, j, 108), (z1 - z0) / nZ - 0.01], COUL.gravier[q]);
      }
  };
  const gC = seg(drains, 0, 0.3);
  bande(D.xCollecteur - 0.15, D.xCollecteur + 0.15, D.z[0] - D.demi, D.z[2] + D.demi - 0.02, gC * 3, 0);
  D.z.forEach((zt, k) => {
    const g = seg(drains, 0.04 + 0.1 * k, 0.5 + 0.1 * k);
    bande(D.x0, k === 1 ? 0.95 : D.x1, zt - D.demi, zt + D.demi - (k === 2 ? 0.02 : 0), g, 50 * (k + 1));
  });
}

// ————————————————— filtration et nappe —————————————————
export function filtrationCoupe(add: Add, f: number, filtration: number) {
  if (filtration <= 0.001) return;
  const N = CJ.nappe;
  const hN = sortie(seg(filtration, 0, 0.25));
  const yTop = lerp(N.bas, N.haut, hN);
  if (hN > 0.01) {
    // nappe sur les deux faces
    surX(add, 'lum', (-12 + 9) / 2, (N.bas + yTop) / 2, 21, yTop - N.bas, COUL.nappe, 0.003, 0.004);
    surZ(add, 'lum', (-11 + 4) / 2, (N.bas + yTop) / 2, 15, yTop - N.bas, COUL.nappe, 0.003, 0.004);
    for (let i = 0; i < 84; i++) {
      const z = -12 + i * 0.25 + 0.125;
      surX(add, 'lum', z, yTop - 0.012 + 0.012 * Math.sin(f * 0.18 + i * 0.9), 0.25, 0.03, COUL.nappeHaut, 0.003, 0.006);
    }
    for (let i = 0; i < 60; i++) {
      const x = -11 + i * 0.25 + 0.125;
      surZ(add, 'lum', x, yTop - 0.012 + 0.012 * Math.sin(f * 0.18 + i * 0.9), 0.25, 0.03, COUL.nappeHaut, 0.003, 0.006);
    }
    // reflets qui scintillent
    for (let i = 0; i < 26; i++) {
      const on = ((f + i * 13) % 40) < 8;
      if (!on) continue;
      const y = N.bas + 0.06 + H(i, 1, 111) * (yTop - N.bas - 0.12);
      if (i % 2) surX(add, 'lum', -3 + H(i, 2, 111) * 12, y, 0.08, 0.03, '#d8f1ff', 0.003, 0.008);
      else surZ(add, 'lum', -8 + H(i, 3, 111) * 11.5, y, 0.08, 0.03, '#d8f1ff', 0.003, 0.008);
    }
  }
  // l'eau descend sous les drains et s'éclaircit
  const front = seg(filtration, 0.12, 0.8);
  const y0 = D.bas, y1 = N.haut, Hh = y0 - y1;
  const yFront = y0 - front * Hh;
  const colonnes: { face: 'x' | 'z'; u: number }[] = [...D.z.map((z) => ({ face: 'x' as const, u: z })), ...Array.from({ length: 13 }, (_, i) => ({ face: 'z' as const, u: 3.5 - 0.9 * i }))];
  colonnes.forEach((col, ci) => {
    const pose1 = col.face === 'x' ? surX : surZ;
    // ruban humide (dégradé gris → bleu)
    const n = 15;
    for (let j = 0; j < n; j++) {
      const ya = y0 - (j * Hh) / n, yb = y0 - ((j + 1) * Hh) / n;
      if (ya < yFront) break;
      const bas = Math.max(yb, yFront), t = (j + 0.5) / n;
      const larg = 0.2 + 0.06 * Math.sin(j * 1.7 + ci);
      pose1(add, 'voile', col.u + 0.03 * Math.sin(j * 0.9 + ci * 2), (ya + bas) / 2, larg, ya - bas, melange(COUL.grisBrunClair, COUL.bleuLimpide, Math.pow(t, 0.8)), 0.003, 0.003);
    }
    // gouttes
    for (let m = 0; m < 3; m++) {
      const t = (((f / 42 + m / 3 + H(ci, m, 112)) % 1) + 1) % 1;
      const y = y0 - t * Hh;
      if (y < yFront) continue;
      pose1(add, 'lum', col.u + 0.04 * Math.sin(t * 9 + ci), y, 0.04, 0.05, melange(COUL.grisBrunClair, COUL.bleuLimpide, Math.pow(t, 0.7) * 1.1), 0.003, 0.012);
      // ronds dans l'eau à l'arrivée
      if (front >= 1 && t > 0.93) {
        const r = (t - 0.93) / 0.07;
        pose1(add, 'lum', col.u - 0.08 * r, y1 + 0.02, 0.03, 0.02, '#e8f7ff', 0.003, 0.012);
        pose1(add, 'lum', col.u + 0.08 * r, y1 + 0.02, 0.03, 0.02, '#e8f7ff', 0.003, 0.012);
      }
    }
  });
}
