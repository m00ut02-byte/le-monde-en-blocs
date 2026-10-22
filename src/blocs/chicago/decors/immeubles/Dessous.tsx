import React, { useMemo } from 'react';
import * as THREE from 'three';
import type { V3 } from '../../../kit/camera';
import { ItemBois, ItemVerin, LIT_CALE, LotBois, LotVerins, piecesCalage, piecesPoutre, VERIN } from '../../objets/Verin';
import { cubeUnite, h, mat, matPure, texTerre } from './outils';

// LE DESSOUS D'UN IMMEUBLE QU'ON SOULÈVE (repère monde) : poutres sous les murs (elles montent avec l'immeuble),
// vérins à vis posés sur des cales (la vis sort, puis on recale : chaque vérin a sa phase), piles de cales en croix
// qui suivent la montée, terre battue au fond et LUMIÈRE DU JOUR qui passe dessous par l'arrière.
// Le dessous de l'immeuble est à y = levee. Capacités constantes : rien n'est reconstruit d'une image à l'autre.

export type RangeeDessous = { /** le long de X (z fixe) ou de Z (x fixe) */ axe: 'x' | 'z'; at: number; de: number; a: number; pas: number };

export type PropsDessous = {
  x0: number;
  x1: number;
  /** façade (avant) et fond (arrière) */
  z0: number;
  z1: number;
  levee: number;
  /** rangées de vérins ; défaut : sous la façade (serrée), deux rangées intérieures, le fond et les côtés */
  rangees?: RangeeDessous[];
  /** lumière du jour qui passe dessous, 0 → 1 */
  lumiere?: number;
  /** tour des vis (radians) ajouté à celui qui suit la sortie */
  tour?: number;
};

const SECTION = 0.3;

/** Rangées par défaut d'une emprise. */
export function rangeesParDefaut(x0: number, x1: number, z0: number, z1: number): RangeeDessous[] {
  const zm = [z0 + (z1 - z0) / 3, z0 + (2 * (z1 - z0)) / 3];
  return [
    { axe: 'x', at: z0 - 0.35, de: x0 + 0.5, a: x1 - 0.5, pas: 0.95 },
    { axe: 'x', at: zm[0], de: x0 + 0.9, a: x1 - 0.9, pas: 1.9 },
    { axe: 'x', at: zm[1], de: x0 + 0.9, a: x1 - 0.9, pas: 1.9 },
    { axe: 'x', at: z1 + 0.35, de: x0 + 0.5, a: x1 - 0.5, pas: 1.9 },
    { axe: 'z', at: x0 + 0.35, de: z0 - 1.6, a: z1 + 1.6, pas: 1.9 },
    { axe: 'z', at: x1 - 0.35, de: z0 - 1.6, a: z1 + 1.6, pas: 1.9 },
  ];
}

type Point = { p: V3; axe: 'x' | 'z'; i: number };

/** Base d'un vérin (dessus de sa pile de cales, négatif = au fond d'un trou) et sortie de sa vis. */
export function etatVerin(levee: number, phase: number): { base: number; sortie: number } {
  const H = levee - SECTION; // dessus de la tête = dessous de la poutre
  const reste = H - VERIN.fermee - phase;
  const c = phase + VERIN.course * Math.floor(reste / VERIN.course);
  return { base: c, sortie: Math.max(0, Math.min(1, (H - VERIN.fermee - c) / VERIN.course)) };
}

export const DessousLevage: React.FC<PropsDessous> = ({ x0, x1, z0, z1, levee, rangees, lumiere = 1, tour = 0 }) => {
  const R = useMemo(() => rangees ?? rangeesParDefaut(x0, x1, z0, z1), [rangees, x0, x1, z0, z1]);
  const points = useMemo(() => {
    const out: Point[] = [];
    R.forEach((r, j) => {
      const n = Math.max(1, Math.floor((r.a - r.de) / r.pas + 1e-6) + 1);
      const sens = r.a >= r.de ? 1 : -1;
      for (let i = 0; i < n; i++) {
        const u = r.de + sens * r.pas * i;
        out.push({ p: r.axe === 'x' ? [u, 0, r.at] : [r.at, 0, u], axe: r.axe, i: i + j * 97 });
      }
    });
    return out;
  }, [R]);
  // piles de sûreté : derrière la façade, entre les rangées
  const piles = useMemo(() => {
    const out: V3[] = [];
    const n = Math.max(2, Math.round((x1 - x0) / 3.8));
    for (let i = 0; i < n; i++) {
      const x = x0 + ((i + 0.5) * (x1 - x0)) / n;
      out.push([x, 0, z0 - 1.55]);
      out.push([x + 0.9, 0, z0 + (z1 - z0) * 0.5]);
    }
    return out;
  }, [x0, x1, z0, z1]);

  const L = Math.max(0, levee);
  const visible = L > 0.02;
  // poutres sous les murs (montent avec l'immeuble), une par rangée
  const bois: ItemBois[] = [];
  R.forEach((r) => {
    const lon = Math.abs(r.a - r.de) + (r.axe === 'x' ? 0.9 : 0.6);
    const mil = (r.a + r.de) / 2;
    const pos: V3 = r.axe === 'x' ? [mil, L - SECTION, r.at] : [r.at, L - SECTION, mil];
    const pieces = piecesPoutre({ position: pos, longueur: lon, lacet: r.axe === 'x' ? 0 : 90 });
    for (let k = 0; k < 9; k++) bois.push(pieces[k] ? { ...pieces[k], cache: !visible } : { centre: [0, 0, 0], taille: [0, 0, 0], cache: true });
  });
  // vérins sur leurs cales
  const verins: ItemVerin[] = points.map((pt) => {
    const phase = LIT_CALE * (pt.i % 4);
    const { base, sortie } = etatVerin(L, phase);
    const lacet = (pt.axe === 'x' ? 0 : Math.PI / 2) + (h(pt.i, 1, 701) - 0.5) * 0.5;
    const cales = piecesCalage({ position: [pt.p[0], 0, pt.p[2]], hauteur: Math.max(0, base), largeur: 0.62, pieces: 2, lacet: (lacet * 180) / Math.PI + 45, max: 8, graine: pt.i });
    for (const c of cales) bois.push(visible ? c : { ...c, cache: true });
    return { at: [pt.p[0], base, pt.p[2]], lacet, tour: tour + sortie * 9 + h(pt.i, 2, 702) * 6, sortie, barre: h(pt.i, 3, 703) > 0.35, cache: !visible || L - SECTION < 0.05 };
  });
  for (const [k, p] of piles.entries()) {
    const cales = piecesCalage({ position: p, hauteur: L - 0.01, largeur: 1.0, pieces: 3, lacet: (h(k, 4, 704) - 0.5) * 20, max: 13, graine: 50 + k });
    for (const c of cales) bois.push(visible ? c : { ...c, cache: true });
  }

  const lx = x1 - x0, lz = z0 - z1;
  return (
    <group>
      {/* terre battue sous l'immeuble (2 cm sous la chaussée de la rue) */}
      <mesh geometry={cubeUnite()} material={matTerre(lx, lz)} position={[(x0 + x1) / 2, -0.17, (z0 + z1) / 2]} scale={[lx + 0.6, 0.3, lz + 0.6]} receiveShadow />
      <LotBois items={bois} />
      <LotVerins items={verins} />
      {/* jour qui passe dessous, par l'arrière (plan juste derrière le mur du fond, vu seulement par la fente) */}
      {visible && lumiere > 0 ? <mesh geometry={plan} material={matPure('#ffe6bc', 2 * lumiere)} position={[(x0 + x1) / 2, L / 2, z1 - 0.05]} scale={[lx, L, 1]} /> : null}
    </group>
  );
};

const plan = new THREE.PlaneGeometry(1, 1);
const matsTerre = new Map<string, THREE.MeshStandardMaterial>();
function matTerre(lx: number, lz: number) {
  const cle = `${lx}/${lz}`;
  let m = matsTerre.get(cle);
  if (!m) {
    const t = texTerre().clone();
    t.repeat.set(lx + 0.6, lz + 0.6);
    t.needsUpdate = true;
    m = mat('#ffffff', { map: t, rugosite: 1 }).clone();
    m.map = t;
    matsTerre.set(cle, m);
  }
  return m;
}
