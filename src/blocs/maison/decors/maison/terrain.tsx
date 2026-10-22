import React, { useMemo } from 'react';
import * as THREE from 'three';
import { V3 } from '../../../kit/camera';
import { hash2 } from '../../../kit/noise';
import { COTES, clamp01, lerp, seg, sortie } from './cotes';
import { Pave, geoPaves, quad } from './paves';
import {
  matBeton, matBoue, matCoupe, matCouleurs, matFleche, matGlace, matHerbe, matHerbeLoin, matLimite, matNeige, matNuage, matPierre, matTacheHumide, matGivre, matParoi, matFondTranchee,
} from './matieres';

// LE TERRAIN en bloc-diagramme : dessus d'herbe (le pré continue vers −X et −Z jusqu'à l'horizon), deux faces coupées
// (x = +4 sous le pignon droit, z = +9 au bout du jardin) avec leurs strates, et tout ce qui se lit dans la coupe :
// eau du sol → glace, tranchée, béton des fondations, limite du gel, terre détrempée. Plus le ciel en blocs et le fond.

const H = hash2;
const T = COTES.terrain;
const SOCLE = T.socle;
/** demi-longueur de la tranchée sous le pignon droit (= semelle) */
const TR = 3.1;
const Z_FLAQUE = 3.12;
const UV_V = 6.5; // hauteur couverte par la texture des strates

// ————————————————— géométries fixes (une fois) —————————————————
let geos: ReturnType<typeof construire> | null = null;
function construire() {
  // dessus détaillé : cases de 0,5 m nuancées
  const pos: number[] = [], uv: number[] = [], col: number[] = [], idx: number[] = [];
  let n = 0;
  for (let i = 0; i < (T.x1 - T.x0) * 2; i++)
    for (let j = 0; j < (T.z1 - T.z0) * 2; j++) {
      const x0 = T.x0 + i * 0.5, x1 = x0 + 0.5, z0 = T.z0 + j * 0.5, z1 = z0 + 0.5;
      const k = 0.86 + 0.2 * H(i, j, 3) + 0.06 * Math.sin(i * 0.4 + j * 0.23);
      for (const [x, z] of [[x0, z1], [x1, z1], [x1, z0], [x0, z0]]) {
        pos.push(x, 0, z);
        uv.push(x, z);
        col.push(k, k * (0.98 + 0.04 * H(i, j, 4)), k);
      }
      idx.push(n, n + 1, n + 2, n, n + 2, n + 3);
      n += 4;
    }
  const dessus = new THREE.BufferGeometry();
  dessus.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  dessus.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  dessus.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  dessus.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  dessus.setIndex(idx);
  dessus.computeBoundingSphere();
  // le pré lointain (en L autour du dessus détaillé)
  const L = T.loin;
  const loinA = quad([L, 0, T.z1], [T.x0, 0, T.z1], [T.x0, 0, L], [L, 0, L], (p) => [p[0], p[2]]);
  const loinB = quad([T.x0, 0, T.z0], [T.x1, 0, T.z0], [T.x1, 0, L], [T.x0, 0, L], (p) => [p[0], p[2]]);
  // faces coupées
  const uvF = (p: V3): [number, number] => [p[2] / 16, (p[1] + UV_V) / UV_V];
  const faceX = quad([T.x1, SOCLE, -TR], [T.x1, SOCLE, L], [T.x1, 0, L], [T.x1, 0, -TR], uvF);
  const faceX2 = quad([T.x1, SOCLE, T.z1], [T.x1, SOCLE, TR], [T.x1, 0, TR], [T.x1, 0, T.z1], uvF);
  const faceX3 = quad([T.x1, SOCLE, TR], [T.x1, SOCLE, -TR], [T.x1, -1, -TR], [T.x1, -1, TR], uvF);
  const bouchon = quad([T.x1, -1, TR], [T.x1, -1, -TR], [T.x1, 0, -TR], [T.x1, 0, TR], uvF);
  // la tranchée elle-même : paroi du fond, joues, fond (descendu par translation)
  const paroiT = geoPaves([
    { a: [3.55, -1.05, -TR], b: [3.6, 0, TR] },
    { a: [3.6, -1.05, -TR - 0.05], b: [3.99, 0, -TR] },
    { a: [3.6, -1.05, TR], b: [3.99, 0, TR + 0.05] },
  ]);
  const fondT = geoPaves([{ a: [3.6, -1.06, -TR], b: [3.99, -1.0, TR] }]);
  // flaque boueuse au pied de la façade (forme douce, mise à l'échelle en profondeur)
  const contour: THREE.Vector2[] = [];
  for (let i = 0; i <= 48; i++) {
    const x = -4.15 + (8.1 * i) / 48;
    const pr = 0.62 + 0.22 * Math.sin(x * 1.3 + 0.5) + 0.14 * Math.sin(x * 3.1 + 1) - 0.25 * Math.pow(Math.abs(x) / 4.15, 6);
    contour.push(new THREE.Vector2(x, -(Z_FLAQUE + 1.3 * pr)));
  }
  contour.push(new THREE.Vector2(3.95, -Z_FLAQUE), new THREE.Vector2(-4.15, -Z_FLAQUE));
  const flaque = new THREE.ShapeGeometry(new THREE.Shape(contour), 1).rotateX(-Math.PI / 2);
  const faceZ = quad([L, SOCLE, T.z1], [T.x1, SOCLE, T.z1], [T.x1, 0, T.z1], [L, 0, T.z1], (p) => [p[0] / 16, (p[1] + UV_V) / UV_V]);
  // neige (hauteur 1, mise à l'échelle)
  const neige = geoPaves([{ a: [L, 0, L], b: [T.x1 + 0.01, 1, T.z1 + 0.01] }]);
  // béton : semelles (hauteur unité, de y = 0 à 1) et dalle
  const s = COTES.semelle.deborde, m = COTES.maison, ep = m.ep;
  const xs1 = T.x1 + 0.01;
  const semelles: Pave[] = [
    { a: [m.x0 - s, 0, m.z1 - ep - s], b: [xs1, 1, m.z1 + s] },
    { a: [m.x0 - s, 0, m.z0 - s], b: [xs1, 1, m.z0 + ep + s] },
    { a: [m.x0 - s, 0, m.z0 + ep + s], b: [m.x0 + ep + s, 1, m.z1 - ep - s] },
    { a: [m.x1 - ep - s, 0, m.z0 + ep + s], b: [xs1, 1, m.z1 - ep - s] },
  ];
  const beton = geoPaves(semelles);
  const dalle = geoPaves([{ a: [m.x0 + ep + s, 0, m.z0 + ep + s], b: [m.x1 - ep - s, 1, m.z1 - ep - s] }]);
  // tranchée vue d'en haut (anneau sombre sous les murs)
  const anneau = geoPaves(semelles.map((p) => ({ a: [p.a[0], 0.002, p.a[2]] as V3, b: [Math.min(p.b[0], T.x1), 0.006, p.b[2]] as V3 })), 1, true);
  // décor fixe : arbres, haies, collines, jardin (deux versions : été / neige)
  const decor = (hiver: boolean) => {
    const l: Pave[] = [];
    const arbres: [number, number, number][] = [[-17, -10, 6], [-22, -1, 6.5], [-12, -19, 5.5], [-27, -13, 7], [-5, -23, 6], [-31, 7, 6], [3, -25, 6.5], [-21, -25, 7], [-14.5, 6.5, 5]];
    arbres.forEach(([x, z, h], i) => {
      l.push({ a: [x - 0.25, 0, z - 0.25], b: [x + 0.25, h - 1.6, z + 0.25], c: '#5b3f28' });
      const vert = hiver ? ['#2f4a32', '#34523a', '#29422c'] : ['#3f7a2c', '#4a8634', '#356b25', '#55913b'];
      const blocs: [number, number, number, number][] = [[0, h - 1.2, 0, 1.6], [0.9, h - 1.9, 0.3, 1.1], [-0.8, h - 1.8, -0.5, 1.15], [0.2, h - 0.2, -0.3, 1.0], [-0.4, h - 2.2, 0.9, 0.9]];
      blocs.forEach(([dx, y, dz, r], k) => {
        l.push({ a: [x + dx - r, y - r * 0.8, z + dz - r], b: [x + dx + r, y + r * 0.8, z + dz + r], c: vert[(i + k) % vert.length] });
        if (hiver) l.push({ a: [x + dx - r * 0.95, y + r * 0.8, z + dz - r * 0.95], b: [x + dx + r * 0.95, y + r * 0.8 + 0.25, z + dz + r * 0.95], c: '#f4f8ff' });
      });
    });
    // buissons près de la maison
    ([[-5.6, 4.2, 0.55], [-6.4, 3.3, 0.45], [-5.4, -3.9, 0.6], [-9.5, 6.5, 0.5]] as [number, number, number][]).forEach(([x, z, r], i) => {
      l.push({ a: [x - r, 0, z - r], b: [x + r, r * 1.5, z + r], c: hiver ? '#2c4630' : i % 2 ? '#4a8a33' : '#5a9a3c' });
      if (hiver) l.push({ a: [x - r * 0.9, r * 1.5, z - r * 0.9], b: [x + r * 0.9, r * 1.5 + 0.18, z + r * 0.9], c: '#f4f8ff' });
    });
    return geoPaves(l);
  };
  const jardin: Pave[] = [];
  for (let k = 0; k < 7; k++) {
    const z = 3.95 + k * 0.72, x = 0.05 * Math.sin(k * 1.7);
    jardin.push({ a: [x - 0.3, 0, z - 0.22], b: [x + 0.3, 0.05, z + 0.22], c: k % 2 ? '#b8b2a8' : '#a9a397' });
  }
  const fleurs: Pave[] = [];
  for (let k = 0; k < 46; k++) {
    const x = T.x0 + 0.6 + H(k, 1, 13) * (T.x1 - T.x0 - 1.4), z = 3.9 + H(k, 2, 13) * 4.8;
    if (Math.abs(x) < 0.7 || (x > 2.6 && z > 7.6)) continue;
    const s2 = 0.08 + 0.08 * H(k, 3, 13);
    fleurs.push({ a: [x - s2, 0, z - s2], b: [x + s2, s2 * 1.6, z + s2], c: ['#4e8f30', '#5ea23a', '#3f7d28'][k % 3] });
    if (k % 3 === 0) fleurs.push({ a: [x - 0.05, s2 * 1.6, z - 0.05], b: [x + 0.05, s2 * 1.6 + 0.09, z + 0.05], c: ['#f4d23c', '#ffffff', '#e2495a', '#b06ad8'][k % 4] });
  }
  return { dessus, loinA, loinB, faceX, faceX2, faceX3, bouchon, paroiT, fondT, flaque, faceZ, neige, beton, dalle, anneau, ete: decor(false), hiver: decor(true), jardin: geoPaves(jardin), fleurs: geoPaves(fleurs) };
}
export const geosTerrain = () => (geos ??= construire());

// ————————————————— lentilles d'eau / de glace dans la coupe —————————————————
type Lentille = { face: 0 | 1; u: number; y: number; w: number; h: number };
const LENTILLES: Lentille[] = (() => {
  const l: Lentille[] = [];
  for (let i = 0; i < 40; i++) {
    const u = T.z0 + 0.3 + H(i, 1, 21) * (T.z1 - T.z0 - 0.6);
    if (u > 1.9 && u < 4.1) continue;
    l.push({ face: 0, u, y: -0.16 - H(i, 2, 21) * 0.56, w: 0.14 + H(i, 3, 21) * 0.42, h: 0.05 + H(i, 4, 21) * 0.05 });
  }
  for (let i = 0; i < 26; i++) l.push({ face: 0, u: -3.3 + H(i, 1, 23) * 5.2, y: -0.12 - H(i, 2, 23) * 0.6, w: 0.3 + H(i, 3, 23) * 0.55, h: 0.08 + H(i, 4, 23) * 0.08 });
  for (let i = 0; i < 26; i++) l.push({ face: 1, u: T.x0 + 0.4 + H(i, 1, 22) * (T.x1 - T.x0 - 0.8), y: -0.16 - H(i, 2, 22) * 0.56, w: 0.14 + H(i, 3, 22) * 0.4, h: 0.05 + H(i, 4, 22) * 0.05 });
  return l;
})();

const tmpM = new THREE.Matrix4(), tmpQ = new THREE.Quaternion(), tmpP = new THREE.Vector3(), tmpS = new THREE.Vector3(), tmpC = new THREE.Color();
const tmpE = new THREE.Euler();
const boite = new THREE.BoxGeometry(1, 1, 1);
const planX = new THREE.PlaneGeometry(1, 1).rotateY(Math.PI / 2);
const planY = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
const COUL_EAU = new THREE.Color('#2f86e6'), COUL_GLACE = new THREE.Color('#8fcbff');

export type EtatTerrain = {
  f: number;
  gel: number;
  soulevement: number;
  tranchee: number;
  fondations: number;
  limiteGel: number;
  piedMouille: number;
  neige: number;
  nuit: boolean;
};

/** Niveau du béton (y) selon `fondations` : il coule de −1 jusqu'à 0,2. */
export const niveauBeton = (fond: number) => (fond <= 0 ? -1.001 : -1 + 1.2 * sortie(seg(fond, 0, 0.7)));

export const Terrain: React.FC<EtatTerrain> = ({ f, gel, soulevement, tranchee, fondations, limiteGel, piedMouille, neige, nuit }) => {
  const g = geosTerrain();
  const lent = useMemo(() => new THREE.InstancedMesh(boite, matGlace(), LENTILLES.length + 1), []);
  const fleches = useMemo(() => new THREE.InstancedMesh(boite, matFleche(), 6), []);
  const tirets = useMemo(() => new THREE.InstancedMesh(boite, matLimite(), 80), []);

  const profT = sortie(tranchee);
  // lueur de l'eau du sol qui palpite
  const mc = matCoupe();
  mc.emissiveIntensity = (nuit ? 0.55 : 0.9) * (0.85 + 0.15 * Math.sin(f * 0.21));

  // lentilles : eau bleue → glace pâle qui gonfle ; la grosse sous le coin avant-droit soulève la maison
  LENTILLES.forEach((L, i) => {
    const creuse = L.face === 0 && profT > 0.001 && Math.abs(L.u) < TR + 0.2 && L.y > -profT - 0.08;
    const s = creuse ? 0 : 0.25 + 0.75 * gel;
    const w = L.w * s, h = creuse ? 0 : L.h * (0.6 + 1.0 * gel);
    if (L.face === 0) tmpP.set(T.x1 + 0.004, L.y, L.u), tmpS.set(0.012, h, w);
    else tmpP.set(L.u, L.y, T.z1 + 0.004), tmpS.set(w, h, 0.012);
    tmpM.compose(tmpP, tmpQ.identity(), tmpS);
    lent.setMatrixAt(i, tmpM);
    lent.setColorAt(i, tmpC.copy(COUL_EAU).lerp(COUL_GLACE, clamp01(gel * 1.4)));
  });
  {
    const i = LENTILLES.length;
    const haut = lerp(-0.18, 0.46, soulevement) * (1 - sortie(seg(fondations, 0.5, 0.9)));
    const v = gel > 0.02;
    const bas = -0.62;
    tmpP.set(3.6, (bas + haut) / 2, 3.0);
    tmpS.set(v ? 0.81 : 0, v ? (haut - bas) * (0.4 + 0.6 * gel) : 0, v ? 1.6 * (0.5 + 0.5 * gel) : 0);
    tmpP.y = bas + tmpS.y / 2;
    tmpM.compose(tmpP, tmpQ.identity(), tmpS);
    lent.setMatrixAt(i, tmpM);
    lent.setColorAt(i, tmpC.copy(COUL_EAU).lerp(COUL_GLACE, clamp01(gel * 1.4)));
  }
  lent.instanceMatrix.needsUpdate = true;
  if (lent.instanceColor) lent.instanceColor.needsUpdate = true;

  // petites flèches vers le haut : la glace pousse
  const fv = seg(gel, 0.3, 0.55) * (1 - seg(fondations, 0.05, 0.3));
  for (let k = 0; k < 3; k++) {
    const t = ((f / 22 + k / 3) % 1 + 1) % 1;
    const z0 = 2.35 + k * 0.6, y0 = -0.45 + t * 0.5;
    const ech = 1.8 * fv * Math.sin(Math.PI * t);
    for (const [b, ang, dz] of [[0, 0.695, 0.085], [1, 2.446, -0.085]] as const) {
      tmpE.set(ang, 0, 0);
      tmpQ.setFromEuler(tmpE);
      tmpP.set(T.x1 + 0.03, y0 - 0.05 * ech, z0 + dz * ech);
      tmpS.set(0.02, 0.065 * ech, 0.24 * ech);
      tmpM.compose(tmpP, tmpQ, tmpS);
      fleches.setMatrixAt(k * 2 + b, tmpM);
    }
  }
  fleches.instanceMatrix.needsUpdate = true;

  // limite du gel : pointillés bleus lumineux, tracés depuis le coin (4 ; 9) sur les deux faces
  {
    const total = (T.z1 - T.z0) + (T.x1 - T.x0);
    const front = limiteGel * total;
    let n = 0;
    for (let d = 0; d < total && n < 80; d += 0.46) {
      const l = Math.min(0.3, front - d);
      if (l <= 0) break;
      if (d < T.z1 - T.z0) tmpP.set(T.x1 + 0.014, COTES.yGel, T.z1 - d - l / 2), tmpS.set(0.01, 0.08, l);
      else {
        const dd = d - (T.z1 - T.z0);
        tmpP.set(T.x1 - dd - l / 2, COTES.yGel, T.z1 + 0.014), tmpS.set(l, 0.08, 0.01);
      }
      tmpM.compose(tmpP, tmpQ.identity(), tmpS);
      tirets.setMatrixAt(n++, tmpM);
    }
    tirets.count = n;
    tirets.instanceMatrix.needsUpdate = true;
    matLimite().color.setRGB(0.5, 1.25, 2.3);
  }

  // bouchon de terre sous la tranchée (la face est percée de −TR à TR, de −1 à 0)
  {
    const pos = g.bouchon.getAttribute('position') as THREE.BufferAttribute, uv = g.bouchon.getAttribute('uv') as THREE.BufferAttribute;
    const top = -profT;
    pos.setY(2, top);
    pos.setY(3, top);
    uv.setY(2, (top + UV_V) / UV_V);
    uv.setY(3, (top + UV_V) / UV_V);
    pos.needsUpdate = true;
    uv.needsUpdate = true;
    g.bouchon.computeBoundingSphere();
  }
  const givre = matGivre();
  givre.opacity = 0.85 * clamp01(gel * 1.3);
  const tache = matTacheHumide();
  tache.opacity = clamp01(piedMouille * 1.4);

  // tranchée et béton
  const prof = profT;
  const niv = niveauBeton(fondations);
  const bt = matBeton();
  const sec = seg(fondations, 0.55, 1);
  bt.color.set('#8d9195').lerp(tmpC.set('#cfd2d3'), sec);
  bt.roughness = lerp(0.25, 0.9, sec);

  return (
    <group>
      <mesh geometry={g.dessus} material={matHerbe()} receiveShadow />
      <mesh geometry={g.loinA} material={matHerbeLoin()} receiveShadow />
      <mesh geometry={g.loinB} material={matHerbeLoin()} receiveShadow />
      <mesh geometry={g.faceX} material={mc} receiveShadow />
      <mesh geometry={g.faceX2} material={mc} receiveShadow />
      <mesh geometry={g.faceX3} material={mc} receiveShadow />
      <mesh geometry={g.bouchon} material={mc} receiveShadow />
      {gel > 0.01 ? <mesh geometry={planX} material={givre} position={[T.x1 + 0.002, -0.43, 0.5]} scale={[1, 0.74, 17]} /> : null}
      <mesh geometry={g.faceZ} material={mc} receiveShadow />
      <mesh geometry={g.ete} material={matCouleurs()} castShadow receiveShadow visible={neige < 0.5} />
      <mesh geometry={g.hiver} material={matCouleurs()} castShadow receiveShadow visible={neige >= 0.5} />
      <mesh geometry={g.jardin} material={matPierre()} receiveShadow castShadow />
      <mesh geometry={g.fleurs} material={matCouleurs()} castShadow receiveShadow visible={neige < 0.3} />
      {neige > 0.001 ? <mesh geometry={g.neige} material={matNeige()} scale={[1, 0.07 * neige, 1]} receiveShadow /> : null}
      <primitive object={lent} />
      <primitive object={fleches} />
      <primitive object={tirets} />
      {piedMouille > 0.001 ? (
        <>
          <mesh geometry={planX} material={tache} position={[T.x1 + 0.004, -0.3, 3.2]} scale={[1, 0.6 + 1.4 * piedMouille, 1.2 + 4.2 * piedMouille]} />
          <mesh geometry={g.flaque} material={matBoue()} position={[0, 0.013, Z_FLAQUE * (1 - piedMouille)]} scale={[1, 1, Math.max(0.001, piedMouille)]} receiveShadow />
        </>
      ) : null}
      {prof > 0.001 && niv < 0.0 ? (
        <>
          <mesh geometry={g.paroiT} material={matParoi()} receiveShadow />
          <mesh geometry={g.fondT} material={matFondTranchee()} position={[0, 1 - prof, 0]} receiveShadow />
          <mesh geometry={g.anneau} material={matFondTranchee()} />
        </>
      ) : null}
      {niv > -1 ? <mesh geometry={g.beton} material={bt} position={[0, -1, 0]} scale={[1, niv + 1, 1]} castShadow receiveShadow /> : null}
      {niv > 0.005 ? <mesh geometry={g.dalle} material={bt} scale={[1, Math.min(niv, 0.2), 1]} receiveShadow /> : null}
    </group>
  );
};

// ————————————————— ciel en blocs —————————————————
export type StyleCiel = 'printemps' | 'hiver' | 'pluie' | 'nuitHiver' | 'interieur';
const STYLES: Record<StyleCiel, { n: number; haut: string; bas: string; y: [number, number]; taille: number }> = {
  printemps: { n: 13, haut: '#ffffff', bas: '#d5e2ef', y: [12, 26], taille: 1 },
  hiver: { n: 9, haut: '#f4f5f8', bas: '#cdd5e0', y: [12, 24], taille: 1.1 },
  pluie: { n: 22, haut: '#8d969f', bas: '#5f6870', y: [18, 34], taille: 1.7 },
  nuitHiver: { n: 7, haut: '#2c3a5c', bas: '#18213a', y: [14, 28], taille: 1.2 },
  interieur: { n: 14, haut: '#c9cfd6', bas: '#a5aeb8', y: [12, 24], taille: 1.4 },
};
const ciels = new Map<StyleCiel, THREE.BufferGeometry>();
function geoCiel(s: StyleCiel) {
  let geo = ciels.get(s);
  if (geo) return geo;
  const st = STYLES[s];
  const l: Pave[] = [];
  for (let i = 0; i < st.n; i++) {
    const phi = ((105 + (i / st.n) * 225 + H(i, 1, 41) * 12) * Math.PI) / 180;
    const r = 110 + H(i, 2, 41) * 70;
    const cx = Math.cos(phi) * r, cz = Math.sin(phi) * r, cy = st.y[0] + H(i, 3, 41) * (st.y[1] - st.y[0]);
    const rx = Math.round((2 + H(i, 4, 41) * 3) * st.taille), rz = Math.round((1 + H(i, 5, 41) * 2) * st.taille);
    for (let a = -rx; a <= rx; a++)
      for (let b = -rz; b <= rz; b++) {
        if ((a / (rx + 0.5)) ** 2 + (b / (rz + 0.5)) ** 2 > 1) continue;
        const h = 1 + Math.floor(H(i * 31 + a, b, 42) * 2.4 * (1 - Math.abs(a) / (rx + 1)));
        const x = cx + a * 5, z = cz + b * 5;
        l.push({ a: [x - 2.5, cy, z - 2.5], b: [x + 2.5, cy + 2.6, z + 2.5], c: st.bas });
        l.push({ a: [x - 2.5, cy + 2.6, z - 2.5], b: [x + 2.5, cy + 2.6 + h * 2.4, z + 2.5], c: st.haut });
      }
  }
  geo = geoPaves(l);
  ciels.set(s, geo);
  return geo;
}

export const CielBlocs: React.FC<{ f: number; style: StyleCiel }> = ({ f, style }) => (
  <mesh geometry={geoCiel(style)} material={matNuage()} position={[f * 0.035, 0, f * 0.012]} renderOrder={-0.5} />
);
