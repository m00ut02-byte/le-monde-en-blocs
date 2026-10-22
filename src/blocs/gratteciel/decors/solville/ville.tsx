import React, { useLayoutEffect, useMemo } from 'react';
import * as THREE from 'three';
import { COTES_SOL as C, H, estParc, ilot } from './cotes';
import { matFacade } from './matieres';

// LA VILLE EN BLOCS autour de la tour : immeubles 10-80 m (fenêtres en shader, édicules de toit), arbres, voitures qui roulent,
// passants qui marchent, nuages en blocs. Tout est instancié ; rien sur l'esplanade x ∈ [−30, 30], z ∈ [−30, 0], rien en z > 0.

export type LookVille = 'jour' | 'orage' | 'coucher';

const boite = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
const m4 = new THREE.Matrix4();
const qq = new THREE.Quaternion();
const v3 = new THREE.Vector3();
const s3 = new THREE.Vector3();
const eul = new THREE.Euler();
const place = (im: THREE.InstancedMesh, i: number, x: number, y: number, z: number, sx: number, sy: number, sz: number, ry = 0, rx = 0) => {
  qq.setFromEuler(eul.set(rx, ry, 0));
  im.setMatrixAt(i, m4.compose(v3.set(x, y, z), qq, s3.set(sx, sy, sz)));
};
const instance = (n: number, mat: THREE.Material, ombre = true) => {
  const im = new THREE.InstancedMesh(boite, mat, n);
  im.castShadow = ombre;
  im.receiveShadow = true;
  im.frustumCulled = false;
  return im;
};

const PALETTE = ['#c2b49a', '#b9a588', '#9a5e48', '#8794a3', '#c49a5c', '#a9a49a', '#6e8f96', '#b7a08a', '#8f6f5a', '#9fa8a6'];
const NI = 9, NJ = 11;

type Bat = { x: number; z: number; w: number; d: number; h: number; c: string; r: number };
const BATIMENTS: Bat[] = (() => {
  const l: Bat[] = [];
  for (let i = -NI; i <= NI; i++)
    for (let j = 0; j <= NJ; j++) {
      if ((i === 0 && j === 0) || estParc(i, j)) continue;
      const [x0, x1, z0, z1] = ilot(i, j);
      const fx = 0.4 + 0.2 * H(i, j, 1), fz = 0.4 + 0.2 * H(i, j, 2);
      const xs = [x0, x0 + (x1 - x0) * fx, x1], zs = [z0, z0 + (z1 - z0) * fz, z1];
      for (let a = 0; a < 2; a++)
        for (let b = 0; b < 2; b++) {
          const r = H(i * 7 + a, j * 5 + b, 3);
          const px0 = xs[a] + 1.5 + 2.5 * H(i, j * 3 + a, 4), px1 = xs[a + 1] - 1.5 - 2.5 * H(i, j * 3 + b, 5);
          let pz0 = zs[b] + 1.5 + 2.5 * H(i + a, j, 6), pz1 = zs[b + 1] - 1.5 - 2.5 * H(i + b, j, 7);
          if (j === 0) pz1 = Math.min(pz1, -4); // trottoir au bord de la coupe
          if (px1 - px0 < 6 || pz1 - pz0 < 6) continue;
          const loin = Math.hypot((px0 + px1) / 2, (pz0 + pz1) / 2);
          const h = Math.round(10 + 70 * Math.pow(H(i * 3 + a, j * 3 + b, 8), 1.4) * (loin < 120 ? 0.75 : 1));
          l.push({ x: (px0 + px1) / 2, z: (pz0 + pz1) / 2, w: px1 - px0, d: pz1 - pz0, h, c: PALETTE[Math.floor(r * PALETTE.length)], r });
        }
    }
  return l;
})();

type Arbre = { x: number; z: number; s: number; r: number };
const ARBRES: Arbre[] = (() => {
  const l: Arbre[] = [];
  const R = C.rue;
  const enRue = (v: number) => v >= R.debut - 1 && ((v - R.debut + 1) % R.pas) < R.largeur + 2;
  for (let k = 0; k < 5; k++)
    for (const zr of [-(R.debut - 1.5) - k * R.pas, -(R.debut + R.largeur + 1.5) - k * R.pas])
      for (let x = -330; x <= 330; x += 11) {
        if (enRue(Math.abs(x)) || (Math.abs(x) < 31 && zr > -36)) continue;
        l.push({ x: x + 2 * H(x, zr, 1), z: zr, s: 0.85 + 0.35 * H(x, zr, 2), r: H(x, zr, 3) });
      }
  for (let i = -5; i <= 5; i++)
    for (let j = 1; j <= 6; j++) {
      if (!estParc(i, j)) continue;
      const [x0, x1, z0, z1] = ilot(i, j);
      for (let n = 0; n < 16; n++)
        l.push({ x: x0 + 4 + (x1 - x0 - 8) * H(i, n, 4), z: z0 + 4 + (z1 - z0 - 8) * H(j, n, 5), s: 0.9 + 0.6 * H(n, i + j, 6), r: H(n, i, 7) });
    }
  return l;
})();

type Voiture = { axe: 'x' | 'z'; c: number; voie: number; o: number; v: number; col: string };
const COULEURS_VOITURES = ['#b8402f', '#2f5f9e', '#d8b23c', '#3d8a7a', '#cfcac0', '#4a4a50', '#8e3b6a', '#e07a2f'];
const VOITURES: Voiture[] = (() => {
  const l: Voiture[] = [];
  const R = C.rue;
  for (let k = 0; k < 5; k++)
    for (const s of [-1, 1])
      for (let n = 0; n < 8; n++)
        l.push({ axe: 'x', c: -(R.debut + R.largeur / 2) - k * R.pas + s * 3, voie: s, o: n * 87 + 40 * H(k, n, 1), v: 7 + 4 * H(k, n, 2), col: COULEURS_VOITURES[Math.floor(H(k, n, 3) * 8)] });
  for (let k = 0; k < 4; k++)
    for (const cote of [-1, 1])
      for (const s of [-1, 1])
        for (let n = 0; n < 5; n++)
          l.push({ axe: 'z', c: cote * (R.debut + R.largeur / 2 + k * R.pas) + s * 3, voie: s, o: n * 71 + 30 * H(k, n, 4), v: 6 + 4 * H(k, n, 5), col: COULEURS_VOITURES[Math.floor(H(k + cote, n, 6) * 8)] });
  return l;
})();

/** Passants : sur le trottoir du bord de coupe et le long de l'esplanade (jamais dans x ∈ [−30, 30], z > −30). */
const PASSANTS = Array.from({ length: 16 }, (_, n) => {
  const cote = n % 2 ? 1 : -1;
  const bord = n < 10;
  return {
    bord,
    x0: cote * (36 + 50 * H(n, 1, 1)),
    z0: bord ? -1.6 - 0.8 * H(n, 2, 1) : -(31 + 2 * H(n, 3, 1)),
    dir: H(n, 4, 1) > 0.5 ? 1 : -1,
    v: 1.1 + 0.4 * H(n, 5, 1),
    haut: ['#c0483c', '#3f6fae', '#e0b040', '#4e9a6a', '#8a5aa8', '#d07a3a'][n % 6],
    bas: ['#3a3f4a', '#5a4a3a', '#2f3a5a'][n % 3],
    peau: ['#e0b48c', '#b07a52', '#8a5a3a', '#f0c8a0'][n % 4],
  };
});

type Nuage = { x: number; y: number; z: number; w: number; h: number; d: number };
const nuages = (orage: boolean): Nuage[] => {
  const l: Nuage[] = [];
  const n = orage ? 40 : 22;
  for (let k = 0; k < n; k++) {
    const cx = -1000 + 2000 * H(k, 1, orage ? 11 : 10), cz = -180 - 750 * H(k, 2, 10), cy = orage ? 170 + 140 * H(k, 3, 10) : 260 + 180 * H(k, 3, 10);
    const nb = 4 + Math.floor(5 * H(k, 4, 10));
    for (let b = 0; b < nb; b++)
      l.push({ x: cx + (H(k, b, 5) - 0.5) * 90, y: cy + (H(k, b, 6) - 0.3) * 14, z: cz + (H(k, b, 7) - 0.5) * 50, w: 30 + 50 * H(k, b, 8), h: 10 + 12 * H(k, b, 9), d: 24 + 30 * H(b, k, 9) });
  }
  return l;
};
const NUAGES = { jour: nuages(false), orage: nuages(true) };

const mats: Record<string, THREE.MeshStandardMaterial> = {};
const mat = (k: string, o: THREE.MeshStandardMaterialParameters) => (mats[k] ??= new THREE.MeshStandardMaterial(o));

export const Ville: React.FC<{ f: number; look: LookVille }> = ({ f, look }) => {
  const t = f / 30;
  const bat = useMemo(() => {
    const im = instance(BATIMENTS.length, matFacade());
    const c = new THREE.Color();
    BATIMENTS.forEach((b, i) => {
      place(im, i, b.x, -0.5, b.z, b.w, b.h + 0.5, b.d);
      im.setColorAt(i, c.set(b.c));
    });
    return im;
  }, []);
  const toits = useMemo(() => {
    const proches = BATIMENTS.filter((b) => Math.hypot(b.x, b.z) < 420);
    const im = instance(proches.length * 2, mat('toit', { color: '#ffffff', roughness: 0.85 }));
    const c = new THREE.Color();
    proches.forEach((b, i) => {
      const w = b.w * (0.25 + 0.15 * b.r), d = b.d * (0.25 + 0.15 * b.r);
      place(im, 2 * i, b.x + (b.r - 0.5) * b.w * 0.3, b.h - 0.2, b.z + (0.5 - b.r) * b.d * 0.3, w, 2.6 + 2 * b.r, d);
      im.setColorAt(2 * i, c.set('#8f8b84'));
      const s = 2.2 + 1.2 * b.r;
      place(im, 2 * i + 1, b.x - (b.r - 0.5) * b.w * 0.5 + 0.13 * b.w, b.h - 0.2, b.z - b.d * 0.22, s, 3 + b.r * 2, s);
      im.setColorAt(2 * i + 1, c.set(b.r > 0.5 ? '#6f5a48' : '#7d8288'));
    });
    return im;
  }, []);
  const arbres = useMemo(() => {
    const tronc = instance(ARBRES.length, mat('tronc', { color: '#ffffff', roughness: 0.9 }));
    const feuil = instance(ARBRES.length * 2, mat('feuil', { color: '#ffffff', roughness: 0.85 }));
    const c = new THREE.Color();
    ARBRES.forEach((a, i) => {
      place(tronc, i, a.x, -0.2, a.z, 0.6 * a.s, 3.4 * a.s, 0.6 * a.s);
      tronc.setColorAt(i, c.set('#5b4130'));
      place(feuil, 2 * i, a.x, 2.6 * a.s, a.z, 3.6 * a.s, 2.8 * a.s, 3.6 * a.s);
      place(feuil, 2 * i + 1, a.x + 0.3, 5.1 * a.s, a.z - 0.2, 2.3 * a.s, 1.7 * a.s, 2.3 * a.s);
      const v = ['#3f7a2c', '#4a8634', '#356b25', '#55913b'];
      feuil.setColorAt(2 * i, c.set(v[Math.floor(a.r * 4)]));
      feuil.setColorAt(2 * i + 1, c.set(v[(Math.floor(a.r * 4) + 1) % 4]));
    });
    return { tronc, feuil };
  }, []);
  const autos = useMemo(() => {
    const caisse = instance(VOITURES.length, mat('caisse', { color: '#ffffff', roughness: 0.35, metalness: 0.2 }));
    const cabine = instance(VOITURES.length, mat('cabine', { color: '#ffffff', roughness: 0.2 }));
    const roues = instance(VOITURES.length * 4, mat('roue', { color: '#26262a', roughness: 0.9 }), false);
    const c = new THREE.Color();
    VOITURES.forEach((v, i) => {
      caisse.setColorAt(i, c.set(v.col));
      cabine.setColorAt(i, c.set('#5d7f8c'));
    });
    return { caisse, cabine, roues };
  }, []);
  const gens = useMemo(() => {
    const im = instance(PASSANTS.length * 6, mat('gens', { color: '#ffffff', roughness: 0.8 }));
    const c = new THREE.Color();
    PASSANTS.forEach((p, n) => {
      [p.bas, p.bas, p.haut, p.peau, p.haut, p.haut].forEach((col, k) => im.setColorAt(n * 6 + k, c.set(col)));
    });
    return im;
  }, []);
  const ciel = useMemo(() => {
    const r: Record<'jour' | 'orage', THREE.InstancedMesh> = {} as never;
    for (const k of ['jour', 'orage'] as const) {
      const l = NUAGES[k];
      const im = instance(l.length, mat(`nuage-${k}`, { color: '#ffffff', roughness: 1 }), false);
      im.receiveShadow = false;
      l.forEach((n, i) => place(im, i, n.x, n.y, n.z, n.w, n.h, n.d));
      r[k] = im;
    }
    return r;
  }, []);

  // couleurs des nuages selon la lumière (jamais blanc pur)
  mat('nuage-jour', {}).color.set(look === 'coucher' ? '#e9c4aa' : '#d9dde3');
  mat('nuage-orage', {}).color.set('#4f4b5d');

  useLayoutEffect(() => {
    const { caisse, cabine, roues } = autos;
    VOITURES.forEach((v, i) => {
      const L = 680;
      let s = (v.o + v.voie * v.v * t) % L;
      if (s < 0) s += L;
      const p = v.axe === 'x' ? s - 340 : -(10 + s * 0.5);
      const x = v.axe === 'x' ? p : v.c, z = v.axe === 'x' ? v.c : p;
      const ry = v.axe === 'x' ? 0 : Math.PI / 2;
      const ax = v.axe === 'x';
      const rebond = 0.04 * Math.sin(t * 9 + i);
      place(caisse, i, x, 0.42 + rebond, z, ax ? 4.4 : 2, 1.25, ax ? 2 : 4.4);
      place(cabine, i, x - (ax ? 0.3 * v.voie : 0), 1.62 + rebond, z - (ax ? 0 : 0.3 * v.voie), ax ? 2.4 : 1.8, 0.9, ax ? 1.8 : 2.4);
      let k = 0;
      for (const a of [-1.4, 1.4])
        for (const b of [-1.05, 1.05]) {
          place(roues, i * 4 + k++, x + (ax ? a : b), 0.02, z + (ax ? b : a), ax ? 0.8 : 0.3, 0.8, ax ? 0.3 : 0.8, ry);
        }
    });
    caisse.instanceMatrix.needsUpdate = cabine.instanceMatrix.needsUpdate = roues.instanceMatrix.needsUpdate = true;
    PASSANTS.forEach((p, n) => {
      const portee = 40;
      let s = (p.v * t * p.dir + n * 7) % (2 * portee);
      if (s < 0) s += 2 * portee;
      const aller = s < portee;
      const u = aller ? s : 2 * portee - s;
      const sens = (aller ? 1 : -1) * p.dir;
      const x = p.bord ? p.x0 + Math.sign(p.x0) * u * 0.5 : p.x0 + sens * 0;
      const z = p.bord ? p.z0 : p.z0 - u * 0.4;
      const ry = p.bord ? (sens * Math.sign(p.x0) > 0 ? Math.PI / 2 : -Math.PI / 2) : sens > 0 ? Math.PI : 0;
      const ph = t * p.v * 5 + n;
      const bob = Math.abs(Math.cos(ph)) * 0.06;
      const cx = Math.cos(ry), sx = Math.sin(ry);
      const loc = (dx: number, dz: number): [number, number] => [x + dx * cx + dz * sx, z - dx * sx + dz * cx];
      const b = n * 6;
      // jambes et bras : pas qui alternent (avance / recul + petit lever), sans rotation
      const fx = Math.sin(ry), fz = Math.cos(ry), pas = Math.sin(ph);
      const [lx, lz] = loc(-0.13, 0), [rx, rz] = loc(0.13, 0);
      place(gens, b, lx + fx * pas * 0.2, bob + Math.max(0, pas) * 0.1, lz + fz * pas * 0.2, 0.22, 0.9, 0.24, ry);
      place(gens, b + 1, rx - fx * pas * 0.2, bob + Math.max(0, -pas) * 0.1, rz - fz * pas * 0.2, 0.22, 0.9, 0.24, ry);
      place(gens, b + 2, x, 0.88 + bob, z, 0.5, 0.65, 0.3, ry);
      place(gens, b + 3, x, 1.55 + bob, z, 0.32, 0.32, 0.32, ry);
      const [ax1, az1] = loc(-0.33, 0), [ax2, az2] = loc(0.33, 0);
      place(gens, b + 4, ax1 - fx * pas * 0.15, 0.95 + bob, az1 - fz * pas * 0.15, 0.14, 0.58, 0.16, ry);
      place(gens, b + 5, ax2 + fx * pas * 0.15, 0.95 + bob, az2 + fz * pas * 0.15, 0.14, 0.58, 0.16, ry);
    });
    gens.instanceMatrix.needsUpdate = true;
  });

  const nuagesVisibles = look === 'orage' ? ciel.orage : ciel.jour;
  return (
    <group>
      <primitive object={bat} />
      <primitive object={toits} />
      <primitive object={arbres.tronc} />
      <primitive object={arbres.feuil} />
      <primitive object={autos.caisse} />
      <primitive object={autos.cabine} />
      <primitive object={autos.roues} />
      <primitive object={gens} />
      <group position={[(f * 0.06) % 400, 0, 0]}>
        <primitive object={nuagesVisibles} />
      </group>
    </group>
  );
};
