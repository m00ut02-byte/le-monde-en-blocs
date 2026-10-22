import React, { useLayoutEffect, useMemo } from 'react';
import * as THREE from 'three';
import { EtatDeformation } from '../deformation';
import { COTES_SOL as C, H, basTour, clamp01, polygoneTour, seg, smooth } from './cotes';
import { matPieu, matRadier, matStrates, matVille, matParoi, UNIFORMS_RADIER, UNIFORMS_SOL } from './matieres';

// LE SOL EN BLOC-DIAGRAMME : dessus = sol de la ville, face coupée z = 0 en strates (remblai / argile / rocher), fosse réservée
// à la tour (jamais traversée par le sol), comblement de boue qui suit le bas de la tour, bourrelet de boue, radier, pieux.

const E = C.etendue;
const F = C.fosse;

/** plan orienté : 'z' (normale +Z), 'y' (+Y), 'x+' / 'x-' ; c = centre, w × h */
function plan(n: 'z' | 'y' | 'x+' | 'x-', c: [number, number, number], w: number, h: number) {
  const g = new THREE.PlaneGeometry(w, h);
  if (n === 'y') g.rotateX(-Math.PI / 2);
  if (n === 'x+') g.rotateY(Math.PI / 2);
  if (n === 'x-') g.rotateY(-Math.PI / 2);
  g.translate(...c);
  return g;
}

let geos: ReturnType<typeof construire> | null = null;
function construire() {
  const d = F.demi, b = F.bas, fond = C.fond;
  const dessus = [
    plan('y', [(-E - d) / 2, 0, -E / 2], E - d, E),
    plan('y', [(E + d) / 2, 0, -E / 2], E - d, E),
    plan('y', [0, 0, (-E - d) / 2], 2 * d, E - d),
  ];
  const coupe = [
    plan('z', [(-E - d) / 2, fond / 2, 0], E - d, -fond),
    plan('z', [(E + d) / 2, fond / 2, 0], E - d, -fond),
    plan('z', [0, (fond + b) / 2, 0], 2 * d, b - fond),
  ];
  const cotes = [plan('x-', [-E, fond / 2, -E / 2], E, -fond), plan('x+', [E, fond / 2, -E / 2], E, -fond)];
  // parois intérieures de la fosse (visibles quand on la vide pour le radier)
  const paroisX = [plan('x+', [-d, b / 2, -d / 2], d, -b), plan('x-', [d, b / 2, -d / 2], d, -b)];
  const paroiZ = plan('z', [0, b / 2, -d], 2 * d, -b);
  const fondFosse = plan('y', [0, b, -d / 2], 2 * d, d);
  // boîte unité de base y = 0 (mise à l'échelle par instance)
  const boite = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
  return { dessus, coupe, cotes, paroisX, paroiZ, fondFosse, boite };
}
export const geosSol = () => (geos ??= construire());

const mats: Record<string, THREE.Material> = {};
const matBoue = () => (mats.boue ??= new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.38, metalness: 0, envMapIntensity: 0.35 }));
const matPoussiere = () => (mats.pous ??= new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 1 }));

const N_COL = 192;
const COL_W = (2 * (F.demi - 0.03)) / N_COL;
const X_PIEUX = [-18, -9, 0, 9, 18];

const m4 = new THREE.Matrix4();
const q0 = new THREE.Quaternion();
const v3 = new THREE.Vector3();
const s3 = new THREE.Vector3();
const place = (im: THREE.InstancedMesh, i: number, x: number, y: number, z: number, sx: number, sy: number, sz: number) => {
  im.setMatrixAt(i, m4.compose(v3.set(x, y, z), q0, s3.set(Math.max(1e-4, sx), Math.max(1e-4, sy), Math.max(1e-4, sz))));
};

/** Cellules du bourrelet de boue autour de l'emprise de la tour (x, z ∈ [−20, 20]) : côtés puis arrière. */
const CELLULES = (() => {
  const l: { x0: number; x1: number; z0: number; z1: number; d: number; r: number }[] = [];
  for (const s of [-1, 1])
    for (let k = 0; k < 14; k++)
      for (let m = 0; m < 34; m++) {
        const a = 20.1 + k, x0 = s > 0 ? a : -a - 1, x1 = x0 + 1;
        const z1 = -m, z0 = -m - 1;
        const dz = Math.max(0, m + 0.5 - 20);
        l.push({ x0, x1, z0, z1, d: Math.max(k + 0.5, dz), r: H(x0, z0, 5) });
      }
  const w = 40.2 / 40;
  for (let k = 0; k < 40; k++)
    for (let m = 0; m < 14; m++) {
      const x0 = -20.1 + k * w, z1 = -20.1 - m;
      l.push({ x0, x1: x0 + w, z0: z1 - 1, z1, d: m + 0.5, r: H(x0, z1, 6) });
    }
  return l;
})();

export const SolCoupe: React.FC<{
  f: number;
  pieux: number;
  radier: number;
  argileEcrasee: number;
  deformation?: EtatDeformation;
}> = ({ pieux, radier, argileEcrasee, deformation }) => {
  const g = geosSol();
  UNIFORMS_SOL.uEcrase.value = argileEcrasee;
  const poly = useMemo(() => polygoneTour(deformation), [deformation]);

  // instanced : comblement (colonnes + bande arrière), bourrelet, radier, pieux, poussière
  const comble = useMemo(() => {
    const im = new THREE.InstancedMesh(g.boite, matStrates('x', true), N_COL + 1);
    im.castShadow = im.receiveShadow = true;
    im.frustumCulled = false;
    return im;
  }, [g]);
  const bourrelet = useMemo(() => {
    const im = new THREE.InstancedMesh(g.boite, matBoue(), CELLULES.length);
    im.castShadow = im.receiveShadow = true;
    im.frustumCulled = false;
    const c = new THREE.Color();
    CELLULES.forEach((cel, i) => im.setColorAt(i, c.set(cel.r < 0.33 ? '#5b4a3a' : cel.r < 0.66 ? '#64523f' : '#6e5b45')));
    return im;
  }, [g]);
  const pieuxMats = useMemo(() => X_PIEUX.map(() => matPieu()), []);
  const poussiere = useMemo(() => {
    const im = new THREE.InstancedMesh(g.boite, matPoussiere(), X_PIEUX.length * 14);
    im.frustumCulled = false;
    const c = new THREE.Color();
    for (let i = 0; i < X_PIEUX.length * 14; i++) im.setColorAt(i, c.set(i % 3 === 0 ? '#7e5e56' : i % 3 === 1 ? '#8b7d6e' : '#9a8f80'));
    return im;
  }, [g]);

  // niveau de boue : la fosse se vide (0 → 0,25 du radier) puis le béton monte
  const excav = smooth(seg(radier, 0, 0.25));
  const niveauBoue = -3.03 * excav;
  const coule = seg(radier, 0.25, 1);
  const basGlobal = basTour(poly, -F.demi, F.demi, 0.02);
  const hautRadier = Math.min(C.radier.bas + (C.radier.haut - C.radier.bas) * (1 - Math.pow(1 - coule, 2)), basGlobal - 0.02);
  // béton frais sombre et luisant → béton pris gris chaud
  const prise = seg(radier, 0.8, 1);
  const mb = matRadier();
  UNIFORMS_RADIER.uHaut.value = hautRadier;
  UNIFORMS_RADIER.uFrais.value = 1 - prise;

  useLayoutEffect(() => {
    // comblement de boue sous la tour (colonnes de 25 cm qui s'arrêtent sous le bas de la tour)
    for (let i = 0; i < N_COL; i++) {
      const x0 = -F.demi + 0.03 + i * COL_W, x1 = x0 + COL_W;
      const haut = Math.min(niveauBoue, basTour(poly, x0, x1, 0.06));
      const h = haut - F.bas;
      if (h <= 0.01) place(comble, i, 0, -1000, 0, 0, 0, 0);
      else place(comble, i, (x0 + x1) / 2, F.bas, -10.03, COL_W, h, 20.06);
    }
    place(comble, N_COL, 0, F.bas, -(20.06 + F.demi - 0.03) / 2, 2 * (F.demi - 0.03), niveauBoue - F.bas, F.demi - 0.03 - 20.06);
    comble.instanceMatrix.needsUpdate = true;
    // bourrelet
    CELLULES.forEach((cel, i) => {
      let h = argileEcrasee * 2.5 * Math.pow(Math.max(0, 1 - cel.d / 9), 1.2) * (0.85 + 0.3 * cel.r);
      h = Math.round(h * 2) / 2;
      const dansFosse = Math.abs(cel.x0 + cel.x1) / 2 < F.demi && (cel.z0 + cel.z1) / 2 > -F.demi;
      const base = dansFosse ? Math.min(0, niveauBoue) : 0;
      h = Math.min(h, basTour(poly, cel.x0, cel.x1, 0.04) - base);
      if (h < 0.25 || (dansFosse && excav > 0.01)) place(bourrelet, i, 0, -1000, 0, 0, 0, 0);
      else place(bourrelet, i, (cel.x0 + cel.x1) / 2, base, (cel.z0 + cel.z1) / 2, cel.x1 - cel.x0, h, cel.z1 - cel.z0);
    });
    bourrelet.instanceMatrix.needsUpdate = true;
    // poussière des pieux (nuage au contact du rocher)
    X_PIEUX.forEach((x, p) => {
      const loc = seg(pieux, p * 0.17, p * 0.17 + 0.32);
      const t = seg(loc, 0.55, 1);
      for (let k = 0; k < 14; k++) {
        const i = p * 14 + k;
        if (t <= 0 || t >= 1) {
          place(poussiere, i, 0, -1000, 0, 0, 0, 0);
          continue;
        }
        const a = (k / 14) * Math.PI * 2 + H(p, k, 9);
        const r = (1.2 + 2.6 * H(k, p, 3)) * (1 - Math.pow(1 - t, 3));
        const s = (0.35 + 0.45 * H(p, k, 4)) * Math.sin(Math.PI * Math.min(1, t * 1.25));
        place(poussiere, i, x + Math.cos(a) * r, C.pieux.bas - 0.5 + Math.abs(Math.sin(a)) * r * 0.7 + t * 0.6, 1.2 + 1.6 * H(k, p, 7), s, s, s);
      }
    });
    poussiere.instanceMatrix.needsUpdate = true;
  });

  return (
    <group>
      {g.dessus.map((geo, i) => <mesh key={`d${i}`} geometry={geo} material={matVille()} receiveShadow />)}
      {g.coupe.map((geo, i) => <mesh key={`c${i}`} geometry={geo} material={matStrates('x')} receiveShadow />)}
      {g.cotes.map((geo, i) => <mesh key={`s${i}`} geometry={geo} material={matStrates('z')} />)}
      {g.paroisX.map((geo, i) => <mesh key={`p${i}`} geometry={geo} material={matParoi('z')} receiveShadow />)}
      <mesh geometry={g.paroiZ} material={matParoi('x')} receiveShadow />
      <mesh geometry={g.fondFosse} material={matParoi('x')} />
      <primitive object={comble} />
      <primitive object={bourrelet} />
      {coule > 0 && hautRadier > C.radier.bas + 0.01 ? (
        <mesh
          geometry={g.boite}
          material={mb}
          position={[0, C.radier.bas, (C.radier.avant - (C.radier.demi - 0.03)) / 2]}
          scale={[2 * (C.radier.demi - 0.03), hautRadier - C.radier.bas, C.radier.avant + C.radier.demi - 0.03]}
          castShadow
          receiveShadow
        />
      ) : null}
      {X_PIEUX.map((x, p) => {
        const loc = seg(pieux, p * 0.17, p * 0.17 + 0.32);
        if (loc <= 0) return null;
        const desc = seg(loc, 0, 0.55);
        const rebond = seg(loc, 0.55, 0.8);
        const haut = Math.min(C.pieux.haut, basTour(poly, x - 0.8, x + 0.8, 0.04));
        const bas = C.pieux.haut - (C.pieux.haut - C.pieux.bas) * desc * desc - 0.45 * Math.sin(Math.PI * rebond) * (1 - rebond);
        if (haut - bas < 0.05) return null;
        pieuxMats[p].userData.u.uBas.value = bas;
        pieuxMats[p].userData.u.uCx.value = x;
        const r = C.pieux.diametre / 2;
        return (
          <mesh key={`pieu${p}`} geometry={g.boite} material={pieuxMats[p]} position={[x, bas, 0]} scale={[2 * r, haut - bas, 2 * r]} castShadow receiveShadow />
        );
      })}
      <primitive object={poussiere} />
    </group>
  );
};

export const PIEUX_X = X_PIEUX;
export { clamp01 };
