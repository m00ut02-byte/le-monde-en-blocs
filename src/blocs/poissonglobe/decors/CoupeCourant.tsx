import React from 'react';
import * as THREE from 'three';
import { useCurrentFrame } from 'remotion';
import type { Cam, V3 } from '../../kit/camera';
import { Look } from '../../kit/Stage';
import { soleil } from '../../kit/saisons';
import { hash2 } from '../../kit/noise';
import { algues, geometrieBoites, materiauAlgues, U_FOND } from './fond/elements';
import { LOOK_MER_JOUR } from './fond/looks';

// S13 : coupe SCHÉMATIQUE du sable à crêtes, vue de côté (tranche tournée vers +Z en z = FACE).
// 4 crêtes douces et arrondies (x = ±1,6 et ±4,8) séparées par des sillons (x = 0, ±3,2) ; les œufs dorés au fond
// du sillon central. Courant : traits blancs rapides au-dessus des crêtes (vers −X) ; dans chaque sillon, des traits
// jaune doux descendent en s'enroulant et ralentissent jusqu'à presque s'arrêter. Positions = fonctions pures de l'image.

const EXAG = 3;
const C = 0.1;
const X_MAX = 8.5;
const FACE = 1.5;
const PROF = 3;
const BAS = -14;
const PERIODE = 3.2;
const H_FOND = -1.2;
const H_CRETE = 1.6;
const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** Profil du sable coupé (y du dessus, relief déjà exagéré) à l'abscisse x. */
export function profilCoupe(x: number): number {
  const r = Math.abs(x);
  const onde = H_FOND + (H_CRETE - H_FOND) * (0.5 - 0.5 * Math.cos((2 * Math.PI * x) / PERIODE));
  if (r <= 4.8) return onde;
  // au-delà de la dernière crête : pente douce jusqu'au sable du large (y = 0,2)
  return H_CRETE + (0.2 - H_CRETE) * smooth(4.8, 7.2, r);
}
const pente = (x: number) => (profilCoupe(x + 0.01) - profilCoupe(x - 0.01)) / 0.02;

// ——— Maillage : bande du dessus (normales en pente : crêtes arrondies ombrées) + tranche en strates ———
let geoCoupe: THREE.BufferGeometry | null = null;
function coupe(): THREE.BufferGeometry {
  if (geoCoupe) return geoCoupe;
  const pos: number[] = [], nor: number[] = [], col: number[] = [], idx: number[] = [];
  let nv = 0;
  const cl = new THREE.Color();
  const CREME = new THREE.Color('#f2e8cc'), BEIGE = new THREE.Color('#ddcba4'), PROFOND = new THREE.Color('#c4b08a');
  const quad = (p: [number, number, number][], n: [number, number, number][], c: THREE.Color[]) => {
    for (let k = 0; k < 4; k++) {
      pos.push(...p[k]);
      nor.push(...n[k]);
      col.push(c[k].r, c[k].g, c[k].b);
    }
    idx.push(nv, nv + 1, nv + 2, nv, nv + 2, nv + 3);
    nv += 4;
  };
  const grain = (x: number, y: number) => 0.96 + 0.06 * hash2(Math.floor(x / 0.4), Math.floor(y / 0.4), 12);
  const nTop = (x: number): [number, number, number] => {
    const v = new THREE.Vector3(-pente(x), 1, 0).normalize();
    return [v.x, v.y, v.z];
  };
  const fondu = (h: number) => 0.82 + 0.22 * smooth(H_FOND, H_CRETE, h);
  const n = Math.round((X_MAX * 2) / C);
  for (let i = 0; i < n; i++) {
    const xa = -X_MAX + i * C, xb = xa + C;
    const ha = profilCoupe(xa), hb = profilCoupe(xb);
    // dessus (de la tranche vers le fond)
    const ca = cl.copy(CREME).multiplyScalar(fondu(ha) * grain(xa, 9)).clone(), cb = cl.copy(CREME).multiplyScalar(fondu(hb) * grain(xa, 9)).clone();
    quad(
      [[xa, ha, FACE], [xb, hb, FACE], [xb, hb, FACE - PROF], [xa, ha, FACE - PROF]],
      [nTop(xa), nTop(xb), nTop(xb), nTop(xa)],
      [ca, cb, cb, ca],
    );
    // tranche : bandes de 0,4 calées sur la grille monde, couleur selon la profondeur sous le profil
    const hm = Math.min(ha, hb);
    const strate = (y: number, h: number) => {
      const d = h - y;
      const c = d < 0.45 ? CREME.clone() : d < 2.2 ? CREME.clone().lerp(BEIGE, smooth(0.45, 0.9, d)) : BEIGE.clone().lerp(PROFOND, smooth(2.2, 6, d));
      return c.multiplyScalar(grain(xa, y) * (d < 0.45 ? fondu(h) : 1));
    };
    for (let y0 = BAS; y0 < hm; y0 += 0.4) {
      const yb = Math.min(hm, y0 + 0.4);
      const c0 = strate(y0 + 0.01, (ha + hb) / 2), c1 = strate(yb - 0.01, (ha + hb) / 2);
      quad([[xa, y0, FACE], [xb, y0, FACE], [xb, yb, FACE], [xa, yb, FACE]], [[0, 0, 1], [0, 0, 1], [0, 0, 1], [0, 0, 1]], [c0, c0, c1, c1]);
    }
    // petit triangle du haut (entre min(ha, hb) et le profil) : quad dégénéré côté bas
    const ct = strate(Math.max(ha, hb) - 0.01, (ha + hb) / 2);
    quad([[xa, hm, FACE], [xb, hm, FACE], [xb, hb, FACE], [xa, ha, FACE]], [[0, 0, 1], [0, 0, 1], [0, 0, 1], [0, 0, 1]], [ct, ct, ct, ct]);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeBoundingSphere();
  geoCoupe = g;
  return g;
}
const matCoupe = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 });

// ——— Courant ———
const V_MAX = 0.36;
const LANES = [2.2, 2.8, 3.4, 4.05, 4.7];
const PAR_LANE = 5;
/** vitesse (unités / image) du courant à la hauteur y0 au-dessus de l'abscisse x : vif au-dessus des crêtes, presque nul au fond des sillons */
export function vitesseCourant(y0: number, x: number): number {
  return V_MAX * (0.04 + 0.96 * smooth(profilCoupe(x) + 0.2, H_CRETE + 0.6, y0)) + 0.002;
}
const SILLONS = [-PERIODE, 0, PERIODE];

const geoTrait = new THREE.BoxGeometry(1, 1, 1);
const matRapide = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.95, fog: true, depthWrite: false });
const matLent = new THREE.MeshBasicMaterial({ color: '#ffe7a0', transparent: true, opacity: 0.95, fog: true, depthWrite: false });
const matOeuf = new THREE.MeshStandardMaterial({ color: '#f3c24a', emissive: '#d08a1a', emissiveIntensity: 0.55, roughness: 0.4 });
const geoOeuf = new THREE.BoxGeometry(0.26, 0.26, 0.26);
const OEUFS: V3[] = [[-0.3, 0, 0], [0, 0, 0.1], [0.3, 0, 0], [-0.15, 0.24, 0.05], [0.15, 0.24, 0.05], [-0.15, 0, -0.25], [0.15, 0, -0.25]];
const ALGUES_LOIN = [5.9, -6.1, 6.6].map((x, k) => ({ geo: geometrieBoites(algues(k + 70, 0.6), 0, k * 2), at: [x, profilCoupe(x), FACE - PROF + 0.3] as V3 }));

export type PropsCoupe = {
  f?: number;
  at?: V3;
  /** 0…1 : apparition des traits de courant */
  courant?: number;
  /** grappe d'œufs dorés schématique au fond du sillon central (défaut oui) */
  oeufs?: boolean;
};

export const CoupeCourant: React.FC<PropsCoupe> = ({ f, at = [0, 0, 0], courant = 1, oeufs = true }) => {
  const cur = useCurrentFrame();
  const fr = f ?? cur;
  U_FOND.uTemps.value = fr / 30;
  const k = Math.min(1, courant * 1.5);
  const traits: React.ReactNode[] = [];
  if (courant > 0) {
    // rapides : traits blancs longs qui filent vers −X au-dessus des crêtes
    LANES.forEach((y0, li) => {
      const v = V_MAX * (0.85 + 0.15 * (li / LANES.length));
      const span = 2 * X_MAX + 4;
      for (let j = 0; j < PAR_LANE; j++) {
        const x = X_MAX + 2 - ((((fr * v + (j / PAR_LANE) * span + hash2(li, j, 3) * 3) % span) + span) % span);
        const len = 1.3 + 0.8 * hash2(li, j, 4);
        const y = y0 + 0.18 * (profilCoupe(x) - 0.2) + 0.05 * Math.sin(fr * 0.2 + j);
        const z = FACE - 0.4 - 1.2 * hash2(li, j, 5);
        traits.push(<mesh key={`r${li}-${j}`} geometry={geoTrait} material={matRapide} position={[x + len / 2, y, z]} scale={[len, 0.07 * k, 0.07]} />);
      }
    });
    // lents : dans chaque sillon, des traits qui plongent depuis la crête amont, s'enroulent et s'arrêtent presque
    SILLONS.forEach((gx, si) => {
      const central = gx === 0;
      const P = central ? 330 : 230;
      const N = 6;
      const gy = central ? 0.4 : 0.1;
      for (let j = 0; j < N; j++) {
        const s = ((((fr + (j / N) * P + si * 37) % P) + P) % P) / P;
        const vis = smooth(0, 0.05, s) * (1 - smooth(0.88, 1, s));
        if (vis <= 0.02) continue;
        for (let tr = 0; tr < 4; tr++) {
          const st = Math.max(0, s - tr * 0.012);
          const q = 1 - Math.pow(1 - st, 2.6); // vif au début, presque arrêté à la fin
          const th = q * (central ? 1.6 : 2.2) * Math.PI * 2;
          const rx = (central ? 1.0 : 1.1) + ((central ? 0.3 : 0.2) - (central ? 1.0 : 1.1)) * q;
          const ry = (central ? 0.8 : 0.9) + ((central ? 0.2 : 0.18) - (central ? 0.8 : 0.9)) * q;
          const x = gx + rx * Math.cos(th);
          const y = gy + ry * Math.sin(th) + (1 - q) * (1 - q) * 1.5;
          const v = (1 - q) * 0.9 + 0.1;
          const len = 0.12 + 0.5 * v;
          const z = FACE - 0.25 - 0.5 * hash2(si, j, 6);
          traits.push(
            <mesh key={`l${si}-${j}-${tr}`} geometry={geoTrait} material={matLent} position={[x, y, z]} rotation={[0, 0, th + Math.PI / 2]} scale={[len * (1 - tr * 0.2), 0.1 * vis * k * (1 - tr * 0.18), 0.1]} />,
          );
        }
      }
    });
  }
  return (
    <group position={at}>
      <mesh geometry={coupe()} material={matCoupe} castShadow receiveShadow />
      {oeufs
        ? OEUFS.map((o, i) => (
            <mesh key={i} geometry={geoOeuf} material={matOeuf} position={[COUPE.oeufs[0] + o[0], COUPE.oeufs[1] + 0.13 + o[1], COUPE.oeufs[2] + o[2]]} rotation={[0, i * 0.4, 0]} castShadow />
          ))
        : null}
      {ALGUES_LOIN.map((a, i) => (
        <mesh key={i} geometry={a.geo} material={materiauAlgues()} position={a.at} />
      ))}
      {traits}
    </group>
  );
};

/** Repères de la coupe (repère du groupe) : place des œufs au fond du sillon central, caméra conseillée (vue de côté). */
export const COUPE = {
  oeufs: [0, profilCoupe(0), FACE - 0.35] as V3,
  face: FACE,
  exageration: EXAG,
  camera: { pos: [0, 1.8, 43], target: [0, 0.6, 0], fov: 30 } as Cam,
  ombre: 12,
};

/** Look de la coupe : eau claire en dégradé, soleil bas venant du large (+X) : crêtes éclairées d'un côté, ombrées de l'autre. */
export const LOOK_COUPE: Look = {
  ...LOOK_MER_JOUR,
  sunDir: soleil(60, 28),
  sunColor: '#fff3dc',
  sunIntensity: 2.0,
  zenith: '#a8e6de',
  horizon: '#2a7f88',
  fog: '#2a7f88',
  fogNear: 60,
  fogFar: 220,
  bloom: 0.4,
};
