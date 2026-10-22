import React, { useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import type { Cam, V3 } from '../../../kit/camera';
import { dist } from '../../../kit/camera';
import type { Look } from '../../../kit/Stage';
import { hash2 } from '../../../kit/noise';
import { Pyramide, GABARIT, demiCoteAssise } from '../../../pyramide/decors/Pyramide';
import { geometrieSol, solButtes, butteCase, PAS_BUTTES, RANGEE_BUTTES } from './sol';
import { Buttes3D, LOOK_ORBITE_SOL } from './Orbite';
import { soleil } from '../../../geo/index';

// S08 : la terre des buttes s'envole et se range en pyramides de Gizeh, jusqu'à 4 000, en rangées jusqu'à l'horizon.
// ÉCHELLE DE LA SCÈNE : 1 unité = 10 m (ECHELLE_CHAMP = 0,1 unité par mètre). Pyramide : base 23, hauteur 14,6.
// La pyramide « héros » (index 0, à l'origine) est la brique `Pyramide` de la vidéo 2 (gradins, assises qui
// montent) ; les 3 999 autres sont instanciées (deux niveaux de détail). Rangées : 50 colonnes × 80 rangées,
// pas de 32 (320 m), du héros vers −z (le fond) ; la caméra est côté +z.

export const ECHELLE_CHAMP = 0.1;
export const PYR_BASE = 23;
export const PYR_HAUT = 14.6;
export const PAS_PYR = 32;
export const NB_PYR = 4000;
const COLS = 50, RANGS = 80, N_DETAIL = 140;
const lisse = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const borne = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));

/** Plein jour sur le champ de pyramides (brume de chaleur jusqu'à l'horizon). */
/** Soleil du champ : de côté (ouest-nord-ouest), assez bas pour que chaque pyramide ait une face à l'ombre et une longue ombre. */
export const SOLEIL_CHAMP: V3 = soleil(-112, 24);
export const LOOK_CHAMP: Look = {
  ...LOOK_ORBITE_SOL, sunDir: SOLEIL_CHAMP, sunColor: '#ffd9a2', sunIntensity: 3.9, hemiIntensity: 0.42, skyLight: '#b9cbe6',
  horizon: '#f0dcb2', zenith: '#4a86d4', fog: '#ead2a0', fogNear: 520, fogFar: 4300, brumeCiel: 0.35, exposure: 0.86, contrast: 0.16,
};

/** Props d'ombres du Stage pour ChampPyramides (larges : les rangées projettent leurs ombres loin). */
export function ombresChamp(cam: Cam): { shadowSize: number; shadowCenter: V3 } {
  return { shadowSize: borne(dist(cam.pos, cam.target) * 1.1, 60, 900), shadowCenter: cam.target };
}

/** Croissance conseillée du nombre : exponentielle (u 0 → 1 donne 1 → 4 000), pose de durée constante. */
export const nombreVagues = (u: number) => (u <= 0 ? 0 : Math.min(NB_PYR, Math.pow(NB_PYR, borne(u))));

// ——— Disposition : ordre d'apparition par distance au héros (vagues de l'avant vers le fond) ———
type Place = { x: number; z: number; d: number };
let places: Place[] | null = null;
export function placesPyramides(): Place[] {
  if (places) return places;
  const p: Place[] = [];
  for (let r = 0; r < RANGS; r++)
    for (let c = -COLS / 2; c < COLS / 2; c++) {
      const x = c * PAS_PYR, z = -r * PAS_PYR;
      p.push({ x, z, d: Math.hypot(x * 1.15, z) + hash2(c, r, 3) * 6 });
    }
  p.sort((a, b) => a.d - b.d);
  places = p.slice(0, NB_PYR);
  return places;
}

// ——— Géométries de pyramide à gradins (unités de scène, base centrée à l'origine) ———
const cacheGeo = new Map<boolean, THREE.BufferGeometry>();
function geometriePyr(detail: boolean): THREE.BufferGeometry {
  const deja = cacheGeo.get(detail);
  if (deja) return deja;
  const N = 26, h = PYR_HAUT / N;
  const pos: number[] = [], nor: number[] = [], col: number[] = [];
  const c0 = new THREE.Color('#ddd0b4'), c1 = new THREE.Color('#cbb994'), cTop = new THREE.Color('#e8dcc2');
  const quad = (p: number[][], n: number[], c: THREE.Color) => {
    for (const k of [0, 1, 2, 0, 2, 3]) {
      pos.push(...p[k]);
      nor.push(...n);
      col.push(c.r, c.g, c.b);
    }
  };
  const demi = (s: number) => (PYR_BASE / 2) * (1 - s / N) + 0.05;
  for (let s = 0; s < N; s++) {
    const a = demi(s), b = demi(s + 1), y0 = s * h, y1 = y0 + h;
    const base = c1.clone().lerp(c0, s / N);
    // quatre faces : (direction normale, axe de la longueur)
    const faces: [number[], (u: number) => number[], (u: number) => number[]][] = [
      [[0, 0, 1], (u) => [u, y0, a], (u) => [u, y1, a]],
      [[0, 0, -1], (u) => [-u, y0, -a], (u) => [-u, y1, -a]],
      [[1, 0, 0], (u) => [a, y0, -u], (u) => [a, y1, -u]],
      [[-1, 0, 0], (u) => [-a, y0, u], (u) => [-a, y1, u]],
    ];
    faces.forEach(([n, bas, haut], fi) => {
      const nb = detail ? Math.max(1, Math.round((2 * a) / (h * 1.7))) : 1;
      for (let k = 0; k < nb; k++) {
        const u0 = -a + (2 * a * k) / nb, u1 = -a + (2 * a * (k + 1)) / nb;
        const v = detail ? 0.9 + hash2(s * 7 + fi, k, 11) * 0.16 : 0.97 + hash2(s, fi, 12) * 0.06;
        quad([bas(u0), bas(u1), haut(u1), haut(u0)], n, base.clone().multiplyScalar(v * 0.9));
      }
    });
    // dessus du gradin (anneau entre a et b), en 4 trapèzes
    const t = cTop.clone().lerp(base, 0.35).multiplyScalar(detail ? 0.96 + hash2(s, 2, 13) * 0.08 : 1);
    quad([[-a, y1, a], [a, y1, a], [b, y1, b], [-b, y1, b]], [0, 1, 0], t);
    quad([[a, y1, -a], [-a, y1, -a], [-b, y1, -b], [b, y1, -b]], [0, 1, 0], t);
    quad([[a, y1, a], [a, y1, -a], [b, y1, -b], [b, y1, b]], [0, 1, 0], t);
    quad([[-a, y1, -a], [-a, y1, a], [-b, y1, b], [-b, y1, -b]], [0, 1, 0], t);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeBoundingSphere();
  cacheGeo.set(detail, g);
  return g;
}

/** Hauteur (unités) du dessus de la pyramide héros pour une construction 0…1, et son demi-côté. */
export function terrasseHeros(construction: number): { y: number; demi: number } {
  const k = PYR_BASE / GABARIT.cote;
  const n = borne(construction) * GABARIT.assises;
  return { y: n * k, demi: demiCoteAssise(Math.min(GABARIT.assises - 1, Math.floor(n))) * k };
}

const tmp = new THREE.Object3D();
const ZERO = new THREE.Matrix4().makeScale(0, 0, 0);

/** Pose d'une pyramide : chute courte, écrasement, rebond amorti. q 0…1. */
function pose(q: number): { y: number; sy: number; sxz: number } {
  if (q <= 0) return { y: 0, sy: 0, sxz: 0 };
  const c = Math.min(1, q / 0.42);
  if (q < 0.42) return { y: (1 - c * c) * 16, sy: 0.55 + 0.5 * c, sxz: 0.6 + 0.4 * c };
  const r = (q - 0.42) / 0.58;
  const o = Math.sin(r * Math.PI * 2.2) * Math.exp(-r * 3.2);
  return { y: 0, sy: 1 - o * 0.2, sxz: 1 + o * 0.1 };
}

const nPoussiere = 8, nPousPyr = 260;

export type PropsChampPyramides = {
  f: number;
  /** nombre de pyramides posées, 0 → 4 000 (fractionnaire ; voir nombreVagues pour une pose de durée constante) */
  nombre: number;
  /** 0…1 : la pyramide héros monte assise par assise (brique Pyramide) ; défaut 1 */
  construction?: number;
  /** 1 → 0 : hauteur des buttes (la terre est partie dans les pyramides) ; défaut 1 */
  buttes?: number;
  /** pyramide héros détaillée (brique Pyramide) ; défaut true */
  heros?: boolean;
  /** sol aux buttes (shader + buttes en 3D devant le héros) ; défaut true */
  sol?: boolean;
};

/** Les pyramides de Gizeh en rangées jusqu'à l'horizon, sur la plaine aux buttes. */
export const ChampPyramides: React.FC<PropsChampPyramides> = ({ nombre, construction = 1, buttes = 1, heros = true, sol = true }) => {
  const P = placesPyramides();
  const rd = useRef<THREE.InstancedMesh>(null), rs = useRef<THREE.InstancedMesh>(null), rp = useRef<THREE.InstancedMesh>(null);
  const S = solButtes('champ');
  const U = S.u;
  U.uCourbure.value = 0; U.uDetail.value = Math.max(0.12, buttes); U.uZoneOn.value = 0; U.uTache.value = 0; U.uMer.value = 1;
  U.uTerre.value = 1; U.uBordDebut.value = 1e9; U.uBordFin.value = 2e9; U.uR3D.value = 800; U.uC3D.value.set(0, 450);
  U.uMasqueOn.value = 0; U.uOmbre.value = 1; U.uSoleil.value.set(...SOLEIL_CHAMP).normalize();
  const matPyr = useMemo(() => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0, envMapIntensity: 0.4 }), []);
  const matPous = useMemo(() => new THREE.MeshStandardMaterial({ color: '#e3cfa6', roughness: 1, transparent: true, opacity: 0.55, depthWrite: false }), []);
  const boite = useMemo(() => new THREE.BoxGeometry(1, 1, 1), []);
  const debut = heros ? 1 : 0;
  useLayoutEffect(() => {
    const md = rd.current, ms = rs.current, mp = rp.current;
    if (!md || !ms || !mp) return;
    for (let i = 0; i < NB_PYR; i++) {
      const pl = P[i];
      const sigma = 1 + 0.8 * i;
      const q = borne((nombre - i) / sigma);
      const cible = i < N_DETAIL ? md : ms;
      const j = i < N_DETAIL ? i : i - N_DETAIL;
      if (i < debut || q <= 0) {
        cible.setMatrixAt(j, ZERO);
      } else {
        const p = pose(q);
        tmp.position.set(pl.x, p.y, pl.z);
        tmp.rotation.set(0, 0, 0);
        tmp.scale.set(p.sxz, p.sy, p.sxz);
        tmp.updateMatrix();
        cible.setMatrixAt(j, tmp.matrix);
      }
      // poussière à l'atterrissage (les plus proches)
      if (i < nPousPyr) {
        const pd = borne((nombre - i - 0.42 * sigma) / (2.4 * sigma));
        for (let k = 0; k < nPoussiere; k++) {
          const idx = i * nPoussiere + k;
          if (i < debut || pd <= 0 || pd >= 1) {
            mp.setMatrixAt(idx, ZERO);
            continue;
          }
          const ang = (k / nPoussiere) * Math.PI * 2 + hash2(i, k, 5) * 0.6;
          const e = 1 - (1 - pd) ** 2.5;
          const rr = PYR_BASE * 0.5 + e * (6 + hash2(i, k, 6) * 5);
          const s = (1.4 + hash2(i, k, 7) * 1.6) * (1 - pd) * (0.4 + e);
          tmp.position.set(pl.x + Math.cos(ang) * rr, 0.6 + e * 2.5, pl.z + Math.sin(ang) * rr);
          tmp.rotation.set(pd * 2 + k, pd * 3, 0);
          tmp.scale.set(s, s, s);
          tmp.updateMatrix();
          mp.setMatrixAt(idx, tmp.matrix);
        }
      }
    }
    md.instanceMatrix.needsUpdate = true;
    ms.instanceMatrix.needsUpdate = true;
    mp.instanceMatrix.needsUpdate = true;
  }, [nombre, debut, P]);
  const kPyr = PYR_BASE / GABARIT.cote;
  return (
    <>
      {sol ? (
        <group scale={ECHELLE_CHAMP}>
          <mesh geometry={geometrieSol()} material={S.materiau} receiveShadow frustumCulled={false} />
          <Buttes3D r3={800} degonfle={Math.max(0.08, buttes)} centre={[0, 450]} rayon={820} fin={[40, 620, 160]} />
        </group>
      ) : null}
      {heros && construction > 0 ? (
        <group scale={kPyr}>
          <Pyramide assises={borne(construction) * GABARIT.assises} modele={0.6} teinte="#ebdcbc" />
        </group>
      ) : null}
      <instancedMesh ref={rd} args={[geometriePyr(true), matPyr, N_DETAIL]} castShadow receiveShadow frustumCulled={false} />
      <instancedMesh ref={rs} args={[geometriePyr(false), matPyr, NB_PYR - N_DETAIL]} castShadow receiveShadow frustumCulled={false} />
      <instancedMesh ref={rp} args={[boite, matPous, nPousPyr * nPoussiere]} frustumCulled={false} renderOrder={3} />
    </>
  );
};

// ——— FluxTerre : rubans de blocs roux qui montent des buttes et convergent vers la pyramide héros ———
const N_RUBANS = 26, N_BLOCS = 130;
type Ruban = { src: V3; ctrl: V3; lat: V3; a0: number };
let rubans: Ruban[] | null = null;
function lesRubans(): Ruban[] {
  if (rubans) return rubans;
  const r: Ruban[] = [];
  // sources : les buttes de la plaine devant le héros (mètres → unités), en éventail autour de la caméra
  for (let k = 0; k < N_RUBANS; k++) {
    // couronne de 350 à 900 m autour du héros, sauf le secteur de la caméra (côté +z)
    const ang = Math.PI * 0.22 + (k / (N_RUBANS - 1)) * Math.PI * 1.56 + (hash2(k, 1, 21) - 0.5) * 0.1;
    const d = 350 + hash2(k, 2, 22) * 550;
    const xm = Math.sin(ang) * d, zm = Math.cos(ang) * d;
    const b = butteCase(Math.round(xm / PAS_BUTTES), Math.round(zm / RANGEE_BUTTES));
    const src: V3 = [b.x * ECHELLE_CHAMP, b.hauteur * ECHELLE_CHAMP * 0.8, b.z * ECHELLE_CHAMP];
    const ctrl: V3 = [src[0] * 0.45, 20 + hash2(k, 3, 23) * 12, src[2] * 0.45];
    const lat: V3 = [Math.cos(ang), 0, -Math.sin(ang)];
    r.push({ src, ctrl, lat, a0: hash2(k, 4, 24) * 0.12 });
  }
  rubans = r;
  return r;
}
const bez = (a: V3, b: V3, c: V3, u: number): V3 => {
  const v = 1 - u;
  return [v * v * a[0] + 2 * v * u * b[0] + u * u * c[0], v * v * a[1] + 2 * v * u * b[1] + u * u * c[1], v * v * a[2] + 2 * v * u * b[2] + u * u * c[2]];
};
const ROUX = ['#b5653a', '#c27443', '#9e5530', '#cf8550', '#a85c36'];

export type PropsFluxTerre = {
  /** 0…1 : les blocs partent des buttes (0 → 0,8), volent, se posent sur la pyramide ; tout est arrivé à 1 */
  t: number;
  /** construction de la pyramide héros (même valeur qu'à ChampPyramides) : les blocs visent sa terrasse ; défaut t */
  construction?: number;
  /** durée d'un vol, en fraction de t (défaut 0,22) */
  vol?: number;
};

/** Rubans de petits blocs roux qui s'élèvent des buttes et convergent vers la pyramide héros (unités du champ). */
export const FluxTerre: React.FC<PropsFluxTerre> = ({ t, construction, vol = 0.22 }) => {
  const R = lesRubans();
  const ref = useRef<THREE.InstancedMesh>(null);
  const geo = useMemo(() => new THREE.BoxGeometry(1, 1, 1), []);
  const mat = useMemo(() => new THREE.MeshStandardMaterial({ vertexColors: false, color: '#ffffff', roughness: 1, emissive: new THREE.Color('#5a2a10'), emissiveIntensity: 0.35 }), []);
  const c = construction ?? t;
  useLayoutEffect(() => {
    const m = ref.current;
    if (!m) return;
    const ter = terrasseHeros(Math.max(0.04, c));
    const col = new THREE.Color();
    R.forEach((rb, k) => {
      for (let j = 0; j < N_BLOCS; j++) {
        const idx = k * N_BLOCS + j;
        const tau = rb.a0 + (j / N_BLOCS) * (0.78 - rb.a0);
        const u = (t - tau) / vol;
        if (u <= 0 || u >= 1) {
          m.setMatrixAt(idx, ZERO);
          continue;
        }
        // point d'arrivée sur la terrasse en cours
        const ax = (hash2(k, j, 31) - 0.5) * 1.6 * ter.demi, az = (hash2(k, j, 32) - 0.5) * 1.6 * ter.demi;
        const arr: V3 = [ax, ter.y + 0.3, az];
        const e = u < 0.5 ? 2 * u * u : 1 - (-2 * u + 2) ** 2 / 2;
        const p = bez(rb.src, rb.ctrl, arr, e);
        const ecart = Math.sin(u * Math.PI) * (hash2(k, j, 33) - 0.5) * 0.9;
        const s = 0.4 * (0.7 + hash2(k, j, 34) * 0.6) * Math.min(1, u / 0.1) * Math.min(1, (1 - u) / 0.12);
        tmp.position.set(p[0] + rb.lat[0] * ecart, p[1] + Math.sin(u * Math.PI) * (hash2(k, j, 35) - 0.5) * 0.6, p[2] + rb.lat[2] * ecart);
        tmp.rotation.set(u * 6 + j, u * 4 + k, 0);
        tmp.scale.set(s, s, s);
        tmp.updateMatrix();
        m.setMatrixAt(idx, tmp.matrix);
        m.setColorAt(idx, col.set(ROUX[(j + k) % ROUX.length]));
      }
    });
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
  }, [t, c, vol, R]);
  return <instancedMesh ref={ref} args={[geo, mat, N_RUBANS * N_BLOCS]} castShadow frustumCulled={false} />;
};
