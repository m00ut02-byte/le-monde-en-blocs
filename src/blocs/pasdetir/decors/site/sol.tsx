import React, { useLayoutEffect, useMemo } from 'react';
import * as THREE from 'three';
import { COTES_SITE as C, GRILLE, H, clamp01, dessusPlage, fondFosse, seg, smooth } from './cotes';
import { UNIFORMS_SITE, matPanneaux, matSectionMer, matTerrain } from './matieres';

// LE TERRAIN EN BLOC-DIAGRAMME : grands blocs fixes (terrain, dalle, plage, fond marin) + une grille de colonnes de 1 × 1 m
// (x ∈ [−85, 9], z ∈ [−19, 0]) qui porte tout ce qui bouge : creusement de la tranchée et du fossé, cratère de S02,
// trou de la table, bande de l'écorché. Deux volumes ne se recouvrent jamais : les faces communes sont dos à dos (cachées).

type Boite = { x0: number; x1: number; y0: number; y1: number; z0: number; z1: number };
const D = C.dalle;
const TR = C.tranchee;

/** blocs fixes (terrain sous la grille exclu) */
const FIXES: { terrain: Boite[]; beton: Boite[] } = (() => {
  const O = C.ouest, N = C.nord, F = C.fond;
  const terrain: Boite[] = [
    { x0: O, x1: -85, z0: N, z1: 0, y0: F, y1: 0 },
    { x0: -85, x1: 55, z0: N, z1: -40, y0: F, y1: 0 },
    { x0: -85, x1: -30, z0: -40, z1: -19, y0: F, y1: 0 },
    { x0: -30, x1: 30, z0: -40, z1: -19, y0: F, y1: D.bas },
    { x0: 9, x1: 30, z0: -19, z1: 0, y0: F, y1: D.bas },
    { x0: 30, x1: 55, z0: -40, z1: 0, y0: F, y1: 0 },
  ];
  // plage en marches de 0,5 m, puis fond marin
  for (let x = C.plage.x0; x < C.plage.x1; x += 0.5) terrain.push({ x0: x, x1: x + 0.5, z0: N, z1: 0, y0: F, y1: dessusPlage(x + 0.25) });
  terrain.push({ x0: 70, x1: 74, z0: N, z1: 0, y0: F, y1: -5.5 });
  terrain.push({ x0: 74, x1: 1500, z0: N, z1: 0, y0: F, y1: C.plage.fondMer });
  const beton: Boite[] = [
    { x0: -30, x1: 30, z0: -40, z1: -19, y0: D.bas, y1: 0 },
    { x0: 9, x1: 30, z0: -19, z1: 0, y0: D.bas, y1: 0 },
  ];
  return { terrain, beton };
})();

const geoBoite = (b: Boite) =>
  new THREE.BoxGeometry(b.x1 - b.x0, b.y1 - b.y0, b.z1 - b.z0).translate((b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2, (b.z0 + b.z1) / 2);

type Col = {
  x0: number; z0: number; cx: number; cz: number;
  /** dessus du socle fixe */
  base: number;
  /** dessus de la terre au repos */
  s0: number;
  beton: boolean; table: boolean; trou: boolean; bande: boolean; creuse: boolean; cratere: boolean; toit: boolean;
  r: number; h: number;
};

const COLS: Col[] = (() => {
  const l: Col[] = [];
  for (let x0 = GRILLE.x0; x0 < GRILLE.x1; x0++)
    for (let z0 = GRILLE.z0; z0 < GRILLE.z1; z0++) {
      const x1 = x0 + 1, z1 = z0 + 1;
      const dalle = x0 >= D.x0;
      const trZ = z0 >= TR.z0 && z1 <= TR.z1;
      const creuse = trZ && x1 <= TR.x1;
      const couvert = creuse && x0 >= TR.x0;
      const bande = !trZ && z0 >= C.ecorche.z0 && x0 >= C.ecorche.x0 && x1 <= C.ecorche.x1;
      const T = C.table, Q = C.trou;
      const table = x0 >= T.x0 && x1 <= T.x1 && z0 >= T.z0 && z1 <= T.z1;
      const trou = x0 >= Q.x0 && x1 <= Q.x1 && z0 >= Q.z0 && z1 <= Q.z1;
      const cx = x0 + 0.5, cz = z0 + 0.5;
      const r = Math.hypot(cx - C.cratere.x, cz - C.cratere.z);
      const cratere = r < C.cratere.rayon;
      const toit = couvert && !dalle;
      const s0 = dalle || toit ? D.bas : 0;
      let base = s0;
      if (creuse) base = couvert ? TR.fond : fondFosse(x1);
      else if (bande) base = TR.fond;
      else if (cratere) base = -5;
      l.push({ x0, z0, cx, cz, base, s0, beton: dalle, table, trou, bande, creuse, cratere, toit, r, h: H(x0, z0, 3) });
    }
  return l;
})();

const NC = COLS.length;
const boite = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
const m4 = new THREE.Matrix4();
const qq = new THREE.Quaternion();
const eul = new THREE.Euler();
const v3 = new THREE.Vector3();
const s3 = new THREE.Vector3();
const place = (im: THREE.InstancedMesh, i: number, x: number, y: number, z: number, sx: number, sy: number, sz: number, rx = 0, rz = 0) => {
  qq.setFromEuler(eul.set(rx, 0, rz));
  im.setMatrixAt(i, m4.compose(v3.set(x, y, z), qq, s3.set(Math.max(1e-4, sx), Math.max(1e-4, sy), Math.max(1e-4, sz))));
};
const cache = (im: THREE.InstancedMesh, i: number) => im.setMatrixAt(i, m4.makeTranslation(0, -5000, 0));
const instance = (n: number, mat: THREE.Material) => {
  const im = new THREE.InstancedMesh(boite, mat, n);
  im.castShadow = im.receiveShadow = true;
  im.frustumCulled = false;
  return im;
};
const q2 = (v: number) => Math.round(v * 2) / 2;

/** géométrie du déflecteur : coin (profil dans le plan XY), extrudé sur la largeur de la tranchée moins 3 cm de chaque côté */
const geoDeflecteur = (() => {
  const d = C.deflecteur;
  const s = new THREE.Shape();
  s.moveTo(d.xBas, TR.fond + 0.03);
  s.lineTo(d.xHaut, TR.fond + 0.03);
  s.lineTo(d.xHaut, d.yHaut);
  s.lineTo(d.xBas, TR.fond + 0.03);
  const prof = TR.z1 - TR.z0 - 0.06;
  const g = new THREE.ExtrudeGeometry(s, { depth: prof, bevelEnabled: false });
  g.translate(0, 0, TR.z0 + 0.03);
  return g;
})();

const matEau = new THREE.MeshStandardMaterial({ color: '#4f6f80', roughness: 0.12, metalness: 0.1, transparent: true, opacity: 0.84 });
const N_FUMEE = 40;
const matFumee = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 1 });

export type PropsSol = { f: number; tranchee: number; ecorche: number; deflecteur: number; cratere: number; eauTranchee: number };

export const SolCoupe: React.FC<PropsSol> = ({ f, tranchee, ecorche, deflecteur, cratere, eauTranchee }) => {
  const crat = tranchee > 0 ? 0 : cratere;
  UNIFORMS_SITE.uBrule.value = smooth(seg(crat, 0.15, 0.6));

  const fixes = useMemo(
    () => ({ terrain: FIXES.terrain.map(geoBoite), beton: FIXES.beton.map(geoBoite), section: new THREE.PlaneGeometry(1500 - 58, 5.5).translate((1500 + 58) / 2, -1.55 - 2.75, -0.1) }),
    [],
  );
  const inst = useMemo(() => {
    const socle = instance(NC, matTerrain());
    const terre = instance(NC, matTerrain());
    const toit = instance(NC, matTerrain());
    const beton = instance(NC, matPanneaux('beton'));
    const blanc = new THREE.Color('#ffffff');
    COLS.forEach((c, i) => {
      place(socle, i, c.cx, C.fond, c.cz, 1, c.base - C.fond, 1);
      if (c.toit) place(toit, i, c.cx, D.bas, c.cz, 1, -D.bas, 1);
      else cache(toit, i);
      terre.setColorAt(i, blanc);
      beton.setColorAt(i, blanc);
    });
    socle.instanceMatrix.needsUpdate = toit.instanceMatrix.needsUpdate = true;
    const fumee = new THREE.InstancedMesh(boite, matFumee, N_FUMEE);
    fumee.frustumCulled = false;
    fumee.castShadow = true;
    const cf = new THREE.Color();
    for (let i = 0; i < N_FUMEE; i++) fumee.setColorAt(i, cf.set(['#8a857e', '#9e9991', '#b2ada4', '#c4bfb6'][i % 4]));
    return { socle, terre, toit, beton, fumee };
  }, []);

  useLayoutEffect(() => {
    const { terre, beton, fumee } = inst;
    const cT = new THREE.Color();
    const brule = new THREE.Color('#5c524a');
    const blanc = new THREE.Color('#ffffff');
    const teinteTable = new THREE.Color('#e4e1dc');
    const tableOn = smooth(seg(tranchee, 0.62, 0.78));
    COLS.forEach((c, i) => {
      // —— bande de l'écorché : chaque colonne bascule vers la caméra et tombe (de x = 8 vers x = −55) ——
      let dy = 0, dz = 0, rx = 0, cachee = false;
      if (c.bande && ecorche > 0) {
        const tb = 0.62 * (C.ecorche.x1 - (c.x0 + 1)) / (C.ecorche.x1 - C.ecorche.x0) + 0.04 * c.h;
        const u = seg(ecorche, tb, tb + 0.3);
        if (u >= 0.999) cachee = true;
        dz = 5 * u * u;
        dy = 0.5 * Math.sin(Math.PI * Math.min(1, u * 2)) - 16 * u * u * u;
        rx = 0.9 * u * u;
      }
      // —— terre ——
      let s = c.s0;
      if (c.creuse) {
        const ts = 0.04 + (0.5 * (c.x0 - GRILLE.x0)) / (TR.x1 - GRILLE.x0) + 0.04 * c.h;
        const loc = smooth(seg(tranchee, ts, ts + 0.14));
        s = c.s0 - q2((c.s0 - c.base) * loc);
      }
      let lc = 0;
      if (c.cratere && crat > 0) {
        const k = c.r / C.cratere.rayon;
        lc = smooth(seg(crat, 0.25 + 0.12 * k, 0.45 + 0.12 * k));
        const cible = c.r < 3.5 ? -5 : c.r < 6 ? -3.5 + q2(c.h - 0.5) : -2.5;
        s = Math.min(s, c.s0 + (cible - c.s0) * lc);
        s = Math.max(c.base, q2(s));
      }
      const hT = s - c.base;
      if (cachee || hT < 0.01) cache(terre, i);
      else place(terre, i, c.cx, c.base + dy, c.cz + dz, 1, hT, 1, rx);
      if (c.cratere) terre.setColorAt(i, cT.copy(blanc).lerp(brule, lc * 0.85));
      // —— béton (dalle, table) ——
      if (!c.beton || cachee) {
        cache(beton, i);
      } else {
        let by = D.bas + dy, sxz = 1, ry = 0, rz = 0, gone = false, sc = 1;
        if (c.trou && tranchee > 0) {
          const u = seg(tranchee, 0.82 + 0.06 * c.h, 0.97);
          if (u >= 0.999) gone = true;
          by -= 13 * u * u;
          rz = 0.4 * u * (c.h - 0.5);
        }
        if (c.cratere && crat > 0) {
          const k = c.r / C.cratere.rayon;
          const fissure = seg(crat, 0.04, 0.16);
          sxz = 1 - 0.07 * fissure;
          by += 0.06 * fissure * Math.sin(f * 2.1 + c.h * 9) * (1 - seg(crat, 0.2, 0.3));
          const tp = 0.16 + 0.22 * k + 0.05 * c.h;
          const u = seg(crat, tp, tp + 0.1);
          if (u >= 0.999) gone = true;
          by += 3.5 * u;
          rz = 1.4 * u * (c.h - 0.5);
          ry = 1.2 * u * (H(c.x0, c.z0, 8) - 0.5);
          sc = 1 - u * u;
        }
        if (gone) cache(beton, i);
        else place(beton, i, c.cx, by, c.cz + dz, sxz * sc, -D.bas * sc, sxz * sc, rx + ry, rz);
        beton.setColorAt(i, c.table ? cT.copy(blanc).lerp(teinteTable, tableOn) : blanc);
      }
    });
    terre.instanceMatrix.needsUpdate = beton.instanceMatrix.needsUpdate = true;
    if (terre.instanceColor) terre.instanceColor.needsUpdate = true;
    if (beton.instanceColor) beton.instanceColor.needsUpdate = true;
    // —— fumée du cratère : blocs gris qui montent, gonflent et s'effacent ——
    const tf = seg(crat, 0.38, 1);
    for (let i = 0; i < N_FUMEE; i++) {
      const t0 = 0.6 * ((i / N_FUMEE + H(i, 1, 2) * 0.3) % 1);
      if (tf <= t0) {
        cache(fumee, i);
        continue;
      }
      const age = ((tf - t0) * 1.6) % 1;
      const a = H(i, 2, 5) * Math.PI * 2, rr = 1 + 5.5 * H(i, 3, 5);
      const taille = (1.2 + 2.2 * H(i, 4, 5)) * (0.4 + age) * Math.sin(Math.PI * Math.min(1, age * 1.1)) * (1 - 0.5 * seg(crat, 0.92, 1));
      place(fumee, i, Math.cos(a) * rr + age * 3, -3 + age * 16, C.cratere.z + Math.sin(a) * rr * 0.8, taille, taille * 0.8, taille);
    }
    fumee.instanceMatrix.needsUpdate = true;
  });

  // déflecteur : glisse depuis le fossé (−X) dans la tranchée, dépasse de 0,6 m et revient (clac)
  const dv = clamp01(deflecteur);
  const glisse = smooth(seg(dv, 0, 0.75));
  const rebond = seg(dv, 0.75, 1);
  const dxDef = -40 * (1 - glisse) + 0.6 * Math.sin(Math.PI * rebond) * (1 - rebond);
  const ecrase = 1 - 0.04 * Math.sin(Math.PI * rebond) * (1 - rebond);
  const hEau = 1.6 * smooth(clamp01(eauTranchee));
  const piliers = tranchee > 0;

  return (
    <group>
      {fixes.terrain.map((g, i) => <mesh key={`t${i}`} geometry={g} material={matTerrain()} receiveShadow castShadow={i < 6} />)}
      {fixes.beton.map((g, i) => <mesh key={`b${i}`} geometry={g} material={matPanneaux('beton')} receiveShadow castShadow />)}
      <mesh geometry={fixes.section} material={matSectionMer()} />
      <primitive object={inst.socle} />
      <primitive object={inst.terre} />
      <primitive object={inst.toit} />
      <primitive object={inst.beton} />
      {crat > 0.3 ? <primitive object={inst.fumee} /> : null}
      {piliers
        ? C.piliers.map(([x, z], i) => (
            <mesh key={`p${i}`} position={[x, TR.fond + 0.01, z]} scale={[C.pilier, -D.bas - TR.fond - 0.04, C.pilier]} geometry={boite} material={matPanneaux('pilier')} castShadow receiveShadow />
          ))
        : null}
      {dv > 0 ? (
        <mesh geometry={geoDeflecteur} material={matPanneaux('acier')} position={[dxDef, TR.fond * (1 - ecrase), 0]} scale={[1, ecrase, 1]} castShadow receiveShadow />
      ) : null}
      {hEau > 0.02 ? (
        <mesh position={[(TR.x0 + TR.x1) / 2, TR.fond + 0.02 + hEau / 2, (TR.z0 + TR.z1) / 2]} material={matEau} renderOrder={2}>
          <boxGeometry args={[TR.x1 - TR.x0 - 0.06, hEau, TR.z1 - TR.z0 - 0.06]} />
        </mesh>
      ) : null}
    </group>
  );
};
