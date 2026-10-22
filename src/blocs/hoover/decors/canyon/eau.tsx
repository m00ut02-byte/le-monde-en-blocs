import React, { useMemo } from 'react';
import * as THREE from 'three';
import { hash2 } from '../../../kit/noise';
import { worldMaterials } from '../../../kit/World';
import { tileUV } from '../../../kit/textures';
import { axeFleuve, BATARDEAU, BOUCHES, CANYON, SORTIES } from './terrain';
import { BARRAGE, zAmont } from './barrage';

// L'EAU DU CANYON : le fleuve (3 tronçons : amont des tunnels, tronçon du chantier qui s'assèche, aval des sorties),
// l'écume qui file (cubes et plaques blanches, une seule InstancedMesh recalculée à l'image : fonction pure de f),
// les tourbillons qui s'engouffrent dans les 4 bouches, les flaques du lit asséché, et le lac en amont du barrage.
// L'eau est celle du kit (matière « eau ») : sa couleur vient du look (look.eau).

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const lisse = (a: number, b: number, v: number) => {
  const t = clamp((v - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

/** bornes des tronçons du fleuve */
export const TRONCONS = { amont: [-900, BATARDEAU.z0 + 4], chantier: [BATARDEAU.z0 + 4, 336], aval: [336, 700] } as const;
/** niveau (y) de l'eau du tronçon du chantier pour `assechement` ; sous 0,4 il n'y a plus que des flaques */
export const niveauChantier = (a: number) => CANYON.yEau - 5.2 * lisse(0.35, 0.85, a);
/** hauteur du batardeau pour `assechement` */
export const hauteurBatardeau = (a: number) => BATARDEAU.hauteur * lisse(0.0, 0.4, a);
/** y du lac pour `lac` (0 = fleuve, 1 = 205 m) */
export const niveauLac = (lac: number) => CANYON.yEau + (205 - CANYON.yEau) * clamp(lac, 0, 1);

/** nappe : bande de z0 à z1 qui suit l'axe du fleuve, demi-largeur selon z ; attribut `eau` (profondeur, distance au bord) */
function geoFleuve(z0: number, z1: number, prof: number): THREE.BufferGeometry {
  const pos: number[] = [], nor: number[] = [], uv: number[] = [], col: number[] = [], eau: number[] = [], idx: number[] = [];
  const r = tileUV('water');
  const um = (r[0] + r[2]) / 2, vm = (r[1] + r[3]) / 2;
  const xs = [-1, -0.92, -0.75, -0.45, 0, 0.45, 0.75, 0.92, 1];
  const NX = xs.length;
  let n = 0;
  for (let z = z0; z <= z1 + 1e-6; z += 10) {
    const dans = [...CANYON.zonesTunnels].some(([a, b]) => z >= a - 5 && z <= b + 5);
    const demi = dans ? 62 : CANYON.demiLit + 3;
    for (const s of xs) {
      pos.push(axeFleuve(z) + s * demi, 0, z);
      nor.push(0, 1, 0);
      uv.push(um, vm);
      col.push(1, 1, 1);
      eau.push(0.25 + prof * (1 - s * s), demi * (1 - Math.abs(s)));
    }
    n++;
  }
  for (let k = 0; k < n - 1; k++) for (let i = 0; i < NX - 1; i++) {
    const a = k * NX + i;
    idx.push(a, a + NX, a + NX + 1, a, a + NX + 1, a + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('eau', new THREE.Float32BufferAttribute(eau, 2));
  g.setIndex(idx);
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0, (z0 + z1) / 2), (z1 - z0) / 2 + 80);
  return g;
}

/** lac : de z = −1100 jusqu'à la face amont du barrage (découpé en suivant l'arc) */
function geoLac(): THREE.BufferGeometry {
  const pos: number[] = [], nor: number[] = [], uv: number[] = [], col: number[] = [], eau: number[] = [], idx: number[] = [];
  const r = tileUV('water');
  const um = (r[0] + r[2]) / 2, vm = (r[1] + r[3]) / 2;
  const xs: number[] = [];
  for (let x = -320; x <= 320; x += 10) xs.push(x);
  const zs = [-1100, -400, -150, -40];
  xs.forEach((x) => {
    const zf = zAmont(clamp(x, -BARRAGE.demi + 2, BARRAGE.demi - 2)) + 1.5;
    for (const z of [...zs, zf]) {
      pos.push(x, 0, Math.min(z, zf));
      nor.push(0, 1, 0);
      uv.push(um, vm);
      col.push(1, 1, 1);
      eau.push(40, 30);
    }
  });
  const m = zs.length + 1;
  for (let i = 0; i < xs.length - 1; i++) for (let k = 0; k < m - 1; k++) {
    const a = i * m + k;
    idx.push(a, a + 1, a + m + 1, a, a + m + 1, a + m);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('eau', new THREE.Float32BufferAttribute(eau, 2));
  g.setIndex(idx);
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0, -500), 800);
  return g;
}

/** flaques du lit asséché : petites nappes à y = 0,3 */
function geoFlaques(): THREE.BufferGeometry {
  const pos: number[] = [], nor: number[] = [], uv: number[] = [], col: number[] = [], eau: number[] = [], idx: number[] = [];
  const r = tileUV('water');
  const um = (r[0] + r[2]) / 2, vm = (r[1] + r[3]) / 2;
  let n = 0;
  for (let k = 0; k < 34; k++) {
    const z = TRONCONS.chantier[0] + 20 + hash2(k, 1, 751) * (TRONCONS.chantier[1] - TRONCONS.chantier[0] - 40);
    const x = axeFleuve(z) + (hash2(k, 2, 751) - 0.5) * 44;
    const lx = 2 + 4 * hash2(k, 3, 751), lz = 3 + 7 * hash2(k, 4, 751);
    for (const [a, b] of [[-1, -1], [-1, 1], [1, 1], [1, -1]]) {
      pos.push(Math.round((x + a * lx) / 2) * 2, 0, Math.round((z + b * lz) / 2) * 2);
      nor.push(0, 1, 0);
      uv.push(um, vm);
      col.push(1, 1, 1);
      eau.push(0.6, 8);
    }
    idx.push(n, n + 1, n + 2, n, n + 2, n + 3);
    n += 4;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('eau', new THREE.Float32BufferAttribute(eau, 2));
  g.setIndex(idx);
  g.computeBoundingSphere();
  return g;
}

let geos: { amont: THREE.BufferGeometry; chantier: THREE.BufferGeometry; aval: THREE.BufferGeometry; lac: THREE.BufferGeometry; flaques: THREE.BufferGeometry } | null = null;
const getGeos = () =>
  (geos ??= {
    amont: geoFleuve(TRONCONS.amont[0], TRONCONS.amont[1], 6),
    chantier: geoFleuve(TRONCONS.chantier[0], TRONCONS.chantier[1], 6),
    aval: geoFleuve(TRONCONS.aval[0], TRONCONS.aval[1], 6),
    lac: geoLac(),
    flaques: geoFlaques(),
  });

let matEcume: THREE.MeshStandardMaterial | null = null;
const getMatEcume = () => (matEcume ??= new THREE.MeshStandardMaterial({ color: '#a8927a', roughness: 0.6, metalness: 0, envMapIntensity: 0.3, transparent: true, opacity: 0.7, depthWrite: false }));

const N_ECUME = 380;
const N_TOURB = 4 * 30;
const VITESSE = 0.75; // m par image (≈ 22 m/s : le fleuve gronde)

/** Fleuve, écume, tourbillons des bouches, flaques, lac. */
export const EauCanyon: React.FC<{ f: number; assechement: number; lac: number; ecume: boolean }> = ({ f, assechement, lac, ecume }) => {
  const G = getGeos();
  const mats = worldMaterials();
  const ecu = useMemo(() => {
    const m = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), getMatEcume(), N_ECUME + N_TOURB);
    m.frustumCulled = false;
    m.castShadow = false;
    m.receiveShadow = true;
    return m;
  }, []);
  const yC = niveauChantier(assechement);
  const yL = niveauLac(lac);
  const aspiration = lisse(0.05, 0.4, assechement);
  // tronçons visibles : sous le lac, le fleuve disparaît
  const sousLac = (z: number) => lac > 0.01 && z < zAmont(0) + 190;
  const yEau = (z: number): number | null => {
    if (sousLac(z)) return null;
    if (z < TRONCONS.chantier[0]) return CANYON.yEau;
    if (z < TRONCONS.chantier[1]) return yC > 0.4 ? yC : null;
    return CANYON.yEau;
  };
  // ——— écume (fonction pure de f) ———
  const mtx = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), s = new THREE.Vector3();
  let n = 0;
  if (ecume) {
    const L = 1600;
    // traînées d'écume allongées dans le sens du courant, en couloirs : plus serrées près des rives (remous) et sur
    // les bandes de rapides ; quelques bouillons courts au pied des rives
    for (let k = 0; k < N_ECUME; k++) {
      const vit = VITESSE * (0.85 + 0.3 * hash2(k, 2, 761));
      const z = -900 + ((hash2(k, 1, 761) * L + f * vit) % L);
      const y = yEau(z);
      if (y === null) continue;
      if (z >= TRONCONS.chantier[0] && z < TRONCONS.chantier[1] && hash2(k, 8, 761) < assechement * 1.6) continue;
      const dans = [...CANYON.zonesTunnels].some(([a0, b0]) => z >= a0 && z <= b0);
      const demi = dans ? 56 : CANYON.demiLit - 2;
      const rive = hash2(k, 3, 761) < 0.45;
      const cote = hash2(k, 11, 761) < 0.5 ? -1 : 1;
      // couloir : près de la rive (remous) ou dans le courant, ondule doucement
      const lat0 = rive ? cote * (demi - 1.5 - 5 * hash2(k, 4, 761)) : (hash2(k, 4, 761) - 0.5) * 1.5 * demi;
      const lat = lat0 + 2.5 * Math.sin(z / 45 + k);
      const rapide = 0.5 + 0.5 * Math.sin(z / 61 + lat0 / 20);
      if (!rive && rapide < 0.45) continue;
      const remous = rive && hash2(k, 5, 761) < 0.35;
      const l = remous ? 3 + 4 * hash2(k, 6, 761) : 16 + 30 * hash2(k, 6, 761);
      const w = remous ? 2 + 3 * hash2(k, 7, 761) : 0.45 + 0.7 * hash2(k, 7, 761);
      const hy = remous ? 0.5 + 0.4 * Math.abs(Math.sin(f * 0.23 + k)) : 0.12;
      p.set(axeFleuve(z) + lat, y + hy / 2 + 0.02, z);
      e.set(0, remous ? f * 0.05 + k : (2.5 / 45) * Math.cos(z / 45 + k), 0);
      q.setFromEuler(e);
      s.set(w, hy, l);
      mtx.compose(p, q, s);
      ecu.setMatrixAt(n++, mtx);
    }
    // tourbillons aspirés par les 4 bouches
    if (aspiration > 0.01)
      BOUCHES.forEach((b, ib) => {
        for (let k = 0; k < N_TOURB / 4; k++) {
          const u = (hash2(k, ib, 762) + f * (0.012 + 0.006 * hash2(k, ib + 9, 762))) % 1;
          if (hash2(k, ib + 4, 762) > aspiration) continue;
          // de l'axe du fleuve (en amont) vers la bouche, en spirale
          const z0 = b.z - 70 + 30 * hash2(k, ib + 2, 762);
          const x0 = (hash2(k, ib + 3, 762) - 0.5) * 50;
          const t = u * u;
          const ang = t * 6.0 + k;
          const r = (1 - t) * 6;
          const x = x0 + (b.x - b.cote * 2 - x0) * t + Math.cos(ang) * r;
          const z = z0 + (b.z - z0) * t + Math.sin(ang) * r;
          const sz = 1 + 1.5 * hash2(k, ib + 5, 762);
          const dx = b.x - x, dz = b.z - z;
          p.set(x, CANYON.yEau + 0.15 + (t > 0.9 ? -(t - 0.9) * 20 : 0), z);
          e.set(0, Math.atan2(dx, dz), 0);
          q.setFromEuler(e);
          s.set(sz * 0.6, 0.2, sz * (1.5 + 2 * t));
          mtx.compose(p, q, s);
          ecu.setMatrixAt(n++, mtx);
        }
      });
    // bouillons aux sorties aval, quand le fleuve passe dans les tunnels
    if (aspiration > 0.01)
      SORTIES.forEach((b, ib) => {
        for (let k = 0; k < 10; k++) {
          const u = (hash2(k, ib, 763) + f * 0.02) % 1;
          const x = b.x - b.cote * (3 + 30 * u) + (hash2(k, ib + 1, 763) - 0.5) * 10;
          const z = b.z + 30 * u * u + (hash2(k, ib + 2, 763) - 0.5) * 8;
          const sz = (2.5 + 2 * hash2(k, ib + 3, 763)) * (1 - u) * aspiration;
          if (n >= N_ECUME + N_TOURB) break;
          p.set(x, CANYON.yEau + sz * 0.3, z);
          e.set(f * 0.2 + k, k, 0);
          q.setFromEuler(e);
          s.set(sz, sz * 0.6, sz);
          mtx.compose(p, q, s);
          ecu.setMatrixAt(n++, mtx);
        }
      });
  }
  ecu.count = Math.min(n, N_ECUME + N_TOURB);
  ecu.instanceMatrix.needsUpdate = true;
  return (
    <group>
      {!sousLac(TRONCONS.amont[1] - 1) ? <mesh geometry={G.amont} material={mats.water} position={[0, CANYON.yEau, 0]} receiveShadow renderOrder={1} /> : null}
      {yC > 0.4 ? (
        lac > 0.01 ? null : <mesh geometry={G.chantier} material={mats.water} position={[0, yC, 0]} receiveShadow renderOrder={1} />
      ) : null}
      {lac > 0.01 ? <mesh geometry={G.chantier} material={mats.water} position={[0, CANYON.yEau, 0]} receiveShadow renderOrder={1} /> : null}
      <mesh geometry={G.aval} material={mats.water} position={[0, CANYON.yEau, 0]} receiveShadow renderOrder={1} />
      {assechement > 0.75 && lac <= 0.01 ? <mesh geometry={G.flaques} material={mats.water} position={[0, 0.3, 0]} receiveShadow renderOrder={1} /> : null}
      {lac > 0.01 ? <mesh geometry={G.lac} material={mats.water} position={[0, yL, 0]} receiveShadow renderOrder={2} /> : null}
      {ecume && n > 0 ? <primitive object={ecu} /> : null}
    </group>
  );
};
