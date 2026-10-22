import React, { useMemo } from 'react';
import * as THREE from 'three';
import { EtatFusee, FUSEE } from '../fusee';
import { SuitFusee } from '../SuitFusee';
import { FaceExt, NB_TRANCHES, NomReservoir, RESERVOIRS, Y_JUPE, construitParties, construitTuyere, couchesLiquide, facesExterieures } from './modele';
import { V3, hash, textureJoint } from './voxels';

// Brique « fusee » de la vidéo 18 : lanceur lourd en blocs (corps de 6 m, coiffe en gradins, 4 ailerons, jupe, 3 tuyères).
// Tout bouge par SuitFusee (etat). Notice : src/blocs/notices/fusee-pasdetir.md

export type PropsFusee = {
  /** image globale */
  f: number;
  etat: EtatFusee;
  /** 0…1 : boulons et plaques qui sautent de la jupe (S04) */
  boulons?: number;
  /** 0…1 : la moitié avant (z > axe) s'envole par tranches, du haut vers le bas */
  coupe?: number;
  /** 0…1 : niveau des réservoirs (oxygène en haut, hydrogène en bas), avec ébullition */
  remplissage?: number;
  /** 0…1 : lueur orange dans les tuyères */
  moteurs?: number;
  /** 0…1 : plaques de givre sur les réservoirs pleins */
  givre?: number;
};

const clamp = (x: number) => Math.max(0, Math.min(1, x));
const lisse = (x: number) => { const t = clamp(x); return t * t * (3 - 2 * t); };
const d = new THREE.Object3D();
const box = new THREE.BoxGeometry(1, 1, 1);

type Piece = { c: V3; n: V3; taille: V3; t0: number; vOut: number; vUp: number; vT: number; spin: V3 };

function donnees() {
  const parties = construitParties();
  const tuyere = construitTuyere();
  const tank = (y: number): NomReservoir | null => (y > RESERVOIRS.h2.y0 && y < RESERVOIRS.h2.y1 ? 'h2' : y > RESERVOIRS.o2.y0 && y < RESERVOIRS.o2.y1 ? 'o2' : null);
  const givre = new Map<number, FaceExt[]>();
  // givre en bandes horizontales irrégulières (jamais sur les marques de roulis y 22-29)
  for (const fc of facesExterieures((c) => tank(c[1]) !== null && (c[1] < 22 || c[1] > 29))) {
    const ang = Math.atan2(fc.c[2], fc.c[0]);
    const o = fc.y + 0.9 * Math.sin(ang * 2 + fc.y * 0.37) + 0.5 * Math.sin(ang * 5 + 1.3);
    const b = Math.floor(o / 2.6);
    if (o / 2.6 - b > 0.55) continue;
    if (!givre.has(fc.partie)) givre.set(fc.partie, []);
    givre.get(fc.partie)!.push({ ...fc, h: hash(b, 11) });
  }
  const pieces: Piece[] = [];
  let i = 0;
  for (const fc of facesExterieures((c) => c[1] > Y_JUPE.bas && c[1] < Y_JUPE.haut)) {
    if (fc.h > 0.45) continue;
    const ep: V3 = fc.n[0] ? [0.05, 0.42, 0.42] : [0.42, 0.42, 0.05];
    pieces.push({ c: [fc.c[0] + fc.n[0] * 0.05, fc.c[1], fc.c[2] + fc.n[2] * 0.05], n: fc.n, taille: ep, t0: 0.1 + hash(i, 9) * 0.5, vOut: 3 + 4 * hash(i, 1), vUp: 2.5 + 4 * hash(i, 2), vT: (hash(i, 4) - 0.5) * 3, spin: [hash(i, 5) * 9 - 4.5, hash(i, 6) * 9 - 4.5, hash(i, 7) * 9 - 4.5] });
    i++;
  }
  for (const fc of facesExterieures((c) => c[1] > 3 && c[1] < 4.5)) {
    if (fc.h > 0.3) continue;
    pieces.push({ c: [fc.c[0] + fc.n[0] * 0.11, fc.c[1] + (hash(i, 8) - 0.5) * 0.3, fc.c[2] + fc.n[2] * 0.11], n: fc.n, taille: [0.17, 0.17, 0.17], t0: hash(i, 9) * 0.45, vOut: 4 + 5 * hash(i, 1), vUp: 3 + 5 * hash(i, 2), vT: (hash(i, 4) - 0.5) * 4, spin: [hash(i, 5) * 14 - 7, hash(i, 6) * 14 - 7, hash(i, 7) * 14 - 7] });
    i++;
  }
  const liquides = { h2: couchesLiquide('h2'), o2: couchesLiquide('o2') };
  return { parties, tuyere, givre, pieces, liquides };
}
let cache: ReturnType<typeof donnees> | null = null;
const lesDonnees = () => (cache ??= donnees());

function niveau(nom: NomReservoir, r: number) {
  const { y0, y1 } = RESERVOIRS[nom];
  return y0 + (y1 - y0) * r;
}

export const Fusee: React.FC<PropsFusee> = ({ f, etat, boulons = 0, coupe = 0, remplissage = 0, moteurs = 0, givre = 0 }) => {
  const D = lesDonnees();
  const obj = useMemo(() => {
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, map: textureJoint(), roughness: 0.78, metalness: 0.05 });
    const matInt = new THREE.MeshStandardMaterial({ vertexColors: true, map: textureJoint(), roughness: 0.9, emissive: new THREE.Color('#ff7a1e'), emissiveIntensity: 0 });
    const matCol = new THREE.MeshStandardMaterial({ roughness: 0.6, metalness: 0.2 });
    const matGivre = new THREE.MeshStandardMaterial({ roughness: 0.95 });
    const givres = new Map<number, THREE.InstancedMesh>();
    D.givre.forEach((l, p) => {
      const m = new THREE.InstancedMesh(box, matGivre, l.length);
      l.forEach((fc, k) => m.setColorAt(k, new THREE.Color().setHSL(0.57, 0.14, 0.6 + 0.03 * fc.h)));
      m.castShadow = false;
      m.receiveShadow = true;
      m.frustumCulled = false;
      givres.set(p, m);
    });
    const pieces = new THREE.InstancedMesh(box, matCol, D.pieces.length);
    D.pieces.forEach((pc, k) => pieces.setColorAt(k, new THREE.Color(pc.taille[0] === pc.taille[1] ? '#4c4a45' : '#9a968c')));
    pieces.castShadow = true;
    pieces.frustumCulled = false;
    const matLiq = { h2: new THREE.MeshStandardMaterial({ color: RESERVOIRS.h2.couleur, roughness: 0.35, emissive: new THREE.Color(RESERVOIRS.h2.couleur), emissiveIntensity: 0.12 }), o2: new THREE.MeshStandardMaterial({ color: RESERVOIRS.o2.couleur, roughness: 0.35, emissive: new THREE.Color(RESERVOIRS.o2.couleur), emissiveIntensity: 0.12 }) };
    const bulles = { h2: new THREE.InstancedMesh(box, new THREE.MeshStandardMaterial({ color: RESERVOIRS.h2.bulle, roughness: 0.4 }), 26), o2: new THREE.InstancedMesh(box, new THREE.MeshStandardMaterial({ color: RESERVOIRS.o2.bulle, roughness: 0.4 }), 18) };
    bulles.h2.frustumCulled = bulles.o2.frustumCulled = false;
    return { mat, matInt, givres, pieces, matLiq, bulles };
  }, [D]);

  // lueur des moteurs
  obj.matInt.emissiveIntensity = 3.2 * moteurs * (0.9 + 0.1 * Math.sin(f * 1.7));

  // givre : n'apparaît que sous le niveau du liquide
  D.givre.forEach((l, p) => {
    const m = obj.givres.get(p)!;
    l.forEach((fc, k) => {
      const nom: NomReservoir = fc.y < RESERVOIRS.h2.y1 + 1 ? 'h2' : 'o2';
      const a = fc.y < niveau(nom, remplissage) ? lisse((givre - fc.h * 0.6) / 0.4) : 0;
      d.position.set(fc.c[0] + fc.n[0] * 0.04, fc.c[1], fc.c[2] + fc.n[2] * 0.04);
      d.rotation.set(0, 0, 0);
      const t = 0.5 * a;
      d.scale.set(fc.n[0] ? 0.03 * (a > 0 ? 1 : 0) + 1e-4 : t + 1e-4, t + 1e-4, fc.n[2] ? 0.03 * (a > 0 ? 1 : 0) + 1e-4 : t + 1e-4);
      d.updateMatrix();
      m.setMatrixAt(k, d.matrix);
    });
    m.instanceMatrix.needsUpdate = true;
  });

  // boulons et plaques : trajectoires balistiques déterministes, ils restent posés au sol
  D.pieces.forEach((pc, k) => {
    const s = clamp((boulons - pc.t0) / 0.4);
    let T = s * 1.6;
    const ySol = pc.taille[1] / 2 + 0.03;
    const yAt = (t: number) => pc.c[1] + pc.vUp * t - 4.9 * t * t;
    // instant d'atterrissage
    const disc = pc.vUp * pc.vUp + 4 * 4.9 * (pc.c[1] - ySol);
    const tSol = (pc.vUp + Math.sqrt(Math.max(0, disc))) / 9.8;
    const pose = T >= tSol;
    if (pose) T = tSol;
    const tg: V3 = [-pc.n[2], 0, pc.n[0]];
    d.position.set(pc.c[0] + pc.n[0] * pc.vOut * T + tg[0] * pc.vT * T, pose ? ySol : yAt(T), pc.c[2] + pc.n[2] * pc.vOut * T + tg[2] * pc.vT * T);
    d.rotation.set(pose ? 0 : pc.spin[0] * T, pc.spin[1] * T, pose ? 0 : pc.spin[2] * T);
    if (pose && pc.taille[1] > 0.3) {
      d.rotation.set(0, pc.spin[1] * T, 0);
      d.scale.set(0.42, 0.05, 0.42);
    } else d.scale.set(...pc.taille);
    d.updateMatrix();
    obj.pieces.setMatrixAt(k, d.matrix);
  });
  obj.pieces.instanceMatrix.needsUpdate = true;

  // bulles qui montent dans le liquide, sur le plan de coupe
  (['h2', 'o2'] as NomReservoir[]).forEach((nom) => {
    const m = obj.bulles[nom];
    const { y0 } = RESERVOIRS[nom];
    const haut = niveau(nom, remplissage);
    for (let k = 0; k < m.count; k++) {
      const u = (f * (0.012 + 0.01 * hash(k, 2)) + hash(k, 1)) % 1;
      const y = y0 + 0.6 + u * Math.max(0, haut - y0 - 0.6);
      const x = (hash(k, 3) - 0.5) * 3.8;
      const t = remplissage > 0.03 && coupe > 0.4 ? 0.12 + 0.14 * hash(k, 4) + (u > 0.9 ? 0.1 : 0) : 0;
      d.position.set(x, y, 0);
      d.rotation.set(0, 0, 0);
      d.scale.set(t + 1e-4, t + 1e-4, t + 1e-4);
      d.updateMatrix();
      m.setMatrixAt(k, d.matrix);
    }
    m.instanceMatrix.needsUpdate = true;
  });

  const tranche = (p: number) => {
    const u = lisse((coupe - ((NB_TRANCHES - 1 - p) / NB_TRANCHES) * 0.55) / 0.45);
    return { u, pos: [32 * Math.pow(u, 2.2), 4 * u, 3.5 * Math.min(1, u * 2.5)] as V3, rot: 0.5 * u * u };
  };

  return (
    <SuitFusee etat={etat}>
      {[...D.parties.entries()].map(([p, geo]) => {
        if (p < 0) return <mesh key={p} geometry={geo} material={obj.mat} castShadow receiveShadow />;
        const t = tranche(p);
        if (t.u > 0.995) return null;
        return (
          <group key={p} position={t.pos} rotation={[0, -t.rot, -t.rot * 0.4]}>
            <mesh geometry={geo} material={obj.mat} castShadow receiveShadow />
            {obj.givres.get(p) ? <primitive object={obj.givres.get(p)!} /> : null}
          </group>
        );
      })}
      {obj.givres.get(-1) ? <primitive object={obj.givres.get(-1)!} /> : null}
      {FUSEE.tuyeres.map((tu, k) => (
        <group key={k} position={tu}>
          <mesh geometry={D.tuyere.ext} material={obj.mat} castShadow receiveShadow />
          <mesh geometry={D.tuyere.int} material={obj.matInt} />
        </group>
      ))}
      <pointLight position={[0, -0.6, 0]} color="#ff8a33" intensity={moteurs * 260} distance={22} decay={2} />
      <primitive object={obj.pieces} />
      {coupe > 0.05
        ? (['h2', 'o2'] as NomReservoir[]).map((nom) => {
            const haut = niveau(nom, remplissage);
            return (
              <group key={nom} position={[0, 0, -0.03]} scale={[0.985, 1, 0.985]}>
                {D.liquides[nom].map((c, k) => {
                  if (c.y >= haut) return null;
                  const frac = Math.min(1, (haut - c.y) / 0.5);
                  const vague = frac < 1 ? 0.06 * Math.sin(f * 0.45 + k) : 0;
                  return <mesh key={k} geometry={c.geo} material={obj.matLiq[nom]} position={[0, c.y, 0]} scale={[1, Math.max(0.04, frac + vague), 1]} />;
                })}
                <primitive object={obj.bulles[nom]} />
              </group>
            );
          })
        : null}
    </SuitFusee>
  );
};

export { REPERES_FUSEE } from './vues';
export { RESERVOIRS as RESERVOIRS_FUSEE } from './modele';
