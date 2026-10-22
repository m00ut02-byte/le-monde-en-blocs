import React, { useMemo } from 'react';
import * as THREE from 'three';
import { hash2 } from '../../../kit/noise';
import { BENNE, yBenne } from '../../decors/canyon/Benne';
import { sat } from './commun';

// Coulée de béton propre au chapitre C2 (S05) : un tas irrégulier en blocs de 0,5 m, gris foncé luisant, qui
// s'étale sous la benne et RECOUVRE la flaque en disques de `Benne` (rayon et hauteur toujours supérieurs) ;
// plus un jet épais de cubes gris qui tombe des trappes, et des éclaboussures en blocs au point d'impact.
// Une seule InstancedMesh pour le tas (grille fixe, matrices mises à jour à chaque image, rien n'est reconstruit).

const PAS = 0.5;
const DEMI = 12; // 24 × 24 cases = ±6 m
const N = (2 * DEMI) ** 2;
const JET = 22;
const ECLATS = 16;

/** mêmes formules que la flaque de Benne.tsx (rayon des 3 disques, hauteur d'un disque) */
const flaque = (v: number) => ({ r0: 0.8 + 4.2 * Math.sqrt(v), h: 0.18 + 0.22 * v });

export const CouleeBeton: React.FC<{ f: number; vidage: number; descente: number }> = ({ f, vidage, descente }) => {
  const v = sat(vidage);
  const { tas, jet, eclats, mat } = useMemo(() => {
    const geo = new THREE.BoxGeometry(1, 1, 1);
    geo.translate(0, 0.5, 0);
    const m = new THREE.MeshStandardMaterial({ color: '#4d4b48', roughness: 0.22, metalness: 0.05, envMapIntensity: 0.9 });
    const t = new THREE.InstancedMesh(geo, m, N);
    t.castShadow = true;
    t.receiveShadow = true;
    t.frustumCulled = false;
    const g2 = new THREE.BoxGeometry(1, 1, 1);
    const mJet = new THREE.MeshStandardMaterial({ color: '#5a5854', roughness: 0.3 });
    const j = new THREE.InstancedMesh(g2, mJet, JET);
    j.frustumCulled = false;
    j.castShadow = true;
    const e = new THREE.InstancedMesh(g2, m, ECLATS);
    e.frustumCulled = false;
    return { tas: t, jet: j, eclats: e, mat: m };
  }, []);
  void mat;

  const o = new THREE.Object3D();
  const { r0, h } = flaque(v);
  const R = 0.95 + 4.75 * Math.sqrt(v);
  // tas
  let k = 0;
  for (let i = -DEMI; i < DEMI; i++) {
    for (let j = -DEMI; j < DEMI; j++) {
      const x = (i + 0.5) * PAS, z = (j + 0.5) * PAS;
      const r = Math.hypot(x, z);
      const bord = R * (1 + 0.14 * hash2(i, j, 41));
      let haut = 0;
      if (v > 0.02 && r - 0.36 < bord) {
        // hauteur des disques de Benne à ce rayon (+ marge), puis bosses irrégulières
        let n = 0;
        for (let d = 0; d < 3; d++) if (r - 0.36 < r0 * (1 - d * 0.28) + 0.3) n++;
        const bosse = 0.1 + 0.22 * hash2(i, j, 42) + 0.35 * sat(1 - r / Math.max(0.5, R)) * v;
        haut = Math.max(0.12, h * n + bosse);
        // le bord s'aplatit et s'étale
        haut *= 0.55 + 0.45 * sat((bord - r) / 1.2);
        haut = Math.max(haut, h * n + 0.06);
      }
      o.position.set(BENNE.x + x, BENNE.ySol, BENNE.z + z);
      o.scale.set(haut > 0 ? PAS * 1.02 : 0.0001, haut > 0 ? haut : 0.0001, haut > 0 ? PAS * 1.02 : 0.0001);
      o.updateMatrix();
      tas.setMatrixAt(k++, o.matrix);
    }
  }
  tas.instanceMatrix.needsUpdate = true;

  // jet épais
  const debit = sat(v * 5) * (1 - sat((v - 0.8) * 5));
  const yHaut = yBenne(descente) + 0.35 * v - 0.25;
  for (let q = 0; q < JET; q++) {
    const u = (q / JET + f * 0.075) % 1;
    const s = (0.45 + 0.35 * hash2(q, 1, 51)) * debit;
    const y = yHaut - u * u * Math.max(0, yHaut - 0.4);
    o.position.set(BENNE.x + (hash2(q, 2, 51) - 0.5) * 0.6, y, BENNE.z + (hash2(q, 3, 51) - 0.5) * 0.6);
    o.rotation.set(0, hash2(q, 4, 51) * 1.5, 0);
    o.scale.set(s > 0.02 ? s : 0.0001, s > 0.02 ? s * 1.5 : 0.0001, s > 0.02 ? s : 0.0001);
    o.updateMatrix();
    jet.setMatrixAt(q, o.matrix);
  }
  jet.instanceMatrix.needsUpdate = true;

  // éclaboussures en blocs : arcs paraboliques autour de l'impact
  for (let q = 0; q < ECLATS; q++) {
    const u = (hash2(q, 5, 52) + f * 0.05) % 1;
    const a = q * 2.399 + hash2(q, 6, 52);
    const rr = 0.8 + 3.2 * u;
    const s = (0.18 + 0.2 * hash2(q, 7, 52)) * (1 - u) * debit;
    o.position.set(BENNE.x + Math.cos(a) * rr, BENNE.ySol + 0.6 + h * 2 + 4.5 * u * (1 - u), BENNE.z + Math.sin(a) * rr);
    o.rotation.set(u * 4, a, u * 3);
    o.scale.setScalar(s > 0.02 ? s : 0.0001);
    o.updateMatrix();
    eclats.setMatrixAt(q, o.matrix);
  }
  eclats.instanceMatrix.needsUpdate = true;

  return (
    <>
      <primitive object={tas} />
      <primitive object={jet} />
      <primitive object={eclats} />
    </>
  );
};
