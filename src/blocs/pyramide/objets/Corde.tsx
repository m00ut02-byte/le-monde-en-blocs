import React from 'react';
import * as THREE from 'three';
import type { V3 } from '../../kit/camera';
import { matiereUnie } from './pave';

// Corde épaisse en fibres végétales : une chaîne de petits pavés TENDUE le long d'une polyligne
// (l'attache du traîneau, puis les mains de chaque haleur…). Jamais souple : chaque tronçon est une
// droite. À chaque à-coup, elle frémit (vibration amortie, nulle aux points tenus, maximale entre eux).
// Les maillons sont comptés depuis le PREMIER point : quand il avance (le traîneau), le motif de la
// corde avance avec lui et file entre les mains, sans jamais « nager ».

// fibres végétales (papyrus, palmier) : un blond grisé (le soleil rasant le dore), plus sombre que le calcaire, plus clair que le bois
export const COULEURS_CORDE: [string, string, string] = ['#a39274', '#786950', '#b8a98b'];

export type PropsCorde = {
  /** polyligne en unités monde, au moins 2 points (ex. [attache du traîneau, main 1, main 2, …]) */
  points: V3[];
  /** image courante (pour le frémissement) */
  f?: number;
  /** images des à-coups : la corde frémit après chacun */
  aCoups?: number[];
  /** épaisseur en unités (défaut 0,075) */
  epaisseur?: number;
  /** longueur d'un maillon en unités (défaut 0,14) */
  pas?: number;
  /** amplitude du frémissement en unités (défaut 0,014 : la corde vibre sans jamais onduler ; 0 = corde immobile) */
  fremissement?: number;
  /** [fibre claire, fibre sombre, reflet] */
  couleurs?: [string, string, string];
  /** la corde projette une ombre (défaut true) */
  ombre?: boolean;
};

const cube = new THREE.BoxGeometry(1, 1, 1);
const AXE_Z = new THREE.Vector3(0, 0, 1);

type Troncon = { a: THREE.Vector3; b: THREE.Vector3; dir: THREE.Vector3; long: number; debut: number; n1: THREE.Vector3; n2: THREE.Vector3 };

/** Décalage transversal d'un point de la corde (frémissement) : nul aux extrémités du tronçon. */
function fremir(tr: Troncon, i: number, u: number, f: number, aCoups: number[], amp: number): THREE.Vector3 {
  const out = new THREE.Vector3();
  if (amp <= 0) return out;
  const ventre = Math.sin(Math.PI * u);
  const portee = Math.min(1.3, 0.35 + tr.long / 2.2); // un long tronçon vibre plus qu'un court
  let a1 = 0, a2 = 0;
  for (const a of aCoups) {
    const dt = (f - a) / 30;
    if (dt < 0 || dt > 1.2) continue;
    const e = Math.exp(-5.2 * dt);
    a1 += e * Math.sin(2 * Math.PI * 9 * dt + i * 1.7);
    a2 += e * Math.sin(2 * Math.PI * 6.1 * dt + i * 2.9 + 1) * 0.5;
  }
  // tension : tremblement permanent, à peine visible
  a1 += 0.06 * Math.sin(f * 1.9 + i * 2.3);
  out.addScaledVector(tr.n1, a1 * amp * portee * ventre).addScaledVector(tr.n2, a2 * amp * portee * ventre);
  return out;
}

export const Corde: React.FC<PropsCorde> = ({ points, f = 0, aCoups = [], epaisseur = 0.075, pas = 0.14, fremissement = 0.014, couleurs = COULEURS_CORDE, ombre = true }) => {
  if (points.length < 2) return null;
  // tronçons droits entre les points
  const troncons: Troncon[] = [];
  let cumul = 0;
  for (let i = 0; i + 1 < points.length; i++) {
    const a = new THREE.Vector3(...points[i]), b = new THREE.Vector3(...points[i + 1]);
    const long = a.distanceTo(b);
    if (long < 1e-4) continue;
    const dir = b.clone().sub(a).divideScalar(long);
    // n1 : la perpendiculaire la plus verticale ; n2 : l'horizontale en travers
    const n2 = new THREE.Vector3(0, 1, 0).cross(dir);
    if (n2.lengthSq() < 1e-6) n2.set(1, 0, 0);
    n2.normalize();
    const n1 = dir.clone().cross(n2).normalize();
    troncons.push({ a, b, dir, long, debut: cumul, n1, n2 });
    cumul += long;
  }
  const maillons: React.ReactNode[] = [];
  troncons.forEach((tr, i) => {
    const point = (d: number) => {
      const u = Math.min(1, Math.max(0, (d - tr.debut) / tr.long));
      return tr.a.clone().addScaledVector(tr.dir, u * tr.long).add(fremir(tr, i, u, f, aCoups, fremissement));
    };
    // maillons : bornes aux multiples de `pas` depuis le début de la corde, coupés aux points
    const k0 = Math.floor(tr.debut / pas + 1e-6);
    const k1 = Math.ceil((tr.debut + tr.long) / pas - 1e-6);
    for (let k = k0; k < k1; k++) {
      const d0 = Math.max(tr.debut, k * pas), d1 = Math.min(tr.debut + tr.long, (k + 1) * pas);
      if (d1 - d0 < 0.012) continue;
      const p0 = point(d0), p1 = point(d1);
      const axe = p1.clone().sub(p0);
      const L = axe.length();
      axe.divideScalar(L);
      // torsade : un maillon sur deux est plus fin, plus sombre et tourné d'un huitième de tour
      const pair = k % 2 === 0;
      const q = new THREE.Quaternion().setFromUnitVectors(AXE_Z, axe).multiply(new THREE.Quaternion().setFromAxisAngle(AXE_Z, pair ? 0 : Math.PI / 4));
      const e = epaisseur * (pair ? 1 : 0.85);
      const couleur = pair ? (k % 6 === 0 ? couleurs[2] : couleurs[0]) : couleurs[1];
      maillons.push(
        <mesh key={`${i}-${k}`} geometry={cube} material={matiereUnie(couleur, 0)} position={[(p0.x + p1.x) / 2, (p0.y + p1.y) / 2, (p0.z + p1.z) / 2]} quaternion={q} scale={[e, e, L + 0.012]} castShadow={ombre} receiveShadow />,
      );
    }
  });
  return <>{maillons}</>;
};

/** Longueur totale d'une polyligne (pratique pour répartir des mains le long de la corde). */
export function longueurCorde(points: V3[]): number {
  let l = 0;
  for (let i = 0; i + 1 < points.length; i++) l += Math.hypot(points[i + 1][0] - points[i][0], points[i + 1][1] - points[i][1], points[i + 1][2] - points[i][2]);
  return l;
}
