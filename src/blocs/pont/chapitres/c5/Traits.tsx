import React from 'react';
import * as THREE from 'three';
import { hash2 } from '../../../kit/noise';
import { REPERES_PONT as RP, blocsPont } from '../../decors/Pont';

// LES NUMÉROS VUS DE LOIN (S11). La brique « pont » efface ses numéros quand un bloc fait moins d'une cinquantaine de
// pixels (pas de fourmillement) : dans le grand recul final on ne verrait donc plus rien de la vague. Ici, un petit
// trait blanc peint sur la face sud de chaque bloc de parement prend le relais : il suit LA MÊME vague que les numéros
// de la brique (même formule, même origine : le bloc vedette) et ne s'allume que lorsque la caméra s'éloigne (`force`).

type Trait = { m: THREE.Matrix4; d: number };
let traits: Trait[] | null = null;
function listeTraits(): Trait[] {
  if (traits) return traits;
  const o = RP.blocVedette.centre;
  const dMax = 23 + Math.abs(o[0]);
  traits = [];
  for (const b of blocsPont()) {
    if (!b.peau || b.cote !== 1 || b.centre[1] < 0 || b.matiere !== 0) continue;
    if (b.genre === 'corniche' || b.genre === 'console' || b.genre === 'socle' || b.genre === 'trottoir' || b.genre === 'chaussee') continue;
    const c = b.centre;
    const d0 = Math.hypot(c[0] - o[0], (c[1] - o[1]) * 1.6, (c[2] - o[2]) * 0.6);
    const d = d0 / dMax + 0.045 * hash2(b.n, 2, 630) * Math.min(1, d0 / 2);
    const l = Math.min(0.4, b.taille[0] * 0.42), h = Math.min(0.11, b.taille[1] * 0.22);
    const m = new THREE.Matrix4().compose(
      new THREE.Vector3(c[0], c[1], c[2] + b.taille[2] / 2 + 0.012),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, b.angle)),
      new THREE.Vector3(l, h, 0.02),
    );
    traits.push({ m, d });
  }
  return traits;
}

let maille: THREE.InstancedMesh | null = null;
const tmp = new THREE.Matrix4();
const ech = new THREE.Matrix4();
const LARG = 0.07;

/** `numeros` : la même valeur que celle passée à <Pont> ; `force` 0 → 1 : les traits prennent le relais des chiffres. */
export const TraitsLointains: React.FC<{ numeros: number; force: number }> = ({ numeros, force }) => {
  const T = listeTraits();
  maille ??= (() => {
    const g = new THREE.BoxGeometry(1, 1, 1);
    const mat = new THREE.MeshStandardMaterial({ color: '#f4efe2', roughness: 0.9, metalness: 0, emissive: new THREE.Color('#ffe9c8'), emissiveIntensity: 0.22 });
    const im = new THREE.InstancedMesh(g, mat, T.length);
    im.frustumCulled = false;
    return im;
  })();
  const num = Math.max(0, Math.min(1, numeros));
  const front = num * (1 + LARG + 0.05);
  const k = Math.max(0, Math.min(1, force));
  for (let i = 0; i < T.length; i++) {
    const a = num >= 1 ? 1 : Math.max(0, Math.min(1, (front - T[i].d) / LARG));
    // petit sursaut au passage du front
    const eclat = num >= 1 ? 0 : Math.max(0, 1 - Math.abs(front - T[i].d - LARG) / (LARG * 1.6)) * (a > 0 ? 1 : 0);
    const s = a * k * (1 + 0.5 * eclat);
    ech.makeScale(Math.max(s, 0.0001), Math.max(s, 0.0001), 1);
    maille.setMatrixAt(i, tmp.multiplyMatrices(T[i].m, ech));
  }
  maille.instanceMatrix.needsUpdate = true;
  maille.visible = k > 0.001 && num > 0;
  return <primitive object={maille} />;
};
