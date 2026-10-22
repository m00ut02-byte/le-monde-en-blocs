import React from 'react';
import * as THREE from 'three';
import { hash2 } from '../../../kit/noise';
import { clamp, cube, memo } from '../../../parachute/decors/interieurs/outils';

// Vapeur de chaleur en cubes : bouffées qui montent d'une surface, grossissent, dérivent avec le vent et s'effacent.
// Fonction pure de l'image ; une matière par bouffée (opacité propre), créées une fois.

const N_MAX = 48;
const mats = memo(() =>
  Array.from({ length: N_MAX }, () => new THREE.MeshStandardMaterial({ color: '#f4efe6', roughness: 1, transparent: true, depthWrite: false, opacity: 0, envMapIntensity: 0.6 })),
);

export type PropsVapeur = {
  f: number;
  /** 0 → 1 : densité et opacité */
  force: number;
  /** rectangle d'où partent les bouffées (x0, z0, x1, z1) et hauteur de départ */
  zone: [number, number, number, number];
  y: number;
  /** nombre de bouffées (≤ 48) */
  n?: number;
  /** hauteur de montée (m) */
  hauteur?: number;
  /** taille finale d'une bouffée (m) */
  taille?: number;
  /** durée de vie d'une bouffée (images) */
  vie?: number;
  /** teinte : vapeur blanche chaude par défaut */
  teinte?: string;
  graine?: number;
};

export const Vapeur: React.FC<PropsVapeur> = ({ f, force, zone, y, n = 30, hauteur = 4, taille = 1.6, vie = 84, teinte = '#f4efe6', graine = 0 }) => {
  if (force <= 0.001) return null;
  const [x0, z0, x1, z1] = zone;
  const m = mats();
  return (
    <>
      {Array.from({ length: Math.min(N_MAX, n) }, (_, i) => {
        const p = (f / vie + hash2(i, graine, 1101) + i * 0.618) % 1;
        const cycle = Math.floor(f / vie + hash2(i, graine, 1101) + i * 0.618);
        const hx = hash2(i, cycle + graine * 31, 1102), hz = hash2(i, cycle + graine * 31, 1103);
        const px = x0 + (x1 - x0) * hx + p * 1.6 + Math.sin(p * 5 + i) * 0.25;
        const pz = z0 + (z1 - z0) * hz + p * 0.7;
        const s = (0.25 + p * taille) * (0.7 + 0.5 * hash2(i, 7, 1104));
        const mat = m[i];
        mat.color.set(teinte);
        mat.opacity = clamp(force) * 0.24 * Math.sin(Math.PI * p) * (1 - p * 0.4);
        return (
          <mesh
            key={i}
            geometry={cube()}
            material={mat}
            position={[px, y + 0.1 + p * hauteur * (0.7 + 0.3 * hash2(i, 9, 1105)), pz]}
            scale={[s, s * 0.8, s]}
            rotation={[p * 0.6 + i, p * 1.3 + i * 0.4, 0]}
            renderOrder={8}
          />
        );
      })}
    </>
  );
};

// ——— Vapeur fine (chantier) : beaucoup de petits cubes très peu opaques, en un seul maillage instancié ———
// Chaque cube a son opacité propre (attribut d'instance `aAlpha`) : il monte en ondulant, grossit et s'efface.
const matFine = memo(() => {
  const m = new THREE.MeshStandardMaterial({ color: '#fff4e6', roughness: 1, transparent: true, depthWrite: false, envMapIntensity: 0.8, emissive: '#fff0dc', emissiveIntensity: 0.25 });
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aAlpha;\nvarying float vAlpha;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvAlpha = aAlpha;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vAlpha;').replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.a *= vAlpha;');
  };
  return m;
});
const o3 = new THREE.Object3D();

export const VapeurFine: React.FC<PropsVapeur> = ({ f, force, zone, y, n = 260, hauteur = 2.6, taille = 0.25, vie = 70, graine = 0 }) => {
  const N = Math.min(600, n);
  const mesh = React.useMemo(() => {
    const g = new THREE.BoxGeometry(1, 1, 1);
    g.setAttribute('aAlpha', new THREE.InstancedBufferAttribute(new Float32Array(N), 1));
    const im = new THREE.InstancedMesh(g, matFine(), N);
    im.frustumCulled = false;
    im.renderOrder = 8;
    return im;
  }, [N]);
  const [x0, z0, x1, z1] = zone;
  const al = mesh.geometry.getAttribute('aAlpha') as THREE.InstancedBufferAttribute;
  const F = clamp(force);
  for (let i = 0; i < N; i++) {
    const ph = hash2(i, graine, 1111);
    const p = (f / vie + ph) % 1;
    const cycle = Math.floor(f / vie + ph);
    const hx = hash2(i, cycle + graine * 31, 1112), hz = hash2(i, cycle + graine * 31, 1113);
    const monte = hauteur * (1 - Math.pow(1 - p, 1.6)) * (0.6 + 0.5 * hash2(i, 3, 1114));
    const ond = Math.sin(p * 7 + i * 1.7) * 0.18 * p;
    o3.position.set(x0 + (x1 - x0) * hx + ond + p * 0.5, y + 0.03 + monte, z0 + (z1 - z0) * hz + Math.cos(p * 6 + i) * 0.12 * p);
    const s = taille * (0.4 + 0.6 * p) * (0.7 + 0.6 * hash2(i, 5, 1115));
    o3.scale.setScalar(s);
    o3.rotation.set(p * 2 + i, p * 1.5 + i * 0.3, 0);
    o3.updateMatrix();
    mesh.setMatrixAt(i, o3.matrix);
    // dense près du béton, s'efface en montant
    al.setX(i, F * 0.13 * Math.min(1, p / 0.15) * Math.pow(1 - p, 1.3));
  }
  mesh.instanceMatrix.needsUpdate = true;
  al.needsUpdate = true;
  return F > 0.001 ? <primitive object={mesh} /> : null;
};
