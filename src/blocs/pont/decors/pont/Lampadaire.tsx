import React from 'react';
import * as THREE from 'three';
import type { V3 } from '../../../kit/camera';

// Lampadaire de fonte du pont (style blocs) : embase, fût, console, lanterne de verre coiffée d'un chapeau.
// Origine = pied du fût (dessus du socle de granit). Hauteur totale : 2,2.

const cube = new THREE.BoxGeometry(1, 1, 1);
const fonte = new THREE.MeshStandardMaterial({ color: '#23292c', roughness: 0.55, metalness: 0.35, envMapIntensity: 0.6 });
const fonteClaire = new THREE.MeshStandardMaterial({ color: '#3a4447', roughness: 0.5, metalness: 0.35, envMapIntensity: 0.6 });
const verres = new Map<number, THREE.MeshStandardMaterial>();
function verre(lampes: number): THREE.MeshStandardMaterial {
  const q = Math.round(Math.max(0, Math.min(1, lampes)) * 20);
  let m = verres.get(q);
  if (!m) {
    m = new THREE.MeshStandardMaterial({ color: '#efe6cc', roughness: 0.35, metalness: 0, emissive: new THREE.Color('#ffc46a'), emissiveIntensity: 0.12 + (q / 20) * 3.2 });
    verres.set(q, m);
  }
  return m;
}

type Piece = [V3, V3, 0 | 1 | 2];
// [centre, dimensions, matière : 0 fonte, 1 fonte claire, 2 verre]
const PIECES: Piece[] = [
  [[0, 0.06, 0], [0.34, 0.12, 0.3], 0],
  [[0, 0.2, 0], [0.24, 0.16, 0.22], 1],
  [[0, 0.82, 0], [0.11, 1.1, 0.11], 0],
  [[0, 0.62, 0], [0.17, 0.07, 0.17], 1],
  [[0, 1.36, 0], [0.2, 0.08, 0.2], 1],
  [[0, 1.45, 0], [0.5, 0.06, 0.1], 0],
  [[0, 1.53, 0], [0.3, 0.07, 0.3], 0],
  [[0, 1.78, 0], [0.34, 0.44, 0.34], 2],
  [[-0.17, 1.78, -0.17], [0.045, 0.46, 0.045], 0],
  [[0.17, 1.78, -0.17], [0.045, 0.46, 0.045], 0],
  [[-0.17, 1.78, 0.17], [0.045, 0.46, 0.045], 0],
  [[0.17, 1.78, 0.17], [0.045, 0.46, 0.045], 0],
  [[0, 2.035, 0], [0.46, 0.07, 0.46], 0],
  [[0, 2.1, 0], [0.26, 0.07, 0.26], 1],
  [[0, 2.165, 0], [0.09, 0.08, 0.09], 0],
];

/** Un lampadaire. `pied` = dessus du socle ; `echelle` 0 → 1 pour le faire jaillir ; `lampes` 0 → 1 pour l'allumer. */
export const Lampadaire: React.FC<{ pied: V3; echelle?: number; lampes?: number; ombre?: boolean }> = ({ pied, echelle = 1, lampes = 0, ombre = true }) => (
  <group position={pied} scale={[0.6 + 0.4 * echelle, echelle, 0.6 + 0.4 * echelle]}>
    {PIECES.map(([c, t, m], i) => (
      <mesh key={i} geometry={cube} material={m === 2 ? verre(lampes) : m === 1 ? fonteClaire : fonte} position={c} scale={t} castShadow={ombre && m !== 2} receiveShadow={m !== 2} />
    ))}
  </group>
);
