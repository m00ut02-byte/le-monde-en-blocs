import React from 'react';
import * as THREE from 'three';
import { V3 } from '../fusee';
import { COTES_EQUIP } from './cotes';
import { Boite, Lot, barre, clamp01, hache, matiere, ressort, sortie as sortieC } from './lot';

// Paratonnerres : 3 mâts de 90 m qui sortent du sol en télescope (gag « boing » à chaque tronçon), reliés à leur sommet
// par des câbles en chaînette ; lueur électrique sur le mât frappé (40, 0, −50).

const P = COTES_EQUIP.paratonnerres;
const ACIER = matiere('#8b8f92', 0.55, 0.55);
const ORANGE = matiere('#b9542e', 0.6, 0.35);
const BETON = matiere('#a9a49a', 0.95, 0);
const CABLE = matiere('#2e3134', 0.6, 0.4);
const TERRE = matiere('#6e5638', 1, 0);
const ACIER_F = matiere('#8b8f92', 0.55, 0.55, '#8fb4ff');
const ORANGE_F = matiere('#b9542e', 0.6, 0.35, '#8fb4ff');
const ANNEAU = new THREE.MeshBasicMaterial({ color: '#cfe0ff' });

/** tronçons : largeur, longueur (recouvrement de 4 m), pas de déploiement */
const LARG = [1.9, 1.45, 1.05, 0.7];
const LONG = 25.5;
const PAS = 21.5;
const CIME = 4.5;

/** bas de chaque tronçon pour une sortie donnée */
function tronçons(s: number): number[] {
  const b0 = -LONG + LONG * sortieC(s / 0.32);
  const r = [b0];
  for (let j = 1; j < 4; j++) {
    const e = ressort((s - (0.26 + 0.2 * (j - 1))) / 0.24, 2.2);
    r.push(r[j - 1] - 0.1 + (PAS + 0.1) * e);
  }
  return r;
}

/** sommet (base de la pointe) du mât i pour une sortie donnée */
export function sommetParatonnerre(i: number, s = 1): V3 {
  const b = tronçons(s);
  return [P.pieds[i][0], b[3] + LONG, P.pieds[i][2]];
}

export type PropsParatonnerres = {
  f: number;
  /** 0…1 : les mâts sortent du sol en télescope, puis les câbles se tendent */
  sortie?: number;
  /** 0…1 : éclair sur le mât (40, 0, −50) : lueur qui s'éteint, anneau de courant qui descend */
  frappe?: number;
};

export const Paratonnerres: React.FC<PropsParatonnerres> = ({ f, sortie = 1, frappe = 0 }) => {
  const s = clamp01(sortie);
  const lots = { a: [] as Boite[], o: [] as Boite[], af: [] as Boite[], of: [] as Boite[], b: [] as Boite[], c: [] as Boite[], t: [] as Boite[] };
  const g = frappe <= 0 || frappe >= 1 ? 0 : (frappe < 0.06 ? frappe / 0.06 : Math.pow(1 - (frappe - 0.06) / 0.94, 1.6)) * (0.75 + 0.25 * Math.sin(f * 2.9));
  ACIER_F.emissiveIntensity = 1.3 * g;
  ORANGE_F.emissiveIntensity = 1.3 * g;
  const anneaux: Boite[] = [];
  if (s <= 0) return null;
  const bas = tronçons(s);
  const tops: V3[] = [];
  P.pieds.forEach((pd, i) => {
    const F = i === P.frappe;
    const A = F ? lots.af : lots.a, O = F ? lots.of : lots.o;
    // semelle de béton
    lots.b.push({ p: [pd[0], 0.52, pd[2]], s: [3.4, 1.0, 3.4], c: 0.95 });
    for (let j = 0; j < 4; j++) {
      const y0 = Math.max(bas[j], -LONG), y1 = bas[j] + LONG;
      if (y1 <= 0) continue;
      const lo = Math.max(y0, -2);
      // bandes : tronçon du haut orange, les autres en acier
      (j === 3 ? O : A).push({ p: [pd[0], (lo + y1) / 2, pd[2]], s: [LARG[j], y1 - lo, LARG[j]], c: 0.92 + 0.08 * j });
      // collerette au sommet du tronçon
      A.push({ p: [pd[0], y1 - 0.28, pd[2]], s: [LARG[j] + 0.3, 0.5, LARG[j] + 0.3], c: 0.8 });
    }
    const top: V3 = [pd[0], bas[3] + LONG, pd[2]];
    tops.push(top);
    if (top[1] > 0) {
      A.push({ p: [top[0], top[1] + CIME / 2, top[2]], s: [0.22, CIME, 0.22], c: 1.1 });
      O.push({ p: [top[0], top[1] + 0.55, top[2]], s: [1.0, 0.6, 1.0], c: 1 });
    }
    // gerbe de terre quand le mât perce le sol
    const u = s / 0.3;
    if (u > 0 && u < 1)
      for (let k = 0; k < 14; k++) {
        const h = i * 50 + k;
        const ang = hache(h) * Math.PI * 2, v = 6 + 6 * hache(h + 0.5), vy = 8 + 6 * hache(h + 0.7);
        const t = u * 1.6;
        const y = 0.6 + vy * t - 4.9 * t * t;
        if (y < 0.1) continue;
        const ta = 0.35 + 0.4 * hache(h + 0.9);
        lots.t.push({ p: [pd[0] + Math.cos(ang) * (1.6 + v * t), y, pd[2] + Math.sin(ang) * (1.6 + v * t)], s: [ta, ta, ta], q: new THREE.Quaternion().setFromEuler(new THREE.Euler(t * 3 + k, k, t * 2)) });
      }
    if (F && g > 0 && frappe < 0.45) {
      const ya = top[1] * (1 - frappe / 0.45);
      anneaux.push({ p: [pd[0], ya, pd[2]], s: [LARG[0] + 0.7, 1.2, LARG[0] + 0.7] });
    }
  });
  // câbles en chaînette entre les sommets, qui se déroulent d'un mât à l'autre
  const w = clamp01((s - 0.9) / 0.1);
  if (w > 0) {
    const paires = [[0, 1], [1, 2], [2, 0]];
    const NS = 30;
    for (const [a, b] of paires) {
      const A = tops[a], B = tops[b];
      const yA = A[1] + 3.2, yB = B[1] + 3.2;
      const fl = 11 * w;
      const pt = (t: number): V3 => [A[0] + (B[0] - A[0]) * t, yA + (yB - yA) * t - fl * 4 * t * (1 - t), A[2] + (B[2] - A[2]) * t];
      const n = Math.ceil(NS * w);
      for (let k = 0; k < n; k++) {
        const t0 = k / NS, t1 = Math.min(w, (k + 1) / NS);
        if (t1 <= t0) continue;
        const e = k % 2 ? 0.24 : 0.2;
        lots.c.push(barre(pt(t0), pt(t1 + 0.004), e, e, 1));
      }
    }
  }
  return (
    <group>
      <Lot boites={lots.a} mat={ACIER} max={40} />
      <Lot boites={lots.o} mat={ORANGE} max={10} />
      <Lot boites={lots.af} mat={ACIER_F} max={20} />
      <Lot boites={lots.of} mat={ORANGE_F} max={10} />
      <Lot boites={lots.b} mat={BETON} max={4} />
      <Lot boites={lots.c} mat={CABLE} max={100} />
      <Lot boites={lots.t} mat={TERRE} max={50} />
      <Lot boites={anneaux} mat={ANNEAU} max={2} ombre={false} />
      {g > 0 ? <pointLight position={[P.pieds[P.frappe][0], tops[P.frappe][1] + 6, P.pieds[P.frappe][2]]} color="#a8c4ff" intensity={4000 * g} distance={160} decay={2} /> : null}
    </group>
  );
};
