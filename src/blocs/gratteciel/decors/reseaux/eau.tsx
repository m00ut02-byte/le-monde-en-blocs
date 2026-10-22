import React from 'react';
import { EtatDeformation, SuitTour } from '../deformation';
import { COLONNE, DERIVATION, ETAGES_TECHNIQUES, EVIER, GAINE, NIVEAU_VILLE, RESERVOIR, yDalle } from './cotes';
import { clamp01, hh, lin, lisse, pave, Piece, Pieces } from './pieces';

// Réseau d'eau du gratte-ciel (S10) : colonne montante ouverte en long dans la gaine, 4 pompes et 4 réservoirs aux
// étages techniques 20/40/60/80, évier et robinet au 95e. Tout est modélisé au repos et suit la tour (Pieces).

const ACIER = '#7d868f';
const ACIER_FOND = '#363c44';
const COUDE = '#68717a';
const EAU = '#2fa6ff';
const EAU_CLAIRE = '#a6e1ff';
const BETON_GAINE = '#8b877f';
const CUVE = '#2d5a8e';
const CUVE_FOND = '#223f63';
const CUVE_TRANCHE = '#5d86b3';

const E = 0.14; // épaisseur de paroi des tuyaux

/** tuyau vertical ouvert vers la caméra (+Z) */
function tubeV(o: Piece[], x: number, y0: number, y1: number, z: number, W: number) {
  o.push(pave(x - W / 2 + E, x + W / 2 - E, y0, y1, z - W / 2, z - W / 2 + E, ACIER_FOND));
  o.push(pave(x - W / 2, x - W / 2 + E, y0, y1, z - W / 2, z + W / 2, ACIER));
  o.push(pave(x + W / 2 - E, x + W / 2, y0, y1, z - W / 2, z + W / 2, ACIER));
}
/** tuyau horizontal (le long de X) ouvert vers la caméra */
function tubeH(o: Piece[], x0: number, x1: number, y: number, z: number, W: number, a?: number) {
  o.push(pave(x0, x1, y - W / 2 + E, y + W / 2 - E, z - W / 2, z - W / 2 + E, ACIER_FOND, undefined, a));
  o.push(pave(x0, x1, y - W / 2, y - W / 2 + E, z - W / 2, z + W / 2, ACIER, undefined, a));
  o.push(pave(x0, x1, y + W / 2 - E, y + W / 2, z - W / 2, z + W / 2, ACIER, undefined, a));
}
const eauV = (x: number, y0: number, y1: number, z: number, W: number, c = EAU): Piece =>
  pave(x - W / 2 + E + 0.05, x + W / 2 - E - 0.05, y0, y1, z - W / 2 + E + 0.05, z + W / 2 - 0.1, c, 'eau');
const eauH = (x0: number, x1: number, y: number, z: number, W: number, a?: number): Piece =>
  pave(Math.min(x0, x1), Math.max(x0, x1), y - W / 2 + E + 0.05, y + W / 2 - E - 0.05, z - W / 2 + E + 0.05, z + W / 2 - 0.1, EAU, 'eau', a);

const ease = (t: number) => {
  const u = clamp01(t);
  return u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2;
};

/** Avancement de l'eau pour `pompes` (0…1) : hauteur de tête dans la colonne, dérivations, niveaux, pompes allumées. */
export function etatEau(pompes: number) {
  const p = clamp01(pompes);
  let tete = NIVEAU_VILLE;
  const etages = ETAGES_TECHNIQUES.map((n, k) => {
    const Y = yDalle(n);
    const u = clamp01((p - k / 4) * 4);
    const dernier = k === 3;
    const finMontee = dernier ? 0.45 : 0.55;
    const depart = k === 0 ? NIVEAU_VILLE : yDalle(ETAGES_TECHNIQUES[k - 1]) + DERIVATION;
    if (u > 0.1) tete = depart + (Y + DERIVATION - depart) * ease(lin(0.1, finMontee, u));
    const derivation = dernier ? lin(0.45, 0.52, u) : lin(0.55, 0.65, u);
    const niveau = 0.8 * (dernier ? lisse(0.5, 0.75, u) : lisse(0.62, 0.98, u));
    const verse = derivation >= 1 && niveau > 0.001 && niveau < 0.799;
    if (dernier && u > 0.72) tete = Y + DERIVATION + (COLONNE.haut - (Y + DERIVATION)) * ease(lin(0.72, 1, u));
    return { n, Y, u, allume: lisse(0.04, 0.12, u), derivation, niveau, verse };
  });
  return { tete, etages, arrivee: lin(0.98, 1, p) };
}

function palierPompe(o: Piece[], f: number, k: number, e: ReturnType<typeof etatEau>['etages'][number]) {
  const { Y, u, allume } = e;
  const a = Y + 1;
  const x = COLONNE.x;
  // socle, corps de pompe (enveloppe la colonne), brides
  o.push(pave(x - 1.4, x + 3.4, Y + 0.02, Y + 0.22, -11.4, -8.6, '#585d63', undefined, a));
  const sq = 1 + 0.08 * Math.sin(Math.PI * lin(0.04, 0.14, u)) ; // petit sursaut au démarrage
  const vib = allume * 0.015 * Math.sin(f * 2.3 + k);
  const hC = 1.68 * sq;
  o.push(pave(x - 1.1, x + 1.1, Y + 0.22, Y + 0.22 + hC, -11.1, -8.75, '#3f7d5c', undefined, a));
  o.push(pave(x - 1.25, x + 1.25, Y + 0.22 + hC - 0.16, Y + 0.22 + hC + 0.04, -11.2, -8.66, '#356a4e', undefined, a));
  o.push(pave(x - 1.25, x + 1.25, Y + 0.24, Y + 0.44, -11.2, -8.66, '#356a4e', undefined, a));
  // voyant (clignote au démarrage puis reste vert)
  const yv = Y + 0.22 + hC + 0.04;
  const allumeV = u > 0.14 || (u > 0.04 && f % 6 < 3);
  o.push(pave(x - 0.18, x + 0.18, yv, yv + 0.36, -10.1, -9.74, allumeV ? '#5cff8d' : '#2d3b30', allumeV ? 'lum' : undefined, a));
  // moteur à droite
  const xm0 = x + 1.1;
  const xm1 = x + 3.1;
  o.push(pave(xm0, xm1, Y + 0.24 + vib, Y + 1.46 + vib, -10.7, -9.1, '#4a535c', undefined, a));
  for (let j = 0; j < 4; j++) {
    const xx = xm0 + 0.3 + j * 0.45;
    o.push(pave(xx, xx + 0.12, Y + 1.46 + vib, Y + 1.56 + vib, -10.6, -9.2, '#3c444c', undefined, a));
  }
  // volant qui tourne (face caméra)
  const cx = (xm0 + xm1) / 2;
  const cy = Y + 0.91 + vib;
  const th = f * 0.32 * allume;
  const R = 0.52;
  for (let j = 0; j < 8; j++) {
    const ph = th + (j * Math.PI) / 4;
    const d = j % 2 ? 0.09 : 0.1;
    o.push({ p: [cx + R * Math.cos(ph), cy + R * Math.sin(ph), -8.95 + d / 2], s: [0.42, 0.12, d], c: '#c4462e', r: [0, 0, ph + Math.PI / 2], a });
  }
  o.push({ p: [cx, cy, -8.9], s: [1.0, 0.09, 0.06], c: '#d8a23a', r: [0, 0, th], a });
  o.push({ p: [cx, cy, -8.91], s: [1.0, 0.09, 0.04], c: '#d8a23a', r: [0, 0, th + Math.PI / 2], a });
  o.push(pave(cx - 0.11, cx + 0.11, cy - 0.11, cy + 0.11, -8.98, -8.83, '#3a3f45', undefined, a));
}

function palierReservoir(o: Piece[], f: number, e: ReturnType<typeof etatEau>['etages'][number]) {
  const { Y, derivation, niveau, verse } = e;
  const a = Y + 1.5;
  const { x0, x1, z0, z1, h } = RESERVOIR;
  const yb = Y + 0.02;
  const yh = yb + h;
  // cuve ouverte vers la caméra (fond, côtés, sol), tranches claires
  o.push(pave(x0 + 0.2, x1 - 0.2, yb + 0.2, yh, z0, z0 + 0.2, CUVE_FOND, undefined, a));
  o.push(pave(x0, x0 + 0.2, yb, yh, z0, z1, CUVE, undefined, a));
  o.push(pave(x1 - 0.2, x1, yb, yh, z0, z1, CUVE, undefined, a));
  o.push(pave(x0 + 0.2, x1 - 0.2, yb, yb + 0.2, z0, z1, CUVE, undefined, a));
  o.push(pave(x0 - 0.04, x0 + 0.24, yh, yh + 0.08, z0 - 0.04, z1 + 0.04, CUVE_TRANCHE, undefined, a));
  o.push(pave(x1 - 0.24, x1 + 0.04, yh, yh + 0.08, z0 - 0.04, z1 + 0.04, CUVE_TRANCHE, undefined, a));
  // eau de la cuve
  const xm = (x0 + x1) / 2;
  const top = yb + 0.22 + niveau * 2.6;
  if (niveau > 0.002) {
    const vague = verse ? 0.03 * Math.sin(f * 0.9) : 0;
    o.push(pave(x0 + 0.25, x1 - 0.25, yb + 0.22, top + vague, z0 + 0.25, z1 - 0.12, EAU, 'eau', a));
    o.push(pave(x0 + 0.27, x1 - 0.27, top + vague - 0.04, top + vague + 0.03, z0 + 0.27, z1 - 0.14, EAU_CLAIRE, 'eau', a));
  }
  // dérivation : té sur la colonne, tuyau vers la gauche, coude, retour vers le fond, bec au-dessus de la cuve
  const D = Y + DERIVATION;
  const W = 0.7;
  const x = COLONNE.x;
  o.push(pave(x - 0.95, x + 0.95, D - 0.55, D + 0.55, -10.92, -9.08, COUDE, undefined, a));
  tubeH(o, xm + 0.43, x - 0.95, D, COLONNE.z, W, a);
  o.push(pave(xm - 0.43, xm + 0.43, D - 0.43, D + 0.43, -10.46, -9.56, COUDE, undefined, a));
  o.push(pave(xm - 0.25, xm + 0.25, D - 0.25, D + 0.25, -16.25, -10.46, ACIER, undefined, a));
  o.push(pave(xm - 0.2, xm + 0.2, yh + 0.06, D - 0.25, -16.2, -15.8, ACIER, undefined, a));
  if (derivation > 0) o.push(eauH(x - 0.8, x - 0.8 - (x - 0.8 - xm) * derivation, D, COLONNE.z, W, a));
  if (verse) {
    const yb2 = top - 0.1;
    const yh2 = yh + 0.06;
    o.push(pave(xm - 0.12, xm + 0.12, yb2, yh2, -16.12, -15.88, EAU, 'eau', a));
    for (let j = 0; j < 3; j++) {
      const t = ((f * 0.09 + j / 3) % 1);
      o.push(pave(xm - 0.13, xm + 0.13, yh2 - t * (yh2 - yb2) - 0.08, yh2 - t * (yh2 - yb2), -15.87, -15.85, EAU_CLAIRE, 'eau', a));
    }
  }
}

function evier(o: Piece[], f: number, robinet: number, arrivee: number) {
  const Y = EVIER.y;
  const a = Y + 1;
  const P = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, c: string, k?: Piece['k']) => o.push(pave(x0, x1, Y + y0, Y + y1, z0, z1, c, k, a));
  // meuble, portes, boutons
  P(-15.4, -12.6, 0.02, 0.58, -17, -15.0, '#7a5a3c');
  P(-15.3, -14.05, 0.08, 0.52, -15.0, -14.96, '#8f6d49');
  P(-13.95, -12.7, 0.08, 0.52, -15.0, -14.96, '#8f6d49');
  P(-14.22, -14.14, 0.36, 0.44, -14.96, -14.92, '#c9a24a');
  P(-13.86, -13.78, 0.36, 0.44, -14.96, -14.92, '#c9a24a');
  // cuve émaillée (jupes) + fond
  const EM = '#b5bec5';
  P(-15.4, -12.6, 0.58, 0.9, -15.2, -15.0, EM);
  P(-15.4, -12.6, 0.58, 0.9, -17, -16.8, EM);
  P(-15.4, -15.2, 0.58, 0.9, -16.8, -15.2, EM);
  P(-12.8, -12.6, 0.58, 0.9, -16.8, -15.2, EM);
  P(-15.2, -12.8, 0.58, 0.62, -16.8, -15.2, '#a3adb5');
  // plan de travail en pierre (4 bandes autour du trou)
  const PL = '#8e8983';
  P(-15.45, -12.55, 0.9, 1.0, -15.4, -14.95, PL);
  P(-15.45, -12.55, 0.9, 1.0, -17.05, -16.6, PL);
  P(-15.45, -15.0, 0.9, 1.0, -16.6, -15.4, PL);
  P(-13.0, -12.55, 0.9, 1.0, -16.6, -15.4, PL);
  // crédence carrelée
  for (let i = 0; i < 6; i++) for (let j = 0; j < 3; j++) {
    const c = (i + j) % 2 ? '#6f98a3' : '#7ea7b0';
    P(-15.7 + i * 0.566, -15.7 + (i + 1) * 0.566, 1.0 + j * 0.3, 1.3 + j * 0.3, -17.3, -17.1 - ((i + j) % 2) * 0.02, c);
  }
  // arrivée d'eau : coude en haut de la colonne et tuyau vers le meuble
  P(-15.25, -14.75, 0.35, 0.85, -10.25, -9.75, COUDE);
  P(-15.18, -14.82, 0.42, 0.78, -16.9, -10.25, ACIER);
  // robinet chromé (secoué quand il crachote)
  const crache = robinet > 0.08 && robinet < 0.55;
  const coup = crache && (Math.floor(f / 6) % 3 === 0) && f % 6 < 2 ? 1 : 0;
  const jx = coup * 0.012;
  const CH = '#9ba5ae';
  P(-14.12 + jx, -13.88 + jx, 1.0, 1.5, -16.92, -16.68, CH);
  P(-14.08 + jx, -13.92 + jx, 1.42, 1.54, -16.8, -16.0, CH);
  P(-14.09 + jx, -13.91 + jx, 1.32, 1.46, -16.12, -15.94, CH);
  // manette : tourne d'un quart pour ouvrir
  const ang = -Math.PI / 2 + (lisse(0.02, 0.1, robinet) * Math.PI) / 2.6;
  const L = 0.34;
  o.push({ p: [-14 + jx + Math.sin(ang) * L * 0.5, Y + 1.61, -16.8 + Math.cos(ang) * L * 0.5], s: [0.06, 0.05, L], c: CH, r: [0, ang, 0], a });
  o.push({ p: [-14 + jx + Math.sin(ang) * L, Y + 1.615, -16.8 + Math.cos(ang) * L], s: [0.08, 0.07, 0.08], c: '#c0392b', r: [0, ang, 0], a });
  P(-14.06 + jx, -13.94 + jx, 1.5, 1.585, -16.86, -16.74, '#7d878f');
  // eau de la cuve de l'évier
  const bx = EVIER.bec[0];
  const bz = EVIER.bec[2];
  const coule = lin(0.55, 0.62, robinet) * (0.55 + 0.45 * arrivee);
  const hEau = 0.14 * lisse(0.6, 1, robinet);
  const surf = 0.625 + hEau;
  if (hEau > 0.004) P(-15.15, -12.85, 0.625, surf, -16.75, -15.25, EAU, 'eau');
  // gouttes qui tombent quand ça crachote
  if (crache) {
    for (let i = Math.floor(f / 6) - 3; i <= Math.floor(f / 6); i++) {
      if (i < 0 || hh(i, 3) > 0.62) continue;
      const t = f - i * 6;
      const y = 1.3 - 0.003 * t * t;
      if (y < 0.64) continue;
      const s = 0.05 + 0.03 * hh(i, 5);
      P(bx - s / 2, bx + s / 2, y - s, y, bz - s / 2, bz + s / 2, EAU, 'eau');
    }
  }
  // filet franc qui coule, rayures qui descendent, éclaboussures
  if (coule > 0.001) {
    const w = 0.12 * coule * (robinet < 0.62 ? 0.75 + 0.25 * Math.sin(f * 1.7) : 1);
    const ondule = 0.006 * Math.sin(f * 0.8);
    P(bx - w / 2 + ondule, bx + w / 2 + ondule, surf - 0.05, 1.33, bz - w / 2, bz + w / 2, EAU, 'eau');
    for (let j = 0; j < 3; j++) {
      const t = (f * 0.07 + j / 3) % 1;
      const y1 = 1.3 - t * (1.3 - surf);
      P(bx - w / 2 - 0.01, bx + w / 2 + 0.01, y1 - 0.07, y1, bz + w / 2 - 0.02, bz + w / 2 + 0.01, EAU_CLAIRE, 'eau');
    }
    for (let j = 0; j < 6; j++) {
      const t = ((f + j * 3.3) % 10) / 10;
      const dir = (j / 6) * Math.PI * 2 + 0.4;
      const r = 0.08 + 0.18 * t;
      const y = surf + 0.22 * Math.sin(Math.PI * t) * coule;
      const s = 0.035 * (1 - t * 0.5);
      P(bx + Math.cos(dir) * r - s, bx + Math.cos(dir) * r + s, y, y + 2 * s, bz + Math.sin(dir) * r * 0.7 - s, bz + Math.sin(dir) * r * 0.7 + s, EAU_CLAIRE, 'eau');
    }
  }
}

/** Petits souffles d'air (translucides) quand le robinet crachote : dans le repère du 95e. */
const Souffles: React.FC<{ f: number; robinet: number }> = ({ f, robinet }) => {
  if (!(robinet > 0.08 && robinet < 0.55)) return null;
  const [bx, by, bz] = EVIER.bec;
  const out: React.ReactNode[] = [];
  for (let i = Math.floor(f / 6) - 2; i <= Math.floor(f / 6); i++) {
    if (i < 0 || hh(i, 3) <= 0.55) continue;
    const t = f - i * 6;
    if (t > 11) continue;
    const s = 0.05 + 0.02 * t;
    out.push(
      <mesh key={i} position={[bx + 0.04 * Math.sin(i), by - 0.05 - 0.01 * t, bz + 0.04 + 0.025 * t]} scale={s}>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial color="#c3d2de" transparent opacity={0.55 * (1 - t / 12)} depthWrite={false} roughness={1} />
      </mesh>,
    );
  }
  return <>{out}</>;
};

export const ReseauEau: React.FC<{
  /** image globale */
  f: number;
  deformation: EtatDeformation;
  /** 0…1 : 0,02-0,1 la manette tourne ; 0,1-0,55 le robinet crachote (gouttes, souffles d'air) ; 0,55-0,62 l'eau arrive ; jusqu'à 1 elle coule et remplit la cuve */
  robinet?: number;
  /** 0…1 : les 4 pompes s'allument de bas en haut, l'eau monte par paliers et remplit les réservoirs ; à 1 elle atteint le 95e */
  pompes?: number;
}> = ({ f, deformation, robinet = 0, pompes = 0 }) => {
  const o: Piece[] = [];
  const ee = etatEau(pompes);
  const techniques = new Set<number>(ETAGES_TECHNIQUES);
  // fond de gaine (béton plus sombre) étage par étage, ouvert aux étages techniques
  for (let n = 0; n < 96; n++) {
    if (techniques.has(n)) continue;
    o.push(pave(GAINE.x0, GAINE.x1, 4 * n + 0.4, 4 * n + 4, -12.3, -12.08, BETON_GAINE));
  }
  // colonne montante ouverte, eau jusqu'à la tête, rayures qui montent quand les pompes tournent
  tubeV(o, COLONNE.x, COLONNE.bas, COLONNE.haut, COLONNE.z, COLONNE.W);
  o.push(pave(COLONNE.x - 0.92, COLONNE.x + 0.92, COLONNE.haut, COLONNE.haut + 0.16, -10.92, -9.08, COUDE, undefined, COLONNE.haut));
  const bas = COLONNE.bas + 0.05;
  o.push(eauV(COLONNE.x, bas, ee.tete, COLONNE.z, COLONNE.W));
  const pas = 2.6;
  const decal = pompes > 0 ? (f * 0.35) % pas : 0;
  for (let y = bas + decal; y + 0.5 < ee.tete; y += pas) {
    o.push(pave(COLONNE.x - 0.35, COLONNE.x + 0.35, y, y + 0.5, -9.28, -9.25, EAU_CLAIRE, 'eau'));
  }
  ee.etages.forEach((e, k) => {
    palierPompe(o, f, k, e);
    palierReservoir(o, f, e);
  });
  evier(o, f, robinet, ee.arrivee);
  return (
    <group>
      <Pieces pieces={o} etat={deformation} />
      <SuitTour y={EVIER.y + 1} etat={deformation}>
        <Souffles f={f} robinet={robinet} />
      </SuitTour>
    </group>
  );
};

